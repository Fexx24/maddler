import { hasStones } from '../core/map';
import { T, type Room } from '../core/room';
import { TILE } from '../core/tuning';
import { growBlades, paintTree } from './nature';
import { canvas, paintBlock, paintHills, paintSky, paintTerrain, paintThing, ridge, rng, themeOf, THING } from './paint';

/**
 * A room as the map shows it: the same painting as in the game, small. Only the landscape is on it. Switches, wheels, doors,
 * crates and everything else that belongs to a riddle are objects and stay out. Stones that can break lie there until Nim breaks them.
 */
export function paintMiniature(room: Room, done: ReadonlySet<string>, w: number, h: number): HTMLCanvasElement {
  const t = themeOf(room), [c, g] = canvas(w, h), rand = rng(room.id + 'trees');
  g.imageSmoothingQuality = 'high';
  g.scale(w / room.w, h / room.h);
  g.drawImage(paintSky(room), -40, -40);
  const wooded = !['waves', 'clouds', 'pillars'].includes(t.far ?? '');
  for (let d = 0; d < 3; d++) {
    const top = ridge(room, d), trees = wooded ? [0, 1, 2].map((v) => paintTree(t, d, v)) : [];
    for (let i = 0; wooded && i < 9 + d * 4; i++) {
      const x = rand() * (room.w + 160) - 80, s = (0.45 + rand() * 0.5) * (0.7 + d * 0.25), tree = trees[i % 3];
      g.globalAlpha = 0.55 + d * 0.15;
      g.drawImage(tree, x - (tree.width * s) / 2, top(x + 80) - 32 - tree.height * s, tree.width * s, tree.height * s);
    }
    g.globalAlpha = 1;
    g.drawImage(paintHills(room, d), -80, -40);
  }
  const water = new Path2D(), light = new Path2D(); // one shape each, or the tiles would show
  room.tiles.forEach((v, i) => {
    if (v !== T.pool) return;
    const x = (i % room.cols) * TILE, y = Math.floor(i / room.cols) * TILE, surface = i >= room.cols && room.tiles[i - room.cols] !== T.pool && room.tiles[i - room.cols] !== T.solid;
    const top = surface ? 5 : -0.6;
    water.rect(x - 0.6, y + top, TILE + 1.2, TILE + 0.6 - top);
    if (surface) light.rect(x - 0.6, y + 4, TILE + 1.2, 3);
  });
  g.fillStyle = '#2f97ad99';
  g.fill(water);
  g.fillStyle = '#c9fbf4cc';
  g.fill(light);
  g.drawImage(paintTerrain(room, 1), 0, 0, room.w, room.h);
  const art = new Map<number, HTMLCanvasElement>();
  room.tiles.forEach((v, i) => {
    if (!hasStones(room, i, done)) return;
    if (!art.has(v)) art.set(v, v === T.rubble ? paintThing('rubble', t) : paintBlock(v === T.cracked));
    const s = v === T.rubble ? THING : TILE, x = ((i % room.cols) + 0.5) * TILE, y = (Math.floor(i / room.cols) + 0.5) * TILE;
    g.drawImage(art.get(v)!, x - s / 2, y - s / 2, s, s);
  });
  g.lineCap = 'round';
  for (const b of growBlades(room, t)) {
    g.globalAlpha = b.alpha;
    g.strokeStyle = b.color;
    g.lineWidth = b.width * 1.3;
    g.beginPath();
    g.moveTo(b.x, b.y);
    g.quadraticCurveTo(b.x + b.lean * 0.3, b.y - b.len * 0.55, b.x + b.lean, b.y - b.len);
    g.stroke();
  }
  return c;
}

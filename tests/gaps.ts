import { CARDS, type CardId } from '../src/data/cards';
import { CHAPTERS } from '../src/data/chapters';
import { newProgress } from '../src/core/progress';
import { T, World, type Room } from '../src/core/room';
import { Sim } from '../src/core/sim';
import { HALF, TILE } from '../src/core/tuning';
import { bareWorld } from './helpers';
import { solve } from './solver';

/**
 * Looks for ways that only cards open: node tools/play.mjs gaps <seconds> <room> [room ...]
 * Plates and clocks are taken out, so every door they open stays shut. Then it compares where Nim gets
 * without cards and with all of them, from every well and every way into the room.
 */
const ABILITIES: Record<string, string[]> = { ring: ['stomp'], sea: ['stomp', 'jet'], glacier: ['stomp', 'jet', 'ram'], clouds: ['stomp', 'jet', 'ram', 'hover'], question: ['stomp', 'jet', 'ram', 'hover'] };

function starts(w: World, r: Room) {
  const list = r.objects.filter((o) => o.type === 'well').map((o) => ({ name: `well ${o.x / TILE},${o.y / TILE}`, x: o.x + o.w / 2, y: o.y + o.h - HALF }));
  const free = (c: number, y: number) => r.tiles[y * r.cols + c] !== T.solid;
  for (const [c, dx] of [[0, -1], [r.cols - 1, 1]]) for (let y = 1; y < r.rows - 1; y++)
    if (free(c, y) && !free(c, y + 1)) { const n = w.at(r.wx + (c + dx + 0.5) * TILE, r.wy + (y + 0.5) * TILE); if (n) list.push({ name: `from ${n.id}`, x: (c + 0.5) * TILE, y: (y + 1) * TILE - HALF }); }
  return list;
}

export function reached(w: World, r: Room, at: { x: number; y: number }, full: boolean, seconds: number) {
  const chapter = CHAPTERS.find((c) => c.rooms.includes(r.id))!, p = newProgress({ room: r.id, x: at.x, y: at.y });
  p.abilities = ABILITIES[chapter.id];
  if (full) { p.cards = p.equipped = (Object.keys(CARDS) as CardId[]).filter((c) => !['magnet', 'guard'].includes(c)); p.sparks = 2; }
  const s = new Sim(w, p), found = new Set<string>();
  s.player.energy = s.maxEnergy;
  const { exhausted } = solve(s, (q) => {
    if (q.room !== r) found.add(`>${q.room.id}`);
    else for (const k of q.progress.done) if (!k.startsWith('quiet')) found.add(k.replace(`${r.id}:`, ''));
    return false;
  }, { rooms: [r.id], coarse: true, seconds });
  return { found, exhausted };
}

export async function main([seconds, ...ids]: string[]) {
  const all = bareWorld();
  const w = new World(new Map([...all.rooms].map(([id, r]) => [id, { ...r, objects: r.objects.filter((o) => !['plate', 'lens'].includes(o.type) && !o.props.time) }])));
  for (const id of ids) for (const at of starts(w, w.get(id))) {
    const [bare, rich] = [false, true].map((full) => reached(w, w.get(id), at, full, Number(seconds)));
    const names = (l: Iterable<string>) => [...l].filter((k) => !/^b\d+$/.test(k)).join(' ');
    console.log(`${id} ${at.name}: ${names(bare.found)}${bare.exhausted ? '' : ' (?)'} | cards add: ${names([...rich.found].filter((k) => !bare.found.has(k))) || '-'}${rich.exhausted ? '' : ' (?)'}`);
  }
}

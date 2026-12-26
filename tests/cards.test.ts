import { expect, it } from 'vitest';
import { mend } from '../src/core/chapters';
import { newProgress } from '../src/core/progress';
import { T } from '../src/core/room';
import { Sim } from '../src/core/sim';
import { HALF, TILE } from '../src/core/tuning';
import { reached } from './gaps';
import { bareWorld } from './helpers';

const world = bareWorld(), LIGHTS = ['clouds:c1', 'clouds:c2', 'clouds:c3'];

it('no card carries Nim up to the eye of the storm before all three lights are on', () => {
  const at = { x: 17.5 * TILE, y: 10 * TILE - HALF }; // on the ledge right below the way up
  const { found } = reached(world, world.get('warte'), at, true, 25);
  expect([...found]).not.toContain('>auge');
  for (const lights of [[], LIGHTS.slice(0, 2), LIGHTS.slice(1)]) {
    const s = new Sim(world, { ...newProgress({ room: 'warte', ...at }), done: new Set(lights) });
    for (const c of [16, 17, 18]) expect(s.isGateAt(c, 2)).toBe(true);
  }
  const open = new Sim(world, { ...newProgress({ room: 'warte', ...at }), done: new Set(LIGHTS) });
  expect(open.isGateAt(17, 2)).toBe(false);
}, 60_000);

it('the last room of every chapter lies behind a gate that no jump can pass', () => {
  // With every door shut there must be no opening from the first room to the last, however high Nim gets.
  for (const [from, to] of [['strand', 'erinnerung'], ['moraene', 'herz'], ['aufstieg', 'wort'], ['tiefgang', 'frage']]) {
    const seen = new Set<string>(), start = world.get(from), s = start.objects.find((o) => o.type === 'start')!;
    const todo: [number, number][] = [[Math.floor((start.wx + s.x) / TILE), Math.floor((start.wy + s.y) / TILE)]];
    const rooms = new Set<string>();
    while (todo.length) {
      const [x, y] = todo.pop()!, key = `${x},${y}`, r = world.at((x + 0.5) * TILE, (y + 0.5) * TILE);
      if (seen.has(key) || !r) continue;
      seen.add(key);
      const px = (x + 0.5) * TILE - r.wx, py = (y + 0.5) * TILE - r.wy;
      if (r.tiles[Math.floor(py / TILE) * r.cols + Math.floor(px / TILE)] === T.solid) continue;
      // Only doors of the whole chapter count. Those of a single room can be opened there.
      if (r.objects.some((o) => (o.type === 'door' || o.type === 'lake') && String(o.props.needs).includes(':') && px >= o.x && px < o.x + o.w && py >= o.y && py < o.y + o.h)) continue;
      rooms.add(r.id);
      todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    expect(rooms.has(from)).toBe(true);
    expect(rooms.has(to), `${from} -> ${to}`).toBe(false);
  }
});

it('a save above the new hatch goes on below it', () => {
  const up = { room: 'auge', x: 21.5 * TILE, y: 27 * TILE };
  const p = mend({ ...newProgress(up), places: { clouds: up }, done: new Set(LIGHTS.slice(0, 2)) }, world);
  expect([p.checkpoint.room, p.places.clouds.room]).toEqual(['warte', 'warte']);
  const s = new Sim(world, p);
  for (let i = 0; i < 60; i++) s.step({ x: 0, jump: false, down: false });
  expect(s.player.grounded).toBe(true);
  expect(mend({ ...newProgress(up), done: new Set(LIGHTS) }, world).checkpoint).toEqual(up);
});

it('a game that was closed right after the last riddle of a chapter keeps its end', () => {
  const at = { room: 'antwort', x: 5 * TILE, y: 27 * TILE }, p = mend({ ...newProgress(at), done: new Set([...LIGHTS, 'question:end', 'sea:end']) }, world);
  expect(p.finished.sort()).toEqual(['question', 'sea']);
  expect(p.skins).toContain('smoke');
});

import { expect, it } from 'vitest';
import { newProgress } from '../src/core/progress';
import { T, type Room } from '../src/core/room';
import { Sim, type Form } from '../src/core/sim';
import { TILE } from '../src/core/tuning';
import { bareWorld } from './helpers';
import { solve } from './solver';

/**
 * Nobody may get stuck without sparks: from every spot where Nim can stand, as water or ice, there must be a way
 * to a well or into another room. Breakable floor counts as broken, because that is how one falls into pits.
 */
const world = bareWorld();

function stuckSpots(room: Room): string[] {
  const broken = room.tiles.flatMap((t, i) => (t === T.brittle || t === T.cracked ? [`${room.id}:b${i}`] : []));
  const at = (c: number, r: number) => room.tiles[r * room.cols + c];
  const safe = new Set<string>(), stuck: string[] = [];
  const spot = (s: Sim) => `${s.player.form}${Math.floor(s.player.x / TILE)},${Math.floor(s.player.y / TILE)}`;
  const hasWell = room.objects.some((o) => o.type === 'well');
  for (const form of ['water', 'ice'] as Form[])
    for (let r = 1; r < room.rows - 1; r++)
      for (let c = 0; c < room.cols; c++) {
        const floor = at(c, r + 1), free = [T.empty, T.pool].some((t) => t === at(c, r));
        if (!free || !(floor === T.solid || (floor === T.grate && form === 'ice'))) continue;
        const progress = newProgress({ room: room.id, x: (c + 0.5) * TILE, y: (r + 1) * TILE - 12 });
        progress.done = new Set(broken);
        const sim = new Sim(world, progress);
        sim.player.form = form;
        sim.player.energy = 0;
        const start = spot(sim);
        if (safe.has(start)) continue;
        const { solved } = solve(sim, (s) => {
          return s.room !== room || (hasWell && s.player.energy > 0) || (s.player.grounded && safe.has(spot(s)));
        }, { forms: [], coarse: true, seconds: 4 });
        if (solved) safe.add(start);
        else stuck.push(start);
      }
  return stuck;
}

it.each([...world.rooms.values()].map((r) => [r.id, r] as const))('%s: no spot without a way out', (_id, room) => {
  expect(stuckSpots(room)).toEqual([]);
}, 60_000);

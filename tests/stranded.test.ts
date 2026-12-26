import { expect, it } from 'vitest';
import { CHAPTERS } from '../src/data/chapters';
import { newProgress } from '../src/core/progress';
import { T, type Room } from '../src/core/room';
import { Sim, type Form, type Input } from '../src/core/sim';
import { TILE } from '../src/core/tuning';
import { bareWorld } from './helpers';
import { solve } from './solver';

/**
 * Nobody may get stuck: from every spot where Nim can stand, as water or ice, there must be a way
 * to a save point or into another room. Breakable floor counts as broken, because that is how one falls into pits.
 */
const world = bareWorld();
/** What Nim can do at the latest when he enters a chapter. */
const KNOWN: Record<string, string[]> = { ring: [], sea: ['stomp'], glacier: ['stomp', 'jet'], clouds: ['stomp', 'jet', 'ram'], question: ['stomp', 'jet', 'ram', 'hover'] };

/**
 * What anybody tries first: walk one way, then the other, perhaps back once more, with or without hopping. These are real inputs, so a way found
 * like this is a way. It spares the search, which is led by the distance to help and gets lost where a lift lies far from it.
 */
function strolls(sim: Sim, out: (s: Sim) => boolean, diving: boolean): boolean {
  const from = sim.snapshot();
  for (const first of [-1, 1] as const) for (const back of [1200, 240, 420, 600]) for (const turn of [0, 120, 240, 420, 600]) for (const hop of [false, true]) {
    sim.restore(from);
    for (let i = 0; i < 1500; i++) {
      sim.step({ x: i < turn || i >= turn + back ? first : -first, jump: hop && i % 40 < 20 } as Input);
      const died = sim.events.some((e) => e.type === 'die');
      sim.events = [];
      if (died && !diving) break;
      if (died || out(sim)) { sim.restore(from); return true; }
    }
  }
  sim.restore(from);
  return false;
}

function stuckSpots(room: Room, on: string[] = [], among?: Set<string>, coarse = true): string[] {
  const broken = room.tiles.flatMap((t, i) => (t === T.brittle || t === T.cracked || t === T.rubble ? [`${room.id}:b${i}`] : []));
  const at = (c: number, r: number) => room.tiles[r * room.cols + c];
  const safe = new Set<string>(), stuck: string[] = [];
  /** Where help is: save points, and every spot that has a way out already. Leads the search. */
  const near = room.objects.filter((o) => o.type === 'well').map((o) => ({ x: o.x + o.w / 2, y: o.y + o.h - 12 }));
  const score = (s: Sim) => near.reduce((m, n) => Math.min(m, Math.hypot(n.x - s.player.x, n.y - s.player.y)), 640) / TILE;
  const spot = (s: Sim) => `${s.player.form}${Math.floor(s.player.x / TILE)},${Math.floor(s.player.y / TILE)}`;
  const abilities = KNOWN[CHAPTERS.find((c) => c.rooms.includes(room.id))!.id];
  const wells = new Set(room.objects.filter((o) => o.type === 'well').map((o) => `${o.x + o.w / 2},${o.y + o.h - 12}`));
  for (const form of ['water', 'ice'] as Form[])
    for (let r = 1; r < room.rows - 1; r++)
      for (let c = 0; c < room.cols; c++) {
        const floor = at(c, r + 1), free = [T.empty, T.pool].some((t) => t === at(c, r));
        if (!free || !(floor === T.solid || (floor === T.cloud && form === 'water') || (floor === T.vent) || (floor === T.grate && form === 'ice'))) continue;
        const progress = newProgress({ room: room.id, x: (c + 0.5) * TILE, y: (r + 1) * TILE - 12 });
        progress.done = new Set([...broken, ...on]);
        progress.abilities = abilities;
        const sim = new Sim(world, progress);
        sim.player.form = form;
        const start = spot(sim);
        if (safe.has(start) || sim.isGateAt(c, r) || (among && !among.has(start))) continue;
        const out = (s: Sim) => s.room !== room || wells.has(`${s.progress.checkpoint.x},${s.progress.checkpoint.y}`) || (s.player.grounded && safe.has(spot(s)));
        // Later rooms are full of thorns and lightning: whoever is hit there is back at a save point, so that is a way out.
        const diving = abilities.length > 0, from = sim.snapshot();
        let solved = strolls(sim, out, diving);
        if (!solved) ({ solved } = solve(sim, out, { coarse, seconds: 4, diving, score }));
        if (!solved && abilities.length > 1) {
          sim.restore(from);
          ({ solved } = solve(sim, out, { coarse: false, seconds: 8, diving, score }));
        }
        if (solved) { safe.add(start); near.push({ x: (c + 0.5) * TILE, y: (r + 1) * TILE - 12 }); }
        else { stuck.push(start); if (only) console.log(`${room.id} ${start}`); }
      }
  return stuck;
}

const only = process.env.ROOMS?.split(',');
it.each([...world.rooms.values()].filter((r) => !only || only.includes(r.id)).map((r) => [r.id, r] as const))('%s: no spot without a way out', (_id, room) => {
  let stuck = stuckSpots(room);
  // Behind a door Nim can only be while it is open, and beyond a lock only after pulling its lever.
  const names = (type: string, key: string) => room.objects.filter((o) => o.type === type).flatMap((o) => String(o.props[key]).split(',')).filter((n) => n[0] !== '!').map((n) => (n.includes(':') ? n : `${room.id}:${n}`));
  // A door on a clock shuts behind Nim. It must not count as his way out.
  const clock = (n: string) => { const by = room.objects.filter((o) => ['wheel', 'plate', 'lens'].includes(o.type) && (n === `${room.id}:${o.name}` || n === o.name)); return by.length > 0 && by.every((o) => o.props.time); };
  const doors = names('door', 'needs').filter((n) => !clock(n)), levers = names('lever', 'flag');
  for (const on of [doors, levers, [...doors, ...levers]]) if (stuck.length && on.length) stuck = stuckSpots(room, on, new Set(stuck));
  if (stuck.length) stuck = stuckSpots(room, [], new Set(stuck), false); // look more closely
  expect(stuck).toEqual([]);
}, 600_000);

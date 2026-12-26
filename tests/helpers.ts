import type { CardId } from '../src/data/cards';
import { newProgress } from '../src/core/progress';
import { World } from '../src/core/room';
import { Sim, type Form } from '../src/core/sim';
import { TILE } from '../src/core/tuning';
import { loadWorld } from '../src/rooms';
import { solve } from './solver';

/** Coins, chests and texts do not affect solvability, only the size of the search. */
export function bareWorld(noWell = false, without: string[] = []): World {
  const w = loadWorld();
  return new World(new Map([...w.rooms].map(([id, r]) => [id, {
    ...r, objects: r.objects.filter((o) => !['coin', 'chest', 'voice', noWell ? 'well' : '', ...without].includes(o.type)),
  }])));
}

/** `noWell`: leaves out the save points. They only make the search larger. */
interface Case { room: string; col: number; row: number; done?: string[]; stomp?: boolean; noWell?: boolean; cards?: CardId[] }

function start(c: Case) {
  const progress = newProgress({ room: c.room, x: (c.col + 0.5) * TILE, y: (c.row + 1) * TILE - 12 });
  progress.done = new Set(c.done);
  if (c.stomp) progress.abilities = ['stomp'];
  if (c.cards) progress.equipped = progress.cards = c.cards;
  const sim = new Sim(bareWorld(c.noWell), progress);
  return sim;
}

export const reach = (room: string) => (s: Sim) => s.room.id === room;
export const run = (c: Case, goal: (s: Sim) => boolean, forms?: Form[]) => {
  const t0 = performance.now();
  const r = solve(start(c), goal, { rooms: [c.room], forms, coarse: !!forms, seconds: forms ? 50 : 25 });
  console.log(`${c.room} -> ${r.solved ? 'solved' : r.exhausted ? 'impossible' : 'GAVE UP'}, ${r.states} states in ${((performance.now() - t0) / 1000).toFixed(1)}s, ${((r.path.length * 8) / 60).toFixed(1)}s, forms: ${r.path.map((p) => p.form).filter(Boolean).join(' ') || '-'}`);
  return r.solved ? 'solved' : r.exhausted ? 'impossible' : 'gave up';
};


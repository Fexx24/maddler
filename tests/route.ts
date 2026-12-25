import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { newProgress } from '../src/core/progress';
import { Sim } from '../src/core/sim';
import { STEP } from '../src/core/tuning';
import { parseGoal } from './goals';
import { bareWorld } from './helpers';
import { ROUTES } from './routes';
import { decode, encode, HOLD, replay, solve } from './solver';

const file = (id: string) => `tests/golden/${id}.json`;
export type Recorded = [goal: string, inputs: string][];
export const recorded = (id: string): Recorded => (existsSync(file(id)) ? JSON.parse(readFileSync(file(id), 'utf8')) : []);

export function begin(id: string) {
  const r = ROUTES[id], world = bareWorld(), s = world.get(r.room).objects.find((o) => o.type === 'start')!;
  const progress = newProgress({ room: r.room, x: s.x + 16, y: s.y + 20 });
  progress.abilities = ['stomp', ...r.abilities];
  return new Sim(world, progress);
}

/**
 * Records a chapter as one continuous game: node tools/play.mjs route sea [seconds per goal]
 * Keeps every part of the old recording that still works and searches only for the rest.
 */
export async function main([id, seconds = '15', budget = '55']: string[]) {
  const sim = begin(id), old = recorded(id), out: Recorded = [], t0 = performance.now();
  let steps = 0, fresh = 0, last = sim.room.id, room = last;
  for (const text of ROUTES[id].goals) {
    const goal = parseGoal(text), from = sim.snapshot(), kept = old[out.length];
    let path = kept?.[0] === text && !fresh ? decode(kept[1]) : undefined;
    if (path && !replay(sim, path, goal.done)) path = undefined;
    if (!path) {
      if ((performance.now() - t0) / 1000 > Number(budget) - Number(seconds)) { console.log(`time is up before ${text}, run again`); break; }
      fresh++;
      sim.restore(from);
      const t = performance.now(), look = (rooms: string[]) => solve(sim, goal.done, { ...goal, rooms, seconds: Number(seconds) });
      let r = look([room]);
      if (r.exhausted && last !== room) { sim.restore(from); r = look([room, last]); } // through the room before, if there is no other way
      sim.restore(from);
      const where = `${sim.room.id} ${(sim.player.x / 32).toFixed(1)},${(sim.player.y / 32).toFixed(1)} ${sim.player.form} e${sim.player.energy}`;
      if (!r.solved) { console.log(`${text}: ${r.exhausted ? 'IMPOSSIBLE' : 'gave up'} from ${where} bodies ${sim.bodies.list.map((b) => `${(b.x / 32).toFixed(1)},${(b.y / 32).toFixed(1)}`)}`); break; }
      path = r.path;
      replay(sim, path, goal.done);
      console.log(`${text}: ${((path.length * HOLD) * STEP).toFixed(1)}s from ${where} -> e${sim.player.energy} (${((performance.now() - t) / 1000).toFixed(1)}s)`);
    }
    if (sim.room.id !== room) { last = room; room = sim.room.id; }
    out.push([text, encode(path)]);
    steps += path.length * HOLD;
  }
  mkdirSync('tests/golden', { recursive: true });
  writeFileSync(file(id), JSON.stringify(out).replaceAll('],[', '],\n['));
  console.log(`${id}: ${out.length} of ${ROUTES[id].goals.length} goals, ${(steps * STEP / 60).toFixed(1)} min without a single mistake`);
}

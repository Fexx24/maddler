import { flameAt, FLAMES, PHASES } from '../src/core/duel';
import { newProgress } from '../src/core/progress';
import { Sim } from '../src/core/sim';
import { bareWorld } from './helpers';
import { replay, solve } from './solver';
/** Towards the end of the attack, with sparks in reserve and close to the next flame. */
const score = (s: Sim) => {
  if (!s.duel) return 0;
  const open = PHASES[s.duel.phase][s.duel.step].kind !== 'heat' ? [] : FLAMES.map((_, i) => i).filter((i) => !s.duel!.flames.includes(i));
  const arena = s.of('duel')[0], near = Math.min(...open.map((i) => Math.abs(flameAt(arena, i).x - s.player.x)), 960);
  return (9 - s.duel.t) * 14 + (3 - s.player.energy) * 12 + open.length * 40 + (open.length ? near / 16 : 0);
};
/** Fights Maddler with real inputs, attack by attack, without being hit. */
export async function main([from = '0', to = '2']: string[]) {
  const progress = newProgress({ room: 'frage', x: 112, y: 500 });
  progress.abilities = ['stomp', 'jet', 'ram', 'hover'];
  progress.phase = Number(from);
  const sim = new Sim(bareWorld(), progress);
  for (let phase = Number(from); phase <= Number(to); phase++)
    for (let step = 0; step < PHASES[phase].length; step++) {
      const goal = (s: Sim) => s.isDone('question:end') || (!!s.duel && s.duel.lives === 3 && (s.duel.phase > phase || s.duel.step > step));
      const snap = sim.snapshot(), t0 = performance.now(), r = solve(sim, goal, { seconds: 12, rooms: ['frage'], coarse: true, dead: (s) => !!s.duel && s.duel.failed, score });
      sim.restore(snap);
      if (r.solved) replay(sim, r.path, goal);
      console.log(phase, step, JSON.stringify(PHASES[phase][step]), r.solved ? `solved ${(r.path.length * 8 / 60).toFixed(1)}s ${r.path.map((a) => a.form?.[0] ?? '').join('')}` : r.exhausted ? 'IMPOSSIBLE' : 'gave up', r.states, ((performance.now() - t0) / 1000).toFixed(1));
      if (!r.solved) return;
    }
}

import { attackOf, newDuel, PHASES, spotAt } from '../src/core/duel';
import { newProgress } from '../src/core/progress';
import { HALF } from '../src/core/tuning';
import { Sim } from '../src/core/sim';
import { parseGoal } from './goals';
import { bareWorld } from './helpers';
import { HOLD, solve } from './solver';

/**
 * Can every attack of the last fight be won without a hit, wherever Nim stands and whatever is asked?
 * node tools/play.mjs attacks <seconds per search> <phase> [step] [seeds]
 */
export function tryAttack(phase: number, step: number, seed: number, seconds: number) {
  const p = newProgress({ room: 'frage', x: 500, y: 500 });
  p.abilities = ['stomp', 'jet', 'ram', 'hover'];
  p.phase = phase;
  const s = new Sim(bareWorld(), p), at = spotAt(s.of('duel')[0], [0, 1, 5, 6, 9, 2, 10, 7][(seed * 3 + step) % 8]);
  Object.assign(s.player, { x: at.x, y: at.y + 16 - HALF - 0.01 });
  s.duel = { ...newDuel(phase, 1.3, seed), step, asked: phase ? 0 : step };
  const goal = parseGoal(`D${phase}.${step}`), t = performance.now(), r = solve(s, goal.done, { ...goal, rooms: ['frage'], seconds });
  return { ...r, needs: (r.path.length * HOLD) / 60 - 1.3, took: (performance.now() - t) / 1000, kind: attackOf(s.duel ?? newDuel(phase))?.kind };
}

export async function main([seconds = '10', phase = '0', step = '', seeds = '4']: string[]) {
  const n = Number(phase), steps = step === '' ? PHASES[n].map((_, i) => i) : [Number(step)];
  for (const k of steps) {
    const all = Array.from({ length: Number(seeds) }, (_, seed) => tryAttack(n, k, seed, Number(seconds)));
    const a = PHASES[n][k];
    console.log(`${n}.${k} ${a.kind}${'time' in a ? ` (${a.time} s)` : ''}: ${all.map((r) => (r.solved ? `${r.needs.toFixed(1)}s [${r.took.toFixed(0)}]` : r.exhausted ? 'IMPOSSIBLE' : 'gave up')).join('  ')}`);
  }
}

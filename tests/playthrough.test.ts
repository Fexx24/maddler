import { expect, it } from 'vitest';
import { newProgress } from '../src/core/progress';
import { Sim } from '../src/core/sim';
import { bareWorld } from './helpers';
import { HOLD, solve } from './solver';

/** One continuous game from waking up to Maddler: energy, opened doors and broken floors carry over. */
it('can be played from start to end without upgrades', () => {
  const world = bareWorld(), s = world.get('quelle').objects.find((o) => o.type === 'start')!;
  const sim = new Sim(world, newProgress({ room: 'quelle', x: s.x + 16, y: s.y + 20 }));
  const legs: [string, (s: Sim) => boolean][] = [
    ...['frost', 'nebel', 'markt', 'schmiede', 'kaelte'].map((r): [string, (s: Sim) => boolean] => [r, (x) => x.room.id === r]),
    ['stomp', (x) => x.progress.abilities.includes('stomp')],
    ...['schmiede', 'markt', 'tiefe'].map((r): [string, (s: Sim) => boolean] => [r, (x) => x.room.id === r]),
    ...['water', 'ice', 'steam'].map((n): [string, (s: Sim) => boolean] => [n, (x) => x.isDone(n)]),
    ['tor', (x) => x.room.id === 'tor'],
    ['boss', (x) => x.isDone('boss')],
  ];
  for (const [name, goal] of legs) {
    const from = sim.snapshot();
    const { solved, path } = solve(sim, goal, { rooms: [sim.room.id], seconds: 25 });
    expect(solved, name).toBe(true);
    sim.restore(from);
    for (const a of path) for (let f = 0; f < HOLD && !goal(sim); f++) sim.step(f ? { ...a, form: undefined } : a);
    expect(goal(sim), `${name} replay`).toBe(true);
  }
});

import { expect, it } from 'vitest';
import { newProgress } from '../src/core/progress';
import { RIDDLES, Sim } from '../src/core/sim';
import { bareWorld } from './helpers';

it('Maddler stays after a wrong answer and asks the same question again', () => {
  const sim = new Sim(bareWorld(), newProgress({ room: 'tiefe', x: 400, y: 468 })); // last well is in another room
  sim.enter(sim.world.get('tor'));
  Object.assign(sim.player, { x: 300, y: 468 });
  const seen: string[] = [];
  const wait = (n: number) => {
    for (let i = 0; i < n; i++) {
      sim.step({ x: 0, jump: false, down: false });
      seen.push(...sim.events.map((e) => (e.type === 'riddle' ? `riddle ${e.index}` : e.type)));
      sim.events = [];
    }
  };
  const answer = (right: boolean) => {
    const orb = sim.room.objects.find((o) => o.type === 'orb' && o.props.index === sim.boss.index)!, want = RIDDLES[sim.boss.index];
    Object.assign(sim.player, { x: orb.x + 14, y: orb.y + 14, steamLeft: 2, form: right ? want : want === 'water' ? 'ice' : 'water' });
    wait(200);
  };
  wait(90);
  answer(true);
  answer(false);
  expect(sim.room.id).toBe('tor');
  expect(sim.boss.index).toBe(1);
  expect(seen.filter((e) => /riddle|wrong/.test(e))).toEqual(['riddle 0', 'riddle 1', 'wrong', 'riddle 1']);
  answer(true);
  answer(true);
  answer(true);
  expect(sim.isDone('boss')).toBe(true);
});

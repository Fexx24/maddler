import { expect, it } from 'vitest';
import { newProgress } from '../src/core/progress';
import { ANSWERS, emberAt, newDuel, PHASES, questionOf, signsOf, SPOTS, stepDuel, type Duel } from '../src/core/duel';
import { T } from '../src/core/room';
import { Sim, type Form, type Player } from '../src/core/sim';
import { TEXT } from '../src/data/text';
import { tryAttack } from './attacks';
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
    const orb = sim.room.objects.find((o) => o.type === 'orb' && o.props.index === sim.boss.index)!, want = sim.riddles[sim.boss.index];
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

const arena = { x: 64, y: 64, w: 960, h: 448 };
const at = (d: Duel, nim: Player, form: Form, o: { x: number; y: number }) => { Object.assign(nim, { form, x: o.x, y: o.y }); return stepDuel(d, nim, arena); };
const nimAt = (x: number, y: number, form: Form = 'water') => ({ x, y, vx: 0, vy: 0, form }) as Player;

it('questions: the answer has to be brought to its sign, a wrong sign costs a drop and another question follows', () => {
  const d = { ...newDuel(0, 0), t: 0.01 }, nim = nimAt(544, 500), sign = (f: Form) => signsOf(d, arena).find((s) => s.form === f)!, right = ANSWERS[questionOf(d)];
  const wrong = (['water', 'ice', 'steam'] as Form[]).find((f) => f !== right)!;
  expect(at(d, nim, wrong, sign(right))).toEqual([]); // the right place in the wrong form does nothing
  expect(at(d, nim, wrong, sign(wrong))).toEqual(['hurt', 'again', 'next']);
  expect([d.step, d.asked, d.lives]).toEqual([0, 1, 2]);
  d.t = 0.01;
  const next = ANSWERS[questionOf(d)];
  expect(at(d, nim, next, sign(next))).toEqual(['strike', 'next']);
  expect(d.step).toBe(1);
});

it('every question has an answer, and none comes twice in one try', () => {
  for (const lang of ['de', 'en'] as const) expect(TEXT[lang].duel.ask).toHaveLength(ANSWERS.length);
  for (let seed = 0; seed < 8; seed++) expect(new Set(PHASES[0].map((_, asked) => questionOf({ ...newDuel(0, 0, seed), asked }))).size).toBe(PHASES[0].length);
  // the second try asks what the first one did not
  const of = (seed: number) => PHASES[0].map((_, asked) => questionOf({ ...newDuel(0, 0, seed), asked }));
  expect(of(1).filter((q) => of(0).includes(q))).toEqual([]);
});

it('signs lie far apart and never in the rock', () => {
  const room = bareWorld().get('frage');
  SPOTS.forEach(([x, y], i) => expect(room.tiles[Math.round(y) * room.cols + Math.round(x)], `spot ${i}`).toBe(T.empty));
  for (let seed = 0; seed < 10; seed++) for (let asked = 0; asked < 10; asked++) {
    const s = signsOf({ ...newDuel(0, 0, seed), asked }, arena);
    for (const a of s) for (const b of s) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(150);
    expect(s.filter((q) => q.at >= 11 && q.form !== 'steam')).toEqual([]);
  }
});

it('a spark lights the first fire again, unless it is caught in the air', () => {
  const run = (caught: boolean) => {
    const d = { ...newDuel(1, 0), t: 2, next: 0, out: [0] } as Duel, nim = nimAt(544, 100), seen: string[] = [];
    for (let i = 0; i < 80; i++) seen.push(...at(d, nim, 'water', caught && d.embers[0]?.t > 0.5 ? emberAt(arena, d.embers[0]) : { x: 544, y: 100 }));
    return [seen, d.out];
  };
  expect(run(false)).toEqual([['flare'], []]);
  expect(run(true)[0]).toContain('catch');
  expect(run(true)[0]).not.toContain('flare');
});

it('ghosts give way to the form on their sign and hurt every other one', () => {
  for (const form of ['water', 'ice', 'steam'] as Form[]) for (const nim of ['water', 'ice', 'steam'] as Form[]) {
    const d = { ...newDuel(1, 0), step: 3, t: 2, round: 1, ghosts: [{ form, t: 1, x: 300, y: 300 }] } as Duel;
    expect(at(d, nimAt(0, 0), nim, { x: 305, y: 300 }), `${nim} against ${form}`).toEqual([form === nim ? 'pop' : 'hurt']);
  }
});

it('the ring has to be mended twice before his heart opens, and that ends the fight', () => {
  const d = { ...newDuel(3, 0), step: 2, t: 0.01 } as Duel, nim = nimAt(544, 500), seen: string[] = [];
  for (let n = 0; n < 6; n++) { const s = signsOf(d, arena)[0]; expect(s.form).not.toBe('any'); seen.push(...at(d, nim, s.form as Form, s)); }
  expect(seen.filter((e) => e === 'round')).toHaveLength(2);
  expect(signsOf(d, arena)).toMatchObject([{ form: 'any' }]);
  expect(at(d, nim, 'steam', signsOf(d, arena)[0])).toEqual(['strike', 'over']);
});

it('after a defeat the phase begins again with other questions, the card gives one more drop', () => {
  const p = newProgress({ room: 'frage', x: 500, y: 500 });
  p.phase = 2; p.cards = p.equipped = ['heart'];
  const sim = new Sim(bareWorld(), p), step = () => sim.step({ x: 0, jump: false, down: false });
  step();
  expect(sim.duel).toMatchObject({ phase: 2, lives: 4, full: 4, seed: 0 });
  sim.duel = { ...sim.duel!, t: 3, lives: 1, shades: [{ x: sim.player.x, y: sim.player.y }] };
  step();
  expect(sim.duel).toMatchObject({ phase: 2, step: 0, lives: 4, seed: 1 });
});

it.each(PHASES.flatMap((list, phase) => list.map((a, step) => ({ phase, step, kind: a.kind }))))('fight $phase.$step ($kind) can be won without a hit, also in the second try', ({ phase, step }) => {
  expect(tryAttack(phase, step, 1, 25).solved).toBe(true);
}, 30000);

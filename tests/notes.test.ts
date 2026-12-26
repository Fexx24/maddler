import { expect, it } from 'vitest';
import { mend, nimlings, replay, tally } from '../src/core/chapters';
import { CHAPTERS } from '../src/data/chapters';
import { newProgress } from '../src/core/progress';
import { Sim, type Input } from '../src/core/sim';
import { HALF, TILE, TUNING } from '../src/core/tuning';
import { loadWorld } from '../src/rooms';

const world = loadWorld();
const at = (room: string, col: number, row: number, done: string[] = []) => {
  const p = newProgress({ room, x: (col + 0.5) * TILE, y: (row + 1) * TILE - HALF });
  p.done = new Set(done);
  return new Sim(world, p);
};
/** Plays some steps and collects what happened. */
const play = (s: Sim, n: number, input: Partial<Input> = {}) => {
  const seen: Sim['events'] = [];
  for (let i = 0; i < n; i++) { s.step({ x: 0, jump: false, down: false, ...input } as Input); seen.push(...s.events); s.events = []; }
  return seen;
};

it('Maddler waits with his words until Nim stands', () => {
  const s = at('tiefe', 3, 14), o = s.of('voice')[0];
  Object.assign(s.player, { x: o.x + o.w / 2, y: o.y + 8, vy: 0, grounded: false });
  const first = play(s, 1);
  if (!s.player.grounded) expect(first.some((e) => e.type === 'voice')).toBe(false);
  let steps = 0;
  while (steps++ < 200) { const e = play(s, 1); if (e.some((q) => q.type === 'voice')) break; expect(s.player.grounded).toBe(false); }
  expect(steps).toBeLessThan(200);
  expect(s.player.grounded || s.player.inPool).toBe(true);
});

it('an open door stays open once Nim has gone through, a shut one does not open from behind', () => {
  const before = at('strand', 24, 11);
  const latch = before.of('latch')[0], through = (s: Sim) => { Object.assign(s.player, { x: latch.x + 16, y: latch.y + latch.h - HALF, vx: 0, vy: 0 }); return play(s, 1); };
  expect(through(before).some((e) => e.type === 'latched')).toBe(false);
  expect(before.isDone('a')).toBe(false);
  for (const o of before.of('plate')) if (o.name === 'a') before.timers.a = 5;
  before.player.x -= 4 * TILE;
  play(before, 2);
  const events = through(before);
  expect(events.some((e) => e.type === 'latched')).toBe(true);
  expect(events.some((e) => e.type === 'solved')).toBe(false); // no look, no sound
  before.timers = {};
  play(before, 30);
  expect(before.isOn('a')).toBe(true);
});

it('a lever does not flip back when Nim trembles at it', () => {
  const s = at('hafen', 7, 9), o = s.of('lever')[0], flips = () => play(s, 1).filter((e) => e.type === 'lever').length;
  const put = (dx: number) => Object.assign(s.player, { x: o.x + 16 + dx, y: o.y + o.h - HALF, vx: 0, vy: 0 });
  put(0);
  let n = flips();
  for (let i = 0; i < 20; i++) { put(i % 2 ? 31 : 0); n += flips(); }
  expect(n).toBe(1);
  put(-90 + 0); play(s, Math.ceil(TUNING.leverRest * 60) + 2); put(0);
  expect(flips()).toBe(1);
});

it('coins only come to Nim from close by, also with the magnet', () => expect(TUNING.magnetRadius).toBeLessThan(1.5 * TILE));

it('lifts that need no power come to Nim and take him to the other end', () => {
  for (const [room, col, row] of [['spiegel', 29, 23], ['kammer', 34, 23], ['leuchtturm', 6, 26]] as const) {
    const s = at(room, col, row), lift = s.bodies.list.find((b) => b.kind === 'lift' && b.o.props.needs === '')!;
    expect([room, world.get(room).objects.some((o) => o.type === 'lever' && ['up', 'l1'].includes(String(o.props.flag)))]).toEqual([room, false]);
    expect(lift.n).toBe(0);
    Object.assign(s.player, { x: lift.x, y: lift.y - lift.hh - HALF });
    play(s, 1500);
    expect([room, lift.n]).toEqual([room, 1]);
  }
});

it('whoever saved behind the last door of the pump house still gets out', () => {
  const s = at('pumpwerk', 36, 9, ['sea:flow']);
  mend(s.progress, world);
  s.respawn();
  play(s, 5);
  const door = s.of('door').find((o) => String(o.props.needs) === 'x')!;
  expect(s.isDoorClosed(door)).toBe(false);
});

it('Nimlings that were found stay found when a chapter is played again', () => {
  const p = newProgress({ room: 'strand', x: 100, y: 100 }), all = nimlings(p, world).all, o = world.get('strand').objects.find((q) => q.type === 'nimling')!, c = CHAPTERS.find((q) => q.id === 'sea')!;
  p.done = new Set([`strand:${o.id}`]);
  replay(p, world, c, p.checkpoint);
  expect(all).toBe(20);
  expect(nimlings(p, world).have).toBe(1);
  expect(CHAPTERS.map((q) => tally(p, world, q).nimlings.all)).toEqual([4, 4, 4, 4, 4]);
});

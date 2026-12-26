import { expect, it } from 'vitest';
import { newProgress } from '../src/core/progress';
import { Sim } from '../src/core/sim';
import { TILE } from '../src/core/tuning';
import { bareWorld } from './helpers';

const still = { x: 0, jump: false, down: false } as const;
/** Nim in the water of the harbour, one tile to the left of the floating crate. */
function harbour(dy = 0) {
  const p = newProgress({ room: 'hafen', x: 10 * TILE, y: 18 * TILE });
  p.done = new Set(['sea:tide']);
  const s = new Sim(bareWorld(), p), crate = s.bodies.list.find((b) => b.kind === 'crate')!;
  for (let i = 0; i < 400; i++) s.step(still); // until the crate floats
  Object.assign(s.player, { x: crate.x - 34, y: crate.y + dy, vx: 0, vy: 0, form: 'water', grounded: false });
  return { s, crate };
}

it('beside a floating crate Nim stays level with it instead of sinking', () => {
  const { s, crate } = harbour(8);
  for (let i = 0; i < 180; i++) s.step(still);
  expect(Math.abs(s.player.y - crate.y)).toBeLessThan(8);
});

it('holding one direction is enough to push a crate through the water', () => {
  const { s, crate } = harbour(8), from = crate.x;
  for (let i = 0; i < 60; i++) s.step({ ...still, x: 1 });
  expect(crate.x - from).toBeGreaterThan(60); // all the way to the wall
  expect(Math.abs(s.player.y - crate.y)).toBeLessThan(8);
});

it('up may stay pressed while pushing, a fresh press jumps on top', () => {
  const { s, crate } = harbour(8), from = crate.x;
  s.player.jumpHeld = true;
  for (let i = 0; i < 60; i++) s.step({ ...still, x: 1, jump: true });
  expect(crate.x - from).toBeGreaterThan(60);
  expect(Math.abs(s.player.y - crate.y)).toBeLessThan(8);
  s.step({ ...still, x: 1 });
  for (let i = 0; i < 40; i++) s.step({ ...still, x: 1, jump: true });
  expect(s.player.y).toBeLessThan(crate.y - 20);
});

it('down still dives below the crate', () => {
  const { s, crate } = harbour();
  for (let i = 0; i < 60; i++) s.step({ ...still, down: true });
  expect(s.player.y - crate.y).toBeGreaterThan(2 * TILE);
});

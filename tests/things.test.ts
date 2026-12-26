import { expect, it } from 'vitest';
import { newProgress, deserialize, serialize } from '../src/core/progress';
import { Sim } from '../src/core/sim';
import { HALF, TILE } from '../src/core/tuning';
import { bareWorld } from './helpers';

const still = { x: 0, jump: false, down: false } as const;
const world = bareWorld();
/** Nim in "strand" on the quay, the crate against the wall at its left end or wherever `at` is. */
function strand(at = 16.5) {
  const s = new Sim(world, newProgress({ room: 'mole', x: 3 * TILE, y: 10 * TILE }));
  s.progress.checkpoint = { room: 'strand', x: 6.5 * TILE, y: 15 * TILE - HALF };
  s.respawn();
  const b = s.bodies.list.find((q) => q.kind === 'crate')!;
  Object.assign(b, { x: at * TILE, y: 12 * TILE - b.hh });
  return { s, b };
}
const run = (s: Sim, input: Partial<Parameters<Sim['step']>[0]>, n: number) => { for (let i = 0; i < n; i++) s.step({ ...still, ...input }); };

it('down takes hold of a crate, walking away pulls it, down again lets go', () => {
  const { s, b } = strand(24.4); // against the closed door on the right
  Object.assign(s.player, { x: b.x - b.hw - HALF, y: 12 * TILE - HALF });
  run(s, { x: 1 }, 40);
  const stuck = b.x;
  run(s, {}, 2); run(s, { down: true }, 4); run(s, {}, 2);
  expect(s.player.grip).toBeGreaterThanOrEqual(0);
  run(s, { x: -1 }, 60);
  expect(stuck - b.x).toBeGreaterThan(1.5 * TILE);
  run(s, { down: true }, 2);
  const left = b.x;
  run(s, { x: -1 }, 40);
  expect(b.x).toBeCloseTo(left, 0);
});

it('without taking hold a crate stays when Nim leaves', () => {
  const { s, b } = strand(20), x = b.x;
  Object.assign(s.player, { x: b.x - b.hw - HALF, y: 12 * TILE - HALF });
  run(s, { x: -1 }, 40);
  expect(b.x).toBe(x);
});

it('a crate pushes the crate in front of it', () => {
  const s = new Sim(world, newProgress({ room: 'becken', x: 5 * TILE, y: 10 * TILE })), [a, b] = s.bodies.list;
  const x = b.x, y = a.y;
  Object.assign(a, { x: b.x - 28, y: b.y });
  expect(y).toBe(b.y);
  expect(s.bodies.shiftX(a, 10, true)).toBeCloseTo(10, 5);
  expect(b.x).toBeCloseTo(x + 10, 5);
});

it('crates stay where they were left: in another room, after dying and after loading', () => {
  const { s, b } = strand(20);
  run(s, {}, 5);
  const x = b.x, crate = () => s.bodies.list.find((q) => q.o.id === b.o.id)!;
  Object.assign(s.player, { x: s.room.w - 4, y: 9 * TILE }); // out to the right
  run(s, { x: 1 }, 30);
  expect(s.room.id).toBe('mole');
  s.progress.checkpoint = { room: 'strand', x: 6.5 * TILE, y: 15 * TILE - HALF };
  s.respawn();
  expect(s.room.id).toBe('strand');
  expect(crate().x).toBeCloseTo(x, 0);
  s.die();
  expect(crate().x).toBeCloseTo(x, 0);
  s.keep();
  const loaded = new Sim(world, deserialize(serialize(s.progress))!);
  expect(loaded.bodies.list.find((q) => q.o.id === b.o.id)!.x).toBeCloseTo(x, 0);
  s.reset(); // "back to the well"
  expect(crate().x).toBeCloseTo(20.5 * TILE, 0);
  expect(s.progress.things).toEqual({});
});

it('a crate on a plate has its door open already when Nim comes back', () => {
  const { s, b } = strand();
  const plate = s.of('plate')[0];
  Object.assign(b, { x: plate.x + 16, y: plate.y + plate.h - b.hh });
  s.keep(); s.respawn();
  expect(s.isDoorClosed(s.room.objects.find((o) => o.type === 'door' && o.props.needs === 'a')!)).toBe(false);
});

it('nonsense in the saved positions sends things home', () => {
  const { s, b } = strand();
  s.progress.things = { strand: { [b.o.id]: [5, 5, 0] } };
  s.respawn();
  expect(s.bodies.list[0].x).toBeCloseTo(20.5 * TILE, 0);
});

/** Nim in this form right beside the first body of a kind. */
function beside(room: string, x: number, y: number, kind: string, side: number, form: 'water' | 'ice', nth = 0) {
  const p = newProgress({ room, x: x * TILE, y: y * TILE });
  p.abilities = ['stomp', 'jet', 'ram'];
  const s = new Sim(world, p);
  for (let i = 0; i < 200; i++) s.step(still);
  const b = s.bodies.list.filter((q) => q.kind === kind)[nth];
  Object.assign(s.player, { x: b.x + side * (b.hw + HALF), y: b.y + b.hh - HALF, vx: 0, vy: 0, form, facing: -side });
  return { s, b };
}

it('ice blocks can be pulled, too, and stop where Nim stops', () => {
  const { s, b } = beside('moraene', 1.5, 14.5, 'block', 1, 'water', 1), x = b.x;
  run(s, {}, 3); run(s, { down: true }, 3);
  run(s, { x: 1 }, 30); run(s, {}, 20);
  expect(b.x - x).toBeGreaterThan(TILE * 0.8);
  expect(b.x - x).toBeLessThan(TILE * 2);
});

it('stones only yield to ice', () => {
  for (const form of ['water', 'ice'] as const) {
    const { s, b } = beside('firn', 20.5, 27.5, 'stone', -1, form), x = b.x;
    run(s, {}, 3); run(s, { down: true }, 3); run(s, { x: -1 }, 60);
    if (form === 'ice') expect(x - b.x).toBeGreaterThan(TILE); else expect(b.x).toBeCloseTo(x, 0);
  }
});

it('floating crates are pulled along at the surface, and holding down dives', () => {
  const p = newProgress({ room: 'hafen', x: 10 * TILE, y: 18 * TILE });
  p.done = new Set(['sea:tide']);
  const s = new Sim(world, p), b = s.bodies.list.find((q) => q.kind === 'crate')!;
  run(s, {}, 400);
  Object.assign(b, { x: 20 * TILE - b.hw }); // against the wall in the middle
  Object.assign(s.player, { x: b.x - b.hw - HALF - 1, y: b.y + 4, vx: 0, vy: 0, form: 'water', facing: 1 });
  run(s, {}, 5); run(s, { down: true }, 5); run(s, {}, 2);
  expect(s.player.grip).toBe(s.bodies.list.indexOf(b));
  run(s, { x: -1 }, 60);
  expect(20 * TILE - b.hw - b.x).toBeGreaterThan(1.5 * TILE);
  expect(Math.abs(s.player.y - b.y)).toBeLessThan(12);
  run(s, { down: true }, 90);
  expect(s.player.grip).toBe(-1);
  expect(s.player.y - b.y).toBeGreaterThan(20); // down to the ledge below
});

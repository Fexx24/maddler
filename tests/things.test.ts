import { expect, it } from 'vitest';
import { mend } from '../src/core/chapters';
import { newProgress, deserialize, serialize } from '../src/core/progress';
import { captions, frames, inView, shots } from '../src/core/reveal';
import { TEXT } from '../src/data/text';
import { T, type Room } from '../src/core/room';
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

/** A room with something already lying on the plate of its lift, as after coming back. */
function lifted(room: string, plate: string, x: number, y: number) {
  const s = new Sim(world, newProgress({ room, x: x * TILE, y: y * TILE - HALF })), o = s.of('plate').find((q) => q.name === plate)!;
  const b = s.bodies.list.find((q) => q.kind === (room === 'rutsche' ? 'stone' : 'crate'))!;
  Object.assign(b, { x: o.x + o.w / 2, y: o.y + o.h - b.hh });
  s.keep();
  s.respawn();
  return { s, lift: s.bodies.list.find((q) => q.kind === 'lift' && q.o.props.needs === plate)! };
}

it.each([['rutsche', 'h', 23.5, 16, 33.5], ['leuchtturm', 'p', 22, 19, 25.5]] as const)('the lift in %s can be used from both ends although something lies on its plate', (room, plate, x, y, lx) => {
  const { s, lift } = lifted(room, plate, x, y), rise = Math.abs(Number(lift.o.props.dy)) * TILE;
  run(s, {}, 700);
  expect(lift.n).toBe(0); // waits below, because Nim is below
  const ride = (from: number, to: number) => {
    Object.assign(s.player, { x: lx * TILE, y: lift.y - lift.hh - HALF, vx: 0, vy: 0, form: 'water' });
    const start = s.player.y;
    run(s, {}, 700);
    expect(lift.n).toBe(to);
    expect(s.player.y - start).toBeCloseTo((to - from) * -rise, 0);
  };
  ride(0, 1);
  Object.assign(s.player, { x: x * TILE, y: y * TILE - HALF }); // down some other way
  run(s, {}, 700);
  expect(lift.n).toBe(0);
  ride(0, 1);
  Object.assign(s.player, { x: x * TILE, y: y * TILE - HALF });
  run(s, {}, 100);
  expect(lift.n).toBeLessThan(1);
});

it('solving something for good saves the place, and back to the well still leads to the well', () => {
  const s = new Sim(world, newProgress({ room: 'gipfel', x: 33.5 * TILE, y: 11 * TILE - HALF })), wheel = s.of('wheel')[0];
  const well = s.progress.checkpoint;
  Object.assign(s.player, { x: 11 * TILE, y: 11 * TILE - HALF, vx: 0, vy: 0 });
  run(s, {}, 20);
  Object.assign(s.player, { x: wheel.x + 16, y: wheel.y + 16 });
  s.events = [];
  run(s, {}, 1);
  expect(s.events).toContainEqual({ type: 'solved', flag: 'glacier:sun' });
  expect(s.progress.checkpoint).not.toEqual(well);
  expect(deserialize(serialize(s.progress))!.well).toEqual(well);
  s.reset();
  expect(s.progress.checkpoint).toEqual(well);
});

it('every switch that lasts shows what it has changed', () => {
  const silent: string[] = [];
  for (const room of world.rooms.values()) for (const o of room.objects) {
    if (!['wheel', 'lens', 'plate'].includes(o.type) || o.props.time || o.props.hold || (o.type === 'lens' && !o.props.keep)) continue;
    const s = new Sim(world, newProgress({ room: room.id, x: -4000, y: -4000 }));
    if (!shots(world, s, o.name, true).length) silent.push(`${room.id}.${o.name}`);
  }
  expect(silent).toEqual([]);
});

it('a barred way up or down can be seen from both rooms', () => {
  const hidden: string[] = [];
  const gate = (r: Room, x: number, y: number) => r.objects.find((o) => ['door', 'lake'].includes(o.type) && String(o.props.needs).includes(':') && x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
  for (const r of world.rooms.values()) for (let x = 16; x < r.w; x += TILE) for (const [y, dy] of [[16, -1], [r.h - 16, 1]]) {
    if (r.tiles[Math.floor(y / TILE) * r.cols + Math.floor(x / TILE)] === T.solid || [0, 1, 2, 3].some((d) => gate(r, x, y - dy * d * TILE))) continue;
    const n = world.at(r.wx + x, r.wy + y + dy * TILE);
    if (!n) continue;
    // nobody gets into these two before the gate is open
    for (let d = 1; d < 4; d++) if (gate(n, r.wx + x - n.wx, r.wy + y + dy * d * TILE - n.wy) && !['tiefeis', 'auge'].includes(r.id)) { hidden.push(`${r.id} -> ${n.id}`); break; }
  }
  expect([...new Set(hidden)]).toEqual([]);
});

it('a lever stays in the ground until it can do something, and coming up is shown', () => {
  const s = new Sim(world, newProgress({ room: 'schmelze', x: 32.5 * TILE, y: 9 * TILE - HALF })), lever = s.of('lever')[0];
  const pull = () => { s.player.lever = 0; Object.assign(s.player, { x: lever.x + 16, y: lever.y + 16 }); s.events = []; run(s, {}, 1); return s.events.some((e) => e.type === 'lever'); };
  expect(s.idle(lever)).toBe(true);
  expect(pull()).toBe(false);
  s.markDone('glacier:melt');
  expect(s.idle(lever)).toBe(false);
  expect(pull()).toBe(true);
  const other = new Sim(world, newProgress({ room: 'lichtspiel', x: 40 * TILE, y: 10 * TILE - HALF }));
  other.markDone('glacier:melt');
  const look = shots(world, other, 'glacier:melt', true).find((q) => q.room === 'schmelze')!;
  expect(world.get('schmelze').objects.some((o) => o.type === 'lever' && look.x === o.x + 16 && look.y === o.y + 16)).toBe(true);
});

it('every switch and lever shows what it does when it is used for the first time', () => {
  const silent: string[] = [];
  for (const room of world.rooms.values()) for (const o of room.objects) {
    if (!['wheel', 'lens', 'plate', 'lever'].includes(o.type)) continue;
    const s = new Sim(world, newProgress({ room: room.id, x: -4000, y: -4000 }));
    s.progress.done = new Set(['glacier:melt', 'question:pump'].filter((f) => f !== o.name)); // what the sleeping levers wait for
    if (!shots(world, s, String(o.props.flag ?? o.name), false).length) silent.push(`${room.id}.${o.type} ${o.props.flag ?? o.name}`);
  }
  expect(silent).toEqual([]);
});

it('behind a door or hatch there is no rock', () => {
  const walled: string[] = [];
  for (const r of world.rooms.values()) for (const o of r.objects) if (o.type === 'door' || o.type === 'lake')
    for (let y = o.y + 16; y < o.y + o.h; y += TILE) for (let x = o.x + 16; x < o.x + o.w; x += TILE)
      if (r.tiles[Math.floor(y / TILE) * r.cols + Math.floor(x / TILE)] === T.solid) walled.push(`${r.id} ${o.props.needs}`);
  expect(walled).toEqual([]);
});

it('from the end of the gallery the hatch leads out, although the door has shut', () => {
  const s = new Sim(world, newProgress({ room: 'lichtspiel', x: 40 * TILE, y: 10 * TILE - HALF }));
  s.markDone('glacier:melt');
  s.respawn();
  run(s, { x: -1 }, 90);
  expect(s.player.y).toBeGreaterThan(12 * TILE);
});

it('the camera only moves for changes that are out of sight and not beside Nim', () => {
  const s = new Sim(world, newProgress({ room: 'gipfel', x: -4000, y: -4000 })), door = s.of('door')[0], [look] = shots(world, s, 'g', false);
  const at = (x: number, y: number) => ({ x, y, w: 960, h: 540 }), mid = at(door.x - 480, door.y - 200), edge = at(door.x + door.w + 30 - 960, door.y - 200);
  expect([inView(look, 'gipfel', mid, false), inView(look, 'gipfel', mid, true)]).toEqual([true, true]);
  expect([inView(look, 'gipfel', edge, false), inView(look, 'gipfel', edge, true)]).toEqual([true, true]);
  const gone = at(door.x + 200, door.y - 200);
  expect([inView(look, 'gipfel', gone, true, { x: door.x + 4 * TILE, y: door.y }), inView(look, 'gipfel', gone, true, { x: door.x + 8 * TILE, y: door.y })]).toEqual([true, false]);
  expect(inView(look, 'gipfel', at(door.x + 200, door.y - 200), false)).toBe(false);
  expect(inView(look, 'spiegel', mid, false)).toBe(false); // another room is never in sight
});

it('places side by side share one still picture, and each picture holds all it is about', () => {
  const view = { w: 960, h: 540 }, take = (room: string, flag: string, done: string[] = [], nim?: [number, number]) => {
    const s = new Sim(world, newProgress({ room, x: -4000, y: -4000 }));
    done.forEach((f) => s.markDone(f));
    const list = shots(world, s, flag, true), p = nim ? { room, x: nim[0] * TILE, y: nim[1] * TILE } : { room, x: -4000, y: -4000 };
    return { list, film: frames(world, list, view, 84, p) };
  };
  // a door and the water beside it
  for (const [room, flag] of [['pumpwerk', 'k'], ['becken', 's'], ['becken', 'u']]) {
    const { list, film } = take(room, flag);
    expect(list.length).toBeGreaterThan(1);
    expect([room, flag, film.length, film[0].shots.length]).toEqual([room, flag, 1, list.length]);
  }
  const loose: string[] = [];
  for (const r of world.rooms.values()) for (const o of r.objects) {
    if (!['wheel', 'lens', 'plate', 'lever'].includes(o.type)) continue;
    const flag = String(o.props.flag ?? o.name), { list, film } = take(r.id, flag, [], [o.x / TILE, o.y / TILE]);
    if (new Set(film.map((f) => f.room)).size !== film.length || film.length !== new Set(list.map((s) => s.room)).size) loose.push(`${r.id}.${flag} rooms`);
    for (const f of film) {
      const q = world.get(f.room), w = view.w / f.zoom, h = view.h / f.zoom;
      if (w > q.w + 1 || h > q.h + 1) loose.push(`${r.id}.${flag} too far away`);
      const cx = Math.min(q.w - w / 2, Math.max(w / 2, f.x)), cy = Math.min(q.h - h / 2, Math.max(h / 2, f.y));
      for (const s of f.shots) if (s.area.w <= 12 * TILE && s.area.h <= 8 * TILE && (s.area.x < cx - w / 2 || s.area.x + s.area.w > cx + w / 2 || s.area.y < cy - h / 2 || s.area.y + s.area.h > cy + h / 2)) loose.push(`${r.id}.${flag} cuts ${s.id}`);
      if (!captions(f).length) loose.push(`${r.id}.${flag} silent`);
      if (f.room !== r.id) for (const t of [TEXT.de, TEXT.en]) if (!t.places[f.room]) loose.push(`${f.room} has no name`);
    }
  }
  expect([...new Set(loose)]).toEqual([]);
});

it('a door with several switches says how many are done', () => {
  const s = new Sim(world, newProgress({ room: 'windkanal', x: -4000, y: -4000 }));
  const said = (flag: string) => { s.markDone(flag); return captions(frames(world, shots(world, s, flag, true), { w: 960, h: 540 }, 84, { room: 'windkanal', x: 0, y: 0 }).find((f) => f.room === 'warte')!)[0]; };
  expect(said('clouds:c1')).toEqual({ says: 'part', count: [1, 3] });
  expect(said('clouds:c2')).toEqual({ says: 'part', count: [2, 3] });
  expect(said('clouds:c3').says).toBe('open');
});

it('a closed door shuts a grate as well, and Nim is never locked out of the tank', () => {
  const from = (x: number, y: number) => { const p = newProgress({ room: 'becken', x: (x + 0.5) * TILE, y: (y + 1) * TILE - 12 }); p.done = new Set(['becken:u']); return new Sim(bareWorld(), p); };
  const door = (s: Sim) => s.of('door').find((o) => o.x === 29 * TILE)!, walk = (s: Sim) => { for (let i = 0; i < 90; i++) s.step({ x: 1, jump: false, down: false }); };
  const s = from(28, 20);
  // whoever comes in finds the tank empty and both doors open, even if the lever was left on
  expect([s.isOn('u'), s.isDoorClosed(door(s))]).toEqual([false, false]);
  s.toggle('u'); s.step({ x: 0, jump: false, down: false });
  expect(s.isDoorClosed(door(s))).toBe(true);
  walk(s);
  expect(s.player.x).toBeLessThan(29 * TILE);
  s.toggle('u');
  walk(s);
  expect(s.player.x).toBeGreaterThan(30 * TILE);
});

it('nobody is shut in with his crate on the island: as ice he opens the door from inside', () => {
  const s = new Sim(world, newProgress({ room: 'insel', x: 31.8 * TILE, y: 9 * TILE - HALF })), door = s.of('door').find((o) => o.props.needs === 'p')!;
  Object.assign(s.bodies.list[0], { x: 33.2 * TILE, y: 9 * TILE - 14 });
  run(s, {}, 30);
  expect(s.isDoorClosed(door)).toBe(true);
  run(s, { form: 'ice' }, 1); run(s, { x: -1 }, 90);
  expect(s.player.x).toBeLessThan(28 * TILE);
});

it('a lift never holds Nim down in its pit', () => {
  const s = new Sim(world, newProgress({ room: 'leuchtturm', x: 7 * TILE, y: 27 * TILE - HALF })), lift = s.bodies.list.find((b) => b.kind === 'lift' && b.o.x === 3 * TILE)!;
  s.markDone('l1');
  run(s, {}, 300);
  Object.assign(s.player, { x: 4.5 * TILE, y: 28 * TILE - HALF, form: 'ice' });
  s.progress.done = new Set(); // somebody pulls the lever
  run(s, {}, 400);
  expect(s.player.y).toBeGreaterThan(27 * TILE);
  for (let i = 0; i < 240 && s.player.x < 6.4 * TILE; i++) run(s, { x: 1, jump: i % 40 < 24 }, 1);
  expect(s.player.x).toBeGreaterThan(6.3 * TILE);
  run(s, {}, 400);
  expect(lift.n).toBe(0); // and then it comes down after all
});

it('a place saved behind a door that has shut since is not used any more', () => {
  const well = { room: 'becken', x: 5.5 * TILE, y: 6 * TILE }, inside = { room: 'becken', x: 41.5 * TILE, y: 12 * TILE - HALF };
  const p = { ...newProgress(inside), well, done: new Set(['question:water']) };
  expect(new Sim(world, p).progress).toMatchObject({ checkpoint: well, well: undefined });
  // an open place is kept
  const open = { room: 'becken', x: 13.5 * TILE, y: 20 * TILE };
  expect(new Sim(world, { ...newProgress(open), well }).progress.checkpoint).toEqual(open);
});

it('nothing can be pushed out of the cleft, where it would be missing on the plates', () => {
  const r = world.get('kluft'), at = (c: number, y: number) => r.tiles[y * r.cols + c];
  expect([10, 11, 12].every((y) => at(25, y) === T.grate)).toBe(true);

  // and a save in which that has already happened gets its blocks back
  const p = { ...newProgress({ room: 'markt', x: 100, y: 100 }), things: { kluft: { 15: [35 * TILE, 368, 0] }, see: { 3: [1, 2, 0] } } };
  expect(Object.keys(mend(p, world).things)).toEqual(['see']);
});

it('whoever dashes past the last door of the water trial without a crate can open it from inside', () => {
  const p = newProgress({ room: 'becken', x: 36 * TILE, y: 12 * TILE - HALF });
  p.abilities = ['stomp', 'jet', 'ram'];
  const s = new Sim(world, p), door = s.of('door').find((o) => o.props.needs === 'l,r')!;
  Object.assign(s.player, { x: 41 * TILE, y: 12 * TILE - HALF });
  s.markDone('l'); // the light shines on its lens
  run(s, {}, 40);
  expect(s.isDoorClosed(door)).toBe(true);
  run(s, { form: 'ice' }, 1); run(s, { x: 1 }, 40);
  expect(s.isDoorClosed(door)).toBe(false);
  run(s, { x: -1 }, 60);
  expect(s.player.x).toBeLessThan(39 * TILE);
});

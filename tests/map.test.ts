import { expect, it } from 'vitest';
import { chart, isRock } from '../src/core/map';
import { deserialize, newProgress, serialize } from '../src/core/progress';
import { Sim } from '../src/core/sim';
import { T } from '../src/core/room';
import { CHAPTERS } from '../src/data/chapters';
import { TEXT } from '../src/data/text';
import { bareWorld } from './helpers';

const world = bareWorld(), at = { room: 'mole', x: 100, y: 300 };

it('knows only rooms Nim has been to, and remembers them', () => {
  const s = new Sim(world, newProgress(at));
  expect(s.progress.seen).toEqual(['mole']);
  s.enter(world.get('hafen'));
  s.enter(world.get('mole'));
  expect(deserialize(serialize(s.progress))!.seen).toEqual(['mole', 'hafen']);
});

it('older saves know the rooms where something was done, and all of a finished chapter', () => {
  const p = deserialize(JSON.stringify({ v: 5, done: ['hafen:3', 'sea:tide'], coins: 0, cards: [], equipped: [], bought: {}, finished: ['ring'], things: { wrack: {} }, checkpoint: at }))!;
  expect(p.seen).toEqual([...CHAPTERS[0].rooms, 'mole', 'hafen', 'wrack']);
});

it('ways on lead only out of known rooms, and are gone when everything is known', () => {
  const sea = CHAPTERS[1], some = chart(world, sea, { seen: ['mole'], done: new Set() });
  expect(some.rooms.map((r) => r.id)).toEqual(['mole']);
  expect(some.ways.map((w) => w.dir).sort()).toEqual(['left', 'right', 'up']);
  for (const c of CHAPTERS) expect(chart(world, c, { seen: c.rooms, done: new Set() }).ways).toEqual([]);
});

it('does not give away hidden chambers, and shows a way through stones once they are broken', () => {
  for (const r of world.rooms.values()) r.tiles.forEach((t, i) => { if (t === T.veil) expect(isRock(r, i % r.cols, Math.floor(i / r.cols))).toBe(true); });
  const down = (done: string[]) => chart(world, CHAPTERS[0], { seen: ['markt'], done: new Set(done) }).ways.filter((w) => w.dir === 'down').length;
  const r = world.get('markt'), floor = r.tiles.flatMap((t, i) => (t === T.cracked ? [`markt:b${i}`] : []));
  expect(floor).toHaveLength(4);
  expect([down([]), down(floor.slice(0, 2)), down(floor)]).toEqual([0, 0, 1]);
});

it('every room has a name in both languages', () => {
  for (const t of [TEXT.de, TEXT.en]) expect(Object.keys(t.rooms).sort()).toEqual(CHAPTERS.flatMap((c) => c.rooms).sort());
});

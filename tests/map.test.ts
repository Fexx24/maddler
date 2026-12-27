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
  const sea = CHAPTERS[1], some = chart(world, sea, ['mole']);
  expect(some.rooms.map((r) => r.id)).toEqual(['mole']);
  expect(some.ways.map((w) => w.dir).sort()).toEqual(['left', 'right', 'up']);
  for (const c of CHAPTERS) expect(chart(world, c, c.rooms).ways).toEqual([]);
});

it('does not give away hidden chambers or floors that can break', () => {
  for (const r of world.rooms.values()) r.tiles.forEach((t, i) => { if (t === T.veil || t === T.cracked) expect(isRock(r, i % r.cols, Math.floor(i / r.cols))).toBe(true); });
  expect(chart(world, CHAPTERS[0], ['markt']).ways.map((w) => w.dir)).not.toContain('down');
});

it('every room has a name in both languages', () => {
  for (const t of [TEXT.de, TEXT.en]) expect(Object.keys(t.rooms).sort()).toEqual(CHAPTERS.flatMap((c) => c.rooms).sort());
});

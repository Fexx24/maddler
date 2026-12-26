import { readFileSync, statSync } from 'node:fs';
import { lines } from '../src/data/lines';
import { chapterState, replay, tally } from '../src/core/chapters';
import { CHAPTERS } from '../src/data/chapters';
import { expect, it } from 'vitest';
import { buy, deserialize, gainCard, newProgress, serialize, slots, stats, toggleCard } from '../src/core/progress';
import { SHOP } from '../src/data/shop';
import { TEXT } from '../src/data/text';
import { loadWorld } from '../src/rooms';

const fresh = () => newProgress({ room: 'quelle', x: 0, y: 0 });
const item = (id: string) => SHOP.find((i) => i.id === id)!;

it('shop: takes coins, applies upgrades, sells out', () => {
  const p = fresh();
  expect(buy(p, item('magnet'))).toBe(false);
  p.coins = 100;
  expect(buy(p, item('magnet'))).toBe(true);
  expect(buy(p, item('magnet'))).toBe(false);
  expect(p.cards).toEqual(['magnet']);
  expect(p.coins).toBe(92);
});

it('cards: limited by slots, only work while equipped', () => {
  const p = fresh();
  for (const c of ['spring', 'fog', 'glide'] as const) gainCard(p, c);
  expect(p.equipped).toEqual(['spring', 'fog']);
  expect(toggleCard(p, 'glide')).toBe(false);
  expect(stats(p).waterJump).toBeGreaterThan(1);
  toggleCard(p, 'spring');
  expect(stats(p).waterJump).toBe(1);
  p.coins = 18;
  buy(p, item('slot'));
  expect(slots(p)).toBe(3);
});

it('saves survive a round trip, broken ones are ignored', () => {
  const p = { ...fresh(), done: new Set(['a:1']), coins: 7 };
  expect(deserialize(serialize(p))).toEqual(p);
  for (const bad of [null, '', '{', '{"v":9}']) expect(deserialize(bad)).toBeUndefined();
});

it('old saves: bought sparks are paid back, the one from the chest becomes a card slot', () => {
  const save = (more: object) => deserialize(JSON.stringify({ v: 2, done: ['tiefe:12'], coins: 3, cards: ['fog'], equipped: ['fog'], bought: {}, abilities: [], checkpoint: { room: 'markt', x: 0, y: 0 }, ...more }))!;
  const now = (p: ReturnType<typeof save>) => [slots(p), p.coins, p.cards, p.equipped];
  expect(now(save({ v: 1, cards: ['fog', 'deep'], equipped: ['deep'], bought: { energy: 2 } }))).toEqual([3, 40, ['fog'], []]);
  expect(now(save({ sparks: 1, bought: { energy: 1, slot: 1 } }))).toEqual([4, 15, ['fog'], ['fog']]);
  expect(now(save({}))).toEqual([2, 3, ['fog'], ['fog']]);
  // and only once
  const again = deserialize(serialize(save({ sparks: 1, bought: { energy: 1 } })))!;
  expect(now(again)).toEqual([3, 15, ['fog'], ['fog']]);
});

it('one chest holds a card slot', () => {
  const inChests = [...loadWorld().rooms.values()].flatMap((r) => r.objects).filter((o) => o.props.slot);
  expect(inChests).toHaveLength(1);
});

it('every text exists in every language and every room refers to known texts', () => {
  const shape = (o: unknown): unknown => (typeof o === 'string' ? '' : Array.isArray(o) ? o.length : Object.fromEntries(Object.entries(o as object).map(([k, v]) => [k, shape(v)])));
  expect(shape(TEXT.en)).toEqual(shape(TEXT.de));
  for (const r of loadWorld().rooms.values())
    for (const o of r.objects) {
      if (o.type === 'tablet') expect(TEXT.de.tablets, r.id).toHaveProperty(String(o.props.key));
      if (o.type === 'voice') expect(TEXT.de.voices, r.id).toHaveProperty(String(o.props.key));
      if (o.type === 'chest' && o.props.card) expect(TEXT.de.cards, r.id).toHaveProperty(String(o.props.card));
    }
});

it('chapters: every room belongs to exactly one, later ones wait for the one before', () => {
  const world = loadWorld();
  expect(CHAPTERS.flatMap((c) => c.rooms).sort()).toEqual([...world.rooms.keys()].sort());
  for (const c of CHAPTERS.filter((q) => q.rooms.length)) expect(c.rooms.filter((r) => world.get(r).objects.some((o) => o.type === 'start')), c.id).toHaveLength(1);
  const p = fresh();
  expect([0, 1, 2].map((i) => chapterState(p, i))).toEqual(['open', 'locked', 'locked']);
  p.done = new Set(['tor:boss']); // also how older saves look
  expect([0, 1, 2].map((i) => chapterState(p, i))).toEqual(['finished', 'open', 'locked']);
});

it('replaying a chapter resets riddles and story but nothing can be collected twice', () => {
  const world = loadWorld(), room = world.get('frost'), key = (type: string) => `frost:${room.objects.find((o) => o.type === type)!.id}`;
  const p = { ...fresh(), coins: 9, cards: ['fog' as const], done: new Set(['tor:boss', 'schmiede:turbine', 'frost:b273', key('coin'), key('chest'), key('voice')]) };
  const before = tally(p, world, CHAPTERS[0]);
  replay(p, world, CHAPTERS[0], { room: 'quelle', x: 0, y: 0 });
  expect([...p.done].sort()).toEqual([key('coin'), key('chest')].sort());
  expect(tally(p, world, CHAPTERS[0])).toEqual(before);
  expect([p.coins, p.cards, chapterState(p, 0)]).toEqual([9, ['fog'], 'finished']);
});

it('replaying a later chapter also resets the switches that belong to all its rooms, and only those', () => {
  const world = loadWorld(), sea = CHAPTERS.find((c) => c.id === 'sea')!, coin = `hafen:${world.get('hafen').objects.find((o) => o.type === 'coin')!.id}`;
  const p = { ...fresh(), finished: ['ring', 'sea'], phase: 1, done: new Set(['tor:boss', 'sea:tide', 'sea:end', 'mole:x', coin, 'glacier:sun']) };
  replay(p, world, sea, { room: 'strand', x: 0, y: 0 });
  expect([...p.done].sort()).toEqual(['tor:boss', coin, 'glacier:sun'].sort());
  expect(p.phase).toBe(1);
  expect(chapterState(p, 1)).toBe('finished');
});

it('Maddler has a recording for everything he says, and it says what is written', () => {
  const folder = new URL('../public/voice/', import.meta.url), recorded = JSON.parse(readFileSync(new URL('lines.json', folder), 'utf8'));
  for (const lang of ['de', 'en'] as const) {
    expect(recorded[lang], `run tools/voice.py for ${lang}`).toEqual(lines(lang));
    for (const name of Object.keys(lines(lang))) expect(statSync(new URL(`${lang}/${name}.mp3`, folder)).size, name).toBeGreaterThan(5000);
  }
});

import { readFileSync, statSync } from 'node:fs';
import { lines } from '../src/data/lines';
import { chapterState, replay, tally } from '../src/core/chapters';
import { CHAPTERS } from '../src/data/chapters';
import { expect, it } from 'vitest';
import { buy, deserialize, gainCard, moreToCome, newProgress, priceOf, serialize, slots, stats, toggleCard } from '../src/core/progress';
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

it('replaying a chapter resets riddles and story, coins lie there again, chests stay empty', () => {
  const world = loadWorld(), room = world.get('frost'), key = (type: string) => `frost:${room.objects.find((o) => o.type === type)!.id}`;
  const p = { ...fresh(), coins: 9, cards: ['fog' as const], done: new Set(['tor:boss', 'schmiede:turbine', 'frost:b273', key('coin'), key('chest'), key('voice')]) };
  replay(p, world, CHAPTERS[0], { room: 'quelle', x: 0, y: 0 });
  expect([...p.done]).toEqual([key('chest')]);
  expect([tally(p, world, CHAPTERS[0]).coins.have, tally(p, world, CHAPTERS[0]).chests.have]).toEqual([0, 1]);
  expect([p.coins, p.cards, chapterState(p, 0)]).toEqual([9, ['fog'], 'finished']);
});

it('replaying a later chapter also resets the switches that belong to all its rooms, and only those', () => {
  const world = loadWorld(), sea = CHAPTERS.find((c) => c.id === 'sea')!, coin = `hafen:${world.get('hafen').objects.find((o) => o.type === 'coin')!.id}`;
  const p = { ...fresh(), finished: ['ring', 'sea'], phase: 1, done: new Set(['tor:boss', 'sea:tide', 'sea:end', 'mole:x', coin, 'glacier:sun']) };
  replay(p, world, sea, { room: 'strand', x: 0, y: 0 });
  expect([...p.done].sort()).toEqual(['tor:boss', 'glacier:sun'].sort());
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

it('the collector brings something new after every chapter and never runs out before the end', () => {
  const p = fresh(), world = loadWorld(), before = new Set<string>();
  for (const [i, c] of CHAPTERS.entries()) {
    const wares = SHOP.filter((w) => priceOf(p, w) !== undefined);
    expect(wares.some((w) => !before.has(`${w.id}${p.bought[w.id] ?? 0}`)), c.id).toBe(true);
    wares.forEach((w) => before.add(`${w.id}${p.bought[w.id] ?? 0}`));
    // all coins of this chapter, spent on the cheapest things first: something is always left
    for (const o of c.rooms.flatMap((r) => world.get(r).objects)) p.coins += o.type === 'coin' ? 1 : o.type === 'chest' ? Number(o.props.coins ?? 0) : 0;
    for (;;) {
      const next = SHOP.filter((w) => priceOf(p, w) !== undefined).sort((a, b) => priceOf(p, a)! - priceOf(p, b)!)[0];
      // only the coins of the last chapter pay for the rest
      if (i < CHAPTERS.length - 1) expect(next, `sold out in ${c.id}`).toBeDefined();
      if (!next || !buy(p, next)) break;
    }
    expect(moreToCome(p, SHOP)).toBe(i < CHAPTERS.length - 1);
    p.finished = [...p.finished, c.id];
  }
});

it('a look bought is worn at once, survives saving, and an unknown one falls back', () => {
  const p = fresh();
  p.coins = 50;
  expect(buy(p, item('stars'))).toBe(false); // she does not have it yet
  expect(buy(p, item('honey'))).toBe(true);
  expect([p.skins, p.skin]).toEqual([['honey'], 'honey']);
  const again = deserialize(serialize(p))!;
  expect([again.skins, again.skin]).toEqual([['honey'], 'honey']);
  expect(deserialize(serialize({ ...p, skin: 'nope' as never }))!.skin).toBe('dew');
  // whoever finished the story before gets Maddler's present as well
  expect(deserialize(JSON.stringify({ v: 3, done: [], finished: ['question'], phase: 2, checkpoint: { room: 'quelle', x: 0, y: 0 } }))).toMatchObject({ skins: ['smoke'], skin: 'dew', phase: 3 });
});

it('all coins of the game pay for everything the collector sells', () => {
  const p = fresh();
  for (const r of loadWorld().rooms.values()) for (const o of r.objects) p.coins += o.type === 'coin' ? 1 : o.type === 'chest' ? Number(o.props.coins ?? 0) : 0;
  p.finished = CHAPTERS.map((c) => c.id);
  for (const w of SHOP) while (priceOf(p, w) !== undefined) expect(buy(p, w), w.id).toBe(true);
  expect(p.coins).toBeGreaterThanOrEqual(10); // one or two may stay hidden
  expect([p.skins.length, p.bought.slot]).toEqual([8, 3]);
});

it('whoever bought at the former prices gets the difference back, once', () => {
  const raw = JSON.stringify({ ...JSON.parse(serialize(fresh())), v: 4, coins: 5, bought: { slot: 2, magnet: 1, stars: 1 } }), p = deserialize(raw)!;
  expect(p.coins).toBe(5 + (40 - 28) + (55 - 28));
  expect(deserialize(serialize(p))!.coins).toBe(p.coins);
});

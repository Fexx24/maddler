import { expect, it } from 'vitest';
import { buy, deserialize, gainCard, maxSparks, newProgress, serialize, slots, stats, toggleCard } from '../src/core/progress';
import { TUNING } from '../src/core/tuning';
import { SHOP } from '../src/data/shop';
import { TEXT } from '../src/data/text';
import { loadWorld } from '../src/rooms';

const fresh = () => newProgress({ room: 'quelle', x: 0, y: 0 });
const item = (id: string) => SHOP.find((i) => i.id === id)!;

it('shop: takes coins, applies upgrades, sells out', () => {
  const p = fresh();
  expect(buy(p, item('energy'))).toBe(false);
  p.coins = 100;
  expect(buy(p, item('energy'))).toBe(true);
  expect(buy(p, item('energy'))).toBe(false);
  expect(maxSparks(p)).toBe(4);
  expect(p.coins).toBe(88);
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

it('sparks: the whole game offers exactly as many as the menu shows', () => {
  const inChests = [...loadWorld().rooms.values()].flatMap((r) => r.objects).filter((o) => o.props.spark).length;
  expect(TUNING.baseEnergy + inChests + item('energy').prices.length).toBe(TUNING.mostSparks);
});

it('old saves keep their sparks and get coins back for what no longer exists', () => {
  const old = { v: 1, done: [], coins: 3, cards: ['fog', 'deep'], equipped: ['deep'], bought: { energy: 2 }, abilities: [], checkpoint: { room: 'markt', x: 0, y: 0 } };
  const p = deserialize(JSON.stringify(old))!;
  expect([maxSparks(p), p.coins, p.cards, p.equipped]).toEqual([5, 28, ['fog'], []]);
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

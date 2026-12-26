import { expect, it } from 'vitest';
import { newProgress, type Progress } from '../src/core/progress';
import { Vault, type Account, type Shelf, type Slot } from '../src/core/vault';

const progress = (n: number, finished: string[] = []): Progress => ({ ...newProgress({ room: 'quelle', x: 0, y: 0 }), coins: n, finished, done: new Set(Array.from({ length: n }, (_, i) => `quelle:${i}`)) });
const device = (works = true) => { const m = new Map<Slot, string>(); return { m, read: (s: Slot) => m.get(s) ?? null, write: (s: Slot, raw: string) => { if (works) m.set(s, raw); return works; }, works: () => works } satisfies Shelf & { m: unknown }; };
const cloud = () => {
  const m = new Map<Slot, string>(), c = { m, down: false, writes: 0, read: async (s: Slot) => { if (c.down) throw new Error('down'); return m.get(s); }, write: async (s: Slot, raw: string) => { if (c.down) throw new Error('down'); c.writes++; m.set(s, raw); } } satisfies Account & Record<string, unknown>;
  return c;
};
let clock = 1000;
const now = () => (clock += 10), idle = () => false, busy = () => true, settle = () => new Promise((r) => setTimeout(r, 5));

it('a device that has lost everything gets it back from the account', async () => {
  const c = cloud(), a = new Vault(device(), now);
  await a.connect(c, idle);
  a.save(progress(30, ['ring']), true);
  await settle();
  const b = new Vault(device(), now);
  expect(b.load()).toBeUndefined();
  const { take } = await b.connect(c, idle);
  expect([take?.coins, take?.finished, b.place]).toEqual([30, ['ring'], 'account']);
});

it('a save from before the account was used is brought there', async () => {
  const d = device(), c = cloud();
  d.m.set('save', JSON.stringify({ ...JSON.parse(JSON.stringify({ v: 4, ...progress(12) })), done: ['quelle:1'] }));
  const v = new Vault(d, now);
  expect(v.load()?.coins).toBe(12);
  expect(await v.connect(c, idle)).toEqual({});
  await settle();
  expect(JSON.parse(c.m.get('save')!).coins).toBe(12);
});

it('a page left open elsewhere never replaces what was played since', () => {
  const d = device(), old = new Vault(d, now), other = new Vault(d, now);
  old.save(progress(5));
  other.load();
  other.save(progress(40));
  old.save(progress(6), true); // goes to the background
  expect(JSON.parse(d.m.get('save')!).coins).toBe(40);
  expect(old.newer()?.coins).toBe(40);
  // and if somebody does play there, the other one is kept
  other.save(progress(50));
  old.save(progress(41));
  expect([JSON.parse(d.m.get('save')!).coins, old.earlier()?.coins]).toEqual([41, 50]);
});

it('beginning anew before the account has answered loses nothing', async () => {
  const c = cloud(), a = new Vault(device(), now);
  await a.connect(c, idle);
  a.save(progress(80, ['ring', 'sea']), true);
  await settle();
  c.down = true;
  const b = new Vault(device(), now);
  await expect(b.connect(c, idle)).rejects.toThrow();
  b.save(progress(1), true);
  await settle();
  expect(JSON.parse(c.m.get('save')!).coins).toBe(80);
  c.down = false;
  expect(await b.connect(c, busy)).toEqual({ found: true });
  await settle();
  b.save(progress(2), true);
  await settle();
  expect([b.earlier()?.coins, JSON.parse(c.m.get('save')!).coins]).toEqual([80, 2]);
  // asked again, it does not find its own save
  expect(await b.connect(c, busy)).toEqual({});
  // a short second start does not push out the long one
  b.setAside(progress(2));
  expect(b.earlier()?.coins).toBe(80);
});

it('played on with an old save, the newer one from the account is set aside', async () => {
  const c = cloud(), d = device(), a = new Vault(d, now);
  a.save(progress(3));
  const b = new Vault(device(), now);
  await b.connect(c, idle);
  b.save(progress(60), true);
  await settle();
  a.save(progress(4));
  expect(await a.connect(c, idle)).toEqual({ found: true });
  expect(a.earlier()?.coins).toBe(60);
});

it('says so when nothing can be kept', async () => {
  const v = new Vault(device(false), now), c = cloud();
  expect(v.place).toBe('nowhere');
  await v.connect(c, idle);
  expect(v.place).toBe('account');
  expect(new Vault(device(), now).place).toBe('device');
});

it('what is saved while a write is under way follows at once', async () => {
  const c = cloud(), v = new Vault(device(), now), write = c.write;
  await v.connect(c, idle);
  c.write = async (s, raw) => { await settle(); await write(s, raw); };
  v.save(progress(1), true);
  v.save(progress(2), true); // the page closes
  for (let i = 0; i < 4; i++) await settle();
  expect(JSON.parse(c.m.get('save')!).coins).toBe(2);
});

it('a lost connection is noticed and nothing is written twice', async () => {
  const c = cloud(), v = new Vault(device(), now);
  await v.connect(c, idle);
  v.save(progress(1), true); v.save(progress(1), true);
  await settle();
  expect(c.writes).toBe(1);
  c.down = true;
  v.save(progress(2), true);
  await settle();
  expect(v.place).toBe('device');
  c.down = false;
  expect(await v.connect(c, busy)).toEqual({});
  await settle();
  expect(JSON.parse(c.m.get('save')!).coins).toBe(2);
});

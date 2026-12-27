import { CARDS, type CardId, type Stats } from '../data/cards';
import { CHAPTERS } from '../data/chapters';
import { FORMER_PRICES, SHOP, type ShopItem } from '../data/shop';
import { SKINS, type SkinId } from '../data/skins';
import { TUNING } from './tuning';

export interface Checkpoint { room: string; x: number; y: number }

/** Everything that is saved. Sets are replaced, never mutated, so snapshots stay cheap. */
export interface Progress {
  /** Permanent world changes: opened switches, broken floors, collected objects, heard voices. */
  done: ReadonlySet<string>;
  coins: number;
  /** Card slots found in chests. Permanent, like those from the shop. */
  slots: number;
  cards: CardId[];
  equipped: CardId[];
  bought: Record<string, number>;
  /** What Nim can wear besides his own look, and what he wears now. */
  skins: SkinId[];
  skin: SkinId;
  abilities: string[];
  /** Rooms Nim has been to. The map shows only these. */
  seen: readonly string[];
  /** Chapters finished at least once, also while they are played again. */
  finished: string[];
  /** How far the last fight has come. */
  phase: number;
  /** How often it was lost. Maddler then asks something else. */
  tries: number;
  /** Where Nim was when he left a chapter for another one, by chapter. */
  places: Record<string, Checkpoint>;
  /** Where crates, blocks and the like were left: room -> object -> x, y, state. Only those that are not at their first place. */
  things: Readonly<Record<string, Readonly<Record<string, readonly number[]>>>>;
  checkpoint: Checkpoint;
  /** The last well, while the checkpoint is a place where something was solved. */
  well?: Checkpoint;
}

export const newProgress = (checkpoint: Checkpoint): Progress => ({
  done: new Set(), coins: 0, slots: 0, cards: [], equipped: [], bought: {}, skins: [], skin: 'dew', abilities: [], seen: [], finished: [], phase: 0, tries: 0, places: {}, things: {}, checkpoint,
});

export const slots = (p: Progress) => TUNING.baseSlots + p.slots + (p.bought.slot ?? 0);

export function stats(p: Progress): Stats {
  const s: Stats = { waterJump: 1, iceSpeed: 1, steamTime: 1, magnet: 0, swim: 1, jet: 1, guard: 0, grip: 1, ram: 1, iceJump: 1, steamSpeed: 1, hover: 1, feather: 0, luck: 0, scent: 0, clock: 1, rest: 1, heart: 0 };
  for (const id of p.equipped)
    for (const [k, v] of Object.entries(CARDS[id].effect)) s[k as keyof Stats] += v as number;
  return s;
}

export function gainCard(p: Progress, id: CardId) {
  if (p.cards.includes(id)) return;
  p.cards = [...p.cards, id];
  if (p.equipped.length < slots(p)) p.equipped = [...p.equipped, id];
}

export function toggleCard(p: Progress, id: CardId): boolean {
  if (p.equipped.includes(id)) p.equipped = p.equipped.filter((c) => c !== id);
  else if (p.cards.includes(id) && p.equipped.length < slots(p)) p.equipped = [...p.equipped, id];
  else return false;
  return true;
}

const chaptersDone = (p: Progress) => CHAPTERS.filter((c) => p.finished.includes(c.id) || p.done.has(c.goal)).length;
/** The next piece of this kind that is not sold yet, also if she does not have it with her so far. */
const nextOf = (p: Progress, item: ShopItem) => item.stock[p.bought[item.id] ?? 0];
export function priceOf(p: Progress, item: ShopItem): number | undefined {
  const next = nextOf(p, item);
  return next && next.after <= chaptersDone(p) ? next.price : undefined;
}
/** Will she bring more after another chapter? */
export const moreToCome = (p: Progress, wares: ShopItem[]) => wares.some((i) => (nextOf(p, i)?.after ?? 0) > chaptersDone(p));

export function gainSkin(p: Progress, id: SkinId) {
  if (p.skins.includes(id)) return;
  p.skins = [...p.skins, id];
  p.skin = id;
}

export function buy(p: Progress, item: ShopItem): boolean {
  const price = priceOf(p, item);
  if (price === undefined || p.coins < price) return false;
  p.coins -= price;
  p.bought = { ...p.bought, [item.id]: (p.bought[item.id] ?? 0) + 1 };
  if (item.kind === 'card') gainCard(p, item.card);
  if (item.kind === 'skin') gainSkin(p, item.skin);
  return true;
}

/** Saves from before there was a map: where something was done, moved or finished, Nim must have been. */
function visited(d: { done: string[]; finished?: unknown; things?: object; places?: Record<string, Checkpoint>; checkpoint: Checkpoint; well?: Checkpoint }): string[] {
  const was = new Set([...d.done.map((k) => String(k).split(':')[0]), ...Object.keys(d.things ?? {}), ...Object.values(d.places ?? {}).map((c) => c.room), d.checkpoint.room, d.well?.room]);
  return CHAPTERS.flatMap((c) => (Array.isArray(d.finished) && d.finished.includes(c.id)) || d.done.includes(c.goal) ? c.rooms : c.rooms.filter((r) => was.has(r)));
}

export const serialize = (p: Progress) => JSON.stringify({ v: 5, ...p, done: [...p.done] });

export function deserialize(raw: string | null): Progress | undefined {
  if (!raw) return undefined;
  try {
    const d = JSON.parse(raw);
    if (![1, 2, 3, 4, 5].includes(d.v) || !Array.isArray(d.done) || !d.checkpoint?.room) return undefined;
    const bought: Record<string, number> = { ...d.bought };
    let coins = Number(d.coins) || 0, slots = Number(d.slots) || 0;
    if (d.v < 3) {
      // Changing form used to cost sparks. The chest that held one (first as a card) now holds a slot, bought ones are paid back.
      if (Number(d.sparks) > 0 || (Array.isArray(d.cards) && d.cards.includes('deep'))) slots = 1;
      coins += [0, 12, 37][Math.min(2, Number(bought.energy) || 0)];
      delete bought.energy;
    }
    if (d.v < 5) for (const i of SHOP) FORMER_PRICES[i.id]?.slice(0, Number(bought[i.id]) || 0).forEach((price, n) => { coins += price - i.stock[n].price; });
    // The fight had three phases, its storm is two now.
    const phase = Number(d.phase) || 0, skins = (Array.isArray(d.skins) ? d.skins : []).filter((s: string) => s in SKINS) as SkinId[];
    if (Array.isArray(d.finished) && d.finished.includes('question') && !skins.includes('smoke')) skins.push('smoke');
    const known = (list: unknown): CardId[] => (Array.isArray(list) ? list.filter((c) => c in CARDS) : []);
    return {
      done: new Set(d.done), coins, slots, cards: known(d.cards), equipped: known(d.equipped),
      bought, skins, skin: skins.includes(d.skin) ? d.skin : 'dew', abilities: d.abilities ?? [], seen: Array.isArray(d.seen) ? d.seen : visited(d), finished: Array.isArray(d.finished) ? d.finished : [], phase: d.v < 4 && phase === 2 ? 3 : Math.min(3, phase), tries: Number(d.tries) || 0, places: { ...d.places }, things: { ...d.things }, checkpoint: d.checkpoint, well: d.well?.room ? d.well : undefined,
    };
  } catch {
    return undefined;
  }
}

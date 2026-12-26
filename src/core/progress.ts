import { CARDS, type CardId, type Stats } from '../data/cards';
import type { ShopItem } from '../data/shop';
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
  abilities: string[];
  /** Chapters finished at least once, also while they are played again. */
  finished: string[];
  /** How far the last fight has come. */
  phase: number;
  /** Where Nim was when he left a chapter for another one, by chapter. */
  places: Record<string, Checkpoint>;
  /** Where crates, blocks and the like were left: room -> object -> x, y, state. Only those that are not at their first place. */
  things: Readonly<Record<string, Readonly<Record<string, readonly number[]>>>>;
  checkpoint: Checkpoint;
  /** The last well, while the checkpoint is a place where something was solved. */
  well?: Checkpoint;
}

export const newProgress = (checkpoint: Checkpoint): Progress => ({
  done: new Set(), coins: 0, slots: 0, cards: [], equipped: [], bought: {}, abilities: [], finished: [], phase: 0, places: {}, things: {}, checkpoint,
});

export const slots = (p: Progress) => TUNING.baseSlots + p.slots + (p.bought.slot ?? 0);

export function stats(p: Progress): Stats {
  const s: Stats = { waterJump: 1, iceSpeed: 1, steamTime: 1, magnet: 0, swim: 1, jet: 1, guard: 0, grip: 1, ram: 1, iceJump: 1, steamSpeed: 1, hover: 1, feather: 0 };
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

export const priceOf = (p: Progress, item: ShopItem): number | undefined => item.prices[p.bought[item.id] ?? 0];

export function buy(p: Progress, item: ShopItem): boolean {
  const price = priceOf(p, item);
  if (price === undefined || p.coins < price) return false;
  p.coins -= price;
  p.bought = { ...p.bought, [item.id]: (p.bought[item.id] ?? 0) + 1 };
  if (item.kind === 'card') gainCard(p, item.card);
  return true;
}

export const serialize = (p: Progress) => JSON.stringify({ v: 3, ...p, done: [...p.done] });

export function deserialize(raw: string | null): Progress | undefined {
  if (!raw) return undefined;
  try {
    const d = JSON.parse(raw);
    if (![1, 2, 3].includes(d.v) || !Array.isArray(d.done) || !d.checkpoint?.room) return undefined;
    const bought: Record<string, number> = { ...d.bought };
    let coins = Number(d.coins) || 0, slots = Number(d.slots) || 0;
    if (d.v < 3) {
      // Changing form used to cost sparks. The chest that held one (first as a card) now holds a slot, bought ones are paid back.
      if (Number(d.sparks) > 0 || (Array.isArray(d.cards) && d.cards.includes('deep'))) slots = 1;
      coins += [0, 12, 37][Math.min(2, Number(bought.energy) || 0)];
      delete bought.energy;
    }
    const known = (list: unknown): CardId[] => (Array.isArray(list) ? list.filter((c) => c in CARDS) : []);
    return {
      done: new Set(d.done), coins, slots, cards: known(d.cards), equipped: known(d.equipped),
      bought, abilities: d.abilities ?? [], finished: Array.isArray(d.finished) ? d.finished : [], phase: Number(d.phase) || 0, places: { ...d.places }, things: { ...d.things }, checkpoint: d.checkpoint, well: d.well?.room ? d.well : undefined,
    };
  } catch {
    return undefined;
  }
}

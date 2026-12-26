import { CARDS, type CardId, type Stats } from '../data/cards';
import type { ShopItem } from '../data/shop';
import { TUNING } from './tuning';

export interface Checkpoint { room: string; x: number; y: number }

/** Everything that is saved. Sets are replaced, never mutated, so snapshots stay cheap. */
export interface Progress {
  /** Permanent world changes: opened switches, broken floors, collected objects, heard voices. */
  done: ReadonlySet<string>;
  coins: number;
  /** Sparks found in chests. Permanent, like the one from the shop. */
  sparks: number;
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
  done: new Set(), coins: 0, sparks: 0, cards: [], equipped: [], bought: {}, abilities: [], finished: [], phase: 0, places: {}, things: {}, checkpoint,
});

export const slots = (p: Progress) => TUNING.baseSlots + (p.bought.slot ?? 0);

/** How many changes of form Nim has between two wells. Only grows, needs no slot. */
export const maxSparks = (p: Progress) => TUNING.baseEnergy + p.sparks + (p.bought.energy ?? 0);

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

export const serialize = (p: Progress) => JSON.stringify({ v: 2, ...p, done: [...p.done] });

export function deserialize(raw: string | null): Progress | undefined {
  if (!raw) return undefined;
  try {
    const d = JSON.parse(raw);
    if ((d.v !== 1 && d.v !== 2) || !Array.isArray(d.done) || !d.checkpoint?.room) return undefined;
    const bought: Record<string, number> = { ...d.bought };
    let coins = Number(d.coins) || 0, sparks = Number(d.sparks) || 0;
    if (d.v === 1) {
      // Sparks used to come from a card and from two shop upgrades. Keep what was earned, refund what is gone.
      if (Array.isArray(d.cards) && d.cards.includes('deep')) sparks = 1;
      if (bought.energy > 1) { bought.energy = 1; coins += 25; }
    }
    const known = (list: unknown): CardId[] => (Array.isArray(list) ? list.filter((c) => c in CARDS) : []);
    return {
      done: new Set(d.done), coins, sparks, cards: known(d.cards), equipped: known(d.equipped),
      bought, abilities: d.abilities ?? [], finished: Array.isArray(d.finished) ? d.finished : [], phase: Number(d.phase) || 0, places: { ...d.places }, things: { ...d.things }, checkpoint: d.checkpoint, well: d.well?.room ? d.well : undefined,
    };
  } catch {
    return undefined;
  }
}

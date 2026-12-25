import { CARDS, type CardId, type Stats } from '../data/cards';
import type { ShopItem } from '../data/shop';
import { TUNING } from './tuning';

export interface Checkpoint { room: string; x: number; y: number }

/** Everything that is saved. Sets are replaced, never mutated, so snapshots stay cheap. */
export interface Progress {
  /** Permanent world changes: opened switches, broken floors, collected objects, heard voices. */
  done: ReadonlySet<string>;
  coins: number;
  cards: CardId[];
  equipped: CardId[];
  bought: Record<string, number>;
  abilities: string[];
  checkpoint: Checkpoint;
}

export const newProgress = (checkpoint: Checkpoint): Progress => ({
  done: new Set(), coins: 0, cards: [], equipped: [], bought: {}, abilities: [], checkpoint,
});

export const slots = (p: Progress) => TUNING.baseSlots + (p.bought.slot ?? 0);

export function stats(p: Progress): Stats {
  const s: Stats = { energy: TUNING.baseEnergy + (p.bought.energy ?? 0), waterJump: 1, iceSpeed: 1, steamTime: 1, magnet: 0 };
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

export const serialize = (p: Progress) => JSON.stringify({ v: 1, ...p, done: [...p.done] });

export function deserialize(raw: string | null): Progress | undefined {
  if (!raw) return undefined;
  try {
    const d = JSON.parse(raw);
    if (d.v !== 1 || !Array.isArray(d.done) || !d.checkpoint?.room) return undefined;
    const known = (list: unknown): CardId[] => (Array.isArray(list) ? list.filter((c) => c in CARDS) : []);
    return {
      done: new Set(d.done), coins: Number(d.coins) || 0, cards: known(d.cards), equipped: known(d.equipped),
      bought: d.bought ?? {}, abilities: d.abilities ?? [], checkpoint: d.checkpoint,
    };
  } catch {
    return undefined;
  }
}

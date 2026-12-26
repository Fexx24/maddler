import type { CardId } from './cards';
import type { SkinId } from './skins';

/** One entry of `stock` per piece: its price, and how many chapters must be finished before the collector has it. */
interface Ware { id: string; stock: { price: number; after: number }[] }
export type ShopItem = Ware & ({ kind: 'slot' } | { kind: 'card'; card: CardId } | { kind: 'skin'; skin: SkinId });

const card = (id: CardId, after: number, price: number): ShopItem => ({ id, kind: 'card', card: id, stock: [{ price, after }] });
const skin = (id: SkinId, after: number, price: number): ShopItem => ({ id, kind: 'skin', skin: id, stock: [{ price, after }] });

/**
 * After every chapter the collector brings something new. Up to the last chapter she always has more than Nim can pay
 * (the chapters hold 44, 68, 71, 53 and 139 coins), so there is a choice to make. But all coins of the game together pay
 * for everything she sells. The coins of a chapter lie there again when it is replayed.
 */
export const SHOP: ShopItem[] = [
  { id: 'slot', kind: 'slot', stock: [{ price: 18, after: 0 }, { price: 28, after: 1 }, { price: 34, after: 3 }] },
  card('magnet', 0, 8), card('luck', 0, 12), skin('honey', 0, 16),
  card('scent', 1, 17), skin('rose', 1, 18),
  card('hourglass', 2, 22), skin('ink', 2, 22), skin('moss', 2, 24),
  card('swift', 3, 20), skin('silver', 3, 24),
  card('heart', 4, 22), skin('ember', 4, 22), skin('aurora', 4, 24), skin('stars', 4, 28),
];

/** What she charged before she became cheaper. Older saves get the difference back. */
export const FORMER_PRICES: Record<string, number[]> = {
  slot: [18, 40, 60], luck: [14], honey: [20], scent: [22], rose: [28], hourglass: [26], ink: [30], moss: [34], swift: [30], silver: [38], heart: [35], ember: [42], aurora: [46], stars: [55],
};

import type { CardId } from './cards';
import type { SkinId } from './skins';

/** One entry of `stock` per piece: its price, and how many chapters must be finished before the collector has it. */
interface Ware { id: string; stock: { price: number; after: number }[] }
export type ShopItem = Ware & ({ kind: 'slot' } | { kind: 'card'; card: CardId } | { kind: 'skin'; skin: SkinId });

const card = (id: CardId, after: number, price: number): ShopItem => ({ id, kind: 'card', card: id, stock: [{ price, after }] });
const skin = (id: SkinId, after: number, price: number): ShopItem => ({ id, kind: 'skin', skin: id, stock: [{ price, after }] });

/**
 * After every chapter the collector brings something new. In each chapter her wares cost more than there are coins
 * (44, 68, 71, 53 and 79), so there is always a choice to make. The coins of a chapter lie there again when it is replayed.
 */
export const SHOP: ShopItem[] = [
  { id: 'slot', kind: 'slot', stock: [{ price: 18, after: 0 }, { price: 40, after: 1 }, { price: 60, after: 3 }] },
  card('magnet', 0, 8), card('luck', 0, 14), skin('honey', 0, 20),
  card('scent', 1, 22), skin('rose', 1, 28),
  card('hourglass', 2, 26), skin('ink', 2, 30), skin('moss', 2, 34),
  card('swift', 3, 30), skin('silver', 3, 38),
  card('heart', 4, 35), skin('ember', 4, 42), skin('aurora', 4, 46), skin('stars', 4, 55),
];

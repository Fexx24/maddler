import type { CardId } from './cards';

export type ShopItem =
  | { id: string; kind: 'energy' | 'slot'; prices: number[] }
  | { id: string; kind: 'card'; card: CardId; prices: number[] };

/** `prices` has one entry per purchase; once the list is used up the item is sold out. */
export const SHOP: ShopItem[] = [
  { id: 'energy', kind: 'energy', prices: [12] },
  { id: 'slot', kind: 'slot', prices: [18, 40, 70] },
  { id: 'magnet', kind: 'card', card: 'magnet', prices: [8] },
];

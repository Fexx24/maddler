/** Cards change how a form behaves, never how many sparks Nim has. `effect` is added to the player's stats while the card is equipped. */
export interface Stats {
  waterJump: number;
  iceSpeed: number;
  steamTime: number;
  magnet: number;
}

export interface Card {
  form: 'water' | 'ice' | 'steam' | 'any';
  effect: Partial<Stats>;
}

export const CARDS = {
  spring: { form: 'water', effect: { waterJump: 0.12 } },
  glide: { form: 'ice', effect: { iceSpeed: 0.25 } },
  fog: { form: 'steam', effect: { steamTime: 0.4 } },
  magnet: { form: 'any', effect: { magnet: 1 } },
} satisfies Record<string, Card>;

export type CardId = keyof typeof CARDS;

/** Cards are pure data. `effect` is added to the player's stats while the card is equipped. */
export interface Stats {
  energy: number;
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
  deep: { form: 'any', effect: { energy: 1 } },
  magnet: { form: 'any', effect: { magnet: 1 } },
} satisfies Record<string, Card>;

export type CardId = keyof typeof CARDS;

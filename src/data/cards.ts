/** Cards change how a form behaves, never how many sparks Nim has. `effect` is added to the player's stats while the card is equipped. */
export interface Stats {
  waterJump: number;
  iceSpeed: number;
  steamTime: number;
  magnet: number;
  swim: number;
  jet: number;
  guard: number;
  grip: number;
  ram: number;
  iceJump: number;
  steamSpeed: number;
  hover: number;
  feather: number;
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
  // chapter 2
  fin: { form: 'water', effect: { swim: 0.35 } },
  surge: { form: 'water', effect: { jet: 0.35 } },
  guard: { form: 'any', effect: { guard: 1 } },
  // chapter 3
  crampons: { form: 'ice', effect: { grip: 0.9 } },
  ram: { form: 'ice', effect: { ram: 0.5 } },
  leap: { form: 'ice', effect: { iceJump: 0.6 } },
  // chapter 4
  draft: { form: 'steam', effect: { steamSpeed: 0.35 } },
  breath: { form: 'steam', effect: { hover: 0.6 } },
  feather: { form: 'water', effect: { feather: 1 } },
} satisfies Record<string, Card>;

export type CardId = keyof typeof CARDS;

/** All gameplay numbers live here. Distances in px (1 tile = 32), time in seconds. */
export const TILE = 32;
export const STEP = 1 / 60;
export const HALF = 12; // half the player's hitbox, identical for every form

export const TUNING = {
  baseEnergy: 3,
  baseSlots: 2,
  /** Three to start with, one in the shop, one in a chest. */
  mostSparks: 5,
  coyote: 0.09,
  jumpBuffer: 0.12,
  steamTime: 2.2,
  magnetRadius: 96,
  brittleImpact: 440, // ice must hit this fast to break brittle floor (~2.2 tiles of fall)
  stompSpeed: 700,
  water: { speed: 170, accel: 1500, airAccel: 1000, gravity: 1100, jump: 430, maxFall: 620, wind: 0.8 },
  ice: { speed: 240, accel: 520, airAccel: 260, friction: 150, gravity: 1400, jump: 330, maxFall: 760, wind: 0.1 },
  steam: { speed: 115, accel: 500, rise: 95, wind: 1 },
  /** Abilities on the button of the current form. `rest` is the pause before the next one. */
  jet: { speed: 430, time: 0.28, rest: 0.35 },
  ram: { speed: 460, time: 0.25, rest: 0.45 },
  hover: { time: 1.2 },
  /** How fast Nim pushes a crate, how far it slides when kicked by a jet or ram. */
  push: { water: 80, ice: 125, kickJet: 320, kickRam: 420, friction: 520 },
  /** Dragging something along. In water, down held this long dives instead. */
  pull: { speed: 80, ice: 105, stone: 60, dive: 0.25 },
  slide: 230, // ice blocks glide at this speed until something stops them
  tide: 70, // px per second
  sponge: 150,
  meltTime: 1.6, // a melted block or burnt crate comes back after this
} as const;

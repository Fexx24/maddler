import type { Form, Player } from './sim';
import { HALF, STEP, TILE } from './tuning';

/**
 * The fight at the end. Maddler asks, attacks, and finally has only one question left.
 * ask: be in the right form when his wave arrives. heat: put out every flame as water. wind: stand firm as ice.
 * flood: rise above it as steam. answer: be all three forms, one after the other, as many rounds as he wants.
 */
export type Attack =
  | { kind: 'ask'; form: Form; time: number }
  | { kind: 'heat' | 'flood' }
  | { kind: 'wind'; dir: 1 | -1 }
  | { kind: 'answer'; time: number; rounds: number };

export const PHASES: Attack[][] = [
  [
    { kind: 'ask', form: 'ice', time: 5 }, { kind: 'ask', form: 'steam', time: 4.5 }, { kind: 'ask', form: 'water', time: 4.1 },
    { kind: 'ask', form: 'steam', time: 4 }, { kind: 'ask', form: 'ice', time: 3.6 }, { kind: 'ask', form: 'water', time: 3.6 },
  ],
  [{ kind: 'heat' }, { kind: 'wind', dir: 1 }, { kind: 'flood' }, { kind: 'heat' }, { kind: 'flood' }, { kind: 'wind', dir: -1 }, { kind: 'heat' }, { kind: 'flood' }],
  [{ kind: 'answer', time: 3.2, rounds: 1 }, { kind: 'answer', time: 4.2, rounds: 2 }, { kind: 'answer', time: 3.6, rounds: 2 }],
];

export const LIVES = 3;
const PAUSE = 1.1, CALM = 1.6; // after an attack; after a hit nothing hurts for this long
export const WARN = { heat: 1.3, wind: 1.4, flood: 1.5 };
const LAST = { heat: 7.5, wind: 4.4, flood: 6 };
export const WAVE = 460; // px per second
/** Shares of the room's width where flames rise. */
export const FLAMES = [0.12, 0.5, 0.88];
export const EDGE = 2.2 * TILE; // the smoke along the side walls
const FLOOD = { height: 4.6 * TILE, up: 90, stay: 0.5, down: 210 };

export interface Duel {
  phase: number; step: number; t: number; lives: number;
  /** Seconds during which nothing hurts. */
  calm: number;
  /** Nim was hit during this attack, so it does not count. */
  failed: boolean;
  /** ask and answer: the wave has passed or all forms were shown. */
  done: boolean;
  flames: readonly number[];
  shown: readonly Form[];
  /** How often all three were shown already. */
  round: number;
  shades: readonly { x: number; y: number }[];
}
/** next: a pause before the next attack begins. begin: the attack begins. */
export type DuelEvent = 'hurt' | 'lost' | 'strike' | 'phase' | 'over' | 'begin' | 'douse' | 'round' | 'next';

export const newDuel = (phase = 0, pause = 2.4): Duel => ({ phase, step: 0, t: -pause, lives: LIVES, calm: 0, failed: false, done: false, flames: [], shown: [], round: 0, shades: [] });
export const attackOf = (d: Duel): Attack => PHASES[d.phase][d.step];

export interface Arena { x: number; y: number; w: number; h: number }
export const flameAt = (a: Arena, i: number) => ({ x: a.x + a.w * FLAMES[i], y: a.y + a.h });
/** Radius of his wave, or undefined before it starts. */
export function waveOf(d: Duel) {
  const a = attackOf(d);
  return a?.kind === 'ask' && d.t > a.time ? (d.t - a.time) * WAVE : undefined;
}
/** Height of the black water in px. */
export function floodOf(d: Duel) {
  const t = d.t - WARN.flood;
  if (attackOf(d)?.kind !== 'flood' || t < 0) return 0;
  const full = FLOOD.height / FLOOD.up + FLOOD.stay;
  return Math.max(0, t < full ? Math.min(FLOOD.height, t * FLOOD.up) : FLOOD.height - (t - full) * FLOOD.down);
}
export function gustOf(d: Duel) {
  const a = attackOf(d);
  return a?.kind === 'wind' && d.t > WARN.wind && d.t < LAST.wind ? a.dir * 430 : 0;
}
/** Shadows leave him while he asks and drift after Nim. They hurt in every form. */
function moveShades(d: Duel, p: Player, arena: Arena) {
  const a = attackOf(d);
  if ((a.kind !== 'ask' && a.kind !== 'answer') || d.done || d.t > a.time) return void (d.shades = []);
  const n = a.kind === 'answer' ? 3 : d.step < 1 ? 1 : 2, speed = (a.kind === 'answer' ? 130 : 112 + d.step * 8) * STEP;
  for (let i = d.shades.length; i < n && d.t > 0.35 + i * 0.7; i++)
    d.shades = [...d.shades, { x: arena.x + arena.w * (n === 1 ? 0.5 : [0.28, 0.72, 0.5][i]), y: arena.y + 40 }];
  d.shades = d.shades.map((s) => {
    const dx = p.x - s.x, dy = p.y - s.y, far = Math.hypot(dx, dy) || 1;
    return { x: s.x + (dx / far) * speed, y: s.y + (dy / far) * speed };
  });
}

/** One step of the fight. Changes `d`, returns what happened. */
export function stepDuel(d: Duel, p: Player, arena: Arena): DuelEvent[] {
  const out: DuelEvent[] = [], a = attackOf(d), before = d.t;
  d.t += STEP;
  d.calm = Math.max(0, d.calm - STEP);
  if (before < 0) {
    if (d.t >= 0) out.push('begin');
    return out;
  }
  const cx = arena.x + arena.w / 2, cy = arena.y + arena.h * 0.42, floor = arena.y + arena.h;
  const hurt = () => {
    if (d.calm > 0) return;
    d.lives--;
    d.calm = CALM;
    d.failed = true;
    out.push(d.lives > 0 ? 'hurt' : 'lost');
  };
  moveShades(d, p, arena);
  for (const s of d.shades) if (Math.hypot(s.x - p.x, s.y - p.y) < 13 + HALF - 3) hurt();

  let over = false;
  if (a.kind === 'ask') {
    const r = waveOf(d);
    if (r !== undefined && !d.done && r >= Math.hypot(p.x - cx, p.y - cy)) {
      d.done = true;
      if (p.form !== a.form) { d.calm = 0; hurt(); }
    }
    over = d.t > a.time + 1.4;
  } else if (a.kind === 'answer') {
    if (!d.shown.includes(p.form)) d.shown = [...d.shown, p.form];
    if (d.shown.length === 3 && ++d.round < a.rounds) { d.shown = [p.form]; out.push('round'); }
    if (d.round === a.rounds) d.done = over = true;
    else if (d.t > a.time) { d.calm = 0; hurt(); over = true; }
  } else if (a.kind === 'heat') {
    if (d.t > WARN.heat)
      FLAMES.forEach((_, i) => {
        const f = flameAt(arena, i);
        if (d.flames.includes(i) || Math.abs(p.x - f.x) > 14 + HALF || p.y + HALF < f.y - 70) return;
        if (p.form === 'steam') return hurt();
        d.flames = [...d.flames, i];
        out.push('douse');
      });
    if (d.flames.length === FLAMES.length) over = true;
    else if (d.t > LAST.heat) { hurt(); over = true; }
  } else if (a.kind === 'wind') {
    if (d.t > WARN.wind && d.t < LAST.wind && (p.x < arena.x + EDGE || p.x > arena.x + arena.w - EDGE)) hurt();
    over = d.t > LAST.wind;
  } else {
    if (p.y + HALF > floor - floodOf(d) + 4 && floodOf(d) > 6) hurt();
    over = d.t > LAST.flood;
  }
  if (out.includes('lost') || !over) return out;

  if (!d.failed) {
    out.push('strike');
    d.step++;
    if (d.step === PHASES[d.phase].length) {
      d.phase++;
      d.step = 0;
      d.lives = LIVES;
      out.push(d.phase === PHASES.length ? 'over' : 'phase');
    }
  }
  if (!out.includes('phase') && !out.includes('over')) out.push('next');
  d.t = out.includes('phase') ? -3 : -PAUSE;
  d.failed = d.done = false;
  d.flames = [];
  d.shown = [];
  d.round = 0;
  d.shades = [];
  return out;
}

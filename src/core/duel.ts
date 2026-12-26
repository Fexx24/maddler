import type { Form, Player } from './sim';
import { HALF, STEP, TILE } from './tuning';

/**
 * The fight at the end. It uses the whole room: ledges on both sides, a step in the middle, the air above.
 * Every attack has one rule, and it is always the same one:
 * ask: be the answer at the sign that shows it. heat: put out all fires as water before they jump back. wind: stand firm as ice and
 * dodge what falls. flood: climb, and rise as steam. hunt: touch each ghost in the form that beats it. answer: mend the ring, piece by piece.
 * First each of them alone (phase 1 and 2), then harder (3), and in the end only the one question is left (4).
 */
export type Attack =
  | { kind: 'ask'; time: number; shades: number }
  | { kind: 'heat'; at: number[]; ember: number; time: number; shades: number }
  | { kind: 'wind'; dirs: (1 | -1)[]; every: number }
  | { kind: 'flood'; rows: number; shades: number }
  | { kind: 'hunt'; waves: Form[][]; speed: number }
  | { kind: 'answer'; time: number; rounds: number; shades: number; heart?: boolean };

export const PHASES: Attack[][] = [
  [
    { kind: 'ask', time: 9, shades: 0 }, { kind: 'ask', time: 8, shades: 1 }, { kind: 'ask', time: 7.5, shades: 1 }, { kind: 'ask', time: 7, shades: 1 },
    { kind: 'ask', time: 7, shades: 2 }, { kind: 'ask', time: 6.5, shades: 2 }, { kind: 'ask', time: 6, shades: 2 },
  ],
  [
    { kind: 'heat', at: [0, 1, 7, 8], ember: 5.5, time: 22, shades: 0 }, { kind: 'wind', dirs: [1, -1], every: 1.25 },
    { kind: 'flood', rows: 5, shades: 0 }, { kind: 'hunt', waves: [['water'], ['steam'], ['ice']], speed: 72 },
  ],
  [
    { kind: 'heat', at: [2, 5, 6, 9, 10], ember: 5, time: 27, shades: 1 }, { kind: 'wind', dirs: [-1, 1, -1], every: 0.85 },
    { kind: 'hunt', waves: [['water', 'ice'], ['steam', 'water', 'ice']], speed: 84 }, { kind: 'flood', rows: 9.4, shades: 1 },
  ],
  [{ kind: 'answer', time: 16, rounds: 1, shades: 1 }, { kind: 'answer', time: 28, rounds: 2, shades: 2 }, { kind: 'answer', time: 32, rounds: 2, shades: 2, heart: true }],
];

/**
 * Places in the room, in tiles: 0/1 floor, 2 the step in the middle, 3/4 low, 5/6 at the walls, 7/8 high, 9/10 highest ledges, 11/12 in the air, only for steam.
 */
export const SPOTS: readonly (readonly [number, number])[] = [[10, 15], [23, 15], [16.5, 13], [7, 13], [26, 13], [2.5, 11], [30.5, 11], [8.5, 9], [24.5, 9], [3, 7], [30, 7], [11, 5], [22, 5]];
const AIR = 11;
/** Where the three signs of a question or the three pieces of the ring appear. Always far apart. */
const THREES = [[0, 8, 6], [5, 2, 8], [1, 7, 10], [3, 12, 6], [9, 2, 4], [5, 1, 11], [7, 4, 0], [9, 0, 6], [3, 10, 2], [7, 12, 1]];

/** Which form answers which question of `duel.ask` in data/text.ts. */
export const ANSWERS: readonly Form[] = ['ice', 'steam', 'water', 'steam', 'ice', 'water', 'ice', 'steam', 'water', 'steam', 'ice', 'water', 'steam', 'ice'];

export const LIVES = 3;
const PAUSE = 1.3, READ = 2.1, CALM = 1.6; // between attacks; before a question; after a hit nothing hurts for this long
export const WARN = { heat: 1.3, wind: 1.4, flood: 1.5, hunt: 1 };
const GUST = 3.2, LULL = 0.9; // one direction of the wind, and the pause before it turns
export const EDGE = 2.2 * TILE; // the smoke along the side walls
const FLOOD = { up: 88, stay: 0.4, down: 230 };
export const FLIGHT = 1.2; // how long an ember is in the air
export const HANG = 0.75; // an icicle trembles before it falls
const REACH = 24; // how close Nim must come to a sign

export interface Ember { from: number; to: number; t: number }
export interface Icicle { x: number; y: number; vy: number; t: number }
/** `form` is the one that beats it: water for embers, steam for frost, ice for fog. */
export interface Ghost { x: number; y: number; form: Form; t: number }
export interface Duel {
  phase: number; step: number; t: number; lives: number; full: number;
  /** Decides which questions come and where. Changes with every defeat. */
  seed: number; asked: number;
  /** Seconds during which nothing hurts. */
  calm: number;
  /** heat: fires that are out, in the order in which they went out. */
  out: readonly number[];
  embers: readonly Ember[]; icicles: readonly Icicle[]; ghosts: readonly Ghost[];
  /** Until the next ember or icicle. */
  next: number;
  /** answer: pieces of the ring that are mended in this round. */
  shown: readonly Form[];
  /** answer: finished rounds. hunt: waves that have come. */
  round: number;
  shades: readonly { x: number; y: number }[];
  /** Until the next shade comes. Every fire put out and every piece mended drives them away for a moment. */
  lull: number;
}
/** next: a pause before the next attack begins. begin: the attack begins. again: the question was answered wrong, another one follows. */
export type DuelEvent = 'hurt' | 'lost' | 'guard' | 'strike' | 'phase' | 'over' | 'begin' | 'douse' | 'catch' | 'flare' | 'pop' | 'piece' | 'round' | 'crash' | 'next' | 'again';

export const newDuel = (phase = 0, pause = 2.4, seed = 0, lives = LIVES): Duel =>
  ({ phase, step: 0, t: -pause, lives, full: lives, seed, asked: 0, calm: 0, out: [], embers: [], icicles: [], ghosts: [], next: 0, shown: [], round: 0, shades: [], lull: 0 });
/** Undefined once everything is won. */
export const attackOf = (d: Duel): Attack => PHASES[d.phase]?.[d.step];

/** `solid` tells where falling ice breaks. */
export interface Arena { x: number; y: number; w: number; h: number; solid?: (x: number, y: number) => boolean }
export const spotAt = (a: Arena, i: number) => ({ x: a.x + (SPOTS[i][0] - 2 + 0.5) * TILE, y: a.y + (SPOTS[i][1] - 2 + 0.5) * TILE });
export const heartOf = (a: Arena) => ({ x: a.x + a.w / 2, y: a.y + a.h * 0.42 });

/** The question he asks now. Seven different ones per try, and after a defeat the other seven. */
export const questionOf = (d: Duel) => (d.asked * [5, 3, 9, 11][(d.seed >> 1) % 4] + (d.seed % 2) * 7) % ANSWERS.length;

const FORMS: readonly Form[] = ['water', 'ice', 'steam'];
export interface Sign { form: Form | 'any'; at: number; x: number; y: number }
/** Signs that can be touched now: three answers, or what is still missing of the ring. */
export function signsOf(d: Duel, arena: Arena): Sign[] {
  const a = attackOf(d);
  if (a?.kind !== 'ask' && a?.kind !== 'answer') return [];
  if (a.kind === 'answer' && d.round === a.rounds) return [{ form: 'any', at: -1, ...heartOf(arena) }];
  const n = a.kind === 'ask' ? d.asked * 3 + d.seed : d.step * 4 + d.round * 5 + d.seed + 2, three = THREES[n % THREES.length];
  // steam gets the place in the air, if there is one
  const air = three.findIndex((s) => s >= AIR), turn = air < 0 ? n % 3 : (air + 1) % 3;
  return FORMS.map((form, i) => ({ form, at: three[(i + turn) % 3] })).filter((s) => !d.shown.includes(s.form)).map((s) => ({ ...s, ...spotAt(arena, s.at) }));
}
/** Height of the black water in px. */
export function floodOf(d: Duel) {
  const a = attackOf(d), t = d.t - WARN.flood;
  if (a?.kind !== 'flood' || t < 0) return 0;
  const high = a.rows * TILE, full = high / FLOOD.up + FLOOD.stay;
  return Math.max(0, t < full ? Math.min(high, t * FLOOD.up) : high - (t - full) * FLOOD.down);
}
/** Direction of the wind now, and whether it is only about to blow. */
export function windOf(d: Duel) {
  const a = attackOf(d), t = d.t - WARN.wind;
  if (a?.kind !== 'wind' || d.t < 0) return { dir: 0, blows: false };
  const n = t < 0 ? 0 : Math.floor((t + LULL) / (GUST + LULL)), into = t - n * (GUST + LULL);
  return { dir: a.dirs[n] ?? 0, blows: n < a.dirs.length && into >= 0 };
}
export function gustOf(d: Duel) { const w = windOf(d); return w.blows ? w.dir * 430 : 0; }
export const emberAt = (a: Arena, e: Ember) => {
  const p = spotAt(a, e.from), q = spotAt(a, e.to), k = e.t / FLIGHT;
  return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k - Math.sin(k * Math.PI) * 90 };
};
/** Fires that burn right now. */
export function firesOf(d: Duel) { const a = attackOf(d); return a?.kind === 'heat' ? a.at.filter((i) => !d.out.includes(i)) : []; }

/** Shadows leave him and drift after Nim. They hurt in every form. */
function moveShades(d: Duel, p: Player, arena: Arena, n: number, speed: number) {
  if (d.shades.length < n && d.t > 0.6 + d.shades.length * 1.1 && (d.lull -= STEP) <= 0) { // it comes from the top, as far away from Nim as possible
    d.lull = 1.1;
    const x = [0.5, 0.2, 0.8].map((k) => arena.x + arena.w * k).sort((m, q) => Math.abs(q - p.x) - Math.abs(m - p.x))[d.shades.length % 2];
    d.shades = [...d.shades, { x, y: arena.y + 30 }];
  }
  d.shades = d.shades.map((s) => {
    const dx = p.x - s.x, dy = p.y - s.y, far = Math.hypot(dx, dy) || 1;
    return { x: s.x + (dx / far) * speed * STEP, y: s.y + (dy / far) * speed * STEP };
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
  const floor = arena.y + arena.h;
  const hurt = () => {
    if (d.calm > 0) return;
    d.calm = CALM;
    if (p.guard) { p.guard = false; out.push('guard'); return; }
    d.lives--;
    out.push(d.lives > 0 ? 'hurt' : 'lost');
  };
  /** Too late or wrong: that always costs something. */
  const fail = () => { d.calm = 0; hurt(); again = true; };
  const near = (o: { x: number; y: number }, r: number) => Math.hypot(o.x - p.x, o.y - p.y) < r;
  if ('shades' in a) moveShades(d, p, arena, a.shades, a.kind === 'ask' ? 78 + d.step * 5 : 84);
  if (d.shades.some((s) => near(s, 13 + HALF - 3))) hurt();

  let over = false, again = false;
  if (a.kind === 'ask') {
    const right = ANSWERS[questionOf(d)], sign = signsOf(d, arena).find((s) => s.form === p.form && near(s, REACH));
    if (sign?.form === right) over = true;
    else if (sign || d.t > a.time) fail();
  } else if (a.kind === 'answer') {
    const sign = signsOf(d, arena).find((s) => (s.form === p.form || s.form === 'any') && near(s, s.form === 'any' ? 34 : REACH));
    if (sign?.form === 'any') over = true;
    else if (sign) {
      d.shown = [...d.shown, p.form];
      out.push('piece');
      d.shades = [];
      d.lull = 1.4;
      if (d.shown.length === 3) { d.shown = []; d.round++; out.push('round'); if (d.round === a.rounds && !a.heart) over = true; }
    }
    if (!over && d.t > a.time) fail();
  } else if (a.kind === 'heat') {
    if (d.t > WARN.heat) {
      for (const i of firesOf(d)) {
        const f = spotAt(arena, i);
        if (Math.abs(p.x - f.x) > 13 + HALF || p.y - HALF > f.y + 16 || p.y + HALF < f.y - 46) continue;
        if (p.form === 'water') { d.out = [...d.out, i]; d.shades = []; d.lull = 1.4; out.push('douse'); } else if (p.form === 'steam') hurt();
      }
      const caught = d.embers.filter((e) => p.form === 'water' && near(emberAt(arena, e), 26));
      if (caught.length) { d.embers = d.embers.filter((e) => !caught.includes(e)); out.push('catch'); }
      const landed = d.embers.filter((e) => e.t + STEP >= FLIGHT).map((e) => e.to);
      d.embers = d.embers.map((e) => ({ ...e, t: e.t + STEP })).filter((e) => e.t < FLIGHT);
      if (landed.length) { d.out = d.out.filter((i) => !landed.includes(i)); out.push('flare'); }
      const burning = firesOf(d), cold = d.out.filter((i) => !d.embers.some((e) => e.to === i));
      if (!burning.length) over = true;
      else if (cold.length && (d.next -= STEP) <= 0) { // the fire that was put out first is lit again
        d.next = a.ember;
        const to = cold[0], t = spotAt(arena, to), from = [...burning].sort((m, n) => Math.abs(spotAt(arena, m).x - t.x) - Math.abs(spotAt(arena, n).x - t.x))[0];
        d.embers = [...d.embers, { from, to, t: 0 }];
      }
    } else d.next = a.ember;
    if (!over && d.t > a.time) fail();
  } else if (a.kind === 'wind') {
    if (windOf(d).blows && (p.x < arena.x + EDGE || p.x > arena.x + arena.w - EDGE)) hurt();
    const end = WARN.wind + a.dirs.length * (GUST + LULL) - LULL;
    if (d.t > WARN.wind && d.t < end - 1 && (d.next -= STEP) <= 0) {
      d.next = a.every;
      d.icicles = [...d.icicles, { x: Math.min(arena.x + arena.w - 20, Math.max(arena.x + 20, p.x + p.vx * 0.3)), y: arena.y + 10, vy: 0, t: 0 }];
    }
    d.icicles = d.icicles.map((c) => (c.t < HANG ? { ...c, t: c.t + STEP } : { ...c, vy: c.vy + 1300 * STEP, y: c.y + c.vy * STEP })).filter((c) => {
      const broken = c.y + 14 > floor || (c.t >= HANG && !!arena.solid?.(c.x, c.y + 14));
      if (broken) out.push('crash');
      return !broken;
    });
    if (d.icicles.some((c) => c.t >= HANG && Math.abs(c.x - p.x) < 7 + HALF - 2 && Math.abs(c.y - p.y) < 16 + HALF - 2)) hurt();
    over = d.t > end && !d.icicles.length;
  } else if (a.kind === 'flood') {
    const high = floodOf(d);
    if (high > 6 && p.y + HALF > floor - high + 5) hurt();
    over = d.t > WARN.flood + 0.5 && high <= 0;
  } else {
    if (!d.ghosts.length && d.t > WARN.hunt && d.round < a.waves.length && (d.next -= STEP) <= 0) {
      const places = [[11, 12, 2], [9, 10, 2], [12, 5, 1]][d.round % 3];
      d.ghosts = a.waves[d.round].map((form, i) => ({ form, t: -0.9 - i * 0.5, ...spotAt(arena, places[i % 3]) }));
      d.round++;
      d.next = 0.5;
    }
    const left: Ghost[] = [];
    for (const g of d.ghosts) {
      const n = { ...g, t: g.t + STEP };
      if (n.t > 0) { // embers dash, frost glides straight on, fog circles
        const dx = p.x - n.x, dy = p.y - n.y, far = Math.hypot(dx, dy) || 1, dash = n.form === 'water' ? (n.t % 2.2 < 0.7 ? 2.3 : 0.35) : n.form === 'steam' ? 1 : 0.9, side = n.form === 'ice' ? Math.sin(n.t * 2.4) * 0.9 : 0;
        n.x += (dx / far - (dy / far) * side) * a.speed * dash * STEP;
        n.y += (dy / far + (dx / far) * side) * a.speed * dash * STEP;
        if (near(n, 14 + HALF)) {
          if (p.form === n.form) { out.push('pop'); continue; }
          if (near(n, 12 + HALF - 3)) hurt();
        }
      }
      left.push(n);
    }
    d.ghosts = left;
    over = !left.length && d.round === a.waves.length;
  }
  if (out.includes('lost') || !(over || again)) return out;

  if (a.kind === 'ask') d.asked++;
  if (over) {
    out.push('strike');
    d.step++;
    if (d.step === PHASES[d.phase].length) {
      d.phase++;
      d.step = 0;
      d.lives = d.full;
      out.push(d.phase === PHASES.length ? 'over' : 'phase');
    }
  } else out.push('again');
  if (!out.includes('phase') && !out.includes('over')) out.push('next');
  d.t = out.includes('phase') ? -3.4 : attackOf(d)?.kind === 'ask' ? -READ : -PAUSE;
  Object.assign(d, { out: [], embers: [], icicles: [], ghosts: [], next: 0, shown: [], round: 0, shades: [], lull: 0 });
  return out;
}

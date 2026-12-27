import Phaser from 'phaser';
import { attackOf, EDGE, emberAt, firesOf, floodOf, HANG, heartOf, PHASES, signsOf, spotAt, WARN, windOf } from '../core/duel';
import type { Body } from '../core/bodies';
import { T, type Room, type RoomObject } from '../core/room';
import type { Form, Sim } from '../core/sim';
import { TILE } from '../core/tuning';
import { THING, type Theme } from './paint';

/** Everything the later chapters added: moving bodies, water that rises, light, lightning and the last fight. Looks only. */

type G = Phaser.GameObjects.Graphics;
export const FORM_COLOR: Record<Form, number> = { water: 0x4fc4bf, ice: 0xcfe9f6, steam: 0xf2b5a7 };
export const num = (hex: string) => parseInt(hex.slice(1), 16);
const V = (x: number, y: number) => new Phaser.Math.Vector2(x, y);
const ON = 0x9ff0ea, LIGHT = 0xfff2c4, SHOCK = 0xe9ddff;

export interface Layers { back: G; fixtures: G; front: G; /** Drawn with ADD, for everything that shines. */ shine: G; /** Over everything, even hidden chambers. */ glint: G }
export interface Look { theme: Theme; t: number; dt: number; /** Part of the room that is on screen. */ view: { x: number; y: number; w: number; h: number }; /** The chamber in the rock is shut. */ hidden: boolean; /** The rock is thin, because Maddler speaks. */ thin: boolean }

/** Rows of fixed water in every column of a room, worked out once. */
export type Runs = [top: number, bottom: number][][];
export function poolRuns(room: Room): Runs {
  return Array.from({ length: room.cols }, (_, x) => {
    const out: [number, number][] = [];
    for (let y = 0; y < room.rows; y++) {
      if (room.tiles[y * room.cols + x] !== T.pool) continue;
      const last = out.at(-1);
      if (last && last[1] === y * TILE) last[1] += TILE;
      else out.push([y * TILE, (y + 1) * TILE]);
    }
    return out;
  });
}

const FILL = 0x2f8fa3, RIM = 0xbdf0ea, STEP = 8;
/** One column of the picture: where its water begins and ends, and which of its ends touch the air. */
interface Pour { top: number; bottom: number; open: boolean; hangs: boolean }

/**
 * All water of a room as one body, however many pools and tides it is made of: nothing is painted twice and no edge shows inside.
 * Where it touches air it behaves like water: waves on top, a trembling skin at the side, a heavy belly below.
 */
export function drawWaters(sim: Sim, runs: Runs, l: Layers, k: Look) {
  const { room } = sim, g = l.front, v = k.view, t = k.t;
  const rects = [
    ...sim.of('tide').map((o, i) => [o.x, o.x + o.w, o.y + o.h - (sim.levels[i] ?? 0), o.y + o.h]),
    ...sim.of('lake').filter((o) => !sim.isDoorClosed(o)).map((o) => [o.x, o.x + o.w, o.y, o.y + o.h]),
  ].filter(([, , top, bottom]) => bottom - top > 1);
  const shut = [...sim.of('door')].filter((o) => sim.isDoorClosed(o));
  /** Air, or something that air passes through. Hidden chambers look like rock from outside. */
  const air = (x: number, y: number) => {
    const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
    if (c < 0 || r < 0 || c >= room.cols || r >= room.rows) return false;
    const q = sim.tile(c, r);
    return (q === T.empty || q === T.thorn || q === T.grate || q === T.cloud) && !shut.some((o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
  };
  const from = Math.max(0, Math.floor(v.x / TILE) - 1), to = Math.min(room.cols - 1, Math.ceil((v.x + v.w) / TILE) + 1), low = v.y + v.h + 40, high = v.y - 40;
  const at: Pour[][] = [];
  for (let c = from - 1; c <= to + 1; c++) {
    const x = c * TILE + TILE / 2, list = (runs[c] ?? []).map(([a, b]) => [a, b]);
    for (const [x0, x1, a, b] of rects) if (x > x0 && x < x1) list.push([a, b]);
    list.sort((a, b) => a[0] - b[0]);
    const merged: number[][] = [];
    for (const q of list) { const last = merged.at(-1); if (last && q[0] <= last[1] + 1) last[1] = Math.max(last[1], q[1]); else merged.push(q); }
    for (const o of shut) if (x > o.x && x < o.x + o.w) // a shut door stands in the water, not behind it
      for (let i = merged.length; i--;) {
        const [y0, y1] = merged[i];
        if (y0 < o.y + o.h && y1 > o.y) merged.splice(i, 1, ...[[y0, o.y], [o.y + o.h, y1]].filter(([m, n]) => n - m > 1));
      }
    at[c - from + 1] = merged.filter(([a, b]) => b > high && a < low).map(([top, bottom]) => ({ top, bottom, open: air(x, top - 2), hangs: air(x, bottom + 2) }));
  }
  const wet = (c: number, y: number) => (at[c - from + 1] ?? []).some((p) => y > p.top && y < p.bottom);
  const same = (a: Pour, b: Pour) => Math.abs(a.top - b.top) < 0.5 && a.bottom === b.bottom && a.open === b.open && a.hangs === b.hangs;
  const wave = (x: number) => 3 + Math.sin(x / 17 + t * 2) * 1.8;

  for (let c = from; c <= to; c++)
    for (const p of at[c - from + 1]) {
      if (at[c - from]?.some((q) => c > from && same(p, q))) continue; // already part of the body to the left
      let end = c;
      while (end < to && at[end - from + 2].some((q) => same(p, q))) end++;
      const x0 = c * TILE, x1 = (end + 1) * TILE, y0 = Math.max(p.top, high), y1 = Math.min(p.bottom, low), hangs = p.hangs && p.bottom < low;
      const top: Phaser.Math.Vector2[] = [], base: Phaser.Math.Vector2[] = [];
      /** How far the skin at one side gives way at this height: 0 where it leans on rock or on more water. */
      const free = (side: -1 | 1, y: number) => { const q = side < 0 ? c - 1 : end + 1; return !wet(q, y) && air(q * TILE + TILE / 2, y); };
      const round = [-1, 1].map((s) => hangs && free(s as -1 | 1, p.bottom - 8));
      const edge = (side: -1 | 1) => {
        const pts: Phaser.Math.Vector2[] = [], bare: boolean[] = [], x = side < 0 ? x0 : x1;
        for (let y = y0; ; y = Math.min(y1, (Math.floor(y / STEP) + 1) * STEP)) {
          const near = free(side, Math.min(y1 - 1, y + 4)) && free(side, Math.max(y0 + 1, y - 4)), curl = round[side < 0 ? 0 : 1] ? Math.max(0, 1 - (p.bottom - y) / 22) : 0;
          pts.push(V(x - side * ((near ? 2.4 + Math.sin(y / 15 - t * 2.6 + x) * 1.7 : 0) + (1 - Math.sqrt(1 - curl * curl)) * 15), y));
          bare.push(near);
          if (y >= y1) break;
        }
        return { pts, bare };
      };
      const left = edge(-1), right = edge(1), a = left.pts[0].x, b = right.pts[0].x, wide = x1 - x0;
      if (p.open && p.top >= high) for (let x = x0; x <= x1; x += STEP) top.push(V(Phaser.Math.Clamp(x, a, b), Math.min(y1, p.top + wave(x))));
      if (hangs) {
        const s = left.pts.at(-1)!.x, e = right.pts.at(-1)!.x, n = Math.max(6, Math.round(wide / STEP));
        for (let i = 0; i <= n; i++) { const u = i / n; base.push(V(s + (e - s) * u, p.bottom + Math.sin(u * Math.PI) ** 0.6 * (8 + Math.min(6, wide / 40)) + Math.sin(u * wide / 14 + t * 1.7) * 1.3 * Math.sin(u * Math.PI))); }
      }
      g.fillStyle(FILL, 0.5);
      const skip = top.length ? 1 : 0, sides = (q: Phaser.Math.Vector2[]) => q.slice(skip, hangs ? -1 : undefined).filter((o) => !skip || o.y > p.top + 5);
      const shape = [...(top.length ? top : []), ...sides(right.pts), ...base.slice().reverse(), ...sides(left.pts).reverse()];
      if (shape.length > 2 && y1 > y0 + 6) g.fillPoints(shape, true);
      g.lineStyle(2, RIM, 0.8);
      if (top.length) g.strokePoints(top);
      if (base.length) g.lineStyle(2, RIM, 0.55).strokePoints(base);
      g.lineStyle(1.6, RIM, 0.4);
      for (const { pts, bare } of [left, right]) {
        let run: Phaser.Math.Vector2[] = [];
        pts.forEach((q, i) => { if (bare[i] && (!skip || q.y > p.top + 3)) run.push(q); else { if (run.length > 1) g.strokePoints(run); run = []; } });
        if (run.length > 1) g.strokePoints(run);
      }
      // now and then a drop lets go
      if (hangs) for (let i = 0; i < Math.max(1, Math.round(wide / 90)); i++) {
        const u = (t * 0.45 + i * 0.37 + c * 0.21) % 1, x = x0 + wide * (0.5 + (i ? (i % 2 ? 0.24 : -0.24) : 0.06)), y = p.bottom + 12 + u * u * 130;
        if (air(x, y) && !wet(Math.floor(x / TILE), y)) g.fillStyle(RIM, 0.7 * (1 - u)).fillEllipse(x, y, 3.4, 5 + u * 3);
      }
    }

  sim.of('tide').forEach((o, i) => { // a line of dried salt tells how high the water can come
    const h = sim.levels[i] ?? 0, top = Math.max(Number(o.props.low), Number(o.props.high)) * TILE, bottom = o.y + o.h;
    if (h >= top - 6) return;
    l.back.fillStyle(num(k.theme.edge), 0.32);
    for (let x = o.x + 6; x < o.x + o.w - 6; x += 18) l.back.fillRect(x, bottom - top + 2 + Math.sin(x) * 1.5, 10, 1.6);
  });
}

export const seen = (v: Look['view'], x: number, y: number, w: number, h: number, m = 60) => x + w > v.x - m && x < v.x + v.w + m && y + h > v.y - m && y < v.y + v.h + m;

/** A jagged line that jumps several times per second. */
function spark(g: G, x0: number, y0: number, x1: number, y1: number, seed: number, wild: number) {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 22)), dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, pts = [];
  for (let i = 0; i <= n; i++) {
    const off = i && i < n ? Math.sin(seed * 12.9 + i * 78.2) * wild : 0;
    pts.push(V(x0 + (dx * i) / n - (dy / len) * off, y0 + (dy * i) / n + (dx / len) * off));
  }
  g.strokePoints(pts);
}

function bolt(sim: Sim, o: RoomObject, l: Layers, k: Look) {
  if (!sim.active(o)) return;
  const period = Number(o.props.period), on = Number(o.props.on ?? 0.6), at = (sim.clock + Number(o.props.offset ?? 0)) % period, upright = o.h >= o.w;
  const g = l.shine, soon = period - at, beat = Math.floor(k.t * 18), cx = o.x + o.w / 2, cy = o.y + o.h / 2;
  // knobs at both ends show where it will strike, long before it does
  const ends = upright ? [[cx, o.y + 5], [cx, o.y + o.h - 5]] : [[o.x + 5, cy], [o.x + o.w - 5, cy]];
  const wide = upright ? o.w : o.h, lines = Math.max(1, Math.round(wide / 32));
  if (at < on) {
    g.fillStyle(0xa48bff, 0.13 + 0.05 * Math.sin(beat * 2.1)).fillRect(o.x, o.y, o.w, o.h);
    for (let i = 0; i < lines; i++) {
      const s = ((i + 0.5) / lines - 0.5) * wide, [a, b] = upright ? [[cx + s, o.y], [cx + s, o.y + o.h]] : [[o.x, cy + s], [o.x + o.w, cy + s]];
      g.lineStyle(7, 0x9c7bff, 0.3);
      spark(g, a[0], a[1], b[0], b[1], beat + i * 7, 9);
      g.lineStyle(2.4, 0xffffff, 0.95);
      spark(g, a[0], a[1], b[0], b[1], beat + i * 7, 9);
    }
  } else {
    const near = soon < 0.5 ? 1 - soon / 0.5 : 0;
    g.lineStyle(1.2, SHOCK, 0.1 + near * 0.5);
    for (let i = 0; i < lines; i++) {
      const s = ((i + 0.5) / lines - 0.5) * wide;
      if (near) spark(g, upright ? cx + s : o.x, upright ? o.y : cy + s, upright ? cx + s : o.x + o.w, upright ? o.y + o.h : cy + s, beat + i, 2 + near * 5);
      else upright ? g.lineBetween(cx + s, o.y, cx + s, o.y + o.h) : g.lineBetween(o.x, cy + s, o.x + o.w, cy + s);
    }
    for (const [x, y] of ends) g.fillStyle(SHOCK, 0.25 + near * 0.7).fillCircle(x, y, 2.5 + near * 4);
  }
  for (const [x, y] of ends) l.fixtures.fillStyle(0x2b2440).fillCircle(x, y, 5).fillStyle(at < on ? 0xffffff : 0x8d79c9).fillCircle(x, y, 2.6);
}

/** Lights that sting everyone but ice. */
function drifter(sim: Sim, o: RoomObject, l: Layers, k: Look) {
  if (!sim.active(o)) return;
  const { x, y } = sim.drift(o), g = l.shine, t = k.t;
  const x0 = o.x + 16, y0 = o.y + 16, x1 = x0 + Number(o.props.dx ?? 0) * TILE, y1 = y0 + Number(o.props.dy ?? 0) * TILE, n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 14));
  l.back.fillStyle(SHOCK, 0.22);
  for (let i = 0; i <= n; i++) l.back.fillCircle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 1.3);
  g.fillStyle(0xb08bff, 0.22).fillCircle(x, y, 17 + Math.sin(t * 9) * 1.5).fillStyle(0xd9c4ff, 0.5).fillCircle(x, y, 9.5);
  g.lineStyle(1.8, 0xffffff, 0.85);
  for (let i = 0; i < 6; i++) {
    const a = t * 2.4 + (i / 6) * Math.PI * 2, r = 11 + Math.sin(t * 21 + i * 2.3) * 4;
    g.lineBetween(x + Math.cos(a) * 5, y + Math.sin(a) * 5, x + Math.cos(a + 0.25) * r, y + Math.sin(a + 0.25) * r);
  }
  l.fixtures.fillStyle(0xffffff).fillCircle(x, y, 5).fillStyle(0x4b2f86).fillCircle(x, y, 2.2);
}

function lever(sim: Sim, o: RoomObject, l: Layers, k: Look) {
  if (sim.idle(o)) return;
  const g = l.back, cx = o.x + o.w / 2, cy = o.y + o.h / 2, on = sim.isOn(String(o.props.flag)), ink = num(k.theme.ink), a = on ? 0.65 : -0.65;
  g.fillStyle(ink).fillCircle(cx, cy + 6, 11).fillStyle(num(k.theme.wash)).fillCircle(cx, cy + 6, 8.5);
  const x = cx + Math.sin(a) * 23, y = cy + 6 - Math.cos(a) * 23;
  g.lineStyle(6, ink).lineBetween(cx, cy + 6, x, y).lineStyle(3, 0xc9b28a).lineBetween(cx, cy + 6, x, y);
  g.fillStyle(ink).fillCircle(x, y, 7.5).fillStyle(on ? ON : 0xe9c46a).fillCircle(x, y, 5.6).fillStyle(0xffffff, 0.8).fillCircle(x - 1.8, y - 2, 1.5);
  g.fillStyle(ink).fillCircle(cx, cy + 6, 3.4);
  l.shine.fillStyle(on ? ON : 0xe9c46a, 0.16 + Math.sin(k.t * 3) * 0.05).fillCircle(x, y, 15);
}

/** Ring that runs empty while something stays on for a limited time. */
export function countdown(g: G, sim: Sim, o: RoomObject, cx: number, cy: number, r: number) {
  const time = Number(o.props.time ?? 0) * sim.stats.clock, left = sim.timers[o.name] ?? 0;
  if (!time || !left || sim.isDone(o.name)) return;
  g.lineStyle(4, 0x0a121c, 0.55).strokeCircle(cx, cy, r).lineStyle(3, left < 1 ? 0xff9a6b : 0xffffff, 0.95);
  g.beginPath().arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, left / time)).strokePath();
}

function lens(sim: Sim, o: RoomObject, l: Layers, k: Look) {
  const g = l.fixtures, cx = o.x + 16, cy = o.y + 16, on = sim.isOn(o.name), doubt = /:d\d$/.test(o.name), ink = num(k.theme.ink), pulse = Math.sin(k.t * 2.2) * 1.5;
  if (doubt && !on) { // one of Maddler's frozen doubts: a dark splinter in clear ice
    g.fillStyle(0xdff4ff, 0.5).fillPoints([V(cx, cy - 21), V(cx + 14, cy - 8), V(cx + 12, cy + 12), V(cx, cy + 20), V(cx - 13, cy + 10), V(cx - 13, cy - 9)], true);
    g.fillStyle(0x1b1736, 0.95).fillPoints([V(cx + 1, cy - 14), V(cx + 6, cy), V(cx, cy + 13), V(cx - 6, cy + 1)], true);
    g.fillStyle(0xffb454).fillEllipse(cx - 2, cy - 1, 1.6, 4).fillEllipse(cx + 2.6, cy - 1, 1.6, 4);
    g.lineStyle(1.4, 0xffffff, 0.85).lineBetween(cx - 9, cy - 7, cx - 3, cy - 14);
    l.shine.fillStyle(0xbfe9ff, 0.12).fillCircle(cx, cy, 27 + pulse);
    return;
  }
  g.fillStyle(ink).fillCircle(cx, cy, 15).lineStyle(2.6, 0xc99b5e).strokeCircle(cx, cy, 13);
  g.fillStyle(on ? LIGHT : 0x35506b).fillCircle(cx, cy, 9.5).fillStyle(0xffffff, on ? 0.95 : 0.35).fillCircle(cx - 3, cy - 3.4, 2.6);
  if (on) l.shine.fillStyle(LIGHT, 0.24).fillCircle(cx, cy, 30 + pulse).fillStyle(LIGHT, 0.3).fillCircle(cx, cy, 18);
  countdown(g, sim, o, cx, cy, 19);
}

function glass(sim: Sim, o: RoomObject, l: Layers) {
  const g = l.fixtures, cx = o.x + 16, cy = o.y + 16, flip = o.props.flip !== undefined && sim.holds(String(o.props.flip)), s = (o.props.turn === '/') !== flip ? 1 : -1;
  g.fillStyle(0x241d2a, 0.85).fillCircle(cx, cy, 15.5).lineStyle(2.8, 0xc99b5e).strokeCircle(cx, cy, 14);
  g.lineStyle(6.5, 0x1c4660).lineBetween(cx - 9 * s, cy + 9, cx + 9 * s, cy - 9).lineStyle(4, 0xbfeaff).lineBetween(cx - 9 * s, cy + 9, cx + 9 * s, cy - 9);
  g.lineStyle(1.4, 0xffffff).lineBetween(cx - 8.5 * s, cy + 7.6, cx + 7.4 * s, cy - 8.5);
}

export function drawLight(sim: Sim, l: Layers, k: Look) {
  const g = l.shine, breath = 1 + Math.sin(k.t * 1.7) * 0.06;
  for (const o of sim.of('sun')) {
    if (!sim.active(o)) continue;
    g.fillStyle(LIGHT, 0.2).fillCircle(o.x + 16, o.y + 16, 34 * breath).fillStyle(LIGHT, 0.4).fillCircle(o.x + 16, o.y + 16, 18);
  }
  for (const b of sim.beams) {
    for (const [w, a] of [[25, 0.1], [15, 0.16], [6, 0.5]]) {
      const half = (w / 2) * breath, len = Math.max(0, b.length);
      g.fillStyle(LIGHT, a);
      if (b.dx) g.fillRect(Math.min(b.x, b.x + b.dx * len), b.y - half, len, half * 2);
      else g.fillRect(b.x - half, Math.min(b.y, b.y + b.dy * len), half * 2, len);
    }
    for (let i = 0; i < b.length / 46; i++) { // dust in the light
      const at = ((i * 0.618 + k.t * 0.05) % 1) * b.length, off = Math.sin(i * 5.1 + k.t * 0.9) * 10;
      g.fillStyle(0xffffff, 0.4 + Math.sin(k.t * 2 + i) * 0.25).fillCircle(b.x + b.dx * at + b.dy * off, b.y + b.dy * at + b.dx * off, 1.1);
    }
  }
}

function current(sim: Sim, o: RoomObject, l: Layers, k: Look) {
  const on = sim.active(o);
  const wx = Number(o.props.x ?? 0), wy = Number(o.props.y ?? 0), g = l.front, along = Math.abs(wx) > Math.abs(wy), speed = (wx || wy) / (along ? o.w : o.h), n = Math.ceil((o.w * o.h) / 7000) + 3;
  for (let i = 0; i < n; i++) {
    const p = ((((on ? k.t * speed : 0) + i * 0.7549) % 1) + 1) % 1, cross = ((i * 0.5698 + 0.13) % 1) * ((along ? o.h : o.w) - 10) + 5;
    const x = along ? o.x + p * o.w : o.x + cross, y = along ? o.y + cross : o.y + p * o.h;
    if (!sim.water(x, y)) continue;
    const s = Math.sign(along ? wx : wy), len = on ? 22 : 9, bend = on ? Math.sin(k.t * 3 + i) * 2 : 0;
    g.lineStyle(2, 0xd9fbf6, Math.sin(p * Math.PI) * (on ? 0.6 : 0.2)); // held up by a wheel it stands still, pale and short
    if (along) g.lineBetween(x, y, x - s * len, y + bend).lineBetween(x, y, x - s * 6, y - 4).lineBetween(x, y, x - s * 6, y + 4);
    else g.lineBetween(x, y, x + bend, y - s * len).lineBetween(x, y, x - 4, y - s * 6).lineBetween(x, y, x + 4, y - s * 6);
  }
}

function lakeIce(sim: Sim, o: RoomObject, l: Layers, k: Look) {
  if (!sim.isDoorClosed(o)) return;
  const g = l.fixtures, v = k.view, from = Math.max(o.x, v.x - 20), to = Math.min(o.x + o.w, v.x + v.w + 20);
  if (to <= from) return;
  g.fillStyle(0x3f7fae).fillRect(from, o.y, to - from, o.h).fillStyle(0x8cc6e6, 0.5).fillRect(from, o.y, to - from, 34).fillStyle(0xeefaff).fillRect(from, o.y, to - from, 5);
  g.lineStyle(1.6, 0xe3f6ff, 0.5);
  for (let x = Math.ceil(from / 70) * 70; x < to; x += 70) g.lineBetween(x, o.y + 6, x + 22, o.y + 40).lineBetween(x + 22, o.y + 40, x + 10, o.y + 74).lineBetween(x + 22, o.y + 40, x + 48, o.y + 58);
  // three doubts, one light each once it has melted
  String(o.props.needs).split(',').forEach((n, i, all) => {
    const x = o.x + (o.w * (i + 1)) / (all.length + 1), y = o.y + 52, on = sim.isOn(n);
    g.fillStyle(0x1f4d73).fillCircle(x, y, 15).fillStyle(on ? LIGHT : 0x17213f).fillCircle(x, y, 10);
    if (on) l.shine.fillStyle(LIGHT, 0.3).fillCircle(x, y, 26 + Math.sin(k.t * 2 + i) * 2);
    else g.fillStyle(0xffb454, 0.8).fillEllipse(x - 3, y, 2, 5).fillEllipse(x + 3, y, 2, 5);
  });
}

/** A piece of the broken circle. Behind it lies a memory. */
function memory(sim: Sim, o: RoomObject, l: Layers, k: Look) {
  const gone = sim.isDone(String(o.props.flag)), g = l.shine, cx = o.x + 16, cy = o.y + 2 + Math.sin(k.t * 1.3) * 5, form: Form = o.props.key === 'sea' ? 'water' : o.props.key === 'glacier' ? 'ice' : 'steam';
  if (gone) return;
  for (const [r, a] of [[62, 0.07], [40, 0.12], [22, 0.25]]) g.fillStyle(LIGHT, a).fillCircle(cx, cy, r + Math.sin(k.t * 2) * 3);
  for (const [w, a] of [[11, 0.25], [4, 0.95]]) {
    g.lineStyle(w, FORM_COLOR[form], a);
    const from = k.t * 0.6;
    g.beginPath().arc(cx, cy, 25, from, from + 2.1).strokePath();
  }
  l.fixtures.fillStyle(0xffffff).fillCircle(cx, cy, 6.5).fillStyle(FORM_COLOR[form]).fillCircle(cx + 1.4, cy + 1.6, 4);
  for (let i = 0; i < 7; i++) {
    const a = k.t * 0.7 + i * 0.9, r = 34 + Math.sin(k.t + i * 2) * 13;
    g.fillStyle(0xffffff, 0.7).fillCircle(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 1.6);
  }
}

/** A lost little drop. */
export function drawNimling(g: G, x: number, y: number, size: number, a: number, t: number, color: number = FORM_COLOR.water) {
  const r = 6.5 * size, squash = 1 + Math.sin(t * 5) * 0.06, blink = t % 3.7 < 0.13 ? 0.2 : 1;
  g.fillStyle(0x0c3a4c, a).fillEllipse(x, y, (r * 2 + 2.4) / squash, r * 2 * squash + 2).fillTriangle(x - r * 0.8, y - r * 0.4, x + r * 0.8, y - r * 0.4, x + Math.sin(t * 3) * 1.2, y - r * 2.1);
  g.fillStyle(color, a).fillEllipse(x, y, (r * 2) / squash, r * 2 * squash).fillTriangle(x - r * 0.62, y - r * 0.5, x + r * 0.62, y - r * 0.5, x + Math.sin(t * 3) * 1.2, y - r * 1.8);
  g.fillStyle(0xffffff, 0.9 * a).fillCircle(x - r * 0.45, y - r * 0.45, r * 0.24);
  g.fillStyle(0x0b2430, a).fillEllipse(x - r * 0.3, y + r * 0.1, r * 0.3, r * 0.55 * blink).fillEllipse(x + r * 0.36, y + r * 0.1, r * 0.3, r * 0.55 * blink);
}

/** Only who comes near sees more of it than a glint now and then. */
function nimling(sim: Sim, o: RoomObject, l: Layers, k: Look) {
  if (sim.isDone(o.id)) return;
  const x = o.x + o.w / 2, y = o.y + o.h - 8, a = Math.max(0, Math.min(1, (132 - Math.hypot(sim.player.x - x, sim.player.y - y)) / 50));
  if (a > 0 && !k.hidden) {
    // In front of the painted cave, but behind the rock that hides it.
    l.fixtures.fillStyle(0xbffff2, 0.14 * a).fillCircle(x, y - 8, 13 + Math.sin(k.t * 3) * 1.5);
    drawNimling(l.fixtures, x, y - Math.abs(Math.sin(k.t * 4)) * 4, 1.15, a, k.t);
  }
  // the glint lies on the rock in front of it
  const q = (k.t + o.id * 1.7) % 5.5;
  if (q < 0.7 && !k.thin) {
    const s = Math.sin((q / 0.7) * Math.PI) * 4.5, gx = x + 7, gy = y - 9;
    l.glint.fillStyle(0xe8fffb, 0.7).fillTriangle(gx - s, gy, gx + s, gy, gx, gy - 1).fillTriangle(gx, gy - s, gx, gy + s, gx + 1, gy);
  }
}

/** Draws one object. Returns false for types it does not know. */
export function drawThing(sim: Sim, o: RoomObject, l: Layers, k: Look): boolean {
  if (!seen(k.view, o.x, o.y, o.w, o.h, 120)) return true;
  switch (o.type) {
    case 'lever': lever(sim, o, l, k); return true;
    case 'bolt': bolt(sim, o, l, k); return true;
    case 'drifter': drifter(sim, o, l, k); return true;
    case 'lens': lens(sim, o, l, k); return true;
    case 'glass': glass(sim, o, l); return true;
    case 'current': current(sim, o, l, k); return true;
    case 'lake': lakeIce(sim, o, l, k); return true;
    case 'memory': memory(sim, o, l, k); return true;
    case 'nimling': nimling(sim, o, l, k); return true;
  }
  return false;
}

// --- bodies -----------------------------------------------------------------

/** Texture of a body, or undefined if it is drawn by hand. */
export const lookOf = (b: Body) => (b.kind === 'mirror' ? `mirror${b.o.props.turn}` : b.kind === 'sponge' || b.kind === 'lift' ? undefined : b.kind);
export const THING_SCALE = (width: number) => THING / width;

export function drawSponge(b: Body, l: Layers, k: Look) {
  const g = l.fixtures, x = b.x - b.hw, y = b.y - b.hh, w = b.hw * 2, h = b.hh * 2, wet = b.n > 0, sway = Math.sin(k.t * 2 + b.x) * (wet ? 1.4 : 0.4);
  g.fillStyle(0x4a2c1a).fillRoundedRect(x - 1, y - 1, w + 2, h + 2, { tl: 10, tr: 10, bl: 3, br: 3 });
  g.fillStyle(wet ? 0xd98f4e : 0xe6b562).fillRoundedRect(x + 1, y + 1, w - 2, h - 2, { tl: 9, tr: 9, bl: 2, br: 2 });
  g.fillStyle(wet ? 0xf0b877 : 0xf6d592, 0.9).fillRoundedRect(x + 3, y + 2, w - 6, 6, 3);
  for (let i = 0; i < Math.round(h / 32) * 7; i++) {
    const px = x + 6 + ((i * 13.7) % (w - 12)), py = y + 11 + ((i * 23.3) % Math.max(4, h - 16));
    g.fillStyle(wet ? 0x5d8f98 : 0x8a5a2c, 0.75).fillEllipse(px + sway * (1 - (py - y) / h), py, 3.6 + (i % 3) * 1.3, 3 + (i % 2) * 1.6);
  }
  if (wet) for (let i = 0; i < 3; i++) { const q = (k.t * 0.5 + i / 3) % 1; g.fillStyle(0xbdf0ea, 0.8 * (1 - q)).fillCircle(x + 5 + i * (w - 10) / 2, y + h * q, 1.8); }
}

export function drawLift(sim: Sim, b: Body, l: Layers, k: Look) {
  const o = b.o, g = l.fixtures, x = b.x - b.hw, y = b.y - b.hh, w = b.hw * 2, on = sim.holds(String(o.props.needs ?? ''));
  const cx = o.x + o.w / 2, y0 = o.y + 8, x1 = cx + Number(o.props.dx ?? 0) * TILE, y1 = y0 + Number(o.props.dy ?? 0) * TILE, n = Math.round(Math.hypot(x1 - cx, y1 - y0) / 15);
  l.back.fillStyle(num(k.theme.glow), 0.25);
  for (let i = 0; i <= n; i++) l.back.fillCircle(cx + ((x1 - cx) * i) / n, y0 + ((y1 - y0) * i) / n, 1.5);
  g.fillStyle(num(k.theme.ink)).fillRoundedRect(x, y, w, b.hh * 2, 4).fillStyle(num(k.theme.wash)).fillRoundedRect(x + 3, y + 3, w - 6, b.hh * 2 - 6, 3);
  g.fillStyle(num(k.theme.edge)).fillRect(x + 2, y, w - 4, 3.4);
  g.lineStyle(2.4, on ? ON : 0x8aa0b0, 0.95);
  const s = Number(o.props.dy ?? 0) < 0 === (b.n < 1) ? -1 : 1, m = y + b.hh + 2; // points to where it goes next
  g.strokePoints([V(b.x - 7, m - s * 3), V(b.x, m + s * 4), V(b.x + 7, m - s * 3)]);
  if (on) l.shine.fillStyle(ON, 0.14).fillRect(x, y, w, b.hh * 2);
}

// --- smoke that hunts -------------------------------------------------------

export function drawChase(y: number, sim: Sim, l: Layers, k: Look) {
  const { room } = sim, g = l.front, top = y + 4;
  g.fillStyle(0x08070f, 0.97).fillRect(0, top + 22, room.w, Math.max(0, room.h - top - 22));
  for (const [dy, a] of [[-14, 0.25], [-4, 0.45], [8, 0.7]])
    for (let x = -20; x < room.w + 20; x += 34) g.fillStyle(0x0c0a18, a).fillCircle(x + Math.sin(k.t * 1.4 + x) * 12, top + 22 + dy + Math.sin(k.t * 2.1 + x / 40) * 9, 27);
}

// --- the last fight ---------------------------------------------------------

/** What water, ice and steam look like as a sign: a drop, a crystal, a cloud. Told apart by shape, not only by colour. */
function symbol(g: G, form: Form, x: number, y: number, r: number, a = 1) {
  g.fillStyle(FORM_COLOR[form], a);
  if (form === 'water') {
    const pts = [V(x, y - r * 1.25)];
    for (let i = -2; i <= 14; i++) { const q = (i / 12) * Math.PI; pts.push(V(x + Math.cos(q) * r * 0.78, y + r * 0.2 + Math.sin(q) * r * 0.78)); }
    g.fillPoints(pts, true);
  } else if (form === 'ice') {
    const pts = Array.from({ length: 6 }, (_, i) => V(x + Math.sin((i * Math.PI) / 3) * r, y - Math.cos((i * Math.PI) / 3) * r));
    g.fillPoints(pts, true).lineStyle(1.5, 0x4d86a8, a * 0.8);
    for (let i = 0; i < 6; i += 2) g.lineBetween(x, y, pts[i].x, pts[i].y);
  } else for (const [dx, dy, q] of [[-0.6, 0.25, 0.5], [0, -0.2, 0.66], [0.62, 0.2, 0.52], [0, 0.4, 0.5]]) g.fillCircle(x + dx * r, y + dy * r, q * r);
  g.fillStyle(0xffffff, a * 0.75).fillCircle(x - r * 0.28, y - r * 0.2, r * 0.17);
}

function flame(f: G, x: number, y: number, h: number, r: number, t: number, n: number, a: number) {
  for (let i = 0; i < n; i++) {
    const q = (t * (0.9 + (i % 3) * 0.25) + i / n) % 1;
    f.fillStyle([0xd8432b, 0xf08a3c, 0xffd47a][i % 3], a * (1 - q * 0.7)).fillCircle(x + Math.sin(i * 1.9 + t * 5) * r * 0.85 * (1 - q * 0.6), y - q * h, (1 - q) * r + 1);
  }
}

/** Centre of his ring. */
export const heart = heartOf;

export function drawDuel(sim: Sim, l: Layers, k: Look) {
  const d = sim.duel, a = sim.of('duel')[0];
  if (!d || !a) return;
  const g = l.shine, f = l.front, now = attackOf(d), { x: cx, y: cy } = heart(a), t = k.t, floor = a.y + a.h;
  if (!now) return;
  // The stopped circle of water around him: every attack that is won lets another piece of it flow.
  const all = PHASES[d.phase].length, piece = (Math.PI * 2) / all;
  for (let i = 0; i < all; i++) {
    const from = -Math.PI / 2 + i * piece + 0.05, to = from + piece - 0.1, won = i < d.step, here = i === d.step;
    f.lineStyle(9, 0x0a0814, 0.55).beginPath().arc(cx, cy, 168, from, to).strokePath();
    f.lineStyle(won ? 5 : 2.5, won ? ON : 0x8d9ad0, won ? 0.95 : here ? 0.5 + Math.sin(t * 4) * 0.25 : 0.4).beginPath().arc(cx, cy, 168, from, to).strokePath();
    if (won) { const q = from + ((t * 0.35 + i * 0.3) % 1) * (to - from); g.fillStyle(0xffffff, 0.8).fillCircle(cx + Math.cos(q) * 168, cy + Math.sin(q) * 168, 4); }
  }
  if ('time' in now && d.t > 0 && d.t < now.time) {
    // a circle closes around him: when it is gone, the time is up
    const left = 1 - d.t / now.time, hot = now.time - d.t < 1.6;
    f.lineStyle(5, 0x0a0814, 0.5).strokeCircle(cx, cy, 152).lineStyle(4, hot ? 0xff9a6b : 0xffe2b0, 0.95);
    f.beginPath().arc(cx, cy, 152, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left).strokePath();
  }

  // where the answers and the pieces of the ring wait; already faintly visible while he speaks
  const open = d.t >= 0;
  for (const s of signsOf(d, a)) {
    const y = s.y + Math.sin(t * 2 + s.x) * 3, big = s.form === 'any', r = big ? 30 : 19, a2 = open ? 1 : 0.4;
    g.fillStyle(big ? 0xffe2b0 : FORM_COLOR[s.form as Form], (open ? 0.2 : 0.08) + Math.sin(t * 4) * 0.04).fillCircle(s.x, y, r + 13);
    f.fillStyle(0x0a0814, 0.75 * a2).fillCircle(s.x, y, r).lineStyle(2.5, big ? 0xffe2b0 : FORM_COLOR[s.form as Form], a2);
    if (now.kind === 'answer') f.beginPath().arc(s.x, y, r, t * 0.8 + s.x, t * 0.8 + s.x + 4.2).strokePath(); // broken, like his ring
    else f.strokeCircle(s.x, y, r);
    if (!big) symbol(f, s.form as Form, s.x, y, 10.5, a2);
    else (['water', 'ice', 'steam'] as Form[]).forEach((form, i) => symbol(f, form, s.x + Math.cos(t + i * 2.094) * 14, y + Math.sin(t + i * 2.094) * 14, 7));
  }
  if (now.kind === 'answer') for (let i = 0; i < now.rounds + (now.heart ? 1 : 0); i++) { // one light per round
    const x = cx + (i - (now.rounds + (now.heart ? 1 : 0) - 1) / 2) * 22, y = cy + 190;
    f.fillStyle(0x0a0814, 0.7).fillCircle(x, y, 8).lineStyle(2, 0xffe2b0, 0.9).strokeCircle(x, y, 6.5);
    if (i < d.round) f.fillStyle(0xffe2b0).fillCircle(x, y, 4.4);
  }

  if (now.kind === 'heat' && d.t > 0) {
    const warm = d.t < WARN.heat;
    for (const i of firesOf(d)) {
      const p = spotAt(a, i);
      flame(f, p.x, p.y + 12, warm ? 12 : 66, warm ? 6 : 14, t + i, warm ? 5 : 22, warm ? 0.5 : 0.8);
      g.fillStyle(0xff7a3c, warm ? 0.12 : 0.2).fillCircle(p.x, p.y - 6, warm ? 30 : 50 + Math.sin(t * 9 + i) * 4);
    }
    for (const e of d.embers) {
      const p = emberAt(a, e), to = spotAt(a, e.to);
      f.lineStyle(2, 0xffb066, 0.4 + Math.sin(t * 16) * 0.3).strokeEllipse(to.x, to.y + 14, 34, 9); // where it will land
      for (let n = 5; n >= 0; n--) { const q = emberAt(a, { ...e, t: Math.max(0, e.t - n * 0.035) }); f.fillStyle(n ? 0xf08a3c : 0xffe08a, 1 - n * 0.16).fillCircle(q.x, q.y, 9 - n * 1.1); }
      g.fillStyle(0xff9a4c, 0.3).fillCircle(p.x, p.y, 24);
    }
  }

  const left = a.x - TILE, right = a.x + a.w + TILE; // the arena ends one tile before the walls
  if (now.kind === 'wind' && d.t > 0) {
    const { dir, blows } = windOf(d), soon = !blows, n = soon ? 12 : 34;
    for (let i = 0; i < n; i++) {
      const q = (t * (soon ? 0.5 : 1.5) + i * 0.7549) % 1, y = a.y + ((i * 0.5698) % 1) * a.h, x = dir > 0 ? a.x + q * a.w : a.x + (1 - q) * a.w, len = (soon ? 26 : 88) * -dir;
      f.lineStyle(soon ? 1.4 : 2.2, 0xe6ddff, Math.sin(q * Math.PI) * (soon ? 0.4 : 0.6)).lineBetween(x, y, x + len, y + Math.sin(i) * 3);
    }
    const deadly = blows;
    for (const s of [0, 1]) for (let i = 0; i < 9; i++) { // thorns of smoke on both walls
      const y = a.y + (i + 0.5) * (a.h / 9), x = s ? right : left, reach = TILE + (EDGE - 8) * Math.min(1, d.t / WARN.wind) * (0.8 + Math.sin(t * 4 + i * 1.7) * 0.2);
      f.fillStyle(0x120d26, deadly ? 0.95 : 0.6).fillTriangle(x, y - 26, x, y + 26, x + (s ? -reach : reach), y + Math.sin(t * 3 + i) * 7);
      if (deadly) f.lineStyle(1.6, 0xb08bff, 0.8).lineBetween(x, y - 26, x + (s ? -reach : reach), y + Math.sin(t * 3 + i) * 7);
    }
    for (const c of d.icicles) {
      const x = c.x + (c.t < HANG ? Math.sin(t * 60) * 1.6 : 0);
      if (c.t < HANG) f.fillStyle(0xcfe9f6, 0.1 + (c.t / HANG) * 0.16).fillRect(c.x - 8, c.y, 16, floor - c.y); // where it will fall
      f.fillStyle(0x2c5876).fillTriangle(x - 10, c.y - 20, x + 10, c.y - 20, x, c.y + 19).fillStyle(0xbfe2f4).fillTriangle(x - 7, c.y - 18, x + 7, c.y - 18, x, c.y + 14).fillStyle(0xffffff, 0.9).fillTriangle(x - 5, c.y - 17, x - 1, c.y - 17, x - 1, c.y + 6);
    }
  }

  if (now.kind === 'flood' && d.t > 0) {
    const h = floodOf(d);
    if (h > 0) {
      const y = floor - h, pts: Phaser.Math.Vector2[] = [];
      for (let x = left; x <= right; x += 16) pts.push(V(x, y + Math.sin(x / 26 + t * 4) * 3));
      f.fillStyle(0x0b0920, 0.74).fillPoints([...pts, V(right, floor), V(left, floor)], true).lineStyle(3, 0x9c7bff, 0.9).strokePoints(pts);
    } else for (let i = 0; i < 22; i++) {
      const q = (t * 0.9 + i * 0.7549) % 1;
      f.fillStyle(0x6f55c9, 0.8 * (1 - q)).fillCircle(a.x + ((i * 0.5698) % 1) * a.w, floor - q * 34, 4 * (1 - q) + 1);
    }
  }

  for (const h of d.ghosts) {
    // The sign on its chest shows which form beats it.
    const come = Math.min(1, Math.max(0, 1 + h.t / 0.9)), y = h.y + Math.sin(t * 3 + h.x / 60) * 3, face = Math.sign(sim.player.x - h.x) || 1;
    if (h.form === 'water') flame(f, h.x, y + 12, 50, 15 * come, t, 20, 0.85);
    else if (h.form === 'steam') {
      for (let i = 0; i < 7; i++) { const q = (i / 7) * Math.PI * 2 + t * 0.8, r = (i % 2 ? 17 : 24) * come; f.fillStyle(i % 2 ? 0x8fc4e2 : 0xe4f5fd, 0.9).fillTriangle(h.x + Math.cos(q - 0.35) * 9, y + Math.sin(q - 0.35) * 9, h.x + Math.cos(q + 0.35) * 9, y + Math.sin(q + 0.35) * 9, h.x + Math.cos(q) * r, y + Math.sin(q) * r); }
      f.fillStyle(0xbfe2f4).fillCircle(h.x, y, 13 * come);
    } else for (let i = 0; i < 9; i++) { const q = t * 1.3 + i * 0.7; f.fillStyle(i % 2 ? 0xd9d4ea : 0xb3a9cc, 0.42 * come).fillCircle(h.x + Math.cos(q) * 11, y + Math.sin(q * 1.4) * 9, 13 - (i % 3) * 2); }
    g.fillStyle(h.form === 'water' ? 0xff7a3c : h.form === 'steam' ? 0x9fdcff : 0xcabfff, 0.18 * come).fillCircle(h.x, y, 38);
    f.fillStyle(0x0a0814, 0.85 * come).fillCircle(h.x, y + 1, 11.5);
    symbol(f, h.form, h.x, y + 1.5, 7.5, come);
    f.fillStyle(0xfff3cf, come).fillEllipse(h.x - 6 + face * 2, y - 14, 4, 6).fillEllipse(h.x + 6 + face * 2, y - 14, 4, 6);
  }

  for (const s of d.shades) {
    for (let i = 0; i < 7; i++) { const b = t * 1.7 + i * 0.9; f.fillStyle(i % 3 ? 0x0f0b20 : 0x352a63, 0.55).fillCircle(s.x + Math.cos(b) * 8, s.y + Math.sin(b * 1.3) * 7, 10 - (i % 3)); }
    g.fillStyle(0x8f6bff, 0.24).fillCircle(s.x, s.y, 28);
    f.lineStyle(1.8, 0xb79bff, 0.75).strokeCircle(s.x, s.y, 17 + Math.sin(t * 5 + s.x) * 1.2);
    const e = Math.atan2(sim.player.y - s.y, sim.player.x - s.x);
    f.fillStyle(0xffd99a).fillEllipse(s.x - 4 + Math.cos(e) * 2, s.y + Math.sin(e) * 2, 4, 6.5).fillEllipse(s.x + 4.5 + Math.cos(e) * 2, s.y + Math.sin(e) * 2, 4, 6.5);
  }
}

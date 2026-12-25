import type { Room } from '../core/room';
import { T } from '../core/room';
import { TILE } from '../core/tuning';
import { alpha, canvas, rng, wash, type Theme } from './paint';

/**
 * Wind as a value that travels through the room from left to right: a steady breeze plus gusts.
 * Everything in the background asks for it at its own position, so gusts visibly pass by.
 * Purely visual. Wind that pushes Nim is a room object.
 */
export function breeze(x: number, t: number): number {
  const gust = Math.max(0, Math.sin(t * 0.55 - x / 330) + Math.sin(t * 0.23 - x / 900)) / 2;
  return 0.22 + gust * gust * 1.15 + Math.sin(t * 1.9 - x / 95) * 0.1;
}

/** A blade of grass (up) or a strand of root (down) with its own springy bend. */
export interface Blade { x: number; y: number; len: number; lean: number; width: number; color: string; alpha: number; bend: number; speed: number }

export function growBlades(room: Room, t: Theme): Blade[] {
  const rand = rng(room.id + 'grass'), out: Blade[] = [];
  const solid = (x: number, y: number) => room.tiles[y * room.cols + x] === T.solid;
  const add = (x: number, y: number, len: number, width: number, color: string, a: number) =>
    out.push({ x, y, len, lean: (rand() - 0.5) * 5, width, color, alpha: a, bend: 0, speed: 0 });
  const up = { moss: 7, deep: 2, mist: 3, ember: 0, snow: 0 }[t.growth];
  for (let y = 0; y < room.rows; y++)
    for (let x = 0; x < room.cols; x++) {
      if (!solid(x, y)) continue;
      if (y > 0 && !solid(x, y - 1))
        for (let i = 0; i < up; i++) add((x + rand()) * TILE, y * TILE + 1, 4 + rand() * (t.growth === 'moss' ? 9 : 12), 1.4, rand() < 0.3 ? t.glow : t.edge, t.growth === 'moss' ? 0.85 : 0.45);
      if (t.growth !== 'snow' && y < room.rows - 1 && !solid(x, y + 1) && rand() < 0.5)
        for (let i = 0; i < 2; i++) add((x + 0.1 + rand() * 0.8) * TILE, (y + 1) * TILE - 1, -(6 + rand() * 16), 1.4, t.growth === 'moss' ? t.edge : t.wash, 0.65);
    }
  return out;
}

export interface Fleck { x: number; y: number; depth: number; phase: number }
export const scatter = (room: Room, n: number): Fleck[] =>
  Array.from({ length: n }, () => ({ x: Math.random() * room.w, y: Math.random() * room.h, depth: 0.4 + Math.random() * 0.8, phase: Math.random() * 9 }));

/** Leaves drift, snow falls, embers rise, spores hover. All of them are carried by the breeze. */
export function driftFleck(f: Fleck, room: Room, t: Theme, time: number, dt: number) {
  const fall = { moss: 11, snow: 26, mist: 3, ember: -24, deep: -5 }[t.growth];
  f.x += breeze(f.x, time) * 62 * f.depth * dt;
  f.y += (fall * f.depth + Math.sin(time * 1.3 + f.phase) * 9) * dt;
  if (f.x > room.w + 8) { f.x = -8; f.y = Math.random() * room.h; }
  if (f.y > room.h + 8) f.y = -8;
  if (f.y < -8) f.y = room.h + 8;
}

/** One long soft bank of mist that slides through the hills. */
export function paintMistBank(t: Theme, seed: number): HTMLCanvasElement {
  const rand = rng('bank' + seed), w = 640, h = 150, [c, g] = canvas(w, h);
  for (let i = 0; i < 26; i++) {
    const x = 90 + rand() * (w - 180), edge = Math.min(x, w - x) / (w / 2);
    wash(g, x, 45 + rand() * 60, 24 + edge * 34, t.sky[2], 0.12 + rand() * 0.12, rand);
  }
  return c;
}

/** A tree (or bare stalk) with its foot at the bottom centre, so it can sway around it. */
export function paintTree(t: Theme, depth: number, variant: number): HTMLCanvasElement {
  const rand = rng(`tree${depth}${variant}${t.sky[0]}`), w = 90, h = 130, [c, g] = canvas(w, h), color = depth === 2 ? t.wash : t.sky[1];
  const len = 62 + rand() * 50, lean = (rand() - 0.5) * 14, bare = t.growth === 'ember' || t.growth === 'deep';
  g.strokeStyle = g.fillStyle = alpha(color, 1);
  g.lineCap = 'round';
  const at = (k: number) => [w / 2 + lean * k * k, h - len * k];
  for (let k = 0; k < 1; k += 0.1) {
    g.lineWidth = (3.6 + depth * 0.5) * (1 - k * 0.75);
    g.beginPath();
    g.moveTo(...(at(k) as [number, number]));
    g.lineTo(...(at(k + 0.1) as [number, number]));
    g.stroke();
  }
  for (let i = 0; i < (bare ? 3 : 7); i++) {
    const k = 0.5 + (i / 7) * 0.5, [x, y] = at(k), s = i % 2 ? 1 : -1, reach = 9 + rand() * 12;
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + s * reach * 0.5, y - 2, x + s * reach, y - 7);
    g.stroke();
    if (bare) continue;
    for (let n = 0; n < 9; n++) { // leaves as many small strokes instead of one blob
      g.beginPath();
      g.ellipse(x + s * reach * rand() + (rand() - 0.5) * 12, y - 6 + (rand() - 0.5) * 15, 2.5 + rand() * 4, 1.6 + rand() * 2.4, rand() * 3, 0, 7);
      g.fill();
    }
  }
  return c;
}

/** Half width of the drop at height v, in the coordinates of paintNim('water'). */
const DROP: [number, number][] = [];
for (const [a, b, c, d] of [[[0, -20], [3, -12], [14, -7], [14, 2]], [[14, 2], [14, 9.5], [8, 13], [0, 13]]])
  for (let i = 0; i <= 12; i++) {
    const k = i / 12, m = 1 - k, f = (n: 0 | 1) => m ** 3 * a[n] + 3 * m * m * k * b[n] + 3 * m * k * k * c[n] + k ** 3 * d[n];
    DROP.push([f(0), f(1)]);
  }
export function dropWidth(v: number): number {
  for (let i = 1; i < DROP.length; i++)
    if (v <= DROP[i][1]) {
      const [w0, v0] = DROP[i - 1], [w1, v1] = DROP[i];
      return v1 === v0 ? w1 : w0 + ((w1 - w0) * Math.max(0, v - v0)) / (v1 - v0);
    }
  return 0;
}

/** The water inside Nim: a surface that tilts against acceleration, overshoots and calms down. */
export class Slosh {
  tilt = 0;
  wave = 0;
  private tiltSpeed = 0;
  private waveSpeed = 0;
  private last = { vx: 0, vy: 0 };

  update(vx: number, vy: number, dt: number) {
    const push = Math.max(-260, Math.min(260, vx - this.last.vx)), hit = Math.max(-500, Math.min(500, vy - this.last.vy));
    this.last = { vx, vy };
    this.tiltSpeed += push * 0.055;
    this.waveSpeed += Math.abs(hit) > 60 ? hit * 0.1 : 0;
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.tiltSpeed += (-95 * this.tilt - 3.4 * this.tiltSpeed) * h;
      this.tilt += this.tiltSpeed * h;
      this.waveSpeed += (-190 * this.wave - 4.2 * this.waveSpeed) * h;
      this.wave += this.waveSpeed * h;
    }
    this.tilt = Math.max(-0.75, Math.min(0.75, this.tilt));
    this.wave = Math.max(-4, Math.min(4, this.wave));
  }

  /** Height of the surface at u (−14 to 14). */
  surface(u: number, t: number) {
    return -4.5 + this.tilt * u + this.wave * Math.cos((u / 14) * Math.PI) + Math.sin(u * 0.42 + t * 4) * 0.45;
  }
}

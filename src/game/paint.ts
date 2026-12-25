import { T, type Room } from '../core/room';
import { TILE } from '../core/tuning';

/** Paints rooms as watercolour at load time. No image files involved. */
export interface Theme { sky: [string, string, string]; ink: string; wash: string; edge: string; glow: string; growth: 'moss' | 'snow' | 'mist' | 'ember' | 'deep' }

export const THEMES: Record<string, Theme> = {
  spring: { sky: ['#173340', '#3f7f80', '#c9cfa4'], ink: '#10232b', wash: '#28505a', edge: '#86c79b', glow: '#f5e3ad', growth: 'moss' },
  frost: { sky: ['#1b2f52', '#5f8fb4', '#dfe9ea'], ink: '#15263f', wash: '#365a80', edge: '#f1f8fb', glow: '#e2f3ff', growth: 'snow' },
  mist: { sky: ['#2b2a4c', '#80688c', '#edbfae'], ink: '#1f1d36', wash: '#4c4468', edge: '#e6b3ac', glow: '#ffd9c4', growth: 'mist' },
  ember: { sky: ['#2a131f', '#83343a', '#ef9a55'], ink: '#1e0e18', wash: '#552634', edge: '#f2a35c', glow: '#ffc07a', growth: 'ember' },
  deep: { sky: ['#070f1f', '#173552', '#3f7f8f'], ink: '#060c18', wash: '#1b3450', edge: '#6aa3bd', glow: '#8fd3df', growth: 'deep' },
};
export const themeOf = (room: Room) => THEMES[room.theme] ?? THEMES.spring;

export const RES = 2;

type Rng = () => number;
export function rng(text: string): Rng {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return [c, c.getContext('2d')!];
}

export const alpha = (hex: string, a: number) => hex + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');

function blot(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, alpha(color, a));
  f.addColorStop(0.7, alpha(color, a * 0.7));
  f.addColorStop(0.92, alpha(color, a * 0.85)); // pigment gathers at the rim of a wash
  f.addColorStop(1, alpha(color, 0));
  g.fillStyle = f;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A wash without a rim, stretched and turned at random so it never reads as a circle. */
function wash(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number, rand: Rng) {
  g.save();
  g.translate(x, y);
  g.rotate((rand() - 0.5) * 0.7);
  g.scale(1.2 + rand() * 1.2, 0.45 + rand() * 0.4);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, r);
  f.addColorStop(0, alpha(color, a));
  f.addColorStop(0.5, alpha(color, a * 0.55));
  f.addColorStop(1, alpha(color, 0));
  g.fillStyle = f;
  g.fillRect(-r, -r, r * 2, r * 2);
  g.restore();
}

function rough(g: CanvasRenderingContext2D, x: number, y: number, r: number, rand: Rng) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, d = r * (0.7 + rand() * 0.5);
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.fill();
}

export function paintSky(room: Room): HTMLCanvasElement {
  const t = themeOf(room), rand = rng(room.id + 'sky'), w = room.w + 80, h = room.h + 80;
  const [c, g] = canvas(w, h);
  const f = g.createLinearGradient(0, 0, 0, h);
  t.sky.forEach((s, i) => f.addColorStop(i / 2, s));
  g.fillStyle = f;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const y = rand() * h;
    (i % 5 ? wash : blot)(g, rand() * w, y, 60 + rand() * 190, t.sky[rand() < 0.45 ? 1 : y > h / 2 ? 2 : 0], 0.07 + rand() * 0.2, rand);
  }
  const sx = w * (0.3 + rand() * 0.4), sy = h * (0.25 + rand() * 0.2);
  for (const [r, a] of [[260, 0.16], [150, 0.18], [62, 0.42]]) blot(g, sx, sy, r, t.glow, a);
  return c;
}

/** Layers of distant hills, each fading into mist at its foot. depth 0 = furthest. */
export function paintHills(room: Room, depth: number): HTMLCanvasElement {
  const t = themeOf(room), rand = rng(room.id + 'hill' + depth), w = room.w + 160, h = room.h + 80;
  const [c, g] = canvas(w, h);
  const base = h * (0.42 + depth * 0.17), p = [rand() * 9, rand() * 9, rand() * 9];
  const top = (x: number) => base + Math.sin(x / 170 + p[0]) * 46 + Math.sin(x / 61 + p[1]) * 17 + Math.sin(x / 23 + p[2]) * 5;
  const f = g.createLinearGradient(0, base - 60, 0, h);
  f.addColorStop(0, alpha(depth === 2 ? t.wash : t.sky[1], 0.55 + depth * 0.12));
  f.addColorStop(0.55, alpha(t.sky[1], 0.3));
  f.addColorStop(1, alpha(t.sky[2], 0.05));
  g.fillStyle = f;
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 4) g.lineTo(x, top(x) + rand() * 2.5);
  g.lineTo(w, h);
  g.fill();
  // slender shapes on the ridge: trees, spires or pipes depending on how they are read
  g.strokeStyle = g.fillStyle;
  for (let i = 0; i < 9 + depth * 4; i++) {
    const x = rand() * w, y = top(x) + 6, len = (24 + rand() * 60) * (0.6 + depth * 0.35), lean = (rand() - 0.5) * 14;
    g.lineWidth = 1.5 + rand() * 2 + depth;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x, y - len * 0.6, x + lean, y - len);
    g.stroke();
    if (t.growth !== 'ember' && t.growth !== 'deep')
      for (let k = 0; k < 5; k++) rough(g, x + lean * (0.5 + k * 0.12) + (rand() - 0.5) * 18, y - len * (0.6 + k * 0.11), 4 + rand() * 8, rand);
  }
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 26; i++) wash(g, rand() * w, base + rand() * h * 0.4, 30 + rand() * 90, rand() < 0.5 ? t.sky[2] : t.sky[0], 0.18, rand);
  return c;
}

export function paintTerrain(room: Room): HTMLCanvasElement {
  const t = themeOf(room), rand = rng(room.id + 'rock'), R = RES;
  const [c, g] = canvas(room.w * R, room.h * R);
  g.scale(R, R);
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < room.cols && y < room.rows;
  const rock = (x: number, y: number) =>
    room.tiles[Math.min(room.rows - 1, Math.max(0, y)) * room.cols + Math.min(room.cols - 1, Math.max(0, x))] === T.solid;

  g.fillStyle = t.ink;
  for (let y = 0; y < room.rows; y++)
    for (let x = 0; x < room.cols; x++) {
      if (!rock(x, y)) continue;
      const px = x * TILE, py = y * TILE;
      g.fillRect(px - 0.3, py - 0.3, TILE + 0.6, TILE + 0.6);
      // ragged brush edge, at most 3px beyond the hitbox
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        if (rock(x + dx, y + dy)) continue;
        for (let k = 0; k < 9; k++) {
          const a = rand() * TILE, r = 2.5 + rand() * 3.5;
          rough(g, dx ? px + (dx > 0 ? TILE - r * 0.6 : r * 0.6) : px + a, dy ? py + (dy > 0 ? TILE - r * 0.6 : r * 0.6 + 0.5) : py + a, r, rand);
        }
      }
    }

  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 90; i++) wash(g, rand() * room.w, rand() * room.h, 24 + rand() * 90, rand() < 0.6 ? t.wash : t.ink, 0.15 + rand() * 0.3, rand);
  // light catches the rock near open air
  for (let y = 0; y < room.rows; y++)
    for (let x = 0; x < room.cols; x++) {
      if (!rock(x, y)) continue;
      const up = inside(x, y - 1) && !rock(x, y - 1), side = !rock(x - 1, y) || !rock(x + 1, y);
      if (up) for (let k = 0; k < 3; k++) wash(g, (x + rand()) * TILE, y * TILE + 2 + rand() * 5, 16 + rand() * 14, t.edge, 0.2, rand);
      else if (side) wash(g, (x + 0.5) * TILE, (y + rand()) * TILE, 28, t.wash, 0.55, rand);
    }
  g.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    const x = rand() * room.w, y = rand() * room.h, len = 10 + rand() * 40;
    g.strokeStyle = alpha(rand() < 0.5 ? t.wash : t.edge, 0.05 + rand() * 0.09);
    g.lineWidth = 1 + rand() * 4;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + len / 2, y + (rand() - 0.5) * 12, x + len, y + (rand() - 0.5) * 8);
    g.stroke();
  }
  g.globalCompositeOperation = 'source-over';

  for (let y = 0; y < room.rows; y++)
    for (let x = 0; x < room.cols; x++) {
      const px = x * TILE, py = y * TILE, tile = room.tiles[y * room.cols + x];
      if (rock(x, y) && inside(x, y - 1) && !rock(x, y - 1)) topping(g, t, px, py, rand);
      if (rock(x, y) && inside(x, y + 1) && !rock(x, y + 1) && rand() < 0.55) hanging(g, t, px, py + TILE, rand);
      if (tile === T.grate) grate(g, t, px, py, rock(x, y - 1) || rock(x, y + 1) || room.tiles[(y - 1) * room.cols + x] === T.grate);
      if (tile === T.thorn) thorns(g, t, px, py, rand);
    }
  return c;
}

function topping(g: CanvasRenderingContext2D, t: Theme, x: number, y: number, rand: Rng) {
  const thick = t.growth === 'snow' ? 7 : t.growth === 'moss' ? 4.5 : 2.5;
  g.fillStyle = alpha(t.edge, t.growth === 'deep' ? 0.55 : 0.92);
  g.beginPath();
  g.moveTo(x - 1, y - 0.5);
  g.lineTo(x + TILE + 1, y - 0.5);
  for (let i = 8; i >= 0; i--) g.lineTo(x + (i / 8) * TILE + (i === 8 ? 1 : i === 0 ? -1 : 0), y + thick * (0.45 + rand() * 0.8));
  g.fill();
  if (t.growth !== 'moss') return;
  g.lineWidth = 1.3;
  for (let i = 0; i < 7; i++) {
    const gx = x + rand() * TILE, len = 3 + rand() * 7;
    g.strokeStyle = alpha(rand() < 0.3 ? t.glow : t.edge, 0.85);
    g.beginPath();
    g.moveTo(gx, y + 1);
    g.quadraticCurveTo(gx, y - len * 0.6, gx + (rand() - 0.5) * 6, y - len);
    g.stroke();
  }
}

function hanging(g: CanvasRenderingContext2D, t: Theme, x: number, y: number, rand: Rng) {
  for (let i = 0; i < 3; i++) {
    const gx = x + 3 + rand() * 26, len = 4 + rand() * 13;
    if (t.growth === 'snow') {
      g.fillStyle = alpha(t.edge, 0.7);
      g.beginPath();
      g.moveTo(gx - 2.5, y - 1);
      g.lineTo(gx + 2.5, y - 1);
      g.lineTo(gx, y + len);
      g.fill();
    } else {
      g.strokeStyle = alpha(t.growth === 'moss' ? t.edge : t.wash, 0.6);
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(gx, y - 1);
      g.quadraticCurveTo(gx + 3, y + len * 0.5, gx, y + len);
      g.stroke();
    }
  }
}

function grate(g: CanvasRenderingContext2D, t: Theme, x: number, y: number, upright: boolean) {
  g.save();
  g.translate(x + TILE / 2, y + TILE / 2);
  if (!upright) g.rotate(Math.PI / 2);
  g.fillStyle = t.ink;
  for (const k of [-12, -4, 4, 12]) g.fillRect(k - 2, -16, 4, 32);
  g.fillStyle = alpha(t.glow, 0.55);
  for (const k of [-12, -4, 4, 12]) g.fillRect(k - 2, -16, 1.2, 32);
  g.fillStyle = t.ink;
  g.fillRect(-16, -2, 32, 4);
  g.restore();
}

function thorns(g: CanvasRenderingContext2D, t: Theme, x: number, y: number, rand: Rng) {
  for (let i = 0; i < 6; i++) {
    const bx = x + 2 + i * 5.4, h = 15 + rand() * 9, lean = (rand() - 0.5) * 9;
    g.fillStyle = i % 2 ? '#8e2f4c' : '#5c1f3a';
    g.beginPath();
    g.moveTo(bx - 3, y + TILE + 1);
    g.quadraticCurveTo(bx - 1, y + TILE - h * 0.5, bx + lean, y + TILE - h);
    g.quadraticCurveTo(bx + 2, y + TILE - h * 0.4, bx + 4, y + TILE + 1);
    g.fill();
  }
  g.strokeStyle = t.ink;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x, y + TILE - 3);
  g.quadraticCurveTo(x + 16, y + TILE - 11, x + TILE, y + TILE - 3);
  g.stroke();
}

/** Cracked blocks are separate sprites because they can break. */
export function paintBlock(cracked: boolean): HTMLCanvasElement {
  const rand = rng('block' + cracked), [c, g] = canvas(TILE * RES, TILE * RES);
  g.scale(RES, RES);
  g.fillStyle = cracked ? '#5d5876' : '#a48f76';
  g.fillRect(0, 0, TILE, TILE);
  for (let i = 0; i < 14; i++) blot(g, rand() * 32, rand() * 32, 6 + rand() * 10, rand() < 0.5 ? '#d8ccb8' : '#2a2438', 0.2);
  g.strokeStyle = cracked ? '#e8def5' : '#3d3029';
  g.lineWidth = cracked ? 1.8 : 1.2;
  for (const [x0, y0] of cracked ? [[0, 6], [32, 12], [14, 32]] : [[6, 0], [32, 20]]) {
    g.beginPath();
    g.moveTo(x0, y0);
    for (let i = 1; i <= 3; i++) g.lineTo(x0 + ((16 - x0) * i) / 3 + (rand() - 0.5) * 7, y0 + ((16 - y0) * i) / 3 + (rand() - 0.5) * 7);
    g.stroke();
  }
  g.strokeStyle = '#00000055';
  g.lineWidth = 2;
  g.strokeRect(0, 0, TILE, TILE);
  return c;
}

/** Paper grain laid over the whole picture. */
export function paintPaper(w: number, h: number): HTMLCanvasElement {
  const rand = rng('paper'), [c, g] = canvas(w, h), img = g.createImageData(c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = rand();
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v > 0.5 ? 255 : 0;
    img.data[i + 3] = Math.abs(v - 0.5) * 22;
  }
  g.putImageData(img, 0, 0);
  const f = g.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, w * 0.62);
  f.addColorStop(0, '#0a121c00');
  f.addColorStop(1, '#0a121c55');
  g.fillStyle = f;
  g.fillRect(0, 0, w, h);
  return c;
}

export function paintPuff(size: number, hard: boolean): HTMLCanvasElement {
  const [c, g] = canvas(size, size), r = size / 2, f = g.createRadialGradient(r, r, 0, r, r, r);
  f.addColorStop(0, '#ffffffff');
  f.addColorStop(hard ? 0.75 : 0.35, hard ? '#ffffffee' : '#ffffff88');
  f.addColorStop(1, '#ffffff00');
  g.fillStyle = f;
  g.fillRect(0, 0, size, size);
  return c;
}

/**
 * Maddler: a hooded figure, painted as one clear silhouette with a lit rim, that dissolves into mist.
 * Eyes and the broken ring behind him are drawn live. Drawn at double size; the face is at (320, 150).
 */
export function paintMaddler(): HTMLCanvasElement {
  const rand = rng('maddler'), w = 640, h = 560, m = w / 2, [c, g] = canvas(w * RES, h * RES);
  g.scale(RES, RES);
  g.lineCap = g.lineJoin = 'round';

  const side = (s: number) => {
    g.bezierCurveTo(m + s * 40, 44, m + s * 74, 92, m + s * 76, 150); // hood
    g.bezierCurveTo(m + s * 77, 186, m + s * 62, 204, m + s * 72, 220); // neck
    g.bezierCurveTo(m + s * 122, 232, m + s * 158, 262, m + s * 176, 330); // shoulder
    g.bezierCurveTo(m + s * 196, 410, m + s * 214, 480, m + s * 268, h); // sleeve
  };
  const figure = () => {
    g.beginPath();
    g.moveTo(m, 34);
    side(1);
    g.lineTo(m - 268, h); // along the hem, then the left side from bottom to top
    g.bezierCurveTo(m - 214, 480, m - 196, 410, m - 176, 330);
    g.bezierCurveTo(m - 158, 262, m - 122, 232, m - 72, 220);
    g.bezierCurveTo(m - 62, 204, m - 77, 186, m - 76, 150);
    g.bezierCurveTo(m - 74, 92, m - 40, 44, m, 34);
    g.closePath();
  };

  const body = g.createLinearGradient(0, 30, 0, h);
  body.addColorStop(0, '#2a2450');
  body.addColorStop(0.3, '#17142f');
  body.addColorStop(1, '#0c0b1c');
  g.fillStyle = body;
  figure();
  g.fill();

  g.save();
  figure();
  g.clip();
  for (let i = 0; i < 60; i++) wash(g, m + (rand() - 0.5) * 460, 40 + rand() * 500, 30 + rand() * 70, rand() < 0.5 ? '#3d3570' : '#080714', 0.16, rand);
  // long folds that fall from the neck and spread towards the hem
  for (let i = 0; i < 34; i++) {
    const k = (i / 33) * 2 - 1 + (rand() - 0.5) * 0.05, y = 232 + Math.abs(k) * 48, light = i % 3 === 0;
    for (let n = 0; n < 4; n++) {
      g.strokeStyle = alpha(light ? '#7d74bd' : '#04030b', light ? 0.07 : 0.13);
      g.lineWidth = 2 + n * 4;
      g.beginPath();
      g.moveTo(m + k * 66, y);
      g.bezierCurveTo(m + k * 112, y + 80, m + k * 168, y + 170, m + k * 240, h);
      g.stroke();
    }
  }
  // moonlight along the outline: wide and faint first, then narrow and bright
  for (const [width, a] of [[26, 0.05], [15, 0.08], [7, 0.16], [2.6, 0.5]]) {
    g.strokeStyle = alpha('#a9b6f2', a);
    g.lineWidth = width;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(m, 34);
      side(s);
      g.stroke();
    }
  }
  g.restore();

  // the hollow of the hood, with a soft inner fold around it
  for (const [grow, color, a] of [[13, '#4a4286', 0.5], [7, '#1b1738', 0.9], [0, '#030208', 1]] as const) {
    g.fillStyle = alpha(color, a);
    g.beginPath();
    g.moveTo(m, 78 - grow * 1.5);
    for (const s of [1, -1]) {
      if (s === 1) g.bezierCurveTo(m + 34 + grow, 88 - grow, m + 54 + grow, 122, m + 50 + grow, 160);
      if (s === 1) g.bezierCurveTo(m + 46 + grow, 192, m + 20, 208 + grow, m, 212 + grow);
      if (s === -1) g.bezierCurveTo(m - 20, 208 + grow, m - 46 - grow, 192, m - 50 - grow, 160);
      if (s === -1) g.bezierCurveTo(m - 54 - grow, 122, m - 34 - grow, 88 - grow, m, 78 - grow * 1.5);
    }
    g.fill();
  }

  g.globalCompositeOperation = 'destination-in';
  const fade = g.createLinearGradient(0, 270, 0, h - 10);
  fade.addColorStop(0, '#000000ff');
  fade.addColorStop(0.55, '#00000099');
  fade.addColorStop(1, '#00000000');
  g.fillStyle = fade;
  g.fillRect(0, 0, w, h);
  return c;
}

export const NIM = 48; // px in the world covered by one Nim texture

/** Nim as a glossy body. The sky of the current room is mirrored in it, upside down as in a real drop. */
export function paintNim(form: 'water' | 'ice', t: Theme): HTMLCanvasElement {
  const K = 4, [c, g] = canvas(NIM * K, NIM * K);
  g.scale(K, K);
  g.translate(NIM / 2, NIM / 2);
  g.lineJoin = 'round';
  return form === 'water' ? (waterBody(g, t), c) : (iceBody(g, t), c);
}

function waterBody(g: CanvasRenderingContext2D, t: Theme) {
  const drop = () => {
    g.beginPath();
    g.moveTo(0, -20);
    g.bezierCurveTo(3, -12, 14, -7, 14, 2);
    g.bezierCurveTo(14, 9.5, 8, 13, 0, 13);
    g.bezierCurveTo(-8, 13, -14, 9.5, -14, 2);
    g.bezierCurveTo(-14, -7, -3, -12, 0, -20);
    g.closePath();
  };
  const body = g.createRadialGradient(2, 5, 1, 0, 0, 20);
  body.addColorStop(0, '#8ff0e4');
  body.addColorStop(0.45, '#3fb6b6');
  body.addColorStop(0.8, '#1a7787');
  body.addColorStop(1, '#0c4457');
  drop();
  g.fillStyle = body;
  g.fill();
  g.save();
  g.clip();
  // mirrored surroundings: ground above, bright horizon and sky below
  const env = g.createLinearGradient(0, -15, 0, 13);
  env.addColorStop(0, alpha(t.ink, 0.65));
  env.addColorStop(0.42, alpha(t.wash, 0.25));
  env.addColorStop(0.62, alpha(t.sky[2], 0.1));
  env.addColorStop(0.9, alpha(t.sky[2], 0.75));
  env.addColorStop(1, alpha(t.sky[1], 0.5));
  g.fillStyle = env;
  g.fillRect(-20, -22, 40, 40);
  g.fillStyle = alpha(t.ink, 0.28); // the horizon line, bent by the curve of the drop
  g.beginPath();
  g.moveTo(-15, -4);
  g.quadraticCurveTo(0, 1, 15, -4);
  g.quadraticCurveTo(0, -3, -15, -4);
  g.fill();
  const caustic = g.createRadialGradient(4, 9, 0, 4, 9, 9); // light gathered at the bottom
  caustic.addColorStop(0, '#f4fff4e6');
  caustic.addColorStop(1, '#f4fff400');
  g.fillStyle = caustic;
  g.fillRect(-14, -2, 30, 18);
  g.restore();
  g.lineWidth = 1.1;
  g.strokeStyle = '#0a3a4acc';
  drop();
  g.stroke();
  g.lineWidth = 1.2; // bright inner rim on the shaded side
  g.strokeStyle = '#d6fffab3';
  g.beginPath();
  g.moveTo(12, 0.5);
  g.bezierCurveTo(12.3, 7, 7.5, 11.2, 1, 11.4);
  g.stroke();
}

function iceBody(g: CanvasRenderingContext2D, t: Theme) {
  const outer = [0, 1, 2, 3, 4, 5].map((i) => [Math.cos((i / 6) * Math.PI * 2 + Math.PI / 6) * 15.5, Math.sin((i / 6) * Math.PI * 2 + Math.PI / 6) * 15.5]);
  const inner = outer.map(([x, y]) => [x * 0.56, y * 0.56]);
  // every facet mirrors a different piece of the room
  const tones = [t.sky[1], t.wash, t.sky[1], '#ffffff', '#ffffff', t.sky[2]], light = [0.35, 0.5, 0.45, 0.65, 0.95, 0.6];
  const poly = (pts: number[][]) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); };
  poly(outer);
  g.fillStyle = '#8fc4e2';
  g.fill();
  outer.forEach((p, i) => {
    const n = (i + 1) % 6, q = outer[n], f = g.createLinearGradient(p[0], p[1], inner[n][0], inner[n][1]);
    f.addColorStop(0, alpha(tones[i], light[i]));
    f.addColorStop(1, alpha('#d8f1ff', light[i] * 0.55));
    poly([p, q, inner[n], inner[i]]);
    g.fillStyle = f;
    g.fill();
  });
  const face = g.createLinearGradient(-8, -9, 8, 9);
  face.addColorStop(0, '#f6fdff');
  face.addColorStop(0.42, '#c3e6f7');
  face.addColorStop(0.5, '#eefaff');
  face.addColorStop(0.58, '#a6d3ec');
  face.addColorStop(1, '#6faed3');
  poly(inner);
  g.fillStyle = face;
  g.fill();
  g.strokeStyle = '#ffffffcc';
  g.lineWidth = 0.7;
  g.stroke();
  inner.forEach((p, i) => { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(outer[i][0], outer[i][1]); g.stroke(); });
  g.lineWidth = 1.3;
  poly(outer);
  g.stroke();
}

/** Steam as mother-of-pearl: a soft ball, bright on one side, with a hint of the room's colours. */
export function paintPearl(t: Theme): HTMLCanvasElement {
  const n = 96, r = n / 2, [c, g] = canvas(n, n), soft = g.createRadialGradient(r, r, 0, r, r, r);
  soft.addColorStop(0, '#ffe9e2ff');
  soft.addColorStop(0.5, '#f7cdc3cc');
  soft.addColorStop(1, '#f2b5a700');
  g.fillStyle = soft;
  g.fillRect(0, 0, n, n);
  g.globalCompositeOperation = 'source-atop';
  for (const [x, y, size, color, a] of [[r * 0.65, r * 0.6, 34, '#ffffff', 0.95], [r * 1.35, r * 1.4, 36, t.sky[1], 0.45], [r * 1.4, r * 0.7, 26, '#d9c8ff', 0.6], [r * 0.6, r * 1.4, 26, '#c5f2ea', 0.55]] as const) {
    const f = g.createRadialGradient(x, y, 0, x, y, size);
    f.addColorStop(0, alpha(color, a));
    f.addColorStop(1, alpha(color, 0));
    g.fillStyle = f;
    g.fillRect(0, 0, n, n);
  }
  return c;
}

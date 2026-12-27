import { SKINS, type Skin } from '../data/skins';
import { T, type Room } from '../core/room';
import { TILE } from '../core/tuning';

/** Paints rooms as watercolour at load time. No image files involved. */
export interface Theme { sky: [string, string, string]; ink: string; wash: string; edge: string; glow: string; growth: 'moss' | 'snow' | 'mist' | 'ember' | 'deep';
  /** Shape of the distant layers. Default: hills with trees. */
  far?: 'waves' | 'peaks' | 'clouds' | 'pillars' }

export const THEMES: Record<string, Theme> = {
  spring: { sky: ['#173340', '#3f7f80', '#c9cfa4'], ink: '#10232b', wash: '#28505a', edge: '#86c79b', glow: '#f5e3ad', growth: 'moss' },
  frost: { sky: ['#1b2f52', '#5f8fb4', '#dfe9ea'], ink: '#15263f', wash: '#365a80', edge: '#f1f8fb', glow: '#e2f3ff', growth: 'snow' },
  mist: { sky: ['#2b2a4c', '#80688c', '#edbfae'], ink: '#1f1d36', wash: '#4c4468', edge: '#e6b3ac', glow: '#ffd9c4', growth: 'mist' },
  ember: { sky: ['#2a131f', '#83343a', '#ef9a55'], ink: '#1e0e18', wash: '#552634', edge: '#f2a35c', glow: '#ffc07a', growth: 'ember' },
  deep: { sky: ['#070f1f', '#173552', '#3f7f8f'], ink: '#060c18', wash: '#1b3450', edge: '#6aa3bd', glow: '#8fd3df', growth: 'deep' },
  // chapter 2: waves that stopped in the middle of breaking
  sea: { sky: ['#14304a', '#4f8f9c', '#e6d3ad'], ink: '#0e2231', wash: '#2a5266', edge: '#9fd0c4', glow: '#ffe7b8', growth: 'mist', far: 'waves' },
  wreck: { sky: ['#1d2a3a', '#5a7f80', '#c9b48c'], ink: '#17191f', wash: '#4a4236', edge: '#c2a878', glow: '#ffdf9e', growth: 'deep', far: 'waves' },
  coral: { sky: ['#1c2c4e', '#5e8fa6', '#f0b9a0'], ink: '#1a1a33', wash: '#5b3f5e', edge: '#ef9f8e', glow: '#ffd3bd', growth: 'moss', far: 'waves' },
  // chapter 3: ice above, light far away
  glacier: { sky: ['#122a4a', '#4f86b8', '#d6ecf2'], ink: '#102540', wash: '#2f6190', edge: '#f4fbff', glow: '#eafaff', growth: 'snow', far: 'peaks' },
  cave: { sky: ['#0b1930', '#25507a', '#6fa8c4'], ink: '#0a172b', wash: '#274a72', edge: '#b9def0', glow: '#c6f0ff', growth: 'snow', far: 'pillars' },
  aurora: { sky: ['#0d1a3a', '#2f6f7e', '#a8e0b8'], ink: '#0f1c38', wash: '#34537e', edge: '#eefaf6', glow: '#c9ffd9', growth: 'snow', far: 'peaks' },
  // chapter 4: nothing below but clouds
  sky: { sky: ['#33507e', '#8fb0cc', '#fbe3c4'], ink: '#28365a', wash: '#5f7399', edge: '#f6ead8', glow: '#fff0cf', growth: 'mist', far: 'clouds' },
  pipes: { sky: ['#2c2c44', '#7a6a78', '#e2b083'], ink: '#1f1c2b', wash: '#55434a', edge: '#d99a68', glow: '#ffd7a3', growth: 'ember', far: 'clouds' },
  storm: { sky: ['#171a33', '#474a78', '#a79bb8'], ink: '#14152a', wash: '#3b3c63', edge: '#b7aed6', glow: '#dcd3ff', growth: 'mist', far: 'clouds' },
  // memories, and the end
  memory: { sky: ['#3a3557', '#a5868f', '#ffe3bd'], ink: '#2b2743', wash: '#6d5a70', edge: '#ffdcae', glow: '#fff1cc', growth: 'mist', far: 'clouds' },
  question: { sky: ['#07070f', '#241f45', '#6d5d93'], ink: '#08070f', wash: '#2a2348', edge: '#9d8fd0', glow: '#cbbcff', growth: 'deep', far: 'pillars' },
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

/** From one colour to the other, k = 0 to 1. */
const mix = (a: string, b: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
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
export function wash(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number, rand: Rng) {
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

/** What only one kind of sky has: standing foam, northern lights, or the pieces of a broken circle. */
function omen(g: CanvasRenderingContext2D, t: Theme, name: string, w: number, h: number, rand: Rng) {
  if (name === 'aurora' || name === 'glacier')
    for (let b = 0; b < 3; b++) {
      const y0 = h * (0.12 + b * 0.1), p = rand() * 9;
      for (let x = 0; x < w; x += 5) {
        const y = y0 + Math.sin(x / 150 + p) * 34 + Math.sin(x / 47 + p * 2) * 9, len = 60 + 50 * Math.sin(x / 83 + p) + rand() * 26;
        const f = g.createLinearGradient(0, y - len, 0, y + 14);
        f.addColorStop(0, alpha(t.glow, 0)); f.addColorStop(0.8, alpha(b % 2 ? '#8fe8d8' : t.glow, name === 'aurora' ? 0.17 : 0.07)); f.addColorStop(1, alpha(t.glow, 0));
        g.fillStyle = f;
        g.fillRect(x, y - len, 5.5, len + 14);
      }
    }
  if (name === 'question')
    for (let i = 0; i < 11; i++) {
      const r = 60 + rand() * 260, from = rand() * 7;
      g.strokeStyle = alpha(i % 3 ? t.edge : t.glow, 0.05 + rand() * 0.1);
      g.lineWidth = 2 + rand() * 9;
      g.beginPath();
      g.arc(w * (0.15 + rand() * 0.7), h * (0.2 + rand() * 0.5), r, from, from + 0.5 + rand() * 1.6);
      g.stroke();
    }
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
  omen(g, t, room.theme, w, h, rand);
  vignette(g, w, h);
  grain(g, w, h);
  return c;
}

/** Height of the ridge of one layer of hills, in the coordinates of its picture. */
export function ridge(room: Room, depth: number) {
  const rand = rng(room.id + 'hill' + depth), p = [rand() * 9, rand() * 9, rand() * 9], base = (room.h + 80) * (0.42 + depth * 0.17);
  const swell = (x: number) => Math.sin(x / 170 + p[0]) * 46;
  switch (themeOf(room).far) {
    // steep on one side, hollow on the other, as if about to break
    case 'waves': return (x: number) => { const k = ((x / (210 + depth * 60) + p[0]) % 1 + 1) % 1; return base + 26 - 96 * k ** 2.6 * (k > 0.93 ? (1 - k) / 0.07 : 1) + Math.sin(x / 41 + p[1]) * 4; };
    case 'peaks': return (x: number) => base + 20 - Math.abs(((x / 155 + p[0]) % 2 + 2) % 2 - 1) * 92 - Math.abs(((x / 53 + p[1]) % 2 + 2) % 2 - 1) * 26 + Math.sin(x / 11) * 2;
    case 'clouds': return (x: number) => base - Math.abs(Math.sin(x / 74 + p[1])) * 42 - Math.abs(Math.sin(x / 31 + p[2])) * 15 + swell(x) * 0.6 + 30;
    case 'pillars': return (x: number) => base + 70 - 170 * Math.max(0, Math.sin(x / (52 + depth * 14) + p[0])) ** 6 - 60 * Math.max(0, Math.sin(x / 31 + p[1])) ** 4;
  }
  return (x: number) => base + swell(x) + Math.sin(x / 61 + p[1]) * 17 + Math.sin(x / 23 + p[2]) * 5;
}

/** Layers of distant hills, each fading into mist at its foot. depth 0 = furthest. */
export function paintHills(room: Room, depth: number): HTMLCanvasElement {
  const t = themeOf(room), rand = rng(room.id + 'ground' + depth), top = ridge(room, depth), w = room.w + 160, h = room.h + 80;
  const [c, g] = canvas(w, h);
  const base = h * (0.42 + depth * 0.17);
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
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 26; i++) wash(g, rand() * w, base + rand() * h * 0.4, 30 + rand() * 90, rand() < 0.5 ? t.sky[2] : t.sky[0], 0.18, rand);
  vignette(g, w, h);
  grain(g, w, h);
  return c;
}

export function paintTerrain(room: Room, R = RES): HTMLCanvasElement {
  const t = themeOf(room), rand = rng(room.id + 'rock');
  const [c, g] = canvas(room.w * R, room.h * R);
  g.scale(R, R);
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < room.cols && y < room.rows;
  // hidden chambers look like the rock around them
  const rock = (x: number, y: number) => {
    const v = room.tiles[Math.min(room.rows - 1, Math.max(0, y)) * room.cols + Math.min(room.cols - 1, Math.max(0, x))];
    return v === T.solid || v === T.veil;
  };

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

  const tides = room.objects.filter((o) => o.type === 'tide'), flooded = (x: number, y: number) => tides.some((o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
  for (let y = 0; y < room.rows; y++)
    for (let x = 0; x < room.cols; x++) {
      const px = x * TILE, py = y * TILE, tile = room.tiles[y * room.cols + x];
      if (rock(x, y) && inside(x, y - 1) && !rock(x, y - 1)) topping(g, t, px, py, rand);
      if (t.growth === 'snow' && rock(x, y) && inside(x, y + 1) && !rock(x, y + 1) && rand() < 0.55) icicles(g, t, px, py + TILE, rand);
      if (tile === T.grate) grate(g, t, px, py, rock(x, y - 1) || rock(x, y + 1) || room.tiles[(y - 1) * room.cols + x] === T.grate);
      if (tile === T.thorn) thorns(g, t, px, py, rand, flooded(px, py));
      if (tile === T.vent) pipe(g, room, x, y);
      if (tile === T.cloud) cloud(g, t, px, py, rand, room.tiles[y * room.cols + x - 1] === T.cloud, room.tiles[y * room.cols + x + 1] === T.cloud);
    }
  vignette(g, room.w, room.h);
  grain(g, room.w, room.h);
  return c;
}

/** The painted rock in front of a hidden chamber. It fades once Nim is behind it. */
export interface Curtain { art: HTMLCanvasElement; x: number; y: number; w: number; h: number }

/** Tiles in one patch of rock. */
export const PATCH = { w: 5, h: 4 };

/** The patches with hidden chambers as they look while those are shut. To be taken before `cutCurtains`. */
export function wholePatches(room: Room, painted: HTMLCanvasElement) {
  const out = new Map<string, HTMLCanvasElement>(), S = TILE * RES;
  room.tiles.forEach((v, i) => {
    if (v !== T.veil) return;
    // the ragged edge of a chamber can reach into the next patch
    for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) {
      const x = (i % room.cols) + dx, y = Math.floor(i / room.cols) + dy;
      if (x < 0 || y < 0 || x >= room.cols || y >= room.rows) continue;
      const c = x - (x % PATCH.w), r = y - (y % PATCH.h), name = `${c},${r}`;
      if (out.has(name)) continue;
      const w = Math.min(PATCH.w, room.cols - c) * S, h = Math.min(PATCH.h, room.rows - r) * S, [art, g] = canvas(w, h);
      g.drawImage(painted, c * S, r * S, w, h, 0, 0, w, h);
      out.set(name, art);
    }
  });
  return out;
}

/** Takes the rock in front of the hidden chambers out of the painting and leaves a dim cave there. */
export function cutCurtains(room: Room, painted: HTMLCanvasElement): Curtain[] {
  const out: Curtain[] = [], left = new Set<number>(), t = themeOf(room), g = painted.getContext('2d')!, m = 4;
  room.tiles.forEach((v, i) => { if (v === T.veil) left.add(i); });
  for (const first of left) {
    // chambers are rectangles, one tile high or wide in most cases
    const x0 = first % room.cols, y0 = Math.floor(first / room.cols);
    let c = 1, r = 1;
    while (left.has(first + c) && x0 + c < room.cols) c++;
    while (left.has(first + r * room.cols)) r++;
    for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) left.delete(first + y * room.cols + x);
    const x = x0 * TILE - m, y = y0 * TILE - m, w = c * TILE + m * 2, h = r * TILE + m * 2, box = [x * RES, y * RES, w * RES, h * RES] as const;
    const [art, a] = canvas(w * RES, h * RES);
    a.drawImage(painted, ...box, 0, 0, w * RES, h * RES);
    out.push({ art, x, y, w, h });
    g.save();
    g.resetTransform();
    g.clearRect(...box);
    const rand = rng(`${room.id}cave${first}`);
    g.beginPath(); g.rect(...box); g.clip();
    g.scale(RES, RES);
    g.fillStyle = mix(t.ink, t.sky[1], 0.5);
    g.fillRect(x, y, w, h);
    for (let i = 0; i < 5 + c * 2; i++) wash(g, x + rand() * w, y + rand() * h, 12 + rand() * 22, rand() < 0.5 ? t.sky[2] : t.wash, 0.14, rand);
    // uneven walls, except where the way in is
    const open = (cx: number, cy: number) => { const v = room.tiles[cy * room.cols + cx]; return v !== undefined && v !== T.solid && v !== T.veil; };
    g.fillStyle = t.ink;
    for (let cy = y0; cy < y0 + r; cy++) for (let cx = x0; cx < x0 + c; cx++)
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        if (room.tiles[(cy + dy) * room.cols + cx + dx] === T.veil) continue;
        if (open(cx + dx, cy + dy)) continue;
        const px = cx * TILE, py = cy * TILE;
        g.fillRect(dx > 0 ? px + TILE - 1 : px - (dx < 0 ? m : 0), dy > 0 ? py + TILE - 1 : py - (dy < 0 ? m : 0), dx ? m + 1 : TILE, dy ? m + 1 : TILE);
        for (let k = 0; k < 8; k++) { const q = rand() * TILE, s = 1.6 + rand() * 2.6; rough(g, dx ? px + (dx > 0 ? TILE : 0) : px + q, dy ? py + (dy > 0 ? TILE : 0) : py + q, s, rand); }
      }
    g.restore();
    // The cave may only lie where the rock in front of it is painted. Otherwise its outline would show beside the ragged edge and give it away.
    g.save();
    g.resetTransform();
    const [cave, q] = canvas(w * RES, h * RES);
    q.drawImage(painted, ...box, 0, 0, w * RES, h * RES);
    q.globalCompositeOperation = 'destination-in';
    q.drawImage(art, 0, 0);
    // towards open air nothing stays beyond the ragged edge, once the rock is gone
    q.globalCompositeOperation = 'destination-out';
    const all = (n: number, at: (i: number) => [number, number]) => Array.from({ length: n }, (_, i) => open(...at(i))).every(Boolean), W = w * RES, H = h * RES, M = m * RES;
    const sides: [boolean, number, number, number, number][] = [
      [all(c, (i) => [x0 + i, y0 - 1]), M, 0, W - 2 * M, M], [all(c, (i) => [x0 + i, y0 + r]), M, H - M, W - 2 * M, M],
      [all(r, (i) => [x0 - 1, y0 + i]), 0, M, M, H - 2 * M], [all(r, (i) => [x0 + c, y0 + i]), W - M, M, M, H - 2 * M],
    ];
    for (const [free, ...at] of sides) if (free) q.fillRect(...at);
    // closed sides and corners belong to the tiles around it and stay as they were painted
    q.globalCompositeOperation = 'source-over';
    const corners = [[0, 0], [W - M, 0], [0, H - M], [W - M, H - M]].map(([cx, cy]) => [cx, cy, M, M] as [number, number, number, number]);
    for (const at of [...sides.filter(([free]) => !free).map(([, ...at]) => at), ...corners]) { q.clearRect(...at); q.drawImage(art, ...at, ...at); a.clearRect(...at); }
    g.clearRect(...box);
    g.drawImage(cave, box[0], box[1]);
    g.restore();
  }
  return out;
}

function topping(g: CanvasRenderingContext2D, t: Theme, x: number, y: number, rand: Rng) {
  const thick = t.growth === 'snow' ? 7 : t.growth === 'moss' ? 4.5 : 2.5;
  g.fillStyle = alpha(t.edge, t.growth === 'deep' ? 0.55 : 0.92);
  g.beginPath();
  g.moveTo(x - 1, y - 0.5);
  g.lineTo(x + TILE + 1, y - 0.5);
  for (let i = 8; i >= 0; i--) g.lineTo(x + (i / 8) * TILE + (i === 8 ? 1 : i === 0 ? -1 : 0), y + thick * (0.45 + rand() * 0.8));
  g.fill();
}

function icicles(g: CanvasRenderingContext2D, t: Theme, x: number, y: number, rand: Rng) {
  g.fillStyle = alpha(t.edge, 0.7);
  for (let i = 0; i < 3; i++) {
    const gx = x + 3 + rand() * 26, len = 4 + rand() * 13;
    g.beginPath();
    g.moveTo(gx - 2.5, y - 1);
    g.lineTo(gx + 2.5, y - 1);
    g.lineTo(gx, y + len);
    g.fill();
  }
}

export function grate(g: CanvasRenderingContext2D, t: Theme, x: number, y: number, upright: boolean) {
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

/** `wet`: water lies over them and swallows dark red, so they are painted much brighter. */
export function thorns(g: CanvasRenderingContext2D, t: Theme, x: number, y: number, rand: Rng, wet = false) {
  for (let i = 0; i < 6; i++) {
    const bx = x + 2 + i * 5.4, h = 15 + rand() * 9, lean = (rand() - 0.5) * 9;
    g.fillStyle = wet ? (i % 2 ? '#ff8fa8' : '#d9466f') : i % 2 ? '#8e2f4c' : '#5c1f3a';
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

/** An old copper pipe, cut open so that steam stays visible while it passes: dull metal, green where rain ran down, flanges with rivets. */
function pipe(g: CanvasRenderingContext2D, room: Room, x: number, y: number) {
  const at = (dx: number, dy: number) => { const c = x + dx, r = y + dy; return c < 0 || r < 0 || c >= room.cols || r >= room.rows ? T.solid : room.tiles[r * room.cols + c]; };
  const joined = (dx: number, dy: number) => at(dx, dy) === T.vent, rand = rng(`${room.id}pipe${x},${y}`);
  const across = joined(-1, 0) || joined(1, 0) || (!joined(0, -1) && !joined(0, 1) && at(0, -1) === T.solid && at(0, 1) === T.solid);
  const straight = across ? joined(-1, 0) && joined(1, 0) && !joined(0, -1) && !joined(0, 1) : joined(0, -1) && joined(0, 1);
  g.save();
  g.translate(x * TILE + TILE / 2, y * TILE + TILE / 2);
  // the back of the tube, darkest at its edges
  g.save();
  if (!across) g.rotate(Math.PI / 2);
  const back = g.createLinearGradient(0, -11, 0, 11);
  back.addColorStop(0, '#1a0c0c');
  back.addColorStop(0.32, '#4c2a22');
  back.addColorStop(0.5, '#613528');
  back.addColorStop(0.75, '#3c201b');
  back.addColorStop(1, '#170a0b');
  g.fillStyle = back;
  g.fillRect(-16, -16, 32, 32);
  for (let i = 0; i < 3; i++) if (rand() < 0.6) { // stains on the far side
    g.fillStyle = alpha(rand() < 0.5 ? '#3f6f64' : '#1c0d0c', 0.16 + rand() * 0.16);
    g.beginPath(); g.ellipse(-14 + rand() * 28, -7 + rand() * 14, 3 + rand() * 7, 1.5 + rand() * 3, 0, 0, Math.PI * 2); g.fill();
  }
  if (straight && (across ? x : y) % 4 === 0) { // the ring of the flange runs around behind the steam
    g.fillStyle = '#1a0c0cb0'; g.fillRect(-5, -11, 10, 22);
    g.fillStyle = '#8a523c70'; g.fillRect(-4, -11, 2, 22); g.fillRect(2, -11, 1.4, 22);
  }
  g.restore();
  const metal = (from: number, to: number) => {
    const f = g.createLinearGradient(0, from, 0, to);
    f.addColorStop(0, '#2c1512');
    f.addColorStop(0.25, '#7d4430');
    f.addColorStop(0.42, '#b87352');
    f.addColorStop(0.6, '#74402f');
    f.addColorStop(1, '#25110f');
    return f;
  };
  const patina = (px: number, py: number, w: number, h: number, a: number) => {
    g.fillStyle = alpha(rand() < 0.6 ? '#5d9c8a' : '#86b8a2', a);
    g.beginPath();
    g.ellipse(px, py, w, h, 0, 0, Math.PI * 2);
    g.fill();
  };
  const rivet = (px: number, py: number) => {
    g.fillStyle = '#1f0f0e';
    g.beginPath(); g.arc(px + 0.4, py + 0.5, 1.9, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c98a66';
    g.beginPath(); g.arc(px - 0.2, py - 0.3, 1.2, 0, Math.PI * 2); g.fill();
  };
  /** Two plates bolted together. `u` is the place along the wall. */
  const flange = (u: number, w: number) => {
    g.fillStyle = metal(-19, -8);
    g.fillRect(u - w / 2, -19, w, 11);
    g.fillStyle = '#1f0f0ecc';
    g.fillRect(u - 0.5, -19, 1, 11);
    for (let i = 0; i < 4; i++) patina(u + (rand() - 0.5) * w, -18 + rand() * 9, 1 + rand() * 2, 0.8 + rand() * 1.6, 0.4 + rand() * 0.3);
    rivet(u - w / 4, -14); rivet(u + w / 4, -14);
  };
  const sides: [number, number, number][] = [[0, -1, 0], [1, 0, Math.PI / 2], [0, 1, Math.PI], [-1, 0, -Math.PI / 2]];
  for (const [dx, dy, turn] of sides) {
    if (joined(dx, dy)) continue;
    g.save();
    g.rotate(turn);
    if (at(dx, dy) === T.solid || (dx !== 0) !== across) {
      g.fillStyle = metal(-17, -9);
      g.fillRect(-16.5, -17, 33, 8);
      // the green gathers in patches, more of it on the lower wall, where water stands
      for (let i = 0; i < (dy > 0 ? 7 : 4); i++) if (rand() < 0.75) patina(-14 + rand() * 28, -16 + rand() * 6, 1.5 + rand() * 4.5, 0.7 + rand() * 1.5, 0.22 + rand() * 0.34);
      g.fillStyle = '#1b0c0b99';
      for (let i = 0; i < 2; i++) if (rand() < 0.5) g.fillRect(-15 + rand() * 26, -15 + rand() * 4, 2 + rand() * 6, 0.7); // scratches
      if (straight && (across ? x : y) % 4 === 0) flange(0, 11);
    } else {
      // open end: a grille that only steam gets through
      g.fillStyle = '#4a261d';
      for (const k of [-8, -3, 2, 7]) g.fillRect(k - 0.4, -17, 2.4, 7);
      g.fillStyle = '#a86a4b';
      for (const k of [-8, -3, 2, 7]) g.fillRect(k, -17, 0.9, 7);
    }
    g.restore();
  }
  // a wide collar around every open end
  for (const [dx, dy, turn] of sides) {
    if (joined(dx, dy) || at(dx, dy) === T.solid || (dx !== 0) !== across) continue;
    for (const side of [-1, 1]) {
      g.save();
      g.rotate(turn);
      g.translate(side * 14.5, -13);
      g.rotate(side * Math.PI / 2);
      g.translate(0, 14);
      flange(0, 9);
      g.restore();
    }
  }
  g.restore();
}

/** Soft on top, frayed below. Runs of clouds melt into each other. */
function cloud(g: CanvasRenderingContext2D, t: Theme, x: number, y: number, rand: Rng, left: boolean, right: boolean) {
  const dark = t.sky[1], from = left ? -4 : 3, to = right ? 36 : 29;
  for (let i = 0; i < 9; i++) wash(g, x + from + rand() * (to - from), y + 12 + rand() * 12, 9 + rand() * 7, i % 3 ? '#ffffff' : dark, 0.5, rand);
  for (let i = 0; i < 6; i++) {
    const px = x + from + ((i + 0.5) / 6) * (to - from), r = 6 + rand() * 3.5;
    const f = g.createRadialGradient(px, y + r, 0, px, y + r, r * 1.25);
    f.addColorStop(0, '#ffffffff');
    f.addColorStop(0.65, '#ffffffd0');
    f.addColorStop(1, '#ffffff00');
    g.fillStyle = f;
    g.fillRect(px - r * 1.3, y - 2, r * 2.6, r * 2.4);
  }
  g.fillStyle = '#ffffffe6'; // the line one stands on
  g.fillRect(x + (left ? 0 : 5), y + 0.5, TILE - (left ? 0 : 5) - (right ? 0 : 5), 2);
}

/** Things that move. Painted once, drawn as sprites. All of them are shown at 40 x 40 px around their centre. */
export const THING = 40;
export function paintThing(kind: 'crate' | 'stone' | 'block' | 'mirror/' | 'mirror\\' | 'rubble', t: Theme): HTMLCanvasElement {
  const rand = rng('thing' + kind), K = 3, [c, g] = canvas(THING * K, THING * K);
  g.scale(K, K);
  g.translate(THING / 2, THING / 2);
  g.lineJoin = g.lineCap = 'round';
  const line = (pts: number[][], color: string, width: number) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); };
  if (kind === 'crate') {
    g.fillStyle = '#6e4630';
    g.fillRect(-14, -14, 28, 28);
    g.save();
    g.beginPath(); g.rect(-14, -14, 28, 28); g.clip();
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#a9744a', '#b98457', '#9c6840', '#b07b50'][i];
      g.fillRect(-13, -13 + i * 6.6, 26, 5.8);
      for (let k = 0; k < 4; k++) line([[-13 + rand() * 12, -11 + i * 6.6 + rand() * 3], [2 + rand() * 11, -11 + i * 6.6 + rand() * 3]], '#5b362433', 0.7);
    }
    for (let i = 0; i < 6; i++) wash(g, rand() * 28 - 14, rand() * 28 - 14, 9, rand() < 0.5 ? '#ffe2b0' : '#3b2018', 0.22, rand);
    g.restore();
    line([[-11.5, 11.5], [11.5, -11.5]], '#70462e', 4.4);
    line([[-11.5, 11], [11, -11.5]], '#c69262', 2.6);
    line([[-12.6, -12.6], [12.6, -12.6], [12.6, 12.6], [-12.6, 12.6], [-12.6, -12.6]], '#c08a5a', 2.8);
    line([[-14, -14], [14, -14], [14, 14], [-14, 14], [-14, -14]], '#3b2218', 1.4);
    line([[-12.5, -13.2], [12.5, -13.2]], '#ffe3b8', 1);
    g.fillStyle = '#3b2218';
    for (const [x, y] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) { g.beginPath(); g.arc(x, y, 1.1, 0, 7); g.fill(); }
  } else if (kind === 'stone') {
    const pts = [[-14, 16], [-14, -5], [-9.5, -13.5], [-1, -16], [9, -14], [14, -6], [14, 16]];
    g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath();
    const f = g.createLinearGradient(-8, -16, 8, 16);
    f.addColorStop(0, '#9b97a6'); f.addColorStop(0.5, '#6c6879'); f.addColorStop(1, '#3a3747');
    g.fillStyle = f; g.fill();
    g.save(); g.clip();
    for (let i = 0; i < 16; i++) blot(g, rand() * 30 - 15, rand() * 34 - 17, 4 + rand() * 9, rand() < 0.5 ? '#c9c4d4' : '#2a2738', 0.2);
    wash(g, -4, -14, 16, t.edge, 0.5, rand);
    g.restore();
    line([[-5, -12], [-2, -4], [-7, 3], [-3, 10]], '#2a273899', 1.2);
    line([[6, -3], [4, 4], [9, 9]], '#2a273877', 1);
    g.strokeStyle = '#1d1a28'; g.lineWidth = 1.6;
    g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.stroke();
    line([[-13, -5.5], [-9, -12.5], [-1, -14.8], [8, -13]], '#e8e4f0aa', 1.3);
  } else if (kind === 'block') {
    const f = g.createLinearGradient(-14, -16, 14, 16);
    f.addColorStop(0, '#f3fcffee'); f.addColorStop(0.4, '#a9dcf4d8'); f.addColorStop(0.55, '#d9f4ffe0'); f.addColorStop(1, '#5fa6d2e6');
    g.fillStyle = f;
    g.fillRect(-14, -16, 28, 32);
    line([[-14, -16], [-8.5, -10.5], [-8.5, 10], [-14, 16]], '#ffffff88', 1);
    line([[14, -16], [8.5, -10.5], [8.5, 10], [14, 16]], '#3f86b488', 1);
    line([[-8.5, -10.5], [8.5, -10.5]], '#ffffffcc', 1);
    line([[-8.5, 10], [8.5, 10]], '#4a90be88', 1);
    line([[-4, 5], [3, -6]], '#ffffffdd', 2.4);
    line([[1, 6], [5, 0]], '#ffffffaa', 1.4);
    for (let i = 0; i < 7; i++) { g.fillStyle = '#ffffffaa'; g.beginPath(); g.arc(rand() * 16 - 8, rand() * 18 - 9, 0.5 + rand() * 1.1, 0, 7); g.fill(); }
    line([[-14, -16], [14, -16], [14, 16], [-14, 16], [-14, -16]], '#eefaff', 1.8);
  } else if (kind === 'rubble') {
    g.fillStyle = '#241f30';
    g.fillRect(-16, -16, 32, 32);
    const row = [[-16, -16, 13, 10], [-2, -16, 18, 11], [-16, -5, 19, 11], [4, -4, 12, 10], [-16, 7, 11, 9], [-4, 7, 20, 9]];
    for (const [x, y, w, h] of row) {
      g.fillStyle = ['#8a8296', '#766e85', '#9a92a5'][Math.floor(rand() * 3)];
      g.beginPath(); g.roundRect(x + 0.7, y + 0.7, w - 1.4, h - 1.4, 3.4); g.fill();
      blot(g, x + w * 0.4, y + 2, w * 0.5, '#ffffff', 0.16);
    }
    for (let i = 0; i < 5; i++) wash(g, rand() * 32 - 16, rand() * 32 - 16, 10, rand() < 0.5 ? t.wash : t.edge, 0.25, rand);
    line([[-3, -16], [1, -7], [-5, 1], [0, 9], [-3, 16]], '#120f1a', 2);
    line([[1, -7], [9, -3]], '#120f1a', 1.6);
    line([[-5, 1], [-12, 6]], '#120f1a', 1.6);
  } else {
    // a mirror in a wooden frame; the shining line is the side that turns the light
    const s = kind === 'mirror/' ? 1 : -1;
    g.fillStyle = '#2b2733d8';
    g.fillRect(-14, -14, 28, 28);
    line([[-12.4, -12.4], [12.4, -12.4], [12.4, 12.4], [-12.4, 12.4], [-12.4, -12.4]], '#8d6a45', 3);
    line([[-14, -14], [14, -14], [14, 14], [-14, 14], [-14, -14]], '#36241b', 1.2);
    line([[-10.5 * s, 10.5], [10.5 * s, -10.5]], '#1c4660', 7);
    line([[-10.5 * s, 10.5], [10.5 * s, -10.5]], '#bfeaff', 4.6);
    line([[-10 * s, 9.2], [9.2 * s, -10]], '#ffffff', 1.5);
  }
  return c;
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

let paper: HTMLCanvasElement | undefined;
/** Paper grain, painted into the pictures themselves. As a layer of its own it would cost a full screen per frame. */
function grain(g: CanvasRenderingContext2D, w: number, h: number) {
  if (!paper) {
    const rand = rng('paper'), [c, p] = canvas(256, 256), img = p.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rand();
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v > 0.5 ? 255 : 0;
      img.data[i + 3] = Math.abs(v - 0.5) * 22;
    }
    p.putImageData(img, 0, 0);
    paper = c;
  }
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = g.createPattern(paper, 'repeat')!;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
}

function vignette(g: CanvasRenderingContext2D, w: number, h: number) {
  const f = g.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, w * 0.62);
  f.addColorStop(0, '#0a121c00');
  f.addColorStop(1, '#0a121c66');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = f;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
}

/** Darkness over a whole room with soft windows in it, at an eighth of its size. */
export const SHADE = 8;
export function paintShade(w: number, h: number, windows: { x: number; y: number; w: number; h: number }[]): HTMLCanvasElement {
  const [c, g] = canvas(w / SHADE, h / SHADE);
  g.scale(1 / SHADE, 1 / SHADE);
  g.fillStyle = '#070d1498';
  g.fillRect(0, 0, w + SHADE, h + SHADE);
  g.globalCompositeOperation = 'destination-out';
  for (const b of windows) for (let i = 0; i < 9; i++) {
    const e = 46 - i * 4.5;
    g.fillStyle = i < 8 ? '#00000038' : '#000000';
    g.beginPath();
    g.roundRect(b.x - e, b.y - e, b.w + e * 2, b.h + e * 2, e + 6);
    g.fill();
  }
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
 * Maddler's core: a tall billow of smoke without head, neck or shoulders. The scene adds moving smoke on top,
 * two eyes and the broken ring.
 */
export function paintMaddler(): HTMLCanvasElement {
  const rand = rng('maddler'), w = 640, h = 560, [c, g] = canvas(w, h);
  const half = (y: number) => 24 + 74 * Math.min(1, y / 130) ** 0.7 + Math.max(0, (y - 130) / 430) ** 0.8 * 150 + Math.sin(y / 34) * 11;
  const drift = (y: number) => Math.sin(y / 72) * 16; // the column meanders
  for (let i = 0; i < 1900; i++) {
    const y = 30 + rand() ** 0.75 * (h - 60), spread = rand() + rand() - 1, fade = 1 - Math.max(0, (y - 230) / 300);
    g.fillStyle = alpha(rand() < 0.14 ? '#3a3166' : rand() < 0.2 ? '#1c1a3c' : '#090816', (0.07 + 0.2 * fade) * (1 - Math.abs(spread) * 0.5));
    rough(g, w / 2 + drift(y) + spread * half(y), y, 9 + rand() * 20 + (y / h) * 16, rand);
  }
  for (let i = 0; i < 60; i++) {
    const y = 40 + rand() * 380, s = rand() < 0.5 ? -1 : 1;
    wash(g, w / 2 + drift(y) + s * half(y) * (0.5 + rand() * 0.6), y, 26 + rand() * 40, rand() < 0.5 ? '#4c447f' : '#0a0918', 0.2, rand);
  }
  g.globalCompositeOperation = 'destination-in';
  const f = g.createLinearGradient(0, 260, 0, h - 20);
  f.addColorStop(0, '#000000ff');
  f.addColorStop(1, '#00000000');
  g.fillStyle = f;
  g.fillRect(0, 0, w, h);
  return c;
}

/** One torn puff of smoke. */
export function paintSmoke(seed: number): HTMLCanvasElement {
  const rand = rng('smoke' + seed), n = 128, [c, g] = canvas(n, n);
  for (let i = 0; i < 70; i++) {
    const a = rand() * 7, d = rand() ** 0.7 * 34;
    g.fillStyle = alpha(rand() < 0.3 ? '#41396f' : '#0f0d22', 0.05 + 0.13 * (1 - d / 40));
    rough(g, n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d * 0.8, 8 + rand() * 16, rand);
  }
  return c;
}

export const NIM = 48; // px in the world covered by one Nim texture

/** Nim as a glossy body. The sky of the current room is mirrored in it, upside down as in a real drop. */
export function paintNim(form: 'water' | 'ice', t: Theme, skin: Skin = SKINS.dew): HTMLCanvasElement {
  const K = 4, [c, g] = canvas(NIM * K, NIM * K);
  g.scale(K, K);
  g.translate(NIM / 2, NIM / 2);
  g.lineJoin = 'round';
  return form === 'water' ? (waterBody(g, t, skin), c) : (iceBody(g, t, skin), c);
}

/** What some looks carry inside. Drawn within the outline of the body. */
function inside(g: CanvasRenderingContext2D, kind: Skin['inside'], skin: Skin, r: number) {
  const rand = rng('inside' + kind);
  g.lineCap = 'round';
  if (kind === 'stars') for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * r, s = i < 4 ? 1.1 : 0.35 + rand() * 0.45, x = Math.cos(a) * d, y = Math.sin(a) * d;
    g.fillStyle = alpha(i % 5 === 1 ? '#ffe0a0' : '#ffffff', 0.55 + rand() * 0.45);
    g.beginPath();
    if (i < 4) for (let k = 0; k < 8; k++) g.lineTo(x + Math.cos(k * Math.PI / 4) * (k % 2 ? s * 0.4 : s * 1.9), y + Math.sin(k * Math.PI / 4) * (k % 2 ? s * 0.4 : s * 1.9));
    else g.arc(x, y, s, 0, Math.PI * 2);
    g.fill();
  }
  if (kind === 'veins' || kind === 'cracks') for (let i = 0; i < 6; i++) { // from the middle outwards, forking once
    const hot = kind === 'cracks', a = i * 1.05 + rand() * 0.5;
    let x = Math.cos(a) * 3, y = Math.sin(a) * 3 + 2;
    for (const [width, color, o] of (hot ? [[2.6, '#ff7a2c', 0.4], [1, '#ffe08a', 1]] : [[1.1, '#e9ffc4', 0.7]]) as [number, string, number][]) {
      const again = rng('vein' + kind + i);
      g.strokeStyle = alpha(color, o); g.lineWidth = width; g.beginPath(); g.moveTo(x, y);
      let px = x, py = y, way = a;
      for (let k = 0; k < 4; k++) { way += (again() - 0.5) * 1.1; px += Math.cos(way) * r * 0.27; py += Math.sin(way) * r * 0.27; g.lineTo(px, py); if (k === 1) { g.lineTo(px + Math.cos(way + 0.9) * 4, py + Math.sin(way + 0.9) * 4); g.moveTo(px, py); } }
      g.stroke();
    }
  }
  if (kind === 'bands') for (let i = 0; i < 5; i++) {
    const y = -r * 0.75 + i * r * 0.38;
    g.strokeStyle = alpha(i % 2 ? skin.rim : skin.water[i > 2 ? 2 : 1], 0.6); g.lineWidth = 2.6 - i * 0.25;
    g.beginPath(); g.moveTo(-r - 2, y + 2); g.bezierCurveTo(-r * 0.4, y - 5, r * 0.3, y + 6, r + 2, y - 2); g.stroke();
  }
  if (kind === 'swirl') for (let i = 0; i < 3; i++) {
    g.strokeStyle = alpha(skin.rim, 0.5 - i * 0.1); g.lineWidth = 1.7 - i * 0.35; g.beginPath();
    for (let k = 0; k < 22; k++) { const a = i * 2.1 + k * 0.23, d = 2 + k * r * 0.045; g.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.85 + 1); }
    g.stroke();
  }
  if (kind === 'drops') for (let i = 0; i < 8; i++) { // a ring of little drops around a light, the circle that flows again
    const a = (i / 8) * Math.PI * 2, x = Math.cos(a) * r * 0.62, y = Math.sin(a) * r * 0.62 + 1;
    if (!i) { const light = g.createRadialGradient(0, 1, 0, 0, 1, r * 0.6); light.addColorStop(0, 'rgb(255 255 255 / .95)'); light.addColorStop(1, 'rgb(255 244 190 / 0)'); g.fillStyle = light; g.fillRect(-r, -r, r * 2, r * 2); }
    g.save(); g.translate(x, y); g.rotate(a + Math.PI);
    g.fillStyle = alpha(i % 2 ? '#e9fffb' : '#ffd76a', 0.95); g.beginPath(); g.moveTo(0, -3.4); g.quadraticCurveTo(2.8, 0.6, 0, 2); g.quadraticCurveTo(-2.8, 0.6, 0, -3.4); g.fill();
    g.restore();
  }
  if (kind === 'petals') for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * r * 0.85;
    g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(rand() * 6);
    g.fillStyle = alpha(i % 3 ? '#ffe3ea' : '#ffffff', 0.6); g.beginPath(); g.moveTo(0, -2.6); g.quadraticCurveTo(2.6, -0.5, 0, 2.6); g.quadraticCurveTo(-2.6, -0.5, 0, -2.6); g.fill();
    g.restore();
  }
}

function waterBody(g: CanvasRenderingContext2D, t: Theme, skin: Skin) {
  const m = skin.mirror ?? 1;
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
  [0, 0.45, 0.8, 1].forEach((at, i) => body.addColorStop(at, skin.water[i]));
  drop();
  g.fillStyle = body;
  g.fill();
  g.save();
  g.clip();
  // mirrored surroundings: ground above, bright horizon and sky below
  const env = g.createLinearGradient(0, -15, 0, 13);
  env.addColorStop(0, alpha(t.ink, Math.min(0.8, 0.65 * m)));
  env.addColorStop(0.42, alpha(t.wash, 0.25 * m));
  env.addColorStop(0.62, alpha(t.sky[2], 0.1 * m));
  env.addColorStop(0.9, alpha(t.sky[2], Math.min(0.9, 0.75 * m)));
  env.addColorStop(1, alpha(t.sky[1], 0.5 * m));
  g.fillStyle = env;
  g.fillRect(-20, -22, 40, 40);
  g.fillStyle = alpha(t.ink, 0.28); // the horizon line, bent by the curve of the drop
  g.beginPath();
  g.moveTo(-15, -4);
  g.quadraticCurveTo(0, 1, 15, -4);
  g.quadraticCurveTo(0, -3, -15, -4);
  g.fill();
  inside(g, skin.inside, skin, 14);
  const caustic = g.createRadialGradient(4, 9, 0, 4, 9, 9); // light gathered at the bottom
  caustic.addColorStop(0, skin.eyes ? alpha(skin.rim, 0.4) : '#f4fff4e6');
  caustic.addColorStop(1, skin.eyes ? alpha(skin.rim, 0) : '#f4fff400');
  g.fillStyle = caustic;
  g.fillRect(-14, -2, 30, 18);
  g.restore();
  g.lineWidth = 1.1;
  g.strokeStyle = alpha(skin.line, 0.8);
  drop();
  g.stroke();
  g.lineWidth = 1.2; // bright inner rim on the shaded side
  g.strokeStyle = alpha(skin.rim, 0.7);
  g.beginPath();
  g.moveTo(12, 0.5);
  g.bezierCurveTo(12.3, 7, 7.5, 11.2, 1, 11.4);
  g.stroke();
}

function iceBody(g: CanvasRenderingContext2D, t: Theme, skin: Skin) {
  const [base, bright, dark] = skin.ice, own = skin !== SKINS.dew;
  const outer = [0, 1, 2, 3, 4, 5].map((i) => [Math.cos((i / 6) * Math.PI * 2 + Math.PI / 6) * 15.5, Math.sin((i / 6) * Math.PI * 2 + Math.PI / 6) * 15.5]);
  const inner = outer.map(([x, y]) => [x * 0.56, y * 0.56]);
  // every facet mirrors a different piece of the room
  const tones = own ? [dark, base, dark, bright, bright, bright] : [t.sky[1], t.wash, t.sky[1], '#ffffff', '#ffffff', t.sky[2]], light = [0.35, 0.5, 0.45, 0.65, 0.95, 0.6];
  const poly = (pts: number[][]) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); };
  poly(outer);
  g.fillStyle = base;
  g.fill();
  outer.forEach((p, i) => {
    const n = (i + 1) % 6, q = outer[n], f = g.createLinearGradient(p[0], p[1], inner[n][0], inner[n][1]);
    f.addColorStop(0, alpha(tones[i], light[i]));
    f.addColorStop(1, alpha(own ? dark : '#d8f1ff', light[i] * 0.55));
    poly([p, q, inner[n], inner[i]]);
    g.fillStyle = f;
    g.fill();
  });
  const face = g.createLinearGradient(-8, -9, 8, 9);
  face.addColorStop(0, bright);
  face.addColorStop(0.42, own ? dark : '#c3e6f7');
  face.addColorStop(0.5, own ? bright : '#eefaff');
  face.addColorStop(0.58, dark);
  face.addColorStop(1, own ? base : '#6faed3');
  poly(inner);
  g.fillStyle = face;
  g.fill();
  g.strokeStyle = '#ffffffcc';
  g.lineWidth = 0.7;
  g.stroke();
  if (skin.inside) { g.save(); poly(outer); g.clip(); inside(g, skin.inside, skin, 13); g.restore(); }
  inner.forEach((p, i) => { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(outer[i][0], outer[i][1]); g.stroke(); });
  g.lineWidth = 1.3;
  poly(outer);
  g.stroke();
}

/** Steam as mother-of-pearl: a soft ball, bright on one side, with a hint of the room's colours. */
export function paintPearl(t: Theme, skin: Skin = SKINS.dew): HTMLCanvasElement {
  const n = 96, r = n / 2, [c, g] = canvas(n, n), soft = g.createRadialGradient(r, r, 0, r, r, r);
  soft.addColorStop(0, skin.steam[0]);
  soft.addColorStop(0.5, alpha(skin.steam[1], 0.8));
  soft.addColorStop(1, alpha(skin.steam[1], 0));
  g.fillStyle = soft;
  g.fillRect(0, 0, n, n);
  g.globalCompositeOperation = 'source-atop';
  for (const [x, y, size, color, a] of [[r * 0.65, r * 0.6, 34, skin.eyes ? skin.steam[0] : '#ffffff', skin.eyes ? 0.6 : 0.95], [r * 1.35, r * 1.4, 36, t.sky[1], 0.45 * (skin.mirror ?? 1)], [r * 1.4, r * 0.7, 26, skin.steam[2], 0.6], [r * 0.6, r * 1.4, 26, skin.steam[3], 0.55]] as const) {
    const f = g.createRadialGradient(x, y, 0, x, y, size);
    f.addColorStop(0, alpha(color, a));
    f.addColorStop(1, alpha(color, 0));
    g.fillStyle = f;
    g.fillRect(0, 0, n, n);
  }
  return c;
}

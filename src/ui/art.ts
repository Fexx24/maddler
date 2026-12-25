import type { CardId } from '../data/cards';
import type { Chapter } from '../data/chapters';
import { alpha, canvas, paintNim, paintPearl, rng, THEMES, wash, type Theme } from '../game/paint';

/** Pictures for the menus, painted with the same washes and colours as the rooms. */
type G = CanvasRenderingContext2D;
type Rand = () => number;
const TAU = Math.PI * 2;

function glow(g: G, x: number, y: number, r: number, color: string, a: number) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, alpha(color, a));
  f.addColorStop(1, alpha(color, 0));
  g.fillStyle = f;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function sky(g: G, w: number, h: number, t: Theme, rand: Rand) {
  const f = g.createLinearGradient(0, 0, 0, h);
  t.sky.forEach((s, i) => f.addColorStop(i / 2, s));
  g.fillStyle = f;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 22; i++) wash(g, rand() * w, rand() * h, h * (0.12 + rand() * 0.35), t.sky[Math.floor(rand() * 3)], 0.22, rand);
}

/** A silhouette from edge to edge. `top` gives its height at x. */
function land(g: G, w: number, h: number, color: string, a: number, top: (x: number) => number, rand: Rand) {
  g.fillStyle = alpha(color, a);
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 3) g.lineTo(x, top(x) + rand() * 1.6);
  g.lineTo(w, h);
  g.fill();
}

const hill = (base: number, high: number, wide: number, phase: number) => (x: number) =>
  base + Math.sin(x / wide + phase) * high + Math.sin(x / (wide * 0.37) + phase * 2) * high * 0.3;

function put(g: G, img: HTMLCanvasElement, x: number, y: number, size: number, turn = 0, a = 1) {
  g.save();
  g.globalAlpha = a;
  g.translate(x, y);
  g.rotate(turn);
  g.drawImage(img, -size / 2, -size / 2, size, size);
  g.restore();
}

function star(g: G, x: number, y: number, r: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - Math.PI / 2, d = i % 2 ? r * 0.3 : r;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.fill();
}

function eyes(g: G, x: number, y: number, s: number) {
  glow(g, x, y, s * 4, '#ffb65c', 0.55);
  for (const side of [-1, 1])
    for (const [k, color] of [[1, '#ffb454'], [0.62, '#fff3cf']] as const) {
      g.fillStyle = color;
      g.beginPath();
      for (const [u, v] of [[-1, 0.15], [-0.3, -0.75], [0.4, -0.95], [1, -0.55], [0.5, 0.5], [-0.3, 0.75]])
        g.lineTo(x + side * s * 1.45 + side * u * s * k, y - u * s * 0.26 + v * s * 0.4 * k);
      g.fill();
    }
}

// --- cards -------------------------------------------------------------------

export type Picture = CardId | 'energy' | 'slot' | 'back';
/** Size of a card in CSS pixels. Painted at twice that. */
export const CARD = { w: 148, h: 212 };
const FRAME = { x: 10, y: 10, w: 128, h: 104 };

const SCENES: Record<Exclude<Picture, 'back'>, (g: G, w: number, h: number, rand: Rand) => void> = {
  spring(g, w, h, rand) {
    const t = THEMES.spring;
    sky(g, w, h, t, rand);
    glow(g, w * 0.66, h * 0.34, 46, t.glow, 0.75);
    land(g, w, h, t.wash, 0.6, hill(h * 0.68, 7, 26, 1), rand);
    land(g, w, h, t.ink, 1, hill(h * 0.88, 2, 30, 4), rand);
    g.strokeStyle = '#bff5ef';
    for (let i = 0; i < 3; i++) { g.globalAlpha = 0.8 - i * 0.25; g.lineWidth = 1.4; g.beginPath(); g.ellipse(w * 0.3, h * 0.88, 9 + i * 8, 2.4 + i * 1.8, 0, 0, TAU); g.stroke(); }
    for (let i = 0; i < 9; i++) { g.globalAlpha = 0.25 + i * 0.07; g.fillStyle = '#bff5ef'; g.beginPath(); g.arc(w * (0.3 + i * 0.032), h * (0.84 - Math.sin((i / 9) * 1.5) * 0.46), 1.3 + (i % 3) * 0.5, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    put(g, paintNim('water', t), w * 0.63, h * 0.35, 58, 0.32);
  },
  glide(g, w, h, rand) {
    const t = THEMES.frost;
    sky(g, w, h, t, rand);
    land(g, w, h, t.wash, 0.5, (x) => h * 0.62 - Math.abs(((x + 14) % 46) - 23) * 1.1 + 12, rand);
    const ice = g.createLinearGradient(0, h * 0.72, 0, h);
    ice.addColorStop(0, '#f1f8fb');
    ice.addColorStop(0.25, '#7fa9c4');
    ice.addColorStop(1, '#15263f');
    g.fillStyle = ice;
    g.fillRect(0, h * 0.74, w, h);
    g.strokeStyle = '#ffffff';
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const y = h * (0.42 + rand() * 0.44), x = rand() * w * 0.25; g.globalAlpha = 0.3 + rand() * 0.5; g.lineWidth = 0.8 + rand(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * (0.15 + rand() * 0.28), y); g.stroke(); }
    g.globalAlpha = 1;
    put(g, paintNim('ice', t), w * 0.66, h * 0.86, 52, 0.18, 0.25);
    put(g, paintNim('ice', t), w * 0.66, h * 0.58, 56, 0.18);
  },
  fog(g, w, h, rand) {
    const t = THEMES.mist, pearl = paintPearl(t);
    sky(g, w, h, t, rand);
    for (let d = 0; d < 3; d++) {
      land(g, w, h, d === 2 ? t.ink : t.wash, 0.35 + d * 0.2, hill(h * (0.6 + d * 0.14), 6, 22, d * 2 + 1), rand);
      for (let i = 0; i < 4; i++) wash(g, rand() * w, h * (0.62 + d * 0.13), 34, t.glow, 0.32, rand);
    }
    for (let i = 0; i < 7; i++) put(g, pearl, w * (0.28 + i * 0.075) + Math.sin(i * 2) * 5, h * (0.66 - i * 0.055) + Math.cos(i * 2.6) * 6, 24 + i * 5, 0, 0.45 + i * 0.07);
    g.fillStyle = '#5a2c3a';
    for (const s of [-4, 5]) { g.beginPath(); g.ellipse(w * 0.72 + s, h * 0.34, 1.7, 2.8, 0, 0, TAU); g.fill(); }
  },
  magnet(g, w, h, rand) {
    const t = THEMES.ember;
    sky(g, w, h, t, rand);
    glow(g, w / 2, h / 2, 54, t.glow, 0.6);
    for (let i = 0; i < 26; i++) {
      const a = i * 0.62, d = 58 - i * 1.5, x = w / 2 + Math.cos(a) * d * 1.05, y = h / 2 + Math.sin(a) * d * 0.72;
      if (i % 3) { g.fillStyle = alpha('#ffe9b0', 0.5); g.beginPath(); g.arc(x, y, 1, 0, TAU); g.fill(); continue; }
      const s = 6.2 - i * 0.1;
      g.fillStyle = '#8a5a24'; g.beginPath(); g.ellipse(x + 0.8, y + 1, s * 0.8, s, a, 0, TAU); g.fill();
      g.fillStyle = '#f0cd74'; g.beginPath(); g.ellipse(x, y, s * 0.75, s * 0.95, a, 0, TAU); g.fill();
    }
    put(g, paintNim('water', t), w / 2, h / 2 + 3, 44);
  },
  energy(g, w, h, rand) {
    const t = THEMES.deep;
    sky(g, w, h, t, rand);
    for (let i = 0; i < 26; i++) { g.fillStyle = alpha('#dff6f5', 0.2 + rand() * 0.6); g.beginPath(); g.arc(rand() * w, rand() * h, 0.5 + rand(), 0, TAU); g.fill(); }
    glow(g, w / 2, h / 2, 62, '#ffe9a8', 0.75);
    star(g, w / 2, h / 2, 32, '#ffe9a8');
    star(g, w / 2, h / 2, 17, '#ffffff');
  },
  slot(g, w, h, rand) {
    const t = THEMES.mist;
    sky(g, w, h, t, rand);
    glow(g, w / 2, h / 2, 56, t.glow, 0.7);
    for (const [k, color, a] of [[-0.24, '#4c4468', 0.8], [0.2, '#efe6d4', 0.95]] as const) {
      g.save(); g.translate(w / 2 + k * 60, h / 2 + 2); g.rotate(k); g.globalAlpha = a;
      if (k < 0) { g.fillStyle = color; g.fillRect(-20, -30, 40, 60); }
      else { g.strokeStyle = color; g.lineWidth = 2; g.setLineDash([5, 4]); g.strokeRect(-20, -30, 40, 60); }
      g.restore();
    }
  },
};

/** Cuts the picture to an uneven edge, as if the brush had stopped there. */
function torn(g: G, x: number, y: number, w: number, h: number, wild: number, rand: Rand) {
  g.beginPath();
  const side = (n: number, at: (k: number, d: number) => [number, number]) => { for (let i = 0; i < n; i++) g.lineTo(...at(i / n, (rand() - 0.5) * wild)); };
  side(22, (k, d) => [x + k * w, y + d]);
  side(22, (k, d) => [x + w + d, y + k * h]);
  side(22, (k, d) => [x + w - k * w, y + h + d]);
  side(22, (k, d) => [x + d, y + h - k * h]);
  g.closePath();
}

const cache = new Map<string, HTMLCanvasElement>();
/** A canvas can only be in one place, so every use gets its own copy of the painted original. */
function copy(key: string, paint: () => HTMLCanvasElement) {
  let c = cache.get(key);
  if (!c) cache.set(key, (c = paint()));
  const [out, g] = canvas(c.width, c.height);
  g.drawImage(c, 0, 0);
  out.setAttribute('aria-hidden', 'true');
  return out;
}

/** The whole card: thick paper with a picture on it, or the dark back with the broken ring. */
export const cardPicture = (name: Picture) => copy(`card ${name}`, () => {
  const rand = rng('card' + name), { w, h } = CARD, [c, g] = canvas(w * 2, h * 2), back = name === 'back';
  g.scale(2, 2);
  g.save();
  torn(g, 2, 2, w - 4, h - 4, 1.6, rand);
  g.clip();
  g.fillStyle = back ? '#1a2a38' : '#ece2cd';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) wash(g, rand() * w, rand() * h, 20 + rand() * 40, back ? (rand() < 0.5 ? '#2c4153' : '#101c28') : rand() < 0.6 ? '#fbf5e6' : '#cdb994', 0.28, rand);
  for (let i = 0; i < 260; i++) { g.fillStyle = alpha(back ? '#8fb0c0' : '#6b5538', 0.05 + rand() * 0.1); g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 0.6); }
  g.restore();
  if (back) {
    g.lineCap = 'round';
    g.strokeStyle = '#7f93b8';
    for (const [width, a] of [[7, 0.12], [2, 0.75]]) for (let i = 0; i < 3; i++) { g.globalAlpha = a; g.lineWidth = width; g.beginPath(); g.arc(w / 2, h / 2, 34, i * 2.094 + 0.2, i * 2.094 + 1.75); g.stroke(); }
    g.globalAlpha = 1;
    return c;
  }
  g.save();
  g.translate(FRAME.x, FRAME.y);
  torn(g, 0, 0, FRAME.w, FRAME.h, 3.4, rand);
  g.clip();
  SCENES[name](g, FRAME.w, FRAME.h, rand);
  g.restore();
  return c;
});

// --- chapters ----------------------------------------------------------------

const PLACES: Record<Chapter['id'], (g: G, n: number, t: Theme, rand: Rand) => void> = {
  ring(g, n, t, rand) {
    glow(g, n * 0.6, n * 0.34, n * 0.3, t.glow, 0.8);
    land(g, n, n, t.wash, 0.55, hill(n * 0.6, 6, 18, 1), rand);
    land(g, n, n, t.ink, 1, hill(n * 0.76, 4, 22, 3), rand);
    put(g, paintNim('water', t), n * 0.44, n * 0.6, n * 0.44);
  },
  sea(g, n, t, rand) {
    glow(g, n / 2, n * 0.28, n * 0.28, t.glow, 0.7);
    for (let i = 0; i < 4; i++) land(g, n, n, i % 2 ? t.wash : '#2f7f8f', 0.6 + i * 0.1, (x) => n * (0.44 + i * 0.13) - Math.abs(Math.sin(x / 13 + i * 1.3)) ** 0.6 * 9, rand);
  },
  glacier(g, n, t, rand) {
    for (const [x, top, half, color] of [[0.25, 0.42, 0.24, '#86abc8'], [0.78, 0.36, 0.28, '#6c95b8'], [0.5, 0.2, 0.32, '#e9f4f8']] as const) {
      g.fillStyle = color; g.beginPath(); g.moveTo(n * (x - half), n * 0.86); g.lineTo(n * (x - 0.05), n * (top + 0.05)); g.lineTo(n * x, n * top); g.lineTo(n * (x + half), n * 0.86); g.fill();
      g.fillStyle = alpha('#15263f', 0.35); g.beginPath(); g.moveTo(n * x, n * top); g.lineTo(n * (x + 0.05), n * (top + 0.3)); g.lineTo(n * (x - 0.02), n * 0.86); g.lineTo(n * (x + half), n * 0.86); g.fill();
    }
    land(g, n, n, t.ink, 1, hill(n * 0.84, 2, 16, 2), rand);
  },
  clouds(g, n, t, rand) {
    const pearl = paintPearl(t);
    glow(g, n * 0.4, n * 0.3, n * 0.26, t.glow, 0.8);
    for (const [x, y, s] of [[0.24, 0.52, 0.42], [0.46, 0.44, 0.54], [0.72, 0.5, 0.46], [0.6, 0.62, 0.5], [0.34, 0.64, 0.44]]) put(g, pearl, n * x, n * y, n * s, 0, 0.9);
    g.strokeStyle = alpha(t.ink, 0.55); g.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) { const x = n * (0.24 + i * 0.075), y = n * (0.76 + rand() * 0.06); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y + 7); g.stroke(); }
  },
  question(g, n, _t, rand) {
    g.fillStyle = alpha('#0a0816', 0.55); g.fillRect(0, 0, n, n);
    for (let i = 0; i < 40; i++) wash(g, n * (0.2 + rand() * 0.6), n * (0.25 + rand() * 0.75), 12 + rand() * 16, rand() < 0.3 ? '#3a3166' : '#0b0a18', 0.5, rand);
    eyes(g, n / 2, n * 0.45, n * 0.1);
  },
};

/** A round view into a chapter. */
export const chapterPicture = (c: Chapter) => copy(`chapter ${c.id}`, () => {
  const n = 96, rand = rng('chapter' + c.id), t = THEMES[c.theme], [out, g] = canvas(n * 2, n * 2);
  g.scale(2, 2);
  g.beginPath();
  for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU, r = n / 2 - 2 - rand() * 1.6; g.lineTo(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r); }
  g.clip();
  sky(g, n, n, t, rand);
  PLACES[c.id](g, n, t, rand);
  return out;
});

/** Maddler's ring with one arc per chapter. Finished ones flow again, the others are cracked. */
export function ringPicture(finished: boolean[]): HTMLCanvasElement {
  const n = 340, m = n / 2, R = 128, rand = rng('ring'), [c, g] = canvas(n * 2, n * 2), part = TAU / finished.length;
  g.scale(2, 2);
  g.lineCap = 'round';
  for (let i = 0; i < 44; i++) wash(g, m + (rand() - 0.5) * 110, m + (rand() - 0.5) * 130, 20 + rand() * 40, rand() < 0.25 ? '#3a3166' : '#0b0a1a', 0.3, rand);
  eyes(g, m, m - 4, 13);
  finished.forEach((whole, i) => {
    const from = -Math.PI / 2 + i * part, arc = (a: number, b: number, r = R) => { g.beginPath(); g.arc(m, m, r, from + a * part, from + b * part); g.stroke(); };
    if (whole) {
      for (const [w, color, a] of [[18, '#63d6d2', 0.14], [9, '#63d6d2', 0.4], [4, '#c9fbf4', 1]] as const) { g.lineWidth = w; g.strokeStyle = alpha(color, a); arc(0, 1); }
    } else
      for (const [a, b, off] of [[0.02, 0.4, 0], [0.45, 0.53, 5], [0.57, 0.63, -5], [0.68, 0.98, 1]]) {
        g.lineWidth = 6; g.strokeStyle = alpha('#8ea0c8', 0.1); arc(a, b, R + off);
        g.lineWidth = 1.8; g.strokeStyle = alpha('#8ea0c8', 0.55); arc(a, b, R + off);
      }
  });
  c.setAttribute('aria-hidden', 'true');
  return c;
}

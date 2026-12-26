import type { CardId } from '../data/cards';
import type { Chapter } from '../data/chapters';
import { SKINS, type Skin, type SkinId } from '../data/skins';
import { alpha, canvas, grate, paintNim, paintPearl, rng, THEMES, thorns, wash, type Theme } from '../game/paint';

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

/** Lines of speed. */
function streaks(g: G, x: number, y: number, len: number, high: number, n: number, color: string, rand: Rand) {
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const from = x + rand() * len * 0.5, row = y + (rand() - 0.5) * high;
    g.strokeStyle = alpha(color, 0.25 + rand() * 0.55);
    g.lineWidth = 0.8 + rand() * 1.4;
    g.beginPath(); g.moveTo(from, row); g.lineTo(from + len * (0.25 + rand() * 0.5), row); g.stroke();
  }
}
/** Two dark eyes, for Nim as steam. */
function lids(g: G, x: number, y: number) {
  g.fillStyle = '#5a2c3a';
  for (const s of [-4.5, 4.5]) { g.beginPath(); g.ellipse(x + s, y, 1.7, 2.8, 0, 0, TAU); g.fill(); }
}

// --- cards -------------------------------------------------------------------

export type Picture = CardId | 'slot' | 'back' | `skin ${SkinId}`;
/** Size of a card in CSS pixels. Painted at twice that. */
export const CARD = { w: 148, h: 212 };
const FRAME = { x: 10, y: 10, w: 128, h: 104 };

const SCENES: Record<CardId | 'slot', (g: G, w: number, h: number, rand: Rand) => void> = {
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
  fin(g, w, h, rand) {
    const t = THEMES.deep;
    sky(g, w, h, t, rand);
    glow(g, w * 0.4, 0, 70, t.glow, 0.7);
    for (let i = 0; i < 5; i++) { g.fillStyle = alpha(t.glow, 0.07); g.beginPath(); g.moveTo(w * (0.2 + i * 0.12), 0); g.lineTo(w * (0.27 + i * 0.12), 0); g.lineTo(w * (0.05 + i * 0.22), h); g.lineTo(w * (-0.12 + i * 0.22), h); g.fill(); }
    land(g, w, h, t.ink, 1, hill(h * 0.9, 4, 20, 2), rand);
    streaks(g, w * 0.08, h * 0.5, w * 0.5, 26, 7, '#bff5ef', rand);
    for (let i = 0; i < 9; i++) { g.strokeStyle = alpha('#dff6f5', 0.7); g.lineWidth = 1; g.beginPath(); g.arc(w * (0.1 + rand() * 0.4), h * (0.3 + rand() * 0.4), 1 + rand() * 2.6, 0, TAU); g.stroke(); }
    put(g, paintNim('water', t), w * 0.64, h * 0.52, 58, 1.75);
  },
  surge(g, w, h, rand) {
    const t = THEMES.spring;
    sky(g, w, h, t, rand);
    for (let i = 0; i < 4; i++) land(g, w, h, i % 2 ? '#1f6a78' : '#3fa3a6', 0.75, (x) => h * (0.2 + i * 0.17) + (x / w) ** 2 * h * 0.62 - Math.abs(Math.sin(x / 15 + i)) * 6, rand);
    streaks(g, 0, h * 0.62, w * 0.66, 34, 14, '#e9fffb', rand);
    glow(g, w * 0.7, h * 0.6, 34, '#dffcf5', 0.7);
    put(g, paintNim('water', t), w * 0.72, h * 0.6, 54, 1.35);
  },
  guard(g, w, h, rand) {
    const t = THEMES.ember;
    sky(g, w, h, t, rand);
    glow(g, w / 2, h / 2, 58, '#dff3ff', 0.65);
    g.lineCap = 'round';
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.2; g.strokeStyle = alpha('#5c1f3a', 0.95); g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 70, h / 2 + Math.sin(a) * 66); g.lineTo(w / 2 + Math.cos(a) * 41, h / 2 + Math.sin(a) * 41); g.stroke(); }
    put(g, paintNim('ice', t), w / 2, h / 2, 84, 0.1, 0.55);
    put(g, paintNim('water', t), w / 2, h / 2 + 2, 42);
  },
  crampons(g, w, h, rand) {
    const t = THEMES.frost;
    sky(g, w, h, t, rand);
    land(g, w, h, '#e9f4f8', 1, (x) => h * 0.95 - x * 0.42, rand);
    land(g, w, h, t.wash, 0.8, (x) => h * 1.04 - x * 0.42, rand);
    g.strokeStyle = '#ffffff';
    for (let i = 0; i < 40; i++) { const x = rand() * w, y = h * 0.95 - x * 0.42, len = 3 + rand() * 9, a = -1.2 - rand(); g.lineWidth = 0.7 + rand(); g.globalAlpha = 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); }
    g.globalAlpha = 1;
    put(g, paintNim('ice', t), w * 0.52, h * 0.55, 56, -0.4);
  },
  ram(g, w, h, rand) {
    const t = THEMES.frost;
    sky(g, w, h, t, rand);
    land(g, w, h, t.ink, 1, () => h * 0.84, rand);
    for (let i = 0; i < 34; i++) wash(g, w * (0.02 + rand() * 0.42), h * (0.42 + rand() * 0.4), 8 + rand() * 18, '#ffffff', 0.4, rand);
    streaks(g, 0, h * 0.6, w * 0.5, 34, 10, '#ffffff', rand);
    for (let i = 0; i < 13; i++) { g.save(); g.translate(w * (0.72 + rand() * 0.26), h * (0.16 + rand() * 0.66)); g.rotate(rand() * 6); const s = 3 + rand() * 7; g.fillStyle = rand() < 0.5 ? t.wash : t.ink; g.beginPath(); g.moveTo(-s, -s * 0.6); g.lineTo(s * 0.7, -s); g.lineTo(s, s * 0.7); g.lineTo(-s * 0.5, s); g.fill(); g.restore(); }
    put(g, paintNim('ice', t), w * 0.52, h * 0.6, 58, 0.4);
  },
  leap(g, w, h, rand) {
    const t = THEMES.frost;
    sky(g, w, h, t, rand);
    land(g, w, h, t.wash, 0.6, hill(h * 0.78, 6, 19, 2), rand);
    land(g, w, h, '#e9f4f8', 1, hill(h * 0.93, 2, 24, 1), rand);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { g.save(); g.translate(w / 2 + s * 13, h * 0.44); g.rotate(s * (0.35 + i * 0.27)); g.fillStyle = alpha('#ffffff', 0.85 - i * 0.09); g.beginPath(); g.ellipse(0, -24 + i * 1.6, 4, 19 - i * 1.4, 0, 0, TAU); g.fill(); g.restore(); }
    put(g, paintNim('ice', t), w / 2, h * 0.46, 50);
  },
  draft(g, w, h, rand) {
    const t = THEMES.mist, pearl = paintPearl(t);
    sky(g, w, h, t, rand);
    land(g, w, h, t.wash, 0.7, hill(h * 0.8, 6, 21, 1), rand);
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const y = h * (0.2 + i * 0.12); g.strokeStyle = alpha('#fff3ea', 0.75 - i * 0.07); g.lineWidth = 1.6; g.beginPath(); g.moveTo(4, y); g.bezierCurveTo(w * 0.3, y - 14, w * 0.5, y + 12, w * (0.72 + (i % 3) * 0.08), y - 3); g.arc(w * (0.72 + (i % 3) * 0.08), y - 9, 6, 1.5, -2.6, true); g.stroke(); }
    for (let i = 0; i < 6; i++) put(g, pearl, w * (0.2 + i * 0.09), h * 0.5 + Math.sin(i * 2) * 5, 16 + i * 6, 0, 0.35 + i * 0.1);
    lids(g, w * 0.68, h * 0.5);
  },
  breath(g, w, h, rand) {
    const t = THEMES.mist, pearl = paintPearl(t);
    sky(g, w, h, t, rand);
    for (let i = 0; i < 4; i++) { g.strokeStyle = alpha('#ffe9dc', 0.75 - i * 0.16); g.lineWidth = 1.4; g.setLineDash(i % 2 ? [3, 5] : []); g.beginPath(); g.arc(w / 2, h / 2, 24 + i * 11, 0, TAU); g.stroke(); }
    g.setLineDash([]);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; put(g, pearl, w / 2 + Math.cos(a) * 9, h / 2 + Math.sin(a) * 8, 32, 0, 0.8); }
    lids(g, w / 2, h / 2);
  },
  feather(g, w, h, rand) {
    const t = THEMES.spring;
    sky(g, w, h, t, rand);
    land(g, w, h, t.wash, 0.6, hill(h * 0.82, 6, 23, 5), rand);
    for (let i = 0; i < 46; i++) { const x = rand() * w, y = rand() * h; g.strokeStyle = alpha('#e6fbff', 0.2 + rand() * 0.5); g.lineWidth = 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y + 6 + rand() * 5); g.stroke(); }
    g.save(); g.translate(w / 2, h * 0.4); g.rotate(-0.16);
    g.fillStyle = alpha('#d8f5ef', 0.8); g.beginPath(); g.moveTo(-32, 2); g.quadraticCurveTo(0, -42, 32, 2); g.quadraticCurveTo(0, -10, -32, 2); g.fill();
    g.strokeStyle = alpha('#24505a', 0.7); g.lineWidth = 0.8;
    for (const k of [-28, -10, 10, 28]) { g.beginPath(); g.moveTo(k, -1); g.lineTo(0, 27); g.stroke(); }
    g.restore();
    put(g, paintNim('water', t), w * 0.54, h * 0.7, 44, -0.16);
  },
  luck(g, w, h, rand) {
    const t = THEMES.spring;
    sky(g, w, h, t, rand);
    glow(g, w * 0.5, h * 0.46, 56, '#ffe08a', 0.8);
    land(g, w, h, t.ink, 1, hill(h * 0.9, 2, 24, 1), rand);
    for (const [dx, dy, back] of [[13, -9, 1], [-7, 5, 0]] as const) { // one coin and its twin
      const x = w / 2 + dx, y = h * 0.48 + dy;
      g.fillStyle = '#8a5a24'; g.beginPath(); g.arc(x + 1.5, y + 2, 25, 0, TAU); g.fill();
      g.fillStyle = back ? '#dcae4e' : '#f3d27a'; g.beginPath(); g.arc(x, y, 25, 0, TAU); g.fill();
      g.strokeStyle = '#a8742c'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 20, 0, TAU); g.stroke();
      if (back) continue;
      g.lineWidth = 2.6; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { g.save(); g.translate(x, y - 1); g.rotate(i * TAU / 4 + TAU / 8); g.fillStyle = '#7c9b4c'; g.beginPath(); g.moveTo(0, -1); g.bezierCurveTo(-9, -7, -5, -15, 0, -10.5); g.bezierCurveTo(5, -15, 9, -7, 0, -1); g.fill(); g.restore(); }
    }
    for (let i = 0; i < 12; i++) { g.fillStyle = alpha('#fff3c4', 0.4 + rand() * 0.5); g.beginPath(); g.arc(rand() * w, rand() * h * 0.85, 0.7 + rand() * 1.2, 0, TAU); g.fill(); }
  },
  scent(g, w, h, rand) {
    const t = THEMES.deep;
    sky(g, w, h, t, rand);
    land(g, w, h, t.wash, 0.6, hill(h * 0.6, 7, 24, 3), rand);
    land(g, w, h, t.ink, 1, hill(h * 0.86, 3, 26, 1), rand);
    glow(g, w * 0.82, h * 0.72, 30, '#ffe08a', 0.8);
    g.fillStyle = '#5a3a1c'; g.fillRect(w * 0.73, h * 0.7, 25, 15); g.fillStyle = '#8a5a2c'; g.beginPath(); g.ellipse(w * 0.73 + 12.5, h * 0.7, 12.5, 7, 0, Math.PI, TAU); g.fill(); g.fillStyle = '#f0cd74'; g.fillRect(w * 0.73 + 10, h * 0.69, 5, 6);
    for (let i = 0; i < 26; i++) { const k = i / 26, x = w * (0.3 + k * 0.48), y = h * (0.6 - Math.sin(k * 3.1) * 0.34 + k * 0.1) + (rand() - 0.5) * 7; g.fillStyle = alpha('#ffe08a', 0.35 + rand() * 0.6); g.beginPath(); g.arc(x, y, 0.8 + rand() * 1.5, 0, TAU); g.fill(); }
    put(g, paintNim('water', t), w * 0.22, h * 0.66, 50, 0.2);
  },
  hourglass(g, w, h, rand) {
    const t = THEMES.sea, x = w / 2, y = h * 0.49;
    sky(g, w, h, t, rand);
    glow(g, x, y, 56, t.glow, 0.7);
    land(g, w, h, t.ink, 1, hill(h * 0.9, 2, 24, 2), rand);
    g.fillStyle = '#dff6f5'; g.globalAlpha = 0.35;
    const glass = () => { g.beginPath(); g.moveTo(x - 19, y - 32); g.bezierCurveTo(x - 19, y - 8, x - 3, y - 6, x - 3, y); g.bezierCurveTo(x - 3, y + 6, x - 19, y + 8, x - 19, y + 32); g.lineTo(x + 19, y + 32); g.bezierCurveTo(x + 19, y + 8, x + 3, y + 6, x + 3, y); g.bezierCurveTo(x + 3, y - 6, x + 19, y - 8, x + 19, y - 32); g.closePath(); };
    glass(); g.fill(); g.globalAlpha = 1;
    g.save(); glass(); g.clip();
    g.fillStyle = '#4fc4bf'; g.fillRect(x - 20, y - 20, 40, 21); g.fillRect(x - 0.9, y, 1.8, 30);
    g.beginPath(); g.moveTo(x - 20, y + 33); g.lineTo(x - 20, y + 26); g.quadraticCurveTo(x, y + 15, x + 20, y + 26); g.lineTo(x + 20, y + 33); g.fill();
    g.restore();
    glass(); g.strokeStyle = '#f0fffd'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#6b4322'; g.fillRect(x - 25, y - 38, 50, 7); g.fillRect(x - 25, y + 31, 50, 7);
    g.fillStyle = '#a87440'; g.fillRect(x - 25, y - 38, 50, 2); g.fillRect(x - 25, y + 31, 50, 2);
  },
  swift(g, w, h, rand) {
    const t = THEMES.sky;
    sky(g, w, h, t, rand);
    land(g, w, h, t.ink, 1, hill(h * 0.92, 2, 24, 5), rand);
    for (const [x, a] of [[0.2, 0.25], [0.38, 0.5], [0.7, 1]] as const) put(g, paintNim(a === 0.5 ? 'ice' : 'water', t), w * x, h * 0.5, 40 + a * 18, 1.3, a);
    streaks(g, 0, h * 0.5, w * 0.75, 46, 16, '#ffffff', rand);
  },
  heart(g, w, h, rand) {
    const t = THEMES.question, x = w / 2, y = h * 0.52;
    sky(g, w, h, t, rand);
    glow(g, x, y, 60, '#8ff0e4', 0.6);
    g.strokeStyle = '#b9c6ff'; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { g.globalAlpha = 0.6; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y - 2, 43, i * 2.094 + 0.3, i * 2.094 + 1.9); g.stroke(); }
    g.globalAlpha = 1;
    const heart = (s: number) => { g.beginPath(); g.moveTo(x, y + 24 * s); g.bezierCurveTo(x - 38 * s, y - 2 * s, x - 22 * s, y - 32 * s, x, y - 13 * s); g.bezierCurveTo(x + 22 * s, y - 32 * s, x + 38 * s, y - 2 * s, x, y + 24 * s); };
    const f = g.createRadialGradient(x, y - 2, 2, x, y, 30);
    f.addColorStop(0, '#d8fffa'); f.addColorStop(0.5, '#4fc4bf'); f.addColorStop(1, '#0f5163');
    heart(1); g.fillStyle = f; g.fill(); g.strokeStyle = '#d6fffa'; g.lineWidth = 1.5; heart(0.86); g.stroke();
    g.fillStyle = '#ffffffd0'; g.beginPath(); g.ellipse(x - 11, y - 12, 5, 3, -0.6, 0, TAU); g.fill();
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

/** Nim in one of his looks: as water in front, as ice and steam beside it. */
const STAGE: Record<SkinId, string> = { dew: 'spring', honey: 'mist', rose: 'spring', ink: 'sky', moss: 'mist', silver: 'frost', ember: 'question', aurora: 'glacier', stars: 'ember', smoke: 'question' };
function worn(g: G, w: number, h: number, id: SkinId, rand: Rand) {
  const t = THEMES[STAGE[id]], s = SKINS[id] as Skin;
  sky(g, w, h, t, rand);
  glow(g, w / 2, h * 0.5, 62, s.steam[1], 0.55);
  land(g, w, h, t.wash, 0.5, hill(h * 0.68, 5, 20, 2), rand);
  land(g, w, h, t.ink, 1, hill(h * 0.86, 2, 24, 4), rand);
  put(g, paintPearl(t, s), w * 0.82, h * 0.3, 46);
  g.fillStyle = s.eyes ?? s.line;
  for (const d of [-3, 3]) { g.beginPath(); g.ellipse(w * 0.82 + d, h * 0.3, 1.2, 2, 0, 0, TAU); g.fill(); }
  put(g, paintNim('ice', t, s), w * 0.17, h * 0.72, 40, 0.12);
  put(g, paintNim('water', t, s), w * 0.5, h * 0.54, 84);
  g.fillStyle = s.eyes ?? '#0e2430';
  for (const d of [-6.6, 6.6]) { g.beginPath(); g.ellipse(w * 0.5 + d, h * 0.56, 2.6, 4.1, 0, 0, TAU); g.fill(); }
  g.fillStyle = alpha('#ffffff', 0.9); g.beginPath(); g.ellipse(w * 0.5 - 9, h * 0.54 - 9, 5.4, 3.4, -0.4, 0, TAU); g.fill();
}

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

function paper(g: G, w: number, h: number, back: boolean, rand: Rand) {
  g.save();
  torn(g, 2, 2, w - 4, h - 4, 1.6, rand);
  g.clip();
  g.fillStyle = back ? '#1a2a38' : '#ece2cd';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) wash(g, rand() * w, rand() * h, 20 + rand() * 40, back ? (rand() < 0.5 ? '#2c4153' : '#101c28') : rand() < 0.6 ? '#fbf5e6' : '#cdb994', 0.28, rand);
  for (let i = 0; i < 260; i++) { g.fillStyle = alpha(back ? '#8fb0c0' : '#6b5538', 0.05 + rand() * 0.1); g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 0.6); }
  g.restore();
}

/** The whole card: thick paper with a picture on it, or the dark back with the broken ring. */
export const cardPicture = (name: Picture) => copy(`card ${name}`, () => {
  const rand = rng('card' + name), { w, h } = CARD, [c, g] = canvas(w * 2, h * 2), back = name === 'back';
  g.scale(2, 2);
  paper(g, w, h, back, rand);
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
  if (name in SCENES) SCENES[name as CardId](g, FRAME.w, FRAME.h, rand);
  else worn(g, FRAME.w, FRAME.h, name.slice(5) as SkinId, rand);
  g.restore();
  return c;
});

// --- Nim's three forms ---------------------------------------------------------

/** Cards of the guide. Wider than the others, and the words below the picture decide how high they get. */
const VIEW = { w: 212, h: 86 };
const ACTS: Record<'water' | 'ice' | 'steam', (g: G, w: number, h: number, rand: Rand) => void> = {
  water(g, w, h, rand) { // leaps through a grate into the water
    const t = THEMES.spring, floor = h * 0.8;
    sky(g, w, h, t, rand);
    glow(g, w * 0.3, h * 0.3, 40, t.glow, 0.7);
    land(g, w, h, t.wash, 0.55, hill(h * 0.6, 6, 26, 1), rand);
    land(g, w * 0.62, h, t.ink, 1, hill(floor, 1.2, 20, 4), rand);
    const sea = g.createLinearGradient(0, h * 0.62, 0, h);
    sea.addColorStop(0, '#63c7c3'); sea.addColorStop(1, '#17525f');
    g.fillStyle = sea; g.fillRect(w * 0.62, h * 0.66, w, h);
    g.strokeStyle = '#dffcf5'; g.lineWidth = 1.6; g.beginPath();
    for (let x = w * 0.62; x <= w; x += 3) g.lineTo(x, h * 0.66 + Math.sin(x / 7) * 1.3);
    g.stroke();
    g.fillStyle = t.ink; g.fillRect(w * 0.44, 0, 32, 13);
    for (let y = 12; y < floor; y += 32) grate(g, t, w * 0.44, y, true);
    for (let i = 0; i < 12; i++) { const k = i / 12; g.fillStyle = alpha('#dffcf5', 0.2 + k * 0.7); g.beginPath(); g.arc(w * (0.12 + k * 0.56), h * (0.74 - Math.sin(k * 2.6) * 0.44), 1.2 + k * 1.3, 0, TAU); g.fill(); }
    put(g, paintNim('water', t), w * 0.74, h * 0.38, 50, 0.5);
    for (let i = 0; i < 3; i++) { g.strokeStyle = alpha('#dffcf5', 0.8 - i * 0.22); g.lineWidth = 1.2; g.beginPath(); g.ellipse(w * 0.84, h * 0.78, 7 + i * 8, 1.8 + i * 1.5, 0, 0, TAU); g.stroke(); }
  },
  ice(g, w, h, rand) { // slides over thorns onto a plate
    const t = THEMES.frost, floor = h * 0.76;
    sky(g, w, h, t, rand);
    land(g, w, h, t.wash, 0.5, (x) => h * 0.55 - Math.abs(((x + 30) % 62) - 31) * 0.8 + 12, rand);
    land(g, w, h, t.ink, 1, () => floor, rand);
    g.fillStyle = '#f1f8fb'; g.fillRect(0, floor - 1, w, 2.5);
    for (let i = 0; i < 2; i++) thorns(g, t, w * 0.16 + i * 32, floor - 31, rand);
    g.fillStyle = '#0a121c'; g.fillRect(w * 0.66, floor - 2, 46, 5);
    glow(g, w * 0.66 + 23, floor - 4, 34, '#bff5ef', 0.7);
    g.fillStyle = '#bfe4f4'; g.fillRect(w * 0.66 + 4, floor - 5, 38, 4);
    streaks(g, w * 0.06, floor - 25, w * 0.6, 24, 11, '#ffffff', rand);
    put(g, paintNim('ice', t), w * 0.66 + 22, floor - 25, 54, 0.1);
  },
  steam(g, w, h, rand) { // rises through a grate to a turbine
    const t = THEMES.mist, pearl = paintPearl(t), top = h * 0.44;
    sky(g, w, h, t, rand);
    land(g, w, h, t.wash, 0.5, hill(h * 0.74, 5, 24, 2), rand);
    g.fillStyle = t.ink; g.fillRect(0, top, w * 0.36, 32); g.fillRect(w * 0.36 + 64, top, w, 32);
    g.fillStyle = t.edge; g.fillRect(0, top - 1, w * 0.36, 2); g.fillRect(w * 0.36 + 64, top - 1, w, 2);
    for (let i = 0; i < 2; i++) grate(g, t, w * 0.36 + i * 32, top, false);
    land(g, w, h, t.ink, 1, () => h * 0.95, rand);
    for (let i = 0; i < 8; i++) put(g, pearl, w * 0.5 + Math.sin(i * 1.3) * 7, h * (1 - i * 0.09), 20 + i * 3.4, 0, 0.35 + i * 0.075);
    put(g, pearl, w * 0.52, h * 0.24, 50);
    lids(g, w * 0.52, h * 0.24);
    g.save();
    g.translate(w * 0.75, h * 0.22);
    glow(g, 0, 0, 26, t.glow, 0.7);
    for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.fillStyle = '#d9b36a'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(6, -8, 2, -14); g.lineTo(-3, -13); g.fill(); }
    g.strokeStyle = t.ink; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.stroke();
    g.fillStyle = t.ink; g.beginPath(); g.arc(0, 0, 3.4, 0, TAU); g.fill();
    g.restore();
    g.strokeStyle = alpha('#fff3ea', 0.7); g.lineWidth = 1.3; g.lineCap = 'round';
    for (const [r, from] of [[20, 3.6], [24, 0.4]]) { g.beginPath(); g.arc(w * 0.75, h * 0.22, r, from, from + 1.1); g.stroke(); }
  },
};

/** What a form can do, cut like the pictures of the cards. */
export const formPicture = (f: 'water' | 'ice' | 'steam') => copy(`form ${f}`, () => {
  const rand = rng('form' + f), pad = 3, [c, g] = canvas((VIEW.w + pad * 2) * 3, (VIEW.h + pad * 2) * 3);
  g.scale(3, 3);
  g.translate(pad, pad);
  torn(g, 0, 0, VIEW.w, VIEW.h, 3.4, rand);
  g.clip();
  ACTS[f](g, VIEW.w, VIEW.h, rand);
  return c;
});

/** Thick paper without anything on it. */
export const paperPicture = (name: string) => copy(`paper ${name}`, () => {
  const w = 232, h = 216, [c, g] = canvas(w * 2, h * 2);
  g.scale(2, 2);
  paper(g, w, h, false, rng('paper' + name));
  return c;
});

/** A save point as it stands in the rooms, with the water flowing again. */
export const ringPiece = () => copy('piece', () => {
  const [c, g] = canvas(168, 156), from = Math.PI * 0.72, span = Math.PI * 1.2;
  g.scale(3, 3);
  glow(g, 28, 26, 25, '#63d6d2', 0.3);
  g.fillStyle = '#0b1722';
  g.beginPath(); g.ellipse(28, 46, 22, 5, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(9, 47); g.lineTo(15, 37); g.lineTo(23, 47); g.fill();
  for (const [width, color] of [[7, '#0b1722'], [3.6, '#63d6d2'], [1.3, '#e2fffb']] as const) { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.arc(28, 28, 19, from, from + span); g.stroke(); }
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

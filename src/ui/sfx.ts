import { Music } from './music';
import { settings } from './store';

let ctx: AudioContext | undefined;
let music: Music | undefined;
let theme = 'spring', grip = false;

/** Music follows the room and swells while Maddler speaks. */
export const setMusic = (now: { theme?: string; grip?: boolean }) => {
  if (now.theme && now.theme !== theme) { theme = now.theme; music?.setTheme(theme); }
  if (now.grip !== undefined && now.grip !== grip) { grip = now.grip; music?.setGrip(grip); }
};
export const applyMusicSetting = () => music?.setVolume(settings.music);

/** When the audio clock was last seen moving. */
let alive = 0, clock = -1;

function open() {
  void ctx?.close().catch(() => {});
  ctx = new AudioContext();
  alive = performance.now();
  clock = -1;
  music = new Music(ctx);
  music.setTheme(theme);
  music.setGrip(grip);
  applyMusicSetting();
}

setInterval(() => {
  if (!ctx || document.hidden) return void (alive = performance.now());
  if (ctx.currentTime !== clock) {
    clock = ctx.currentTime;
    alive = performance.now();
    if (settings.music) music!.schedule();
  }
}, 250);

document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
});

/**
 * Browsers only allow sound after a tap or key press, so call this on every one.
 * After switching apps, phones may leave the old output dead, sometimes while it still claims to run.
 * The only reliable sign is a clock that stands still. In that case start over with a new one.
 */
export const unlockAudio = () => {
  try {
    if (!ctx || ctx.state === 'closed' || performance.now() - alive > 1000) open();
    if (ctx!.state !== 'running') void ctx!.resume().catch(() => {});
  } catch { /* no audio available */ }
};

function tone(from: number, to: number, time: number, gain = 0.12, type: OscillatorType = 'sine', delay = 0) {
  if (!ctx || !settings.sound) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + time + 0.02);
}

function noise(freq: number, time: number, gain = 0.15, type: BiquadFilterType = 'bandpass') {
  if (!ctx || !settings.sound) return;
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * time), ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b;
  f.type = type;
  f.frequency.value = freq;
  g.gain.value = gain;
  s.connect(f).connect(g).connect(ctx.destination);
  s.start();
}

export const sfx = {
  jump: () => tone(260, 520, 0.14, 0.07),
  land: () => noise(260, 0.09, 0.12, 'lowpass'),
  coin: () => { tone(880, 890, 0.12, 0.06); tone(1320, 1330, 0.22, 0.06, 'sine', 0.06); },
  water: () => { tone(500, 220, 0.18, 0.1); noise(900, 0.16, 0.06); },
  ice: () => { tone(1500, 2100, 0.16, 0.05, 'triangle'); tone(2300, 2500, 0.2, 0.03, 'triangle', 0.04); },
  steam: () => noise(3200, 0.4, 0.1, 'highpass'),
  denied: () => tone(170, 130, 0.16, 0.09, 'triangle'),
  well: () => [392, 494, 587].forEach((f, i) => tone(f, f * 1.01, 0.5, 0.05, 'sine', i * 0.07)),
  die: () => { tone(420, 90, 0.45, 0.12); noise(700, 0.3, 0.1); },
  switch: () => { tone(300, 450, 0.2, 0.09, 'triangle'); tone(450, 600, 0.3, 0.07, 'triangle', 0.12); },
  break: () => { noise(420, 0.35, 0.35, 'lowpass'); noise(2400, 0.12, 0.08); },
  door: () => noise(160, 0.4, 0.3, 'lowpass'),
  reward: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.005, 0.6, 0.06, 'sine', i * 0.1)),
  voice: () => { tone(110, 92, 0.9, 0.12, 'triangle'); tone(116, 97, 0.9, 0.08, 'sine', 0.05); },
};

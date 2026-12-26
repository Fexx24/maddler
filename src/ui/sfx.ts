import { Music } from './music';
import type { Lang } from '../data/text';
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

// --- Maddler's voice ---------------------------------------------------------

/** Recordings as they came from the server, by path. Small, so all of them may stay. */
const clips = new Map<string, Promise<ArrayBuffer | undefined>>();
const fetchClip = (path: string) => {
  let clip = clips.get(path);
  if (!clip) {
    clip = fetch(path).then((r) => (r.ok ? r.arrayBuffer() : undefined)).catch(() => undefined);
    clips.set(path, clip);
    void clip.then((data) => { if (!data) clips.delete(path); }); // try again next time
  }
  return clip;
};
const pathOf = (lang: Lang, name: string) => `./voice/${lang}/${name}.mp3`;
let turn = 0;
let talk: { source: AudioBufferSourceNode; gain: GainNode; ear: AnalyserNode; until: number } | undefined;
const samples = new Float32Array(256);

const audible = () => settings.speech && settings.sound;
/** Loads recordings before they are needed. */
export const prepare = (names: string[]) => { if (audible()) names.forEach((n) => void fetchClip(pathOf(settings.lang, n))); };

/** Plays one recording and returns its length in seconds, or undefined if there will be no voice. */
export async function say(name: string): Promise<number | undefined> {
  quiet();
  const mine = turn, now = ctx;
  if (!now || !audible() || now.state !== 'running') return undefined;
  const data = await fetchClip(pathOf(settings.lang, name));
  if (!data || mine !== turn || now !== ctx) return undefined;
  const buffer = await now.decodeAudioData(data.slice(0)).catch(() => undefined);
  if (!buffer || mine !== turn || now !== ctx) return undefined;
  const source = now.createBufferSource(), gain = now.createGain(), ear = now.createAnalyser();
  ear.fftSize = 256;
  source.buffer = buffer;
  source.connect(ear).connect(gain).connect(now.destination);
  source.start();
  talk = { source, gain, ear, until: performance.now() + buffer.duration * 1000 };
  music?.duck(true);
  source.onended = () => { if (mine === turn) { talk = undefined; music?.duck(false); } };
  return buffer.duration;
}

/** Cuts him off, softly enough not to click. */
export function quiet() {
  turn++;
  if (talk && ctx) {
    talk.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    try { talk.source.stop(ctx.currentTime + 0.25); } catch { /* already over */ }
  }
  talk = undefined;
  music?.duck(false);
}

/** How loud he is right now, 0 to 1. His eyes follow it. */
export function loudness() {
  if (!talk) return 0;
  talk.ear.getFloatTimeDomainData(samples);
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.min(1, Math.sqrt(sum / samples.length) * 4);
}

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

/** Fading noise by length. Computed once, not again for every step and splash. */
const hisses = new Map<number, AudioBuffer>();
function noise(freq: number, time: number, gain = 0.15, type: BiquadFilterType = 'bandpass') {
  if (!ctx || !settings.sound) return;
  let b = hisses.get(time);
  if (!b) {
    b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * time), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    hisses.set(time, b);
  }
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
  /** A Nimling is found: a drop, a giggle, a small tune. */
  nimling: () => {
    tone(520, 1250, 0.09, 0.09);
    [1175, 1480, 1175, 1760].forEach((f, i) => tone(f, f * 1.12, 0.09, 0.05, 'triangle', 0.13 + i * 0.075));
    [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, f * 1.003, 0.7, 0.045, 'sine', 0.5 + i * 0.07));
  },
  /** One is somewhere near. Hardly to be heard. */
  peep: () => { tone(1480, 1720, 0.1, 0.014, 'sine'); tone(1760, 2090, 0.12, 0.011, 'sine', 0.14); },
  /** Something is solved for good: a rising run that opens into a chord. A part of it is a shorter run. */
  solved: (whole = true) => {
    const run = whole ? [392, 494, 587, 740, 988] : [392, 494, 587];
    run.forEach((f, i) => { tone(f, f * 1.003, 0.5, 0.075, 'triangle', i * 0.085); tone(f * 2, f * 2.005, 0.35, 0.022, 'sine', i * 0.085 + 0.02); });
    if (whole) [494, 740, 988, 1480].forEach((f, i) => tone(f, f * 1.002, 1.7, 0.045, 'sine', 0.46 + i * 0.03));
  },
  jet: () => { noise(1400, 0.28, 0.16); tone(300, 760, 0.2, 0.07); },
  ram: () => { noise(500, 0.3, 0.22, 'lowpass'); tone(190, 70, 0.26, 0.1, 'triangle'); },
  hover: () => { tone(520, 540, 0.9, 0.035); tone(780, 800, 0.9, 0.025, 'sine', 0.05); },
  grab: () => { noise(700, 0.07, 0.1, 'lowpass'); tone(210, 170, 0.09, 0.06, 'triangle'); },
  kick: () => { noise(320, 0.12, 0.2, 'lowpass'); tone(150, 95, 0.12, 0.08, 'triangle'); },
  bump: () => noise(210, 0.14, 0.2, 'lowpass'),
  thud: () => { noise(150, 0.2, 0.3, 'lowpass'); tone(90, 50, 0.2, 0.1); },
  soak: () => { noise(700, 0.35, 0.1); tone(240, 420, 0.3, 0.05); },
  squeeze: () => { noise(1100, 0.3, 0.1); tone(420, 200, 0.3, 0.05); },
  melt: () => { noise(4200, 0.5, 0.07, 'highpass'); tone(900, 260, 0.35, 0.04); },
  burn: () => noise(900, 0.5, 0.14),
  lever: () => { tone(140, 120, 0.07, 0.12, 'triangle'); tone(260, 320, 0.22, 0.07, 'triangle', 0.08); },
  guard: () => { tone(1900, 2600, 0.2, 0.05, 'triangle'); noise(2600, 0.2, 0.07); },
  zap: () => { noise(3600, 0.22, 0.14, 'highpass'); tone(1200, 90, 0.2, 0.06, 'sawtooth'); },
  hurt: () => { tone(300, 80, 0.4, 0.14, 'triangle'); noise(500, 0.3, 0.16); },
  strike: () => { [330, 494, 740].forEach((f, i) => tone(f, f * 1.02, 0.5, 0.06, 'triangle', i * 0.05)); noise(300, 0.5, 0.2, 'lowpass'); },
  wave: () => { noise(240, 1.1, 0.24, 'lowpass'); tone(80, 46, 0.9, 0.12); },
  voice: () => { tone(110, 92, 0.9, 0.12, 'triangle'); tone(116, 97, 0.9, 0.08, 'sine', 0.05); },
};

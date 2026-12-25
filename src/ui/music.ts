/**
 * Generative music, no audio files. Two layers run in the same key and tempo:
 * "calm" is always there, "grip" fades in while Maddler speaks or asks his riddles.
 */
export interface Mood { root: number; chords: number[][]; bells: number[] }

const minor = [0, 3, 7, 10, 14], open = [0, 7, 12, 14, 19];
export const MOODS: Record<string, Mood> = {
  spring: { root: 50, chords: [[0, 7, 12, 16, 21], [-3, 4, 9, 12, 19], [-5, 2, 7, 14, 16], [-7, 5, 9, 12, 16]], bells: [0, 2, 4, 7, 9, 12, 14] },
  frost: { root: 52, chords: [open, [-4, 3, 8, 12, 15], [-2, 5, 10, 14, 17], open], bells: [0, 2, 7, 12, 14, 19] },
  mist: { root: 49, chords: [minor, [-4, 3, 8, 12, 15], [-7, 0, 5, 8, 15], [-2, 5, 10, 14, 17]], bells: [0, 3, 5, 7, 10, 12, 15] },
  ember: { root: 47, chords: [minor, [1, 5, 8, 13, 17], minor, [-2, 5, 10, 13, 17]], bells: [0, 1, 5, 7, 12, 13] },
  deep: { root: 45, chords: [minor, [-4, 3, 8, 12, 14], [-5, 2, 7, 10, 15], minor], bells: [0, 2, 3, 7, 8, 12, 14] },
  sea: { root: 48, chords: [open, [-3, 4, 9, 14, 16], [-5, 2, 7, 11, 14], [-7, 5, 9, 12, 19]], bells: [0, 2, 4, 7, 9, 12, 16] },
  wreck: { root: 46, chords: [minor, [-2, 5, 10, 14, 17], [-4, 3, 8, 12, 15], [-5, 2, 7, 10, 14]], bells: [0, 3, 5, 7, 10, 12] },
  coral: { root: 53, chords: [[0, 7, 11, 14, 16], [-5, 2, 7, 11, 14], [-3, 4, 9, 12, 16], [-7, 0, 5, 9, 16]], bells: [0, 4, 7, 9, 11, 14, 16] },
  glacier: { root: 52, chords: [[0, 7, 14, 16, 19], [-4, 3, 8, 12, 19], open, [-5, 2, 7, 14, 17]], bells: [0, 7, 12, 14, 19, 24] },
  cave: { root: 45, chords: [open, [-2, 5, 10, 12, 17], minor, [-5, 2, 7, 12, 14]], bells: [0, 2, 7, 10, 12, 19] },
  aurora: { root: 55, chords: [[0, 7, 11, 14, 19], [-3, 4, 9, 14, 16], [-7, 0, 5, 9, 14], open], bells: [0, 2, 7, 9, 11, 14, 19] },
  sky: { root: 53, chords: [[0, 7, 14, 16, 21], [-5, 2, 7, 14, 16], [-7, 0, 5, 9, 14], [-3, 4, 9, 12, 16]], bells: [0, 2, 4, 7, 9, 14, 16] },
  pipes: { root: 50, chords: [minor, [-5, 2, 7, 11, 14], [-4, 3, 8, 12, 15], [-7, 0, 5, 8, 12]], bells: [0, 3, 7, 8, 12, 15] },
  storm: { root: 47, chords: [minor, [-4, 3, 8, 12, 14], [-7, 0, 5, 8, 12], [-6, 1, 6, 10, 13]], bells: [0, 1, 3, 7, 12, 13] },
  memory: { root: 53, chords: [[0, 7, 12, 16, 19], [-5, 2, 7, 11, 19], [-3, 4, 9, 12, 19], [-7, 0, 5, 12, 21]], bells: [0, 4, 7, 9, 12, 16, 19] },
  question: { root: 44, chords: [minor, [1, 5, 8, 13, 17], [-4, 3, 8, 11, 15], [-2, 5, 10, 13, 17]], bells: [0, 1, 6, 7, 12, 13] },
};

const BEAT = 60 / 66, BAR = BEAT * 4;
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

export class Music {
  readonly out: GainNode;
  private calm: GainNode;
  private grip: GainNode;
  private room: ConvolverNode;
  private volume = 0;
  private ducked = false;
  private mood: Mood = MOODS.spring;
  private beat = 0;
  private next: number;
  /** Until when Maddler's layer is audible and therefore worth computing. */
  private gripUntil = 0;
  private gripPlanned = 0;

  constructor(private ctx: BaseAudioContext) {
    const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    limiter.connect(ctx.destination);
    this.out = gain(0, limiter);
    this.room = ctx.createConvolver();
    this.room.buffer = this.hall(2.8);
    this.room.connect(gain(0.55, this.out));
    this.calm = gain(1, this.out);
    this.calm.connect(this.room);
    this.grip = gain(0, this.out);
    this.grip.connect(this.room);
    this.next = ctx.currentTime + 0.1;
  }

  private hall(seconds: number) {
    const n = Math.floor(this.ctx.sampleRate * seconds), b = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let soft = 0;
      for (let i = 0; i < n; i++) {
        soft += ((Math.random() * 2 - 1) - soft) * (0.5 - 0.42 * (i / n)); // the tail gets darker
        d[i] = soft * (1 - i / n) ** 3;
      }
    }
    return b;
  }

  setTheme(theme: string) { this.mood = MOODS[theme] ?? MOODS.spring; }

  setVolume(on: boolean) { this.volume = on ? 0.95 : 0; this.fade(on ? 1.2 : 0.15); }
  /** Makes room for Maddler's voice. */
  duck(on: boolean) { if (on !== this.ducked) { this.ducked = on; this.fade(on ? 0.12 : 0.9); } }
  private fade(slow: number) { this.out.gain.setTargetAtTime(this.volume * (this.ducked ? 0.42 : 1), this.ctx.currentTime, slow); }

  /** Swells quickly when Maddler starts to speak and lets go slowly. */
  setGrip(on: boolean) {
    const t = this.ctx.currentTime;
    this.gripUntil = on ? Infinity : t + 7;
    if (on) this.schedule(); // join in at once, in step with the bars already planned
    this.grip.gain.setTargetAtTime(on ? 1 : 0, t, on ? 0.35 : 1.8);
    this.calm.gain.setTargetAtTime(on ? 0.3 : 1, t, on ? 0.5 : 2.5);
  }

  /** Plans all notes up to `ahead` seconds from now. Call regularly. */
  schedule(ahead = 1.2) {
    // After a pause (hidden tab) carry on from now instead of catching up.
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + 0.05;
    const end = this.ctx.currentTime + ahead;
    while (this.next < end) {
      this.playBeat(this.beat++, this.next);
      this.next += BEAT;
    }
    // Maddler's layer runs on the same beat grid but is only planned while it can be heard.
    if (this.gripUntil < this.ctx.currentTime) return;
    let beat = this.beat, t = this.next;
    while (t - BEAT > Math.max(this.gripPlanned, this.ctx.currentTime + 0.02)) { t -= BEAT; beat--; }
    for (; t < this.next - 0.001; t += BEAT, beat++) {
      this.playGrip(beat, t);
      this.gripPlanned = t + 0.001;
    }
  }

  private playBeat(beat: number, t: number) {
    const m = this.mood, chord = m.chords[Math.floor(beat / 8) % m.chords.length];
    if (beat % 8 === 0) {
      chord.forEach((n, i) => this.pad(m.root + n, t + i * 0.22, BAR * 2 + 2.5, 0.05 - i * 0.005, i % 2 ? 0.35 : -0.35));
      this.pad(m.root + chord[0] - 12, t, BAR * 2 + 2, 0.07, 0);
    }
    // sparse bells, sometimes answered by an echo a little later
    if (Math.random() < (beat % 2 ? 0.16 : 0.34)) {
      const n = m.root + 24 + m.bells[Math.floor(Math.random() * m.bells.length)], late = Math.random() * 0.05;
      this.bell(n, t + late, 0.05);
      if (Math.random() < 0.45) this.bell(n + 12, t + late + BEAT * 0.75, 0.018);
    }
  }

  private playGrip(beat: number, t: number) {
    const m = this.mood;
    // heartbeat, a circling figure that never resolves, and a tense high shimmer
    this.thump(t, 0.5);
    this.thump(t + BEAT * 0.28, 0.27);
    const low = m.root - 12, figure = [0, 7, 1, 7, 0, 6, 3, 1];
    for (let i = 0; i < 4; i++) this.pluck(low + 12 + figure[(beat * 4 + i) % 8], t + (i * BEAT) / 4, i === 0 ? 0.13 : 0.08, i % 2 ? 0.4 : -0.4);
    if (beat % 4 === 0) {
      this.drone(low, t, BAR + 0.6, 0.11);
      this.drone(low + (beat % 8 ? 1 : 6), t, BAR + 0.6, 0.045);
      this.shimmer(m.root + 36 + (beat % 8 ? 1 : 0), t, BAR);
    }
  }

  private voice(type: OscillatorType, freq: number, t: number, length: number, to: AudioNode, detune = 0) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.detune.value = detune;
    o.connect(to);
    o.start(t);
    o.stop(t + length);
    return o;
  }

  /** Gain (optionally low-passed and panned) with a rise and a fade. */
  private shape(t: number, rise: number, length: number, peak: number, to: AudioNode, cut = 0, pan = 0) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    let end: AudioNode = to;
    if (pan) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; p.connect(end); end = p; }
    if (cut) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.connect(end); end = f; }
    g.connect(end);
    return g;
  }

  private pad(note: number, t: number, length: number, peak: number, pan: number) {
    const g = this.shape(t, length * 0.4, length, peak, this.calm, 900, pan);
    this.voice('triangle', hz(note), t, length, g, -5);
    this.voice('sine', hz(note), t, length, g, 6);
  }

  private bell(note: number, t: number, peak: number) {
    const pan = Math.random() * 1.2 - 0.6;
    this.voice('sine', hz(note), t, 3.2, this.shape(t, 0.012, 3.2, peak, this.calm, 0, pan));
    this.voice('sine', hz(note) * 2.76, t, 0.9, this.shape(t, 0.006, 0.9, peak * 0.22, this.calm, 0, pan));
  }

  private thump(t: number, peak: number) {
    const o = this.voice('sine', 78, t, 0.4, this.shape(t, 0.008, 0.38, peak, this.grip));
    o.frequency.setValueAtTime(82, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
  }

  private pluck(note: number, t: number, peak: number, pan: number) {
    this.voice('sawtooth', hz(note), t, 0.34, this.shape(t, 0.01, 0.32, peak, this.grip, 620, pan));
  }

  private drone(note: number, t: number, length: number, peak: number) {
    const g = this.shape(t, 0.7, length, peak, this.grip, 340);
    this.voice('sawtooth', hz(note), t, length, g, -9);
    this.voice('sawtooth', hz(note), t, length, g, 9);
  }

  private shimmer(note: number, t: number, length: number) {
    const g = this.shape(t, length * 0.75, length, 0.022, this.grip, 2600), trem = this.ctx.createGain();
    trem.gain.value = 0.6;
    trem.connect(g);
    const lfo = this.ctx.createOscillator(), depth = this.ctx.createGain();
    lfo.frequency.value = 8.5;
    depth.gain.value = 0.4;
    lfo.connect(depth).connect(trem.gain);
    lfo.start(t);
    lfo.stop(t + length);
    this.voice('sawtooth', hz(note), t, length, trem, -7);
    this.voice('sawtooth', hz(note), t, length, trem, 7);
  }
}

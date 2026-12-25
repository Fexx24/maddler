"""Records everything Maddler says: public/voice/<language>/<name>.mp3

    python3 tools/voice.py MODELS [--all] [--out DIR] [name ...]

MODELS is a folder with the unpacked Piper voices of the sherpa-onnx project (release "tts-models"):
vits-piper-de_DE-thorsten-high (CC0) and vits-piper-en_US-norman-medium (public domain).
Needs: pip install numpy scipy sherpa-onnx==1.12.40, and ffmpeg. Only lines that are new or have changed are recorded.

A calm reading becomes Maddler in four layers: the voice itself, slowed down until it is a dark bass, the same voice
an octave deeper, a whisper made from its breath, and the echo of a large, dark room.
"""
import json, re, subprocess, sys, tempfile
from pathlib import Path

import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'voice'
LIST = OUT / 'lines.json'
RATE = 22050
VOICES = {
    # pitch: how much the reading is slowed down, which also makes the throat larger. pace: 1 keeps that slowness.
    'de': dict(model='de_DE-thorsten-high', pitch=.80, pace=.94, under=.65, hush=.32, wet=.16, drive=.3),
    'en': dict(model='en_US-norman-medium', pitch=.82, pace=.92, under=.65, hush=.32, wet=.18, drive=.3),
}


def db(x): return 10 ** (x / 20)
def level(x): return float(np.sqrt(np.mean(x ** 2) + 1e-12))
def band(x, lo=None, hi=None, order=2):
    if lo: x = signal.sosfilt(signal.butter(order, lo, 'high', fs=RATE, output='sos'), x)
    if hi: x = signal.sosfilt(signal.butter(order, hi, 'low', fs=RATE, output='sos'), x)
    return x
def lift(x, f, gain, q=.9):
    """A bell in the equalizer."""
    a, w = db(gain / 2), 2 * np.pi * f / RATE
    al = np.sin(w) / (2 * q)
    b, c = [1 + al * a, -2 * np.cos(w), 1 - al * a], [1 + al / a, -2 * np.cos(w), 1 - al / a]
    return signal.lfilter(np.array(b) / c[0], np.array(c) / c[0], x)


class Reader:
    def __init__(self, folder, lang):
        import sherpa_onnx as so
        self.v = VOICES[lang]
        d = next(Path(folder).rglob(f'vits-piper-{self.v["model"]}'))
        vits = so.OfflineTtsVitsModelConfig(model=str(d / f'{self.v["model"]}.onnx'), tokens=str(d / 'tokens.txt'), data_dir=str(d / 'espeak-ng-data'),
                                            noise_scale=.5, noise_scale_w=0., length_scale=1.)
        self.tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(vits=vits, num_threads=4), max_num_sentences=1))

    def read(self, text, factor):
        """Reads at the speed that sounds right after slowing the result down by `factor`."""
        a = self.tts.generate(text, sid=0, speed=self.v['pace'] / factor)
        x = np.asarray(a.samples, dtype=np.float64)
        assert a.sample_rate == RATE
        x = signal.resample(x, int(len(x) / factor))
        quiet = np.nonzero(np.abs(x) > .012)[0]
        return x[max(0, quiet[0] - 400):quiet[-1] + 1400]


def octave(x):
    """The same words at the same moment, one octave deeper: played at half speed, then the lost time is
    taken back without touching the pitch (phase vocoder)."""
    n, hop = 1024, 128
    w, half = np.hanning(n), signal.resample_poly(x, 2, 1)  # an octave deeper and twice as long ...
    frames = np.array([np.fft.rfft(half[i:i + n] * w) for i in range(0, len(half) - n - hop, 2 * hop)])
    ahead = np.array([np.fft.rfft(half[i + hop:i + hop + n] * w) for i in range(0, len(half) - n - hop, 2 * hop)])
    turn, phase, out = np.angle(ahead * np.conj(frames)), np.angle(frames[0]), np.zeros(len(frames) * hop + n)
    for i, f in enumerate(frames):  # ... and squeezed back to the old length
        out[i * hop:i * hop + n] += np.fft.irfft(np.abs(f) * np.exp(1j * phase)) * w
        phase = phase + turn[i]
    return np.pad(out, (0, max(0, len(x) - len(out))))[:len(x)]


def whisper(x, seed):
    """Keeps the shape of the mouth and replaces the vocal cords by breath (linear prediction)."""
    n, hop, order = 512, 128, 22
    noise, w, out = np.random.default_rng(seed).normal(0, 1, len(x) + n), np.hanning(n), np.zeros(len(x) + n)
    y = np.append(x[0], x[1:] - .9 * x[:-1])
    for i in range(0, len(x) - n, hop):
        f = y[i:i + n] * w
        r = np.correlate(f, f, 'full')[n - 1:n + order]
        if r[0] < 1e-5: continue
        r[0] *= 1.0005
        from scipy.linalg import solve_toeplitz
        a = solve_toeplitz(r[:-1], r[1:])
        gain = np.sqrt(max(1e-9, r[0] - a @ r[1:]) / n)
        out[i:i + n] += signal.lfilter([gain], np.append(1, -a), noise[i:i + n]) * w
    return band(out[:len(x)], 900, 7500)


def room(seconds=2.4, seed=5):
    n = int(seconds * RATE)
    rng, t = np.random.default_rng(seed), np.arange(n) / RATE
    tail = band(rng.normal(0, 1, n), 140, 1900) * np.exp(-t * 6.9 / seconds) * np.minimum(1, t / .035)
    return np.concatenate([np.zeros(int(.03 * RATE)), tail / np.sqrt(np.sum(tail ** 2))])


def perform(reader, text, seed):
    """One line, sentence by sentence, with time to breathe in between."""
    v, parts = reader.v, []
    for s in [s for s in re.split(r'(?<=[.!?:])\s+', text) if s]:
        main = reader.read(s, v['pitch'])
        deep = octave(main)
        breath = whisper(main, seed)
        main, deep, breath = main / level(main), deep / level(deep), breath / level(breath)
        parts += [main + band(deep, 40, 900) * v['under'] + breath * v['hush'], np.zeros(int(RATE * (.42 if s[-1] != ':' else .3)))]
    x = np.concatenate(parts[:-1])
    x = lift(lift(lift(band(x, 55), 130, 3.5), 420, -2.5), 2700, 5)
    x = np.tanh(x / level(x) * v['drive']) / v['drive']
    x = np.pad(x, (int(.02 * RATE), int(1.5 * RATE)))
    wet = signal.fftconvolve(x, room())[:len(x)]
    x = x + band(wet, 160) * v['wet']
    fade = int(.6 * RATE)
    x[-fade:] *= np.linspace(1, 0, fade) ** 2
    # equal loudness for all lines, measured where he speaks
    loud = x[np.abs(signal.lfilter(np.ones(800) / 800, 1, np.abs(x))) > .1]
    x = x / level(loud) * .17
    return np.tanh(x * 1.1) / 1.1


def save(path, x):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.raw') as f:
        f.write((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()); f.flush()
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', f.name, '-b:a', '56k', str(path)], check=True)


if __name__ == '__main__':
    args = sys.argv[1:]
    out = Path(args.pop(args.index('--out') + 1)) if '--out' in args else OUT
    everything = '--all' in args
    args = [a for a in args if not a.startswith('--')]
    models, names = args[0], args[1:]
    wanted = json.loads(subprocess.run(['node', 'tools/play.mjs', 'lines'], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    known = json.loads(LIST.read_text()) if LIST.exists() else {}
    for lang, lines in wanted.items():
        todo = [k for k in lines if (k in names if names else everything or known.get(lang, {}).get(k) != lines[k] or not (out / lang / f'{k}.mp3').exists())]
        reader = Reader(models, lang) if todo else None
        for k in todo:
            x = perform(reader, lines[k], sum(map(ord, k)))
            save(out / lang / f'{k}.mp3', x)
            print(lang, k, f'{len(x) / RATE:.1f} s', flush=True)
        if out == OUT:
            known[lang] = {**known.get(lang, {}), **{k: lines[k] for k in todo}}
            known[lang] = {k: v for k, v in known[lang].items() if k in lines}
            for f in (out / lang).glob('*.mp3'):
                if f.stem not in lines: f.unlink()
    if out == OUT: LIST.write_text(json.dumps(known, ensure_ascii=False, indent=1) + '\n')

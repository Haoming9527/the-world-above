"""Rendering helpers. Never executed by the website."""
from pathlib import Path
import hashlib
import json
import subprocess
from urllib.request import urlopen

import numpy as np
import scipy.signal as sig
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'audio'
SOURCES = json.loads(Path(__file__).with_name('sources.json').read_text())
SR = 32000
rng = np.random.default_rng(51047)


def to_samples(seconds):
    return round(seconds * SR)


def fetch(cache, allow):
    """Use the author's own public downloads. Verify exact input revisions."""
    cache.mkdir(exist_ok=True, parents=True)
    indexed = {}
    for key, recording in SOURCES.items():
        url = recording['url']
        target = cache / url.split('/')[-1]
        if not target.is_file():
            if not allow:
                raise FileNotFoundError(f'Source {target} unavailable. Add --fetch to download.')
            print('Downloading', recording['name'], flush=True)
            with urlopen(url, timeout=90) as response:
                raw = response.read()
            if hashlib.sha256(raw).hexdigest() != recording['sha256']:
                raise ValueError('Changed source file: ' + recording['source'])
            target.write_bytes(raw)
        if hashlib.sha256(target.read_bytes()).hexdigest() != recording['sha256']:
            raise ValueError('Check cached recording: ' + str(target))
        indexed[key] = target
    return indexed


def cut(path, start, length, stereo=False, rate=1):
    """Trim before resampling. Return a sample-aligned duration."""
    with sf.SoundFile(path) as source:
        sr = source.samplerate
        source.seek(round(start * sr))
        x = source.read(round(length * sr * rate), always_2d=True)
    if not stereo:
        x = np.mean(x, axis=1)
    if abs(len(x) - length * sr * rate) > 1:
        raise ValueError(f'{path} ends before selected excerpt')
    # Rational resampling on the usual path, FFT resampling for fine rate changes.
    size = to_samples(length)
    if rate == 1:
        y = sig.resample_poly(x, SR, sr, axis=0, padtype='line')
        if len(y) >= size:
            return y[:size]
    return sig.resample(x, size, axis=0)


def band(x, low=40, high=14000, order=2):
    coeff = sig.butter(order, [low, high], 'bandpass', fs=SR, output='sos')
    return sig.sosfilt(coeff, x, axis=0)


def peak(x):
    return np.max(np.abs(x))


def rms(x):
    return np.sqrt(np.mean(x * x))


def unit(x):
    return x / max(rms(x), 1e-12)


def soft_limit(x, threshold=.70):
    d = 1 - threshold
    a = np.abs(x)
    return np.sign(x) * (np.minimum(a, threshold) + d * np.tanh(np.maximum(a - threshold, 0) / d))


def smooth(n):
    t = np.linspace(0, 1, n)
    return t * t * (3 - 2 * t)


def fade(x, attack=.004, release=.06):
    y = x.copy()
    if attack:
        y[:to_samples(attack)].T[:] *= smooth(to_samples(attack))
    if release:
        y[-to_samples(release):].T[:] *= smooth(to_samples(release))[::-1]
    return y


def join(a, b, overlap):
    """Power-preserving splice between different sections of diffuse sound."""
    length = to_samples(overlap)
    phi = smooth(length) * np.pi * .5
    mid = (a[-length:].T * np.cos(phi) + b[:length].T * np.sin(phi)).T
    return np.concatenate([a[:-length], mid, b[length:]])


def cycle(x, overlap):
    length = to_samples(overlap)
    return join(x[-length:], x[:-length], overlap)


def loudness_rms(x):
    """K-weighting approximation at the render rate, per channel average."""
    # High shelf (about +4 dB) followed by the low-frequency roll-off.
    k = np.tan(np.pi * 1681.974450955533 / SR)
    q = .7071752369554196
    top = 10 ** (3.999843853973347 / 20)
    mid = top ** .4996667741545416
    b = [top + mid * k / q + k*k, 2 * (k*k - top), top - mid*k/q + k*k]
    a = [1 + k / q + k*k, 2 * (k*k - 1), 1 - k/q + k*k]
    x = sig.lfilter(b, a, x, axis=0)
    k = np.tan(np.pi * 38.13547087602444 / SR)
    q = .5003270373238773
    a = [1 + k / q + k*k, 2 * (k*k - 1), 1 - k/q + k*k]
    return rms(sig.lfilter([1, -2, 1], np.asarray(a)/a[0], x, axis=0))


class Bank:
    """MP3 sprites padded for decoder delay and seamless loop guards."""
    def __init__(self, name, channels=1, bitrate=96):
        self.name = name
        self.channels = channels
        self.bitrate = bitrate
        self.clips = {}
        self.markers = {}
        self.parts = []
        self.cursor = 0

    def add(self, cue, x, overlap=0, db=-21, attack=.004, release=.06):
        if cue in self.clips:
            raise ValueError(cue + ' is a duplicate')
        assert (1 if x.ndim == 1 else x.shape[1]) == self.channels
        pad = to_samples(.108)
        guard = to_samples(.18) if overlap else 0
        x = cycle(x, overlap) if overlap else fade(x, attack, release)
        level = loudness_rms(x)
        x = x * min(10**(db/20)/level, 1.03/peak(x))
        x = .88 * soft_limit(x)
        assert np.all(np.isfinite(x)) and rms(x) > .001
        scale = 10**(db/20)/loudness_rms(x)
        print(f'{self.name:>10} {cue:>12} {len(x)/SR:7.3f}s  gain {scale:.3f}  peak {peak(x):.3f}')
        self.clips[cue] = [self.cursor + pad + guard, len(x), round(scale, 5), int(bool(overlap))]
        if guard:
            x = fade(np.concatenate([x[-guard:], x, x[:guard]]), attack=.025, release=.025)
        silence = np.zeros((pad,) + x.shape[1:])
        self.parts += [silence, x, silence]
        self.cursor += len(x) + pad*2

    def write(self):
        OUT.mkdir(parents=True, exist_ok=True)
        samples = np.concatenate(self.parts)
        assert len(samples) == self.cursor
        path = OUT / f'{self.name}.mp3'
        cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le',
               '-ar', str(SR), '-ac', str(self.channels), '-i', 'pipe:0', '-codec:a',
               'libmp3lame', '-b:a', f'{self.bitrate}k', '-write_xing', '1', str(path)]
        subprocess.run(cmd, input=samples.astype('<f4').tobytes(), check=True)
        back, rate = sf.read(path)
        if rate != SR or back.shape != samples.shape:
            raise ValueError(f'Codec changed duration or channel layout of {self.name}')
        # Confirm extracted timing and check overloads after lossy reconstruction.
        if peak(back) > 1.005:
            raise ValueError(f'Inter-sample peak error {self.name}, {peak(back):.3f}')
        print(path.name, path.stat().st_size, 'bytes', f'{peak(back):.3f} decoded sample peak')
        return dict(frames=self.cursor, cues=self.clips, markers=self.markers)


def write_banks(banks):
    cues = {bank.name: bank.write() for bank in banks}
    lines = ['// Generated by scripts/audio/render.py. Values are start, frames, trim, loop flag.',
             f'export const sampleRate = {SR}', 'export const banks = {']
    for name, data in cues.items():
        # Optional synchronization points are sample offsets inside a cue.
        markers = f'markers: {json.dumps(data["markers"])}, ' if data['markers'] else ''
        lines.append(f'  {name}: {{ frames: {data["frames"]}, {markers}cues: {{')
        for key, (start, frames, scale, loop) in data['cues'].items():
            lines.append(f'    {key}: [{start}, {frames}, {scale}, {loop}],')
        lines.append('  } },')
    lines.append('}\n')
    (ROOT / 'src/audio/cues.js').write_text('\n'.join(lines))

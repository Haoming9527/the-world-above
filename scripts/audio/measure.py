"""Check loudness, spectral changes and event timing in the browser mix.

Pass one or more output directories from check.mjs or live.mjs. The live
measurements include all incidental sounds and naturally vary between takes.
"""
from argparse import ArgumentParser
import json
from pathlib import Path
import re
import subprocess

import numpy as np
import soundfile
from scipy.signal import butter, correlate, resample_poly, sosfilt


def loudness(path):
    run = subprocess.run(
        ['ffmpeg', '-hide_banner', '-nostats', '-i', str(path),
         '-af', 'ebur128=peak=true', '-f', 'null', '-'],
        stderr=subprocess.PIPE, text=True, check=True,
    )
    integrated = re.findall(r'I:\s+([-0-9.]+) LUFS', run.stderr)[-1]
    true_peak = re.findall(r'Peak:\s+([-0-9.]+) dBFS', run.stderr)[-1]
    return f'{integrated} LUFS   {true_peak} dBTP'


def rms(signal):
    return float(10*np.log10(max(1e-15, np.mean(np.square(signal)))))


def check_tap(audio, hz):
    """Find the valve click, the jet and the last drops independently in the mix."""
    root = Path(__file__).resolve().parents[2]
    cues = (root/'src/audio/cues.js').read_text()
    offset, count = map(int, re.search(r'fountain: \[(\d+), (\d+)', cues).groups())
    bank, rate = soundfile.read(root/'public/audio/quay.mp3', start=offset, frames=count)
    reference = resample_poly(bank, hz, rate)
    origins = []
    # The recorded block boundary need not coincide with the tap action.
    # A changing offset within the same take would indicate retiming.
    for name, a, b in [('valve', 0, .166), ('stream', .268, .988), ('tail', 3.834, 4.2)]:
        pattern = reference[round(a*hz):round(b*hz)]
        fits = []
        for ear in audio.T:
            cross = correlate(ear, pattern, mode='valid')
            power = np.r_[0, np.cumsum(ear**2)]
            power = power[len(pattern):] - power[:-len(pattern)]
            match = cross / np.sqrt(np.maximum(power, 1e-18) * np.sum(pattern**2))
            peak = match.argmax()
            fits.append((match[peak], peak/hz-a))
        score, origin = max(fits)
        print(f'Tap {name}   correlation {score:.3f}   cue origin {origin:.6f}s')
        assert score > .12
        origins.append(origin)
    assert np.ptp(origins) < .001


def check_minute(audio, hz, point):
    """Locate the emitted chime in the stereo recording, independent of scheduling."""
    root = Path(__file__).resolve().parents[2]
    code = ("import {minuteSamples} from './src/audio/minute.js';"
            "process.stdout.write(Buffer.from(minuteSamples().cast.buffer))")
    raw = subprocess.check_output(['node', '--input-type=module', '-e', code], cwd=root)
    direct = np.frombuffer(raw, dtype='<f4').astype('f8')
    clean = resample_poly(direct[:round(.57*24000)], hz, 24000)
    fits = []
    a, b = round(3.25*hz), round(5.73*hz)
    for ear in audio[a:b].T:
        cross = correlate(ear, clean, mode='valid')
        power = np.r_[0, np.cumsum(ear**2)]
        power = power[len(clean):] - power[:-len(clean)]
        correlation = cross / np.sqrt(np.maximum(power, 1e-18) * np.sum(clean**2))
        peak = correlation.argmax()
        fits.append((correlation[peak], peak+a))
    score, arrival = max(fits)
    assert score > .12
    fundamental = sosfilt(butter(4, [256, 271], btype='bandpass', fs=hz, output='sos'), audio, axis=0)
    before = rms(fundamental[arrival-round(.89*hz):arrival-round(.11*hz)])
    ringing = rms(fundamental[arrival+round(.096*hz):arrival+round(.867*hz)])
    n = round(1.15*hz)
    fft = np.fft.rfft(audio[arrival:arrival+n]*np.hanning(n)[:, None], n=4*hz, axis=0)
    pitch = 256 + np.argmax(np.sum(np.abs(fft[4*256:4*271])**2, axis=1))*.25
    cues = dict(point['cues'])
    print(f'Bronze stroke   correlation {score:.3f}   arrival {arrival/hz:.3f}s   {pitch:.2f} Hz')
    print(f'256–271 Hz   {before:.2f} dBFS before   {ringing:.2f} dBFS ringing   {ringing-before:+.2f} dB')
    print(f'Saddle from release {cues["saddle"]-cues["latch"]:.6f}s   bar from saddle {cues["cast"]-cues["saddle"]:.6f}s')
    assert abs(pitch-262.803)<.7 and ringing-before>6


def report_live(directory):
    info = json.loads((directory/'live.json').read_text())
    file = directory/'live.wav'
    print(file.name, loudness(file))
    wave, hz = soundfile.read(file)
    summary = info['summary']
    assert wave.shape == (summary['count']*8192, 2)
    assert not info['errors'] and not summary['status']['missing']
    print(summary['status'])
    stalls = {}
    for point in info['actions']:
        name = point['label']
        if name not in ('bell', 'blossom', 'tap', 'minute', 'cycles', 'sink', 'seat', 'window', 'curtains', 'drawer') and not name.startswith('cabana-'):
            continue
        audio = wave[int(point['from']*hz):int(point['to']*hz)]
        if name == 'minute':
            check_minute(audio, hz, point)
            continue
        if name in ('seat', 'sink', 'cycles', 'curtains', 'drawer'):
            taps = [cue for cue in point['cues'] if cue[0] in ('switch', 'tap', 'pour', 'belt', 'tread', 'paper', 'wood0', 'wood4', 'linen', 'runner', 'steel')]
            print(name, ' '.join(f'{key}@{t:.3f}' for key, t in taps))
            continue
        if name == 'window':
            air = sosfilt(butter(4, [2500, 7350], btype='bandpass', fs=hz, output='sos'), audio, axis=0)
            closed = rms(air[round(2.43*hz):round(8.1*hz)])
            opened = rms(air[round(10.0*hz):round(10.61*hz)])
            print(f'Slider   {closed:.2f} dBFS closed   {opened:.2f} dBFS open   {opened-closed:+.2f} dB at 2500–7350 Hz')
            assert opened - closed > 18
            continue
        if name == 'tap':
            check_tap(audio, hz)
            continue

        def band(low, high):
            return sosfilt(butter(4, [low, high], btype='bandpass', fs=hz, output='sos'),
                           audio, axis=0)

        def segment(signal, a, b):
            return signal[round(a*hz):round(b*hz)]

        if name.startswith('cabana-'):
            if name != 'cabana-inside':
                cues = dict(point['cues'])
                seconds = cues['latch'] - cues['slide']
                print(f'{name}   handle to latch {seconds:.3f}s')
            if name != 'cabana-open':
                # Same position and head angle after all mechanism tails.
                high = band(2250, 6900)
                stalls[name] = np.array([rms(s[-2*hz:]) for s in (audio, high)])
            continue

        if name == 'bell':
            assert point['strokes'] == 2
            print('Bell peak', point['peak'], 'dBFS')
            mid = band(770, 800)
            reference = rms(segment(mid, .12, .56))
            # Include the animation and propagation delay. The recorder
            # sends blocks of 8192 frames, so window the two strikes widely.
            for a, b in [(.68, 1.326), (1.58, 2.252)]:
                i = max(np.arange(a, b, .01), key=lambda t: rms(segment(mid, t, t+.24)))
                level = rms(segment(mid, i, i+.24))
                print(f'  770–800 Hz at {i:.2f}s   {level:.2f} dBFS RMS   '
                      f'{level-reference:+.2f} dB over pre-strike')

        if name == 'blossom':
            assert point['wing'] > .95 and point['folded']
            mid = band(342, 413)
            print('Snyder 47, 342–413 Hz flight, rest and departure')
            for a, b in [(2.01, 3.42), (4.47, 5.71), (6.47, 7.03)]:
                print(f'  {a:.2f}–{b:.2f}s   {rms(segment(mid, a, b)):.2f} dBFS RMS')
    if stalls:
        full, high = stalls['cabana-close'] - stalls['cabana-inside']
        print(f'Closed stall   {full:+.2f} dB full band   {high:+.2f} dB at 2250–6900 Hz')


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('directories', type=Path, nargs='+')
    for directory in parser.parse_args().directories:
        print(directory)
        for audio in sorted(directory.glob('route*.wav')):
            print(audio.name, loudness(audio))
        if (directory/'live.json').exists():
            report_live(directory)


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Rebuild the browser's original audio edit from CC0 field recordings."""
import argparse
import os
from pathlib import Path

# The small sparse bell solve is much faster without a large BLAS pool.
os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import numpy as np

from dsp import Bank, fetch, cut, band, fade, join, unit, write_banks, rng, SR
from synthesis import add_signals, heel, pressure, rollers, vehicle
from archive import orchard
from commute import commute
from district import district, civic


def shoes(src, bank):
    # First coordinate marks the start of the impact, not its peak.
    joints = {
        'wood': ('1516', .346, (11.826, 12.557, 13.280, 14.656, 16.116, 17.544, 18.327)),
        'tile': ('0179', .401, (.016, 1.477, 2.907, 4.279, 5.748, 7.205, 8.504)),
        'concrete': ('0514', .241, (2.460, 3.163, 4.285, 5.309, 5.659, 6.006, 7.157)),
        'grass': ('0854', .346, (2.557, 3.129, 4.954, 6.727, 8.532, 10.412, 11.440)),
        'gravel': ('0510', .465, (.246, 1.121, 2.088, 2.984, 3.9, 4.721, 6.589))
    }
    warmer = (1.090, 1.699, 2.294, 2.911, 3.489, 4.119, 5.384)
    for surface, (key, duration, starts) in joints.items():
        for i, at in enumerate(starts):
            sole = cut(src[key], at, duration)
            if surface == 'wood':
                # Heard through the sock and up a timber bed frame.
                body = cut(src['0165'], warmer[i], duration)
                x = unit(band(body, 62, 680)) + .64 * unit(band(sole, 137, 4280))
            else:
                lower = {'concrete': 98, 'tile': 105, 'gravel': 115, 'grass': 80}
                upper = {'concrete': 6180, 'tile': 7910, 'gravel': 11400, 'grass': 10300}
                x = unit(band(sole, lower[surface], upper[surface]))
                ground = heel(duration, rng.uniform(85,123), .68 if surface=='concrete' else .39)
                # Align the heel layer with the first broad energy rise.
                envelope = np.convolve(x**2, np.ones(320), mode='same')
                edge = int(np.argmax(envelope > max(envelope)*.14))
                x += np.roll(ground, min(edge, int(.09*SR)))
            bank.add(f'{surface}{i}', x, attack=.008, release=.071)
    add_signals(bank)


def home(src, bank):
    bank.add('slide', rollers(cut(src['0336'], .63, 1.2), 1.2), attack=.002, release=.018)
    bank.add('door', rollers(cut(src['0336'], 2.85, .90), .90), attack=.002, release=.018)
    lift = band(cut(src['1712'], 34.73, 1.10), 70, 2200)
    bank.add('liftDoor', .5*unit(fade(lift, .036, .112)) +
             rollers(cut(src['0336'], 1.00, 1.1), 1.10), release=.024)
    bank.add('glass', band(cut(src['1204'], 3.150, .71), 84, 12_000))
    bank.add('paper', band(cut(src['1250'], 12.080, 1.14), 195, 9300))
    bank.add('tap', band(cut(src['0652'], 18.095, .745), 90, 8310))
    bank.add('pour', band(cut(src['0652'], 13.634, 4.215), 370, 11_000), overlap=.713)
    bank.add('fridge', band(cut(src['1232'], .965, 9.75, rate=.81), 51, 1150), overlap=1.13)
    lift = band(cut(src['1712'], 13.930, 8.52), 64, 1610)
    bank.add('car', unit(lift) + .65*pressure(8.52), overlap=.733)


def outdoors(src):
    # The three city fragments omit the near-vehicle transients in the recording.
    city = join(cut(src['2457'], 1.12, 11.845), cut(src['2457'], 23, 14.85), 1.73)
    city = join(city, cut(src['2457'], 47.04, 14.85), 2.41)
    distant = Bank('horizon', bitrate=80)
    distant.add('city', unit(band(city, 65, 1650)) + .32*pressure(len(city)/SR), overlap=2.975)
    distant.add('air', pressure(16.513), overlap=1.23)
    park = Bank('garden', channels=2, bitrate=144)
    park.add('leaves', band(cut(src['0904'], 67.315, 56.73, stereo=True), 104, 14_000), overlap=4.031)
    park.add('dawn', band(cut(src['0935'], 30.263, 39.35, stereo=True), 865, 9900), overlap=1.939)
    signals = Bank('calls')
    for i, (key, at, length) in enumerate([
            ('3475', .073, 2.805), ('3482', .041, 4.116), ('3487', .451, 2.474),
            ('3491', .027, 1.787), ('3496', .076, 3.291), ('3501', .039, 3.021)]):
        signals.add('bird'+str(i), band(cut(src[key], at, length), 710, 10700), attack=.024)
    signals.add('wings', band(cut(src['2891'], .193, 1.614), 140, 9600), attack=.061)
    night = Bank('dusk', channels=2, bitrate=128)
    night.add('insects', band(cut(src['3002'], 2.72, 27.65, stereo=True), 2720, 10_750), overlap=2.17)
    signals.add('cricket', band(cut(src['1020'], 10.43, 5.17), 3150, 8600), attack=.164, release=.25)
    # Each attack is a single house sparrow call with the other birds clear
    # of the foreground. No two consecutive beak movements use the same take.
    for i, start in enumerate((2.384, 10.443, 7.724)):
        chirp = band(cut(src['861888'], start, .342), 1710, 10100)
        signals.add(f'sparrow{i}', chirp, attack=.011, release=.079)
    return distant, park, signals, night


def streets(src):
    bank = Bank('quay')
    # Dim and layer distant voices until they give the impression of a crowd.
    # No intelligible conversation or recognisable words are needed here.
    walla = sum(cut(src['3515'], at, 21.6, rate=rate)
                for at, rate in [(1,.96), (23,1.01), (48,1.04), (81,.94)])
    bank.add('plaza', band(walla, 174, 1320, order=4), overlap=1.931)
    swash = band(cut(src['1445'], 20.65, 32.240, rate=.94), 230, 11700)
    stream = band(cut(src['2754'], 19.47, 32.24), 242, 8500)
    bank.add('water', unit(swash) + .36*unit(stream), overlap=2.141)
    civic(bank,src)
    transit = Bank('crossing', bitrate=80)
    rush = unit(band(cut(src['0278'], 2.561, 5.076), 62, 5150))
    transit.add('rail', rush + .81 * vehicle(5.076, 183, True), overlap=.949)
    wake = unit(band(cut(src['1445'], 54.39, 8.315, rate=1.19), 360, 7400))
    transit.add('boat', .67 * wake + vehicle(8.315, 86, False), overlap=1.125)
    transit.add('drone', vehicle(6.751, 227, False), overlap=.625)
    return bank, transit


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True, help='Raw audio directory outside public/')
    parser.add_argument('--fetch', action='store_true', help='Download missing author recordings')
    args = parser.parse_args()
    src = fetch(args.cache, args.fetch)
    interior = Bank('room')
    shoes(src, interior)
    home(src, interior)
    write_banks([interior, *outdoors(src), *streets(src), orchard(src), commute(src), district(src)])


if __name__ == '__main__':
    main()

"""Summarize paired aperture runs. See docs/apertures.md for the commands."""
import json
import math
from pathlib import Path
import statistics as stats
import sys


def load(path):
    data = json.loads(path.read_text())
    assert not data.get('errors'), (path, data['errors'])
    return data


def surfaces(paths):
    pairs = samples = depth = 0
    channels = {'rgb': [0, 0, 0, 0], 'hdr': [0, 0, 0, 0]}
    aux = {}
    for path in paths:
        if (path / 'aux.json').exists():
            report = load(path / 'aux.json')['report']
            assert not report['gl']
            for row in report['rows']:
                assert not (row['all'] or row['ctrl']), row
                name = row['key']
                aux[name] = aux.get(name, 0) + row['n']
            continue
        report = load(path / 'report.json')
        assert not report['gl'] and all(report['check'])
        first = report['rows'][0]
        print(path, 'Q', report['q'], report['tw'], report['th'], report['msaa'],
              first['id'], first['a'], first['b'])
        for row in report['rows']:
            pairs += 1
            plate = report['tw'] * report['th']
            screen = report['w'] * report['h']
            if not report['reverse']:
                assert row['a'] == row['b']
            if row['surfaces']:
                samples += plate
                depth += row['surfaces']['changed']
            for key, data in channels.items():
                colors = row[key]
                if colors:
                    data[0] += plate if key == 'hdr' else screen
                    data[1] += colors['pixels']
                    data[2] += colors.get('control', {}).get('pixels', 0)
                    data[3] = max(data[3], colors['max'])
    print(pairs, 'pairs, depth samples', samples, 'changed', depth)
    print('auxiliary channels', sum(aux.values()), aux)
    print('pixels / changed / repeated control / peak', channels)
    assert not depth and channels['rgb'][3] <= 1


def motion(reference, changed):
    from PIL import Image
    import numpy as np

    frames = images = area = different = peak = 0
    for mode in ['desktop', 'desktop-run', 'touch', 'touch-run']:
        a, b = [p / mode for p in (reference, changed)]
        control, result = [load(p / 'walk.json') for p in (a, b)]
        assert not control['gl'] and not result['gl']
        assert control['size'] == result['size']
        assert control['samples'] == result['samples'], mode
        frames += len(control['samples'])
        names = sorted(p.name for p in a.glob('*.png'))
        assert len(names) == 8
        for name in names:
            left, right = [np.asarray(Image.open(p / name), dtype=np.int16)[:, :, :3] for p in (a, b)]
            delta = np.max(np.abs(left - right), axis=-1)
            count, top = int(np.count_nonzero(delta)), int(delta.max())
            print(mode, name, 'pixels changed', count, 'peak', top)
            area += delta.size
            different += count
            peak = max(peak, top)
            images += 1
            assert top <= 1, name
    print(frames, 'identical steps,', images, 'images,', different, '/', area, 'changed pixels, peak', peak)


def uploads(reference, changed):
    runs = []
    for path in (reference, changed):
        data = load(path / 'uploads.json')['log']
        assert not data['gl']
        trace = data['trace']
        runs.append(trace)
        enter = next(row['i'] for row in trace if row['z'] < -3.52)
        print(path, len(trace), 'frames, at track', enter)
        for key in ['alloc', 'update', 'newBuffers', 'link', 'compile', 'textures']:
            total = sum(row[key] for row in trace)
            passage = [row[key] for row in trace if abs(row['i'] - enter) < 6]
            print(key, 'total', total, 'crossing total', sum(passage), 'peak', max(passage))
            if key in ('compile', 'link'):
                assert total == 0
    assert [row['z'] for row in runs[0]] == [row['z'] for row in runs[1]]
    for key in ('alloc', 'newBuffers', 'textures'):
        differences = [(a['i'], a[key], b[key]) for a, b in zip(*runs) if a[key] != b[key]]
        print(key, 'mismatches', len(differences), differences[:10])


def timing(paths):
    def percentile(values, f=.5):
        return sorted(values)[math.floor(len(values)*f)] if values else math.nan

    def show(name, variant, samples):
        if not samples:
            return
        def series(key):
            return [s[key] for s in samples if key in s]
        frame, gpu, cpu = series('frame'), series('gpu'), series('cpu')
        values = [1000 / stats.mean(frame), percentile(frame, .95), percentile(frame, .99),
                  percentile(gpu), percentile(gpu, .95), percentile(cpu), percentile(cpu, .95),
                  stats.mean(series('calls')), stats.mean(series('faces')) / 1e6]
        print(f'{name:12s}{variant:8s}{len(samples):4d}', *(f'{x:7.2f}' for x in values))

    for path in paths:
        data = load(path / 'timing.json')
        result, cfg = data['result'], data['config']
        rows = result['rows']
        assert not result['glError']
        print(path, 'Q', cfg['q'], result['card'], result['size'], result['plate'],
              'disjoint', sum(r['lost'] for r in rows), 'pending', sum(r['pending'] for r in rows))
        print('GPU samples', sum('gpu' in s for row in rows for s in row['seq']),
              'of', sum(len(r['seq']) for r in rows), 'measured frames')
        print('View        Variant    N     FPS   f95ms   f99ms   gpu50   gpu95   cpu50   cpu95   calls  M tris')
        positions = None
        for variant in cfg['variants']:
            groups = {view: [s for row in rows if row['id'] == view and row['variant'] == variant
                             for s in row['seq']] for view in cfg['track']}
            for view, samples in groups.items():
                show(view, variant, samples)
            show('interior', variant, [s for name in ('bed', 'turn', 'stand', 'approach', 'track')
                                       for s in groups.get(name, [])])
            if 'walk' in groups:
                walk = groups['walk']
                axis = [s['z'] for s in walk]
                assert positions is None or axis == positions
                positions = axis
                show('inside', variant, [s for s in walk if s['z'] > -3.52])
                show('crossing', variant, [s for s in walk if -3.95 <= s['z'] <= -3.05])
                show('release', variant, [s for s in walk if s['transition']])
                for row in rows:
                    if row['variant'] == variant and row['id'] == 'walk':
                        show('walk #'+str(row['round'] + 1), variant, row['seq'])


if __name__ == '__main__':
    command, *args = sys.argv[1:]
    paths = list(map(Path, args))
    if command == 'surfaces':
        surfaces(paths)
    elif command == 'motion':
        motion(*paths)
    elif command == 'uploads':
        uploads(*paths)
    elif command == 'timing':
        timing(paths)
    else:
        raise SystemExit('Choose surfaces, motion, uploads or timing')

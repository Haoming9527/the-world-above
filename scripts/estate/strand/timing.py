"""Pool matching application steps and GPU queries from paired.mjs.

The optional second run swaps BEFORE_URL and WORLD_URL. Restore the build
labels before pooling. A forced reflection refresh is never counted as an
ordinary moving frame. CPU and GPU overlap and must not be added.
"""
import argparse
import json
from pathlib import Path

import numpy as np


def read(directory, name):
    return json.loads((directory / (name + '.json')).read_text())


def require(condition, what):
    if not condition:
        raise ValueError(what)


def statistics(samples):
    values = np.asarray(samples)
    require(values.size and np.isfinite(values).all(), 'Missing or invalid timing data')
    return {
        'p50': round(float(np.median(values)), 4),
        'p95': round(float(np.percentile(values, 95)), 4),
        'over60': int(np.count_nonzero(values > 1000 / 60)),
    }


def summarise(forward, reverse=None, reference=None):
    samples = {}

    def collect(test, device, key, name, cpu, gpu, wall):
        require(len(cpu) == len(gpu) and cpu, 'WebGL2 timer queries are required')
        devices = samples.setdefault(test, {}).setdefault(device, {})
        item = devices.setdefault(key, {}).setdefault(name, dict(cpu=[], gpu=[], wall=[]))
        item['cpu'].extend(cpu)
        item['gpu'].extend(gpu)
        item['wall'].extend([wall] * len(gpu))

    for directory, keys in ((forward, ('A', 'B')), (reverse, ('B', 'A'))):
        if directory is None:
            continue
        builds = dict(zip(keys, ('base', 'candidate')))
        for case in read(directory, 'delivery'):
            mode = case['mode']
            for field in ('endpoint', 'size', 'screen', 'device', 'hz', 'until'):
                require(case['A'][field] == case['B'][field], f'Unpaired {mode} {field}')
            if reference:
                camera = read(reference / mode, 'camera')
                endpoint = [*camera['eye'], *camera['q'], camera['fov'], *camera['time']]
                require(case['A']['endpoint'] == endpoint, f'{mode} walk missed the camera')
                require(case['A']['screen'] == camera['screen'], 'Screen size changed')
                require(case['A']['size'] == [camera['w'], camera['h']], 'Scene size changed')
            for key, name in builds.items():
                data = case[key]
                frames = data['samples']
                expected = range(round(.4 * data['hz']) + 1, data['until'] + 1)
                require([f['frame'] for f in frames] == list(expected), 'Skipped step')
                require(data['gl'] == 0, 'WebGL error on approach')
                collect('delivery', mode, 'all', name, [s['cpu'] for s in frames],
                        [s['gpu'] for s in frames], data['wall'])
        for row in read(directory, 'paired'):
            mode = 'touch' if row['q'] == 0 else 'desktop'
            for result in row['results']:
                for field in ('size', 'screen', 'fov'):
                    require(result['A'][field] == result['B'][field], f'Unpaired {field}')
                for key, name in builds.items():
                    data = result[key]
                    require(len(data['cpu']) == row['count'], 'Missing frame')
                    require(data['glError'] == 0, 'WebGL error at ' + result['key'])
                    for camera in ('all', result['key']):
                        collect(row['mode'], mode, camera, name,
                                data['cpu'], data['gpu'], data['wall'])

    print('test layout build frames gpu50 gpu95 cpu50 cpu95 wallMean gpuOver16.67')
    for test, devices in samples.items():
        for layout, views in devices.items():
            for key, batch in views.items():
                for name, data in batch.items():
                    cpu = statistics(data['cpu'])
                    gpu = statistics(data['gpu'])
                    n = len(data['gpu'])
                    wall = round(float(np.mean(data['wall'])), 4)
                    batch[name] = {'frames': n, 'gpu': gpu, 'cpu': cpu, 'wall': wall}
                    if key == 'all':
                        print(test, layout, name, n, gpu['p50'], gpu['p95'],
                              cpu['p50'], cpu['p95'], wall, gpu['over60'])
    (forward / 'timing.json').write_text(json.dumps(samples, indent=2) + '\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('forward', type=Path)
    parser.add_argument('--reverse', type=Path)
    parser.add_argument('--reference', type=Path)
    summarise(**vars(parser.parse_args()))

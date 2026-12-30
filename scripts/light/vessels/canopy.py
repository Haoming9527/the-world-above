"""Measure the light approximation on both sides of real leaves.

Pass the output of canopy.mjs. Evaluate at exact rest positions before
local foliage visibility, directed sunlight and any curtain contribution.
"""
import argparse
import gzip
import itertools
import json
from pathlib import Path

import numpy as np


def read(p):
    return json.loads(p.read_text())


def field(root, directory, points):
    index = read(directory/'index.json')
    info = index['anchors']
    grid = info.get('field')
    spec = grid or dict(dims=[17, 6, 21], boxes=[[[-4, .17, -6.25], [4, 2.67, 3.75]]])
    nx, ny, nz = spec['dims']
    begin = index['vertexCount'] * 12
    end = info['start']
    data = gzip.decompress((directory/'details.bin').read_bytes())[begin:end]
    codes = np.frombuffer(data, np.uint8).reshape(-1, nx, ny, nz, 6, 12)
    assert len(codes) == len(spec['boxes'])
    samples = (codes.astype(float)/255.)**2
    samples[..., 3:6] /= 5.
    samples[..., 6:9] /= 2.5
    samples[..., 9:] /= 6.
    # Keep all three sky and lamp channels, and the dawn bounce.
    # The other three sun positions share the red-luminance approximation.
    corner, end = np.array(spec['boxes']).transpose(1, 0, 2)
    if grid:
        parcel = np.where(points[:, 2] > 6.2, 2, (points[:, 0] > 0).astype(int))
    else:
        parcel = np.zeros(len(points), dtype=int)
    lo = corner[parcel]
    scale = 1./(end[parcel]-lo)

    def sample(p):
        x = np.clip((p-lo)*scale, 0, 1) * np.subtract([nx, ny, nz], 1)
        origin = np.minimum(np.floor(x).astype(int), np.subtract([nx, ny, nz], 2))
        t = x-origin
        result = np.zeros((len(points), 6, 12))
        for side in itertools.product(range(2), repeat=3):
            i, j, k = (origin+side).T
            w = np.prod(np.where(side, t, 1-t), axis=1)
            result += samples[parcel, i, j, k] * w[:, None, None]
        return result

    return sample, bool(grid)


def interpolate(s, points, n, offset, mix):
    v = s(points + offset*n)
    plus, minus = v[:, :3], v[:, 3:]
    # The even part has a unique diagonal quadratic fit. For the odd
    # part compare octant interpolation with a continuous linear fit.
    even = np.sum(n[:, :, None]**2 * (plus+minus), axis=1)
    nw = n*(np.abs(n)*(1-mix)+mix)
    odd = np.sum(nw[:, :, None] * (plus-minus), axis=1)
    return .5 * np.maximum(0, even+odd)


def compare(root, directory):
    report = read(root/'blades.json')
    p, n = np.split(np.fromfile(root/'blades.pts', '<f4').reshape(-1, 6), 2, 1)
    assert report['sites'] == len(p)
    np.testing.assert_allclose(np.sum(n*n, axis=1), 1., atol=3e-7)
    np.testing.assert_array_equal(p[::2], p[1::2])
    np.testing.assert_array_equal(n[::2], -n[1::2])
    actual = np.fromfile(root/'blades.lit', '<f4').reshape(-1, 18)
    assert len(actual) == len(p) and np.isfinite(actual).all() and actual.min() >= 0.
    truth = np.c_[actual[:, :9], actual[:, 9::3]]
    sample, gallery = field(root, directory, p)
    def y(v):
        return np.c_[v[:, :9].reshape(len(p), 3, 3)@np.array([.2126, .7152, .0722]), v[:, 9:]]
    target = y(truth)
    rms = lambda x: np.sqrt(np.mean(x*x, axis=0))

    def errors(v, i=slice(None)):
        return rms((v-target)[i])/np.maximum(1e-7, rms(target[i]))

    reference = interpolate(sample, p, n, .068 if gallery else .15, 0.)
    reference = y(reference)
    print('root', root, 'rms', rms(target).round(6))
    print('offset, odd mix and relative RMS by sky, dawn, lamps, morning, noon and evening')
    def show(label, v, i=slice(None)):
        print(label, np.round(100*errors(v, i), 3))
    show('octant    ', reference)
    for d in [0., .036, .068, .095, .15]:
        for weight in [0, .5, .8, 1.]:
            result = y(interpolate(sample, p, n, d, weight))
            show('%4d %4.2f ' % (round(d*1000), weight), result)
    candidate = y(interpolate(sample, p, n, 0., 1.))
    for plant in report['sets']:
        index = slice(plant['offset'], plant['offset']+plant['count'])
        print(plant['name'])
        show('before', reference, index)
        show('after ', candidate, index)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('scratch', type=Path)
    parser.add_argument('--cache', type=Path)
    args = parser.parse_args()
    compare(args.scratch, args.cache or args.scratch/'finished')

"""Compare the delivered RGB leaf field with independently traced leaf sites."""
import argparse
import gzip
import itertools
import json
from pathlib import Path
import numpy as np


def test_moments():
    from field import rule
    directions, matrix = rule()
    weights = np.array([1/15]*6 + [3/40]*8)
    assert matrix.shape == (9, 14)
    for exponents in itertools.product(range(6), repeat=3):
        if sum(exponents) > 5:
            continue
        value = weights @ (directions**exponents).prod(axis=1)
        power = sorted(exponents, reverse=True)
        expected = 0 if any(v % 2 for v in power) else (
            1 if power[0] == 0 else 1/5 if power[0] == 4 else 1/15 if power[1] == 2 else 1/3)
        assert abs(value-expected) < 2e-15


def read(p):
    return json.loads(p.read_text())


def decode(root, directory):
    index = read(directory/'index.json')
    info = index['anchors']
    spec = info['field']
    assert spec['kind'] == 'quadratic'
    shape = [len(spec['boxes']), *spec['dims']]
    end = info['start']
    data = gzip.decompress((directory/'details.bin').read_bytes())
    codes = np.frombuffer(data[end-spec['bytes']:end], np.uint8)
    signed = codes.reshape(*shape, 9, 6, 3).astype(float) - 128.
    scales = np.array(spec['scales'])[:, None, None, None, None, :, None]
    values = signed*abs(signed)*scales
    assert np.isfinite(values).all()
    directions = np.fromfile(root/'field.pts', '<f4').reshape(*shape, 14, 6)
    samples = np.fromfile(root/'field.lit', '<f4').reshape(*shape, 14, 6, 3)
    assert np.isfinite(samples).all() and samples.min() >= 0
    from field import rule
    normals = rule()[0].astype('<f4')
    for i, (lo, hi) in enumerate(spec['boxes']):
        p = [np.linspace(a, b, n) for a, b, n in zip(lo, hi, spec['dims'])]
        sites = np.stack(np.meshgrid(*p, indexing='ij'), axis=-1).astype('<f4')
        np.testing.assert_array_equal(directions[i, ..., :3], np.repeat(sites[..., None, :], 14, -2))
        np.testing.assert_array_equal(directions[i, ..., 3:], np.broadcast_to(normals, directions[i, ..., 3:].shape))
    return values, samples, spec


def transport(data, bounds, points):
    lo, hi = np.array(bounds)
    dims = np.array(data.shape[:3])
    x = np.clip((points-lo)/(hi-lo), 0, 1) * (dims-1)
    origin = np.minimum(np.floor(x).astype(int), dims-2)
    t = x-origin
    result = np.zeros((len(points), *data.shape[3:]))
    for side in itertools.product(range(2), repeat=3):
        i, j, k = (origin+side).T
        w = np.prod(np.where(side, t, 1-t), axis=1)
        result += data[i, j, k] * w[:, None, None, None]
    return result


def compare(root, directory):
    test_moments()
    report = read(root/'blades.json')
    p, n = np.split(np.fromfile(root/'blades.pts', '<f4').reshape(-1, 6), 2, 1)
    assert report['sites'] == len(p)
    np.testing.assert_allclose(np.sum(n*n, axis=1), 1., atol=3e-7)
    np.testing.assert_array_equal(p[::2], p[1::2])
    np.testing.assert_array_equal(n[::2], -n[1::2])
    expected = np.fromfile(root/'blades.lit', '<f4').reshape(-1, 6, 3)
    assert len(expected) == len(p) and np.isfinite(expected).all() and expected.min() >= 0.
    values, axial, spec = decode(root, directory)
    new, old = np.empty_like(expected), np.empty_like(expected)

    def error(y, indices=slice(None)):
        ybar = np.array([.2126, .7152, .0722])
        target = expected[indices] @ ybar
        rms = lambda x: np.sqrt(np.mean(x*x, axis=0))
        return rms(target - y[indices] @ ybar) / np.maximum(1e-7, rms(target))

    for plant in report['sets']:
        i = slice(plant['offset'], plant['offset']+plant['count'])
        pos, normal = p[i], n[i]
        x, y, z = pos.mean(axis=0)
        if spec['roomGrid']:
            k = 5 if plant['name'] == 'tomato' else (
                4 if y > 1.6 and z > -2.2 else (2 if z < -4.1 else 0)+int(x > 0))
        else:
            k = 2 if z > 6.2 else int(x > 0)
        bounds = spec['boxes'][k]
        outside = np.maximum(bounds[0]-pos, pos-bounds[1]).max()
        assert outside < 0, (plant['name'], outside)
        # Fair control with identical positions, full-precision axis samples
        # and all three colour channels for every lighting contribution.
        ref = transport(axial[k], bounds, pos)
        direction = np.concatenate([np.maximum(normal, 0), np.maximum(-normal, 0)], axis=1)
        old[i] = np.einsum('nm,nmij->nij', direction**2, ref[:, :6])
        coefficients = transport(values[k].astype('f2').astype('f4'), bounds, pos)
        vector = np.c_[normal**2, normal, normal*np.roll(normal, -1, axis=1)]
        new[i] = np.maximum(0, np.einsum('nm,nmij->nij', vector, coefficients))
        print(plant['name'], 'sky RMS %.2f%% to %.2f%%' % (100*error(old, i)[0], 100*error(new, i)[0]))
    print('Relative RMS in percent by sky, dawn, lamps, morning, noon and evening')
    before, after = error(old), error(new)
    print('Six axial samples', (100*before).round(3))
    print('Delivered field  ', (100*after).round(3))
    rms = np.sqrt(np.mean((expected @ np.array([.2126, .7152, .0722]))**2, axis=0))
    print('Reference RMS', rms.round(7))
    assert np.isfinite(new).all()
    assert after[0] < .08 and after[0] < .55*before[0]
    assert after[2] < before[2]
    result = dict(samples=report['spp'], count=len(p), before=before.tolist(),
                  after=after.tolist(), rms=rms.tolist())
    (root/'field-check.json').write_text(json.dumps(result, indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('scratch', type=Path)
    parser.add_argument('--cache', type=Path)
    args = parser.parse_args()
    compare(args.scratch, args.cache or args.scratch/'finished')

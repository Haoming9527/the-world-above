"""Check physical relationships and scene-linear errors in both shipped charts."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

from pack import GREY, SCALE, LAMP_K, plates
from solve import sha256


def assert_true(test, message):
    if not test:
        raise ValueError(message)


def read_plane(path):
    atlas = np.array(Image.open(path).convert('L'))
    n = atlas.shape[1] // 2
    assert_true(atlas.shape == (2*n, 2*n), 'Wrong atlas dimensions')
    return np.stack([
        atlas[:n, :n], atlas[:n, n:], atlas[n:, :n], atlas[n:, n:]
    ], axis=-1).astype('f') / 255


def decoded(chart, atlas, divisor):
    """Undo the same bounded fixture curve used in the fragment shader."""
    x, y, w, h = [chart[k] // divisor for k in ['x', 'y', 'w', 'h']]
    layers = chart['count'] // (chart['w'] * chart['h'])
    cols = chart['cols']
    output = np.empty((layers, h, w, 6), dtype='f')
    for i in range(layers):
        u, v = x + (i % cols)*w, y + (i // cols)*h
        t = v + len(atlas)//2
        a = atlas[v:v+h, u:u+w]**2
        b = atlas[t:t+h, u:u+w]**2
        output[i, ..., :4] = a*SCALE[:4]
        output[i, ..., 4] = b[..., 0]*SCALE[4]
        g = b[..., 1]
        output[i, ..., 5] = LAMP_K*g / np.maximum(.052, 1.-g)
    return output


def spot(c, values, s, z, level=None, radius=.12):
    """Spatial mean over a stated physical footprint. Channel 5 is lamp light."""
    bounds = c['bounds']
    u = np.linspace(*bounds[:2], c['w'])
    v = np.linspace(*bounds[2:], c['h'])
    if values.shape[2] != len(u):
        u = u.reshape(-1, 2).mean(axis=1)
        v = v.reshape(-1, 2).mean(axis=1)
    x = np.abs(u-s) <= max(.511*(u[1]-u[0]), radius)
    y = np.abs(v-z) <= max(.511*(v[1]-v[0]), radius)
    k = 0 if level is None else 6*level + 1
    return values[k, y][:, x].mean(axis=(0, 1))


def witnesses(lookup):
    def at(key, s, z, layer=None):
        return spot(*lookup[key], s, z, layer)
    # Sheltered aisle, centre of a waiting bench and the open promenade.
    bench = at('deck', 19.2, -136.757)
    aisle = at('deck', 19.2, -138.25)
    walk = at('avenue', 19.2, -130.5)
    under = at('shelter', 19.2, -138.25, 4)
    above = at('shelter', 19.2, -138.25, 6)
    west = at('moon', 53.1, -110.)
    east = at('moon', 55.6, -106.06)
    blind = at('moon', 50., -107.)
    track = at('station', 4., -48.)
    basin = at('room', 56.73618, -105.392, 1)
    assert_true(bench[0] < .9*aisle[0] < .54*walk[0], 'Bench or canopy contact is missing')
    assert_true(under[0] < .23 and above[0] > .77, 'Ferry roof leakage')
    assert_true(aisle[5] > 1.65*bench[5] and aisle[5] > .012, 'Waiting bench lamp contact is missing')
    assert_true(min(west[5], east[5]) > max(.06, 3*blind[5]), 'Moon Room pendants lost local contrast')
    assert_true(track[0] < .48*walk[0], 'Guideway shelter is missing')
    assert_true(basin[0] > .033, 'The basin is receiving a probe from inside solid stone')
    return {
        'sky': dict(bench=bench[0], aisle=aisle[0], open=walk[0],
                    belowRoof=under[0], aboveRoof=above[0], underTracks=track[0], basin=basin[0]),
        'lamp': dict(bench=bench[5], aisle=aisle[5], west=west[5], east=east[5], shadow=blind[5])
    }


def verify(work, public, name='field'):
    meta = json.loads((work/(name+'.json')).read_text())
    record = json.loads((public/'field.json').read_text())
    assert_true(meta['sha'] == record['geometry'] == sha256(work/'tri.bin'), 'Geometry mismatch')
    assert_true(meta['sensorSha'] == sha256(work/'receivers.bin'), 'Sensor mismatch')
    assert_true(meta['points'] == record['points'], 'Point count mismatch')
    assert_true(meta['spp'] == record['spp'] and meta['bounces'] == record['bounces'], 'Bake settings mismatch')
    assert_true(np.allclose(SCALE, record['scale']) and LAMP_K == record['lampK'], 'Stale coefficient scales')
    assert_true(meta['sunHours'] == record['solar'], 'Stale solar angles')
    assert_true([c['name'] for c in meta['layout']] == [c['name'] for c in record['layout']], 'Missing grid')
    for c, data in zip(meta['layout'], record['layout']):
        assert_true(all(c[k] == v for k,v in data.items()), 'Wrong placement for '+c['name'])
        color = np.array(record['palette'][c['name']])
        assert_true(np.all(color >= 0) and abs(color @ GREY-1) < 2e-5, 'Fixture tint not normalized')
    values = np.memmap(work/(name+'.lit'), dtype='<f4', mode='r').reshape(meta['points'], 18)
    assert_true(np.isfinite(values).all() and values.min() >= 0, 'Invalid transport')
    paths = [public/'field.webp', public/'compact/field.webp']
    assert_true([path.stat().st_size for path in paths] == record['bytes'], 'Delivery byte count mismatch')
    atlases = [read_plane(path) for path in paths]
    fields = [{}, {}]
    diffs = [[], []]
    clipped = np.zeros((2,6), dtype='i')
    for chart, layers in plates(meta, values):
        linear = layers.reshape(*layers.shape[:3],6,3) @ GREY
        linear = linear[..., [0,1,3,4,5,2]]
        n, h, w = linear.shape[:3]
        small = linear.reshape(n,h//2,2,w//2,2,6).mean(axis=(2,4))
        for i, expected in enumerate([linear, small]):
            data = decoded(chart, atlases[i], i+1)
            fields[i][chart['name']] = (chart, data)
            # Count saturation and report it separately. RMS uses the clipped
            # transfer at a probe adjacent to the light's own emitting surface.
            g = expected[..., 5]
            transfer = g/(LAMP_K+g)
            clipped[i, :5] += (expected[..., :5] > SCALE).sum(axis=(0,1,2))
            clipped[i, 5] += (transfer > .948).sum()
            expected[..., :5] = np.minimum(expected[..., :5], SCALE)
            expected[..., 5] = LAMP_K * transfer / np.maximum(1.-transfer, .052)
            diffs[i].append((data-expected).reshape(-1,6))
    results = {}
    for i, key in enumerate(['full','compact']):
        delta = np.concatenate(diffs[i])
        rms = np.sqrt(np.mean(np.square(delta), axis=0, dtype='d'))
        p99 = np.quantile(np.abs(delta),.99,axis=0)
        assert_true(np.all(rms < [.012,.0025,.0025,.003,.003,.006]), 'Excess '+key+' field error')
        assert_true(max(clipped[i])/len(delta) < .005, 'Widespread coefficient saturation')
        points = witnesses(fields[i])
        results[key] = dict(rms=rms.tolist(),p99=p99.tolist(),saturated=clipped[i].tolist(),
                            witnesses=points,points=len(delta))
    return results


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('work',type=Path)
    p.add_argument('public',type=Path,nargs='?',default=Path('public/peninsula'))
    p.add_argument('--name',default='field')
    opt = p.parse_args()
    report = verify(opt.work,opt.public,opt.name)
    text = json.dumps(report,indent=2,default=float)
    (opt.work/'validation.json').write_text(text)
    print(text)

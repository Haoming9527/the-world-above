"""Pair two native walks from frontcourt.mjs and classify the depth-tested terrain.

Run with baseline and candidate capture directories. The two delivery
devices have different ratios of scene samples to display pixels.
Material and light statistics use scene samples. The absolute RGB
differences use unscaled pixels from each application's final canvas.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

KEY = {
    'outside survey': (16, 18, 24),
    'other ground': (57, 121, 89),
    'limestone': (255, 219, 175),
    'brick': (239, 94, 63),
    'aggregate': (174, 113, 0),
    'flags': (111, 138, 231),
    'riprap': (250, 224, 68),
    'bed': (99, 230, 109),
}
COLOUR = np.array(list(KEY.values()), dtype=np.uint8)


def luminance(rgb):
    return rgb[..., :3] @ np.array([.2126, .7152, .0722])


def terrain(root, camera, display):
    raw = camera['raw']
    shape = raw['height'], raw['width'], 4

    def read(name):
        return np.fromfile(root / (name + '.f32'), '<f').reshape(shape)[::-1]

    s, z, h, a = read('zone').transpose(2, 0, 1)
    ids = -np.rint(a).astype(int)
    visible = (ids > 0) & (ids < len(KEY)) & (np.abs(ids + a) < .0001)
    near = visible & (s > 36) & (s < 430) & (z < -208) & (z > -543) & (h > -.24)
    mask = np.where(near, ids, 0)
    if not np.any(mask):
        raise ValueError(f'Empty survey in {root}')
    y, x = np.indices(mask.shape)
    xp = ((x + .5 + raw['left']) * display.shape[1] / camera['w']).astype(int)
    yp = ((y + .5 + raw['top']) * display.shape[0] / camera['h']).astype(int)
    solar, cosine, sky, _ = read('lighting').transpose(2, 0, 1)
    values = {
        'solar': solar,
        'incident': solar * cosine,
        'skyGreen': sky,
        'albedoY': luminance(read('substrate')),
        'returnY': luminance(read('radiance')),
        'displayY': luminance(display[yp, xp]),
    }
    stats = {}
    for k, name in enumerate(KEY):
        hit = mask == k
        if k and hit.any():
            stats[name] = {
                'samples': int(hit.sum()),
                **{field: np.percentile(a[hit], [10, 50, 90]).round(5).tolist()
                   for field, a in values.items()},
            }
    return mask, stats


def differences(delta):
    magnitude = np.abs(delta).max(axis=2)
    return {
        'pixels': magnitude.size,
        'peak': int(magnitude.max()),
        'rmsDisplayY': round(float(np.sqrt(np.mean(luminance(delta) ** 2))), 4),
        'above': {v: int((magnitude > v).sum()) for v in (3, 12, 30)},
    }


def structures(after, display, camera):
    data = json.loads((after / 'structures.json').read_text())
    raw = camera['raw']
    shape = raw['height'], raw['width']
    ids = np.fromfile(after / 'structures.u8', 'u1').reshape(shape)[::-1]
    y, x = np.indices(shape)
    xp = ((x + .5 + raw['left']) * display.shape[1] / camera['w']).astype(int)
    yp = ((y + .5 + raw['top']) * display.shape[0] / camera['h']).astype(int)
    light = luminance(display[yp, xp])
    swatches = ['#101218', '#ffbd68', '#aeda34', '#61b1cc', '#f7f3e0',
                '#ed7269', '#a28bc9', '#b2afa8', '#79d999', '#942acf']
    palette = np.array([list(bytes.fromhex(c[1:])) for c in swatches], 'u1')
    Image.fromarray(palette[ids]).save(after / 'structures.png')
    result = {}
    for k, name in enumerate(data['keys']):
        if not k:
            continue
        hit = ids == k
        count = int(hit.sum())
        if count != data['counts'][name]:
            raise ValueError(f'Bad {name} count')
        result[name] = {'samples': count, 'colour': swatches[k]}
        if count:
            result[name].update(
                bounds=[int(xp[hit].min()), int(yp[hit].min()),
                        int(xp[hit].max()), int(yp[hit].max())],
                displayY=np.percentile(light[hit], [10, 50, 90]).round(1).tolist())
    return result


def survey(before, after):
    cameras = [json.loads((root / 'camera.json').read_text()) for root in (before, after)]
    for key in ('screen', 'crop', 'raw', 'w', 'h', 'eye', 'q', 'fov', 'time', 'sky', 'flux'):
        if cameras[0][key] != cameras[1][key]:
            raise ValueError(f'Unpaired {key} in {after}')
    frames, masks, stats = [], [], []
    for root, camera in zip((before, after), cameras):
        display = np.asarray(Image.open(root / 'walk.png').convert('RGB'))
        if camera['gl'] or tuple(camera['screen']) != display.shape[1::-1]:
            raise ValueError(f'Invalid capture in {root}')
        mask, material = terrain(root, camera, display)
        frames.append(display)
        masks.append(COLOUR[mask])
        stats.append(material)
    delta = frames[1].astype(np.int16) - frames[0]
    x, y, w, h = cameras[0]['crop']
    crop = np.s_[y:y+h, x:x+w]
    diff = np.minimum(np.abs(delta[crop]) * 3, 255).astype(np.uint8)
    pair = np.vstack([frames[0][crop], frames[1][crop], diff])
    Image.fromarray(pair).save(after / 'change.png')
    Image.fromarray(np.vstack(masks)).save(after / 'materials.png')
    result = {
        'key': KEY, 'percentiles': [10, 50, 90],
        'before': stats[0], 'after': stats[1],
        'delta': {k: cameras[1][k] - cameras[0][k] for k in ('calls', 'triangles', 'ev')},
        'all': differences(delta), 'crop': differences(delta[crop]),
    }
    if (after / 'structures.json').exists():
        result['structures'] = structures(after, frames[1], cameras[1])
    (after / 'survey.json').write_text(json.dumps(result, indent=2) + '\n')
    print(after, result['delta'], result['crop'])
    for label in ('before', 'after'):
        print(label, {k: (v['samples'], v['returnY'][1], round(v['displayY'][1]))
                      for k, v in result[label].items()})


if __name__ == '__main__':
    old, new = map(Path, sys.argv[1:])
    for mode in ('desktop', 'touch'):
        survey(old / mode, new / mode)

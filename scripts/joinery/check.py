"""Read back the shipped fibres and compare with the generated field."""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from stock import CUTS, W, H, press

PUBLIC = Path(__file__).resolve().parents[2] / 'public'


def linear_mean(name, expected):
    rgb = np.asarray(Image.open(PUBLIC/name).convert('RGB'), dtype=float)/255.
    linear = np.where(rgb <= .04045, rgb/12.92, ((rgb+.055)/1.055)**2.4)
    mean = linear.mean((0, 1))
    print(name, 'linear reflectance', mean.round(6))
    np.testing.assert_allclose(mean, expected, atol=2.e-6, rtol=0)


def unpack(rgb):
    ply = (rgb[..., :3]-128.)/255.
    yarn = ply @ np.array([.299, .587, .114])
    normal = .68*(ply[..., [0, 2]]-yarn[..., None])
    return 1+1.32*yarn, normal


def reflectance_limit(compact, tone, rng):
    # Sample a native mip bilinearly in linear space on the visible panel
    # rectangles. Main cloth faces use a unit vertex colour. Darker seam
    # threads and more distant mips are outside this upper-range test.
    directory = PUBLIC/'surfaces'
    if compact:
        directory /= 'compact'
    rgb = np.asarray(Image.open(directory/'weave-c.webp').convert('RGB'), dtype='f')/255.
    linear = np.where(rgb <= .04045, rgb/12.92, ((rgb+.055)/1.055)**2.4)
    tint = np.array([2.18, 2.63, 3.32])[:, None]
    cream = np.array([2.195, 2.23, 2.28])[:, None]
    panels = [('bow', 0., 0., .284, .143, tint),
              ('chair', 1.0804, 0., .288, .274, tint),
              ('left', -.149, .396, .532, .188, cream)]
    for key, u, v, du, dv, dye in panels:
        x, y, w, h, u0, v0, width, height = CUTS[key]
        a, b = rng.uniform(-1., 1., (2, 540000))
        a = a*du+u
        b = b*dv+v
        # Three flips the weave vertically. The carded map retains its rows.
        weave_uv = [(1.-b/.2757)*rgb.shape[0]-.5, a/.2701*rgb.shape[1]-.5]
        card_uv = [(y+h*(b-v0)/height)/H*tone.shape[0]-.5,
                   (x+w*(a-u0)/width)/W*tone.shape[1]-.5]
        base = np.array([map_coordinates(linear[..., k], weave_uv, mode='grid-wrap', order=1)
                         for k in range(3)])
        raw = base*map_coordinates(tone, card_uv, mode='nearest', order=1)
        raw *= dye
        limited = np.minimum(1., raw)
        delta = np.mean(raw-limited, axis=1)
        print(key, 'raw above unity %', round(100*np.mean(np.max(raw, axis=0) > 1.), 5),
              'peak', raw.max().round(4), 'mean change', delta)
        assert np.isfinite(limited).all() and limited.min() > 0
        assert delta.max() < .0001


def verify():
    field = np.zeros((H, W, 4))
    field[..., 3] = 127./255.
    for i, (key, (x, y, w, h, *_)) in enumerate(CUTS.items()):
        field[y:y+h, x:x+w] = press(key, 25675+i)
    raw = Image.fromarray(np.rint(128+255*field).clip(0, 255).astype('uint8'))
    rng = np.random.default_rng(875)
    for scale, filename in [(1, 'carded.webp'), (2, 'carded-small.webp')]:
        size = W//scale, H//scale
        decoded = np.asarray(Image.open(PUBLIC/'home'/filename), dtype=float)
        target = np.asarray(raw.resize(size, Image.Resampling.LANCZOS), dtype=float)
        assert decoded.shape == target.shape
        np.testing.assert_array_equal(decoded[..., 3], target[..., 3])
        tone, slopes = unpack(decoded)
        original, expected = unpack(target)
        means = []
        for x, y, w, h, *_ in CUTS.values():
            panel = tone[y//scale:(y+h)//scale, x//scale:(x+w)//scale]
            means.append(panel.mean())
        error = np.mean((tone-original)**2)**.5
        tilt = np.mean((slopes-expected)**2)**.5
        print(filename, 'mean per panel', np.round(means, 5),
              'tone and slope RMS error', round(error, 5), round(tilt, 5))
        assert np.max(np.abs(np.array(means)-1)) < .015
        assert error < .03 and tilt < .03
        assert tone.min() > 0 and np.isfinite(slopes).all()
        reflectance_limit(scale == 2, tone.astype('f'), rng)


if __name__ == '__main__':
    linear_mean('chaircast/marled.webp', [.665963, .654602, .628943])
    linear_mean('library/saffron.webp', [.418823, .151150, .077747])
    verify()

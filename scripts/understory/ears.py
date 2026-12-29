"""Pack original wheat projections as eight independent straight-alpha tiles."""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt


HERE = Path(__file__).resolve().parent
cv2.setNumThreads(1)


def encode(x):
    return np.rint(np.where(x < .0031308, 12.92*x, 1.055*x**(1/2.4) - .055)*255).clip(0, 255).astype('uint8')


def panel(source, w, h):
    # Reduce covered light and sample area together. Decode to unassociated
    # colour only once the visible fraction has been integrated.
    raw = np.fromfile(source, 'uint8').reshape(1792, 1232, 4)
    interior = cv2.resize(raw.astype('float32')/255, (w*7//8, h*7//8), interpolation=cv2.INTER_AREA)
    tile = np.zeros((h, w, 4), 'float32')
    tile[h//16:-h//16, w//16:-w//16] = interior
    # The template is rooted at the very bottom of the live region.
    tile[-h//16:] = tile[-h//16-1]
    opacity = tile[:, :, 3]
    alpha = np.rint(opacity*255).astype('uint8')
    visible = alpha > 0
    if not visible.any():
        raise ValueError('Empty ears')
    rgb = encode(tile[:, :, :3] / np.maximum(.0001, opacity[:, :, None]))
    _, nearest = distance_transform_edt(~visible, return_indices=True)
    # Hidden texels keep the colour of the nearest real sample, including
    # the isolated end of a beard, for correct anisotropic filtering.
    rgb = rgb[tuple(nearest)]
    return np.dstack((rgb, alpha))


def verify(path, atlas, w, h):
    with Image.open(path) as saved:
        decoded = np.asarray(saved)
    if not np.array_equal(decoded[:, :, 3], atlas[:, :, 3]):
        raise ValueError(f'Coverage changed during encoding {path}')
    if decoded[:, :, :3].max(axis=2).min() < 32:
        raise ValueError(f'Black fringes under transparent texels {path}')
    coverages = []
    for k in range(8):
        x, y = (k % 4)*w, (k // 4)*h
        live = decoded[y+h//16:y+h-h//16, x+w//16:x+w-w//16, 3]
        if live[0].any() or live[:, [0, -1]].any() or not live[-1].any():
            raise ValueError(f'Cut silhouette or missing roots in tile {k}')
        coverages.append(live.mean()/255)
    return np.asarray(coverages)


def build(out, workspace):
    subprocess.run(['node', str(HERE/'ears.mjs'), str(workspace)], check=True)
    total = 0
    references = []
    for shrink, file in [(1, out/'ears.webp'), (2, out/'compact/ears.webp')]:
        w, h = 352//shrink, 512//shrink
        cells = [panel(workspace/f'panel{k}.rgba', w, h) for k in range(8)]
        atlas = np.vstack([np.hstack(cells[:4]), np.hstack(cells[4:])])
        file.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(atlas).save(file, format='WEBP', quality=90, method=6, exact=True)
        coverage = verify(file, atlas, w, h)
        references.append(coverage)
        print(file, w*4, h*2, file.stat().st_size, 'coverage', coverage.round(4))
        total += file.stat().st_size
    if np.abs(references[0]-references[1]).max() > .001:
        raise ValueError('Projected area changed across quality tiers')
    print('Combined size', total)


if __name__ == '__main__':
    ap = ArgumentParser(description=__doc__)
    ap.add_argument('--out', type=Path, default=HERE.parents[1]/'public'/'understory')
    args = ap.parse_args()
    with TemporaryDirectory() as tmp:
        build(args.out, Path(tmp))

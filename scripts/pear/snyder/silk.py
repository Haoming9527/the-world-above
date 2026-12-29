"""Branching vascular ridges and shallow corrugation on an obovate petal."""
import json
import sys
import hashlib
import subprocess
from tempfile import TemporaryDirectory
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

cv2.setNumThreads(1)


def vascular():
    rng = np.random.default_rng(16421)
    r = rng.uniform
    n = 384
    v, u = np.mgrid[0:1:complex(n), -1:1:complex(n)]
    ribs = np.zeros((n, n), np.float32)
    folds = np.zeros_like(ribs)

    def branch(bounds, start, end, weight, depth):
        x0, x1 = bounds
        t = np.clip((v-start)/(end-start), 0., 1.)
        drop = np.clip((end-v-.13)*18., .0, 1.)
        a, b, q = r(-1., 1., 3)
        mean = x0+(x1-x0)*t + t*(1.-t)*(.22*a+.119*b*np.sin(15*t+.4*a))
        spread = np.maximum(.0049, .0067*weight*(1.3-.684*t))
        dist = (u-mean)/spread
        onset = (1.-np.exp(-np.maximum(0., v-start)*57.))*(.83+.17*np.sin(v*97.+q))
        strength = onset*weight*(.87-.45*t)*drop
        ribs[:] += strength*np.exp(-dist**2*.73)
        folds[:] += strength*np.sin(q+.58*dist)*np.exp(-dist**2*.028)*.61
        if depth > 0:
            for sign in [-1, 1]:
                ct = r(.23, .72)
                split = start+(end-start)*ct
                height = r(.26, .58)
                origin = mean[int(np.clip(split*n, 0, n-1)), 0]
                tip = origin + sign*r(.084, .208)
                branch((origin, tip), split, split+height, weight*.59, depth-1)

    for i in range(-4, 5):
        branch((i*.162+r(-.06, .06), .229*i+r(-.052, .052)), 0., r(1.08, 1.392), r(.83, 1.26), 2)

    def grain(sigma):
        a = gaussian_filter(rng.standard_normal(u.shape), sigma)
        return np.tanh(a/max(a.std(), .0001))

    large = grain((17, 6))
    skin = .39*grain((2.19, 1.416))+.11*grain(.544)
    relief = ribs*1.06+folds*.96+large*2.61+skin*.65+grain((6, 3))*.87
    dy, dx = np.gradient(relief)
    dy *= 1.11
    fibre = np.clip(.511+large*.082+.201*ribs+.136*skin+folds*.021, 0, 1)
    image = np.stack((.5-.585*dx, .5-.585*dy, fibre), axis=-1)
    image = np.clip(np.rint(image*63.75)*4, 0, 255).astype('uint8')
    return image


def build(out):
    image = vascular()
    out.mkdir(exist_ok=True, parents=True)
    Image.fromarray(image).save(out/'silk.webp', lossless=True, method=6)
    print('Vascular relief', (out/'silk.webp').stat().st_size)


def lamina(out):
    """Unroll the original leaf between the midrib and the serrated edge."""
    manifest = Path(__file__).resolve().parents[2]/'grove'/'sources.json'
    files = json.loads(manifest.read_text())['GreenLeaf07']['files']
    with TemporaryDirectory() as tmp:
        cache = Path(sys.argv[2]) if len(sys.argv)>2 else Path(tmp)
        cache.mkdir(parents=True, exist_ok=True)
        def image(entry):
            data = files[entry]
            path = cache/data['url'].split('/')[-1]
            if not path.is_file():
                subprocess.run(['curl', '-fsSL', '--retry', '3', data['url'], '-o', str(path)], check=True)
            if hashlib.sha256(path.read_bytes()).hexdigest()!=data['sha256']:
                raise ValueError('Check the original Green Leaf 07 scan')
            return np.array(Image.open(path).convert('L'), dtype=np.float32)

        colour, mask = image('BaseColor'), image('Opacity')
    v, u = np.mgrid[0:1:512j, -1:1:300j].astype('float32')
    y = 846-v*755
    rows = np.rint(y).astype('int32')
    mid = np.interp(y,[90,182,262,343,461,583,684,740,846],
                    [318,309,300,289,275,268,264,261,265])
    left = (mask>135).argmax(axis=1)
    right = 549-(mask[:,::-1]>135).argmax(axis=1)
    x = mid + np.where(u>0, right[rows]-mid, mid-left[rows])*.988*u
    luma = cv2.remap(colour, x.astype('float32'), y, cv2.INTER_CUBIC)
    low = gaussian_filter(luma, 8)
    ridge = gaussian_filter(luma-low, .744)
    mass = np.tanh((luma-76.)*.07+ridge*.067)
    # Shallow relief follows the observed fine venation. Preserve the
    # pigment variation in a distinct channel for transmitted light.
    dy, dx = np.gradient(ridge)
    image = np.stack((.5-.063*dx, .5-.063*dy, .52+.448*mass), axis=-1)
    output = np.clip(8*np.rint(image*31.875), 0, 255).astype('uint8')
    Image.fromarray(output).save(out/'lamina.webp', lossless=True, method=6)
    print('Leaf veins', (out/'lamina.webp').stat().st_size)

if __name__ == '__main__':
    target = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[3]/'public'/'snyder'
    build(target)
    lamina(target)

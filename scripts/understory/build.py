"""Construct the clump and specimen atlas from pinned CC0 material scans."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from hashlib import sha256
import json
from math import cos, sin, pi
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt


HERE = Path(__file__).resolve().parent
SOURCE = json.loads((HERE/'sources.json').read_text())
S = 768
G, F, B = 'grass_medium_02', 'grass_medium_01', 'grass_bermuda_01'
cv2.setNumThreads(1)


def get_files(cache):
    def get_file(meta):
        p = cache / meta['url'].split('/')[-1]
        if p.exists() and sha256(p.read_bytes()).hexdigest() == meta['sha256']:
            return
        tmp = p.with_suffix('.pending')
        subprocess.run(['curl', '-fLsS', '--retry', '3', '-A', 'TheWorldAbove_Understory/1.0',
                        meta['url'], '-o', str(tmp)], check=True)
        if sha256(tmp.read_bytes()).hexdigest() != meta['sha256']:
            raise ValueError('Please check the source of ' + meta['url'])
        tmp.replace(p)

    cache.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(get_file, (file for record in SOURCE.values() for file in record['files'].values())))


class Herbarium:
    def __init__(self, cache):
        self.cache = cache

    @lru_cache(maxsize=3)
    def sheet(self, key):
        channels = SOURCE[key]['files']
        def load(entry, mode):
            path = self.cache / channels[entry]['url'].split('/')[-1]
            with Image.open(path) as src:
                return np.asarray(src.convert(mode))
        rgb = load('Diffuse', 'RGB')
        a = load('Alpha', 'L')
        _, labels, bounds, _ = cv2.connectedComponentsWithStats((a > 140).astype('uint8'), 8)
        return rgb, a, labels, bounds

    @lru_cache(maxsize=32)
    def specimen(self, key, x, y):
        rgb, a, labels, bounds = self.sheet(key)
        i = labels[y, x]
        if not i:
            raise ValueError('Missing specimen at ' + str((key, x, y)))
        x, y, w, h, _ = bounds[i]
        r = np.s_[y:y+h, x:x+w]
        return np.dstack((rgb[r], a[r]*(labels[r] == i)))

    @lru_cache(maxsize=16)
    def ribbon(self, key, x, y):
        # Unroll the photographed lamina across the strongest connected
        # run on each scanline. Retain ridges, transverse folds and pollen.
        leaf = self.specimen(key, x, y)
        covered = leaf[:, :, 3] > 0
        edges = np.diff(np.pad(covered.astype('int8'), ((0, 0), (1, 1))), axis=1)
        rows, starts = np.nonzero(edges > 0)
        ends = np.nonzero(edges < 0)[1]-1
        spans = ends-starts
        lengths = np.zeros(covered.shape[0], dtype=int)
        np.maximum.at(lengths, rows, spans)
        keep = spans == lengths[rows]
        left = np.zeros_like(lengths)
        left[rows[keep]] = starts[keep]
        right = left+lengths
        u = left[:, None]+(right-left)[:, None]*np.linspace(.095, .905, 28)[None, :]
        v = np.arange(len(left), dtype='float32')[:, None]*np.ones((1, 28), 'float32')
        rgb = cv2.remap(leaf[:, :, :3], u.astype('float32'), v, cv2.INTER_LINEAR)
        return cv2.resize(rgb, (28, 512), interpolation=cv2.INTER_AREA)


def blank():
    return np.zeros((S, S, 4), 'uint8')


def lay(dest, piece, x, y, w, h, angle=0., flip=False, tone=1):
    # x,y is the bottom centre of the piece in texture coordinates.
    if flip:
        piece = piece[:, ::-1]
    c, s = cos(angle), sin(angle)
    a, b = piece.shape[:2]
    matrix = np.array(((c*w/b, -s*h/a, x-c*w*.5+s*h),
                       (s*w/b, c*h/a, y-s*w*.5-c*h)))*S
    corners = np.array([[0, 0, 1], [b, 0, 1], [b, a, 1], [0, a, 1]])@matrix.T
    x0, y0 = np.maximum(np.floor(corners.min(axis=0)), 0).astype(int)
    x1, y1 = np.minimum(np.ceil(corners.max(axis=0)), S).astype(int)
    if x0 >= x1 or y0 >= y1:
        return
    matrix[:, 2] -= [x0, y0]
    sample = cv2.warpAffine(piece, matrix, (x1-x0, y1-y0))
    visible = sample[:, :, 3] > 127
    rgb = sample[:, :, :3]
    rgb[visible] = np.clip(rgb[visible]*np.asarray(tone), 0, 255).astype('uint8')
    dest[y0:y1, x0:x1][visible] = sample[visible]


def blade(dest, sheet, x, y, top, bend, width, tone, tip):
    # Invert an inclined curve from crest to root. Arc length and width
    # vary independently. A few cut blades stop before their natural tip.
    height = y-top
    y0 = max(0, int(top*S))
    y1 = min(S, int(y*S))
    t = (y-(np.arange(y0, y1)+.5)/S)/height
    path = x+bend[0]*t+bend[1]*t*t+bend[2]*t*t*t
    tangent = (bend[0]+2*bend[1]*t+3*bend[2]*t*t)/height
    half = width*.5*np.sqrt(1+tangent*tangent)*(1.-.35*t)
    half *= np.clip((1.-t)/max(.002, 1.-tip), .018, 1.)
    x0 = max(0, int((path-half).min()*S))
    x1 = min(S, 1+int((path+half).max()*S))
    if x0 >= x1 or y0 >= y1:
        return
    q = (((np.arange(x0, x1)+.5)[None, :]/S)-path[:, None])/half[:, None]
    mask = np.abs(q) < 1.
    u = (q+1)*.5*(sheet.shape[1]-1)
    v = (sheet.shape[0]-1)*(1.-t[:, None])
    rgb = cv2.remap(sheet, u.astype('float32'), np.broadcast_to(v, u.shape).astype('float32'),
                    cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    block = dest[y0:y1, x0:x1]
    block[mask, :3] = np.clip(rgb[mask]*np.asarray(tone), 0, 255).astype('uint8')
    block[mask, 3] = 255


def crowded(herbs, key):
    rng = np.random.default_rng(35421+key*1009)
    r = rng.uniform
    panel = blank()
    blades = [herbs.ribbon(G, *pt) for pt in [(136, 999), (1883, 1047), (354, 1152), (1402, 1075)]]
    blades += [herbs.ribbon(B, 1902, 1608), herbs.ribbon(B, 1953, 1608)]
    dam = herbs.ribbon(G, 1008, 852)
    horizon, profile = divmod(key, 6)
    lawn = horizon == 0
    wet = horizon == 2
    seed = horizon == 3
    count = [71, 56, 43, 14][horizon]+[4, -7, 2, -5, -3, 1][profile]
    drift = r(-.105, .105)
    allowance = [.466, .373, .218, .17][horizon]
    stem = [.713, .763, .81, .52][horizon]
    if seed:
        count = 6
    sprouts = [(1243, 940), (1606, 1699), (1028, 1719), (847, 349), (249, 985), (757, 965)]
    for i in range(count):
        radial = r(-1., 1.)
        base = radial*allowance
        magnitude = abs(radial)
        clipped = lawn and r() < .44
        length = r(.56, .967)*(1.-(.11 if lawn else .19 if not wet else .35)*magnitude**2)
        if seed:
            length *= .61
        top = 1.-length
        opening = (r(.015, .119) if lawn else r(.073, .292))
        splay = radial*opening
        lean = r(-.163, .163)+drift
        curl = r(-.115, .115)
        # Bound the outer leaves by the real taper of a bunch.
        reach = np.clip(base+lean+splay+curl, -.473, .473)-base
        shape = np.array([lean*.61, splay+.39*lean, curl])
        shape[0] += reach-np.sum(shape)
        width = stem*r(.011, .028)
        dry = r() < [.046, .113, .15, .093][horizon]
        if dry:
            top = .49+.48*top
            sample = dam
            tone = r(.59, .83)*np.array([1., .97, .79])
        else:
            sample = blades[rng.integers(0, len(blades))]
            tone = r(.815, 1.19)*np.array([.97, 1.04, .97])
        blade(panel, sample, .5+base, 1.02, top, shape, width, tone, 1. if clipped else r(.65, .91))
        if not seed and i in (2, 17, 24, 34, 48, 55, 62):
            sprig = herbs.specimen(B, *sprouts[rng.integers(len(sprouts))])
            lay(panel, sprig, .5+base*.77, .997, r(.13, .214), r(.36, .76),
                r(-.21, .21), r() < .5, r(1.01, 1.32))
    heads = (0 if lawn else int(profile in (0, 3, 5)) if not wet else [5, 3, 0, 4, 1, 0][profile])
    if seed:
        heads = [2, 4, 2, 1, 3, 2][profile]
    for i in range(heads):
        d = r(-.49, .49)
        base = .5+d*r(.11, .48)
        top = r(.05, .284)
        w = r(.025, .042)
        length = r(.097, .17)
        specimen = herbs.specimen(B, 1816, 1331)
        if (not wet and not seed) or (seed and profile in (0, 2, 5)):
            specimen = herbs.specimen(F, 1749, 194)
            length = r(.234, .365)
            w = length*.523
        angle = np.clip(.35*d+.65*drift+r(-.095, .095), -.38, .38)
        base_y = top+length*cos(angle)
        shift = sin(angle)*(1.-base_y)
        blade(panel, blades[4], base, 1., base_y-.021, [shift, 0., 0.],
              .0076 if seed else .0055, (1.14, 1.27, 1.), .945)
        lay(panel, specimen, base+shift, base_y, w, length, angle, r() < .5, r(1.02, 1.42))
    # A growing blade occludes its neighbours most near the root.
    shade = 1.-np.linspace(0, 1, S)[:, None, None]**2*.16
    rgb = panel[:, :, :3]
    panel[:, :, :3] = (rgb*shade).astype('uint8')
    return panel


def cuts(herbs):
    # Leaves are mounted with the petiole down.
    pieces = [
        ('flower_gazania', 584, 944, 1),
        ('dandelion_01', 1491, 1535, 1),
        ('weed_plant_02', 1029, 1297, 3),
        ('nettle_plant', 1677, 1743, 1),
    ]
    for key, x, y, k in pieces:
        leaf = np.rot90(herbs.specimen(key, x, y), k).copy()
        if key == 'weed_plant_02':
            leaf = leaf[:int(len(leaf)*.728)]
        # Trim UV bleed from the stem and align the tip over the insertion.
        leaf[:, :, 3] = cv2.morphologyEx(leaf[:, :, 3], cv2.MORPH_OPEN, np.ones((4, 4), 'uint8'))
        h, w = leaf.shape[:2]
        root = np.median(np.where(leaf[int(h*.975):, :, 3] > 128)[1])
        tip = np.median(np.where(leaf[:int(h*.36), :, 3] > 128)[1])
        u, v = np.indices(leaf.shape[:2])[::-1]
        skewed = u-(tip+(root-tip)*v/h)
        span = np.max(np.abs(skewed[leaf[:, :, 3] > 128]))
        matrix = np.array([[.462/span, -.462*(root-tip)/(h*span), .5-.462*tip/span],
                           [0., .97/h, .03]])*S
        panel = cv2.warpAffine(leaf, matrix, (S, S))
        rgb = panel[:, :, :3]
        panel[:, :, :3] = np.clip(rgb*np.array([1.11, 1.19, .99]), 0, 255).astype('uint8')
        yield panel
    daisy = herbs.specimen('flower_gazania', 372, 1677).copy()
    # A pale ray floret keeps the small local folds in each measured petal.
    v, u = np.indices(daisy.shape[:2])
    radius = np.hypot((u/daisy.shape[1]-.498)*2, (v/daisy.shape[0]-.488)*2)
    value = np.dot(daisy[:, :, :3], [.55, .36, .09])
    warm = np.clip(1.-radius*2, 0, 1)[:, :, None]
    white = np.clip(value*.63+110+np.maximum(.60-radius, 0)*107, 0, 241)[:, :, None]
    white = white*np.array([1., .987, .958])
    daisy[:, :, :3] = np.clip(white*(1.-warm)+warm*np.array([204., 156., 35.]), 0, 255)
    panel = blank()
    lay(panel, daisy, .5, .961, .94, .922)
    heart = herbs.specimen('flower_stinkkruid', 753, 1065)
    lay(panel, heart, .5, .647, .312, .312)
    yield panel
    for name, x, y, col in [
        ('dandelion_01', 1398, 283, [1.06, 1.06, .965]),
        ('periwinkle_plant', 834, 751, [.788, 1.17, 1.38]),
        ('flower_empodium', 1369, 1243, [1.15, 1.10, .924]),
    ]:
        panel = blank()
        lay(panel, herbs.specimen(name, x, y), .5, .96, .913, .92, 0., False, col)
        yield panel


def pad(panel, side):
    # Area-filter premultiplied samples, return straight colour for WebGL.
    margin = S//12
    piece = cv2.copyMakeBorder(panel, margin, 0, margin, margin, cv2.BORDER_CONSTANT)
    piece = cv2.copyMakeBorder(piece, 0, margin, 0, 0, cv2.BORDER_REPLICATE)
    f = piece.astype('float32')/255
    f[:, :, :3] = f[:, :, :3]**2.2*f[:, :, 3:]
    out = cv2.resize(f, (side, side), interpolation=cv2.INTER_AREA)
    light = out[:, :, :3]/np.maximum(out[:, :, 3:], .001)
    rgb = np.clip(np.power(light, 1/2.2)*255+.5, 0., 255.).astype('uint8')
    a = np.clip(out[:, :, 3]*300, 0, 255).astype('uint8')
    visible = a > 14
    dist, nearest = distance_transform_edt(~visible, return_indices=True)
    rgb[:] = rgb[tuple(nearest)]
    a[~visible] = 0
    rgb[dist > side*.064] = [95, 120, 51]
    if np.max(a) < 200:
        raise ValueError('Empty sprite')
    return np.dstack((rgb, a))


def build(cache, out):
    cache = cache/'src'
    get_files(cache)
    plants = Herbarium(cache)
    panels = [crowded(plants, i) for i in range(24)]
    panels.extend(cuts(plants))
    out.mkdir(exist_ok=True, parents=True)
    size = 0
    for side, filename, quality in [(256, 'herbarium.webp', 91), (128, 'compact.webp', 85)]:
        atlas = np.empty((4*side, 8*side, 4), 'uint8')
        for index, panel in enumerate(panels):
            row, col = divmod(index, 8)
            atlas[row*side:(row+1)*side, col*side:(col+1)*side] = pad(panel, side)
        path = out/filename
        Image.fromarray(atlas).save(path, quality=quality, method=6, exact=True)
        with Image.open(path) as saved:
            readback = np.asarray(saved.convert('RGBA'))
            if not np.array_equal(readback[:, :, 3], atlas[:, :, 3]):
                raise ValueError('Lost alpha')
        size += path.stat().st_size
        print(path.name, path.stat().st_size, 'bytes')
    from sward import build_ground
    size += build_ground(cache, out, SOURCE)
    print('Combined budget', size)
    if size > 1_500_000:
        raise ValueError('Over the compressed budget')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache', type=Path)
    parser.add_argument('--out', type=Path, default=HERE.parents[1]/'public'/'understory')
    args = parser.parse_args()
    with TemporaryDirectory() as tmp:
        build(args.cache or Path(tmp), args.out)

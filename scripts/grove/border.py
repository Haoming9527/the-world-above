"""Fit two closed shrub meshes to cutout coverage and directed irradiance."""
from base64 import b64encode
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import sys
import numpy as np
from scipy.optimize import least_squares
from scipy.ndimage import gaussian_filter1d, gaussian_filter
from PIL import Image

from proxies import raster, shadow_fields

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RINGS = 7
SAMPLES = 192
SPAN = 2.89
HEIGHT = 1.8
WEIGHTS = np.array([.2126, .7152, .0722])


def plate(name):
    pixels = np.asarray(Image.open(ROOT / 'public/grove' / name).convert('RGBA'), dtype=np.float32)
    v = pixels[:, :, :3]/255
    linear = np.where(v < .04045, v/12.92, ((v+.055)/1.055)**2.4)
    # The common nursery rasterizer squares its RGB input.
    pixels[:, :, :3] = np.sqrt(linear)
    return pixels


def topology():
    count = 2+3*RINGS
    p = np.zeros((count, 3))
    p[0, 1], p[-1, 1] = -.048, 1.67
    for j, (y, radius) in enumerate([(.324, .72), (.862, .985), (1.424, .674)]):
        a = (np.arange(RINGS)+.5*(j % 2))*2*np.pi/RINGS
        p[1+j*RINGS:1+(j+1)*RINGS] = np.stack([np.cos(a)*radius, np.full(RINGS, y), np.sin(a)*radius], axis=1)
    faces = []
    for i in range(RINGS):
        a = i+1
        b = (i+1) % RINGS+1
        faces.extend([[0, a, b], [count-1, b+2*RINGS, a+2*RINGS]])
        c, d = a+RINGS, b+RINGS
        faces.extend([[b, a, c], [b, c, d], [a+2*RINGS, b+2*RINGS, c], [d, c, b+2*RINGS]])
    return p, np.array(faces)


def views(v, indices, leaf, wood):
    shadow, rotations = shadow_fields(v, indices, HEIGHT, leaf, wood)
    for k, elevation in enumerate([-.11, .215, .578, 1.045, 1.467]):
        y = np.sin(elevation)
        r = np.cos(elevation)
        for angle in (np.arange(10)+.23*k)*np.pi/5:
            c, s = np.cos(angle), np.sin(angle)
            frame = np.array([[c, 0., -s], [-s*y, r, -c*y], [s*r, y, c*r]])
            projected = np.hstack([v, v[:, :6]])
            projected[:, :3] = (v[:, :3]-[0, .86, 0])@frame.T
            projected[:, 3:6] = v[:, 3:6]@frame.T
            projected[:, :2] = .5+projected[:, :2]/SPAN
            out, _ = raster(projected, indices, leaf, wood, SAMPLES, HEIGHT, shadow, rotations, False)
            yield frame, out


def profile(source, seed, triangles):
    """Preserve total visible area in each angular wedge, including gaps."""
    norm, support, mask_areas, eyes = [], [], [], []
    n = 40
    arcs = (np.arange(n)+.5)*(2*np.pi/n)
    rays = np.stack([np.cos(arcs), np.sin(arcs)], axis=1)
    for frame, pixels in source:
        j, i = np.nonzero(pixels[:, :, 6])
        xy = (np.stack([i, j], axis=1)+.5-SAMPLES/2)*SPAN/SAMPLES
        centre = xy.mean(axis=0)
        phase = np.arctan2(*(xy-centre).T[::-1]) % (2*np.pi)
        area = np.bincount((phase*n/(2*np.pi)).astype(int), minlength=n)*(SPAN/SAMPLES)**2
        radius = np.sqrt(gaussian_filter1d(area, .83, mode='wrap')*n/np.pi)
        hull = rays*radius[:, None]+centre
        axes = rays@frame[:2]
        norm.append(axes)
        support.append((hull@rays.T).max(axis=0)+.86*axes[:, 1])
        mask_areas.append(area.sum())
        eyes.append(frame[2])
    norm, support = np.vstack(norm), np.concatenate(support)
    pivot = np.array([0, .86, 0])
    basis = seed-pivot
    dot = norm@basis.T
    dot[:, 0] = -1e6
    def loss(scale):
        return np.hstack([(dot*scale).max(axis=1)+norm@pivot-support, .9*(scale-1)])
    scale = least_squares(loss, np.ones(len(seed)), bounds=(.74, 1.18)).x
    p = pivot+basis*scale[:, None]
    a, b, c = p[triangles].transpose(1, 0, 2)
    areas = np.maximum(0, np.cross(b-a, c-a)@np.array(eyes).T).sum(axis=0)*.5
    p = pivot+(p-pivot)*np.sqrt(np.mean(mask_areas)/areas.mean())
    # The outer envelope must allow for material removed by the relief
    # texture. These margins match aggregate coverage at 18 px.
    p[:, [0, 2]] *= 1.079
    p[:, 1] = .86+1.014*(p[:, 1]-.86)
    p[0] = seed[0]
    return np.round(p, 3)


def response(source, p, triangles):
    """Area-weighted projection of the measured light onto the shell."""
    lhs = np.zeros((len(p), len(p)))
    rhs = np.zeros((len(p), 8))
    for frame, image in source:
        v = (p-[0, .86, 0])@frame.T
        v = SAMPLES*(.5+v[:, :2]/SPAN)
        j, i = np.nonzero(image[:, :, 6])
        xy = np.stack([i+.5, j+.5], axis=1)
        pic = image[j, i]
        channels = np.hstack([pic[:, :3], pic[:, 7:12]*(pic[:, :3]@WEIGHTS)[:, None]])
        for tri in triangles:
            a, b, c = v[tri]
            basis = np.stack([b-a, c-a])
            if np.linalg.det(basis) < 1e-6:
                continue
            uv = (xy-a)@np.linalg.inv(basis)
            weights = np.column_stack([1.-uv[:, 0]-uv[:, 1], uv])
            valid = np.all(weights >= 0., axis=1)
            weights = weights[valid]
            lhs[np.ix_(tri, tri)] += weights.T@weights
            rhs[tri] += weights.T@channels[valid]
    # A small ridge damps the unobserved light below the stem.
    reg = .013*lhs.trace()/len(p)
    value = np.linalg.solve(lhs+np.eye(len(p))*reg, rhs)
    rgb = np.maximum(.001, value[:, :3])
    projection = np.clip(value[:, 3:]/(rgb@WEIGHTS)[:, None], 0., 1.)
    return np.hstack([p*1000, rgb*4096, projection*255]).round().astype(int)


def detail(source, variant):
    """Project visible tissue onto the upper and lower octahedron."""
    n = 32
    sums = np.zeros((n*n, 5))
    for frame, image in source:
        j, i = np.nonzero(image[:, :, 6])
        pic = image[j, i]
        xy = (np.stack([i, j], axis=1)+.5-SAMPLES/2)*SPAN/SAMPLES
        local = np.column_stack([xy, pic[:, 5]])@frame
        local[:, 0] -= .11*variant
        local[:, 1] *= 1.14
        r = np.linalg.norm(local, axis=1)
        direction = local/np.maximum(.01, r[:, None])
        w = np.maximum(0., direction@frame[2])**2
        uv = local[:, [0, 2]]/np.maximum(.01, np.abs(local).sum(axis=1)[:, None])
        uv = np.where(local[:, 1:2] >= 0., uv, np.sign(uv)*(1.-np.abs(uv[:, ::-1])))
        cell = np.clip(np.floor((uv*.5+.5)*n), 0, n-1).astype(int)
        at = cell[:, 0]+n*cell[:, 1]
        energy = pic[:, :3]@WEIGHTS
        across = pic[:, 7:11].sum(axis=1)
        for j, v in enumerate([1., r, energy, across, pic[:, 11]]):
            sums[:, j] += np.bincount(at, weights=w*v, minlength=n*n)
    table = sums.reshape(n, n, 5)
    values = table[:, :, 1:]/np.maximum(.01, table[:, :, :1])
    low = gaussian_filter(values, (1.42, 1.42, 0))
    ratio = (values+.031)/(low+.031)
    # Preserve radial reach in metres and store contrast around the
    # local mean for the smaller, unresolved pigment and sun structure.
    ratio[:, :, 0] = values[:, :, 0]-.42
    return np.clip(np.rint(ratio*[255., 127., 110., 110.]), 0, 255).astype(np.uint8)


def build():
    leaf, wood = plate('sprigs.webp'), plate('wood.webp')
    seed, triangles = topology()
    rows, sheets = [], []
    with TemporaryDirectory() as folder:
        subprocess.run(['node', HERE/'border-source.mjs', folder], check=True)
        for variant in (0, 1):
            v = np.fromfile(Path(folder)/f'{variant}.v', '<f4').reshape(-1, 11)
            indices = np.fromfile(Path(folder)/f'{variant}.i', '<u2').reshape(-1, 3)
            source = list(views(v, indices, leaf, wood))
            template = seed.copy()
            template[1:, 0] += .11*variant
            p = profile(source, template, triangles)
            rows.append(response(source, p, triangles))
            sheets.append(detail(source, variant))
    def data(row):
        return ','.join(map(str, row))
    output = ('// Generated by scripts/grove/border.py from the two close shrub meshes.\n'
              '// Millimetres, linear pigment ×4096 and five visibility samples ×255.\n'
              'export const facets=['+data(triangles.ravel())+']\nexport const crowns=[\n')
    for row in rows:
        output += '  [\n'+''.join('    '+data(entry)+',\n' for entry in row)+'  ],\n'
    output += ']\n'
    sheet = b64encode(np.hstack(sheets).tobytes()).decode('ascii')
    output += '// Radial reach, pigment and directional transfer residuals.\n'
    output += 'export const tissue=\n'+ ' +\n'.join("  '"+sheet[j:j+104]+"'" for j in range(0, len(sheet), 104))+'\n'
    path = ROOT / 'src/grove/border-stock.js'
    if '--check' in sys.argv:
        assert output == path.read_text()
    else:
        path.write_text(output)


if __name__ == '__main__':
    build()

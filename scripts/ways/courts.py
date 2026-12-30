"""Hillside ground materials, from the packaged leases and paths. ©swisstopo.

Everything here describes diffuse reflectance in the existing ground maps.
The terrain shaders still supply visibility, direct light and atmosphere.
"""
import base64
import json
import struct
import sys
from pathlib import Path

import cv2 as cv
import numpy as np
import shapely as sh

APP = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(APP / 'scripts/geography'))
from channel import ease
from land import data
from project import DX, DZ, N


SAMPLES = 3
STEP = np.array([DX, DZ]) / SAMPLES
HALF = STEP.mean() * .5


def lanes(public):
    raw = memoryview((public / 'network/streets.bin').read_bytes())
    routes = []
    k = 0
    while k < len(raw):
        count, width, kind = struct.unpack_from('<HBB', raw, k)
        p = np.frombuffer(raw[k+4:k+4+6*count], '<i2').reshape(-1, 3)[:, :2] / 3.
        k += 4 + 6*count
        routes.append(np.column_stack((p[:-1], p[1:], np.tile([width*.1, kind], (count-1, 1)))))
    pieces = np.vstack(routes)
    steps = np.fromfile(public / 'estate/steps.bin',
                        dtype=[('kind', 'u1'), ('width', 'u1'), ('xy', '<i2', (2, 2))])
    return (np.vstack((pieces[:, :4].reshape(-1, 2, 2), steps['xy']/3.)),
            np.concatenate((pieces[:, 4], steps['width']*.1)),
            np.concatenate((pieces[:, 5].astype(int), steps['kind'])))


def perpendicular(u):
    return np.column_stack((-u[:, 1], u[:, 0]))


def quad(p, x, y):
    return np.stack((p-x-y, p+x-y, p+x+y, p-x+y), axis=1)


def measure(public, streets, width):
    homes = np.fromfile(public / 'geography/homes.bin',
                        dtype=[('p', '<i2', 2), ('size', 'u1', 2), ('yaw', 'u1'), ('kind', 'u1')])
    access = (APP / 'src/land/estate/entrances.js').read_text().split("const rows='")[1].split("'")[0]
    doors = np.frombuffer(base64.b64decode(access), np.uint8)
    assert len(doors) == len(homes)
    active = np.ones(len(homes), bool)
    express, rim, bridges = [json.loads((public / 'network' / (name+'.json')).read_text())
                             for name in ['express', 'rim', 'bridges']]
    for line in [express, rim, *bridges]:
        active[line.get('exclude', [])] = False
    # Local X runs along the entrance wall. +Y points from door to street.
    center = homes['p'] * .5
    theta = np.pi * ((doors & 3)*.5 - homes['yaw']/256.)
    x = np.column_stack((np.cos(theta), -np.sin(theta)))
    y = perpendicular(x)
    extent = homes['size'] * .5
    extent[(doors & 1) != 0] = extent[(doors & 1) != 0, ::-1]
    u, v = extent.T
    lot = sh.STRtree(sh.polygons(quad(center, x*u[:, None], y*v[:, None])))
    road = sh.STRtree(sh.linestrings(streets))
    # Stop each yard at the near shoulder or short of the halfway line
    # between opposite walls. Match the street bearings used by the gates.
    offsets = []
    for d, radius in [(y, v), (x, u), (-y, v), (-x, u)]:
        start = center + d*(radius+.03)[:, None]
        probe = sh.linestrings(np.stack((start, start+25.*d), axis=1))
        points = sh.points(start)
        clear = np.full(len(points), 14.)
        for tree in [lot, road]:
            i, j = tree.query(probe, predicate='intersects')
            hit = sh.intersection(probe[i], tree.geometries[j])
            gap = sh.distance(points[i], hit)
            stop = gap*.5-.14 if tree is lot else gap-width[j]*.5-.17
            np.minimum.at(clear, i, stop)
        offsets.append(np.maximum(.0, clear))
    return center, x, y, u, v, np.array(offsets), homes['kind'], active


class Swatches:
    """Opaque material footprints in linear RGB, resolved in strips."""
    def __init__(self):
        self.layers = []

    def polygons(self, vertices, srgb, use):
        v = vertices[use]
        if len(v) == 0:
            return
        xy = np.rint((v / STEP + N*SAMPLES*.5 - .5)*16).astype(np.int32)
        colour = np.broadcast_to(srgb, (len(vertices), 3))[use]
        linear = ((np.clip(colour, 0., 255.)/255.+.055)/1.055)**2.4
        rgba = np.column_stack((np.rint(255.*linear), np.full(len(xy), 255))).astype(int)
        self.layers.append((xy, rgba, xy[:, :, 1].min(axis=1), xy[:, :, 1].max(axis=1)))

    def runs(self, lines, width, srgb, use):
        d = lines[:, 1]-lines[:, 0]
        length = np.linalg.norm(d, axis=1)
        direction = d / np.maximum(.001, length[:, None])
        radius = np.maximum(.12, np.asarray(width)*.5-HALF)
        path = quad(lines.mean(axis=1), d*.5+direction*np.minimum(radius, .94)[..., None],
                    perpendicular(direction)*radius[..., None])
        self.polygons(path, srgb, use & (length>.15))

    def resolve(self, image, codes):
        canopy, river = data('canopy'), data('channel')
        x = (np.arange(N)+.5-N*.5)*DX
        count = 0
        for row in range(0, N, 512):
            strip = np.zeros((512*SAMPLES, N*SAMPLES, 4), np.uint8)
            a = row*SAMPLES*16
            for xy, colour, left, right in self.layers:
                for i in np.flatnonzero((right >= a-16) & (left < a+512*SAMPLES*16+16)):
                    cv.fillConvexPoly(strip, xy[i]-[0, a], colour[i].tolist(), cv.LINE_AA, shift=4)
            rgba = cv.resize(strip, (N, 512), interpolation=cv.INTER_AREA).astype(np.float32)/255.
            # Leave the river parks, the surveyed forest, agriculture and
            # the urban centre to their respective ground prescriptions.
            sl = slice(row, row+512)
            z = (np.arange(row, row+512)+.5-N*.5)*DZ
            amount = ease(741., 1040., np.hypot(x[None, :], z[:, None]))
            amount *= ease(20., 42., river[sl])
            amount *= 1.-ease(96., 221., canopy[sl].astype(np.float32))
            amount *= np.repeat(np.repeat(codes[row//4:(row+512)//4] == 255, 4, 1), 4, 0)
            amount[:, :4] = amount[:, -4:] = 0.
            cover = rgba[:, :, 3]
            i, j = np.nonzero((cover > .01) & (amount > .0))
            count += len(i)
            p = image[sl][i, j].astype(np.float32)
            albedo = ((p/255.+.055)/1.055)**2.4
            f = amount[i, j, None].astype(np.float32)*.84
            out = albedo*(1.-f*cover[i, j, None]) + f*rgba[i, j, :3]
            image[sl][i, j] = np.rint(255.*np.clip(1.055*out**(1/2.4)-.055, 0., 1.)).astype(np.uint8)
        return count


def courts(image, codes, public):
    streets, width, tag = lanes(public)
    args = measure(public, streets[tag < 5], width[tag < 5])
    p, x, y, w, d, space, kind, active = args
    active &= (np.hypot(*p.T)>698.)
    rng = np.random.default_rng(178305)
    n = len(p)
    front, right, back, left = np.minimum(space, rng.uniform(
        [4.2, 2.7, 5.9, 2.7], [9.4, 7.9, 13.5, 7.9], (n, 4)).T)
    household = ((kind == 0) | (kind == 3)) & (w < 15.) & (d < 14.)
    beds = Swatches()

    def plot(a, b, c, e, pigment, present):
        center = p+x*((a+b)*.5)[:, None]+y*((c+e)*.5)[:, None]
        u = (b-a)*.5-HALF
        v = (e-c)*.5-HALF
        beds.polygons(quad(center, x*u[:, None], y*v[:, None]), pigment,
                      active & present & (u>.0) & (v>.0))

    # Neighbours share irrigation and aggregate sources. Owners cut the
    # grass to different heights and choose individual hardstand widths.
    irrigation = np.sin(.036*p[:, 0]-.012*p[:, 1])*.17 + rng.uniform(.11, .89, n)
    lawn = np.array([48., 75., 41.]) + irrigation[:, None]*[65., 53., 32.]
    stone = np.array([129., 120., 107.])+rng.uniform(-22., 22., (n, 1))
    plot(-w-left, w+right, -d-back, d+front, np.where(household[:, None], lawn, stone), True)
    # Vegetable beds with exposed ground alongside a planted row.
    vegetable = household & (back>5.3) & (rng.random(n)<.58)
    a = rng.uniform(-.97, -.1, n)*w-left*.45
    b = a+np.minimum(w+right*.53, 10.)
    plot(a, b, -d-back+.34, -d-back+3.93, [105, 74, 47], vegetable)
    plot(a, b, -d-back+.66, -d-back+2.52, [51, 84, 36], vegetable)
    # A drained strip at the face, opening onto the surveyed front walk.
    span = np.minimum(2.*w+left+right, rng.uniform(3.6, 9., n))
    half = span*rng.uniform(.28, .72, n)
    near = rng.uniform(.33, 1., n)*front
    limestone = stone + rng.uniform(8., 34., (n, 1))
    plot(-w, w, d-.44, d+np.minimum(front, 1.41), stone, household)
    plot(np.maximum(-w-left, -half), np.minimum(w+right, span-half),
         d-1.2, d+near, limestone, household)
    # The physical wall beds carry damp soil under privet and mineral
    # ballast under stone. Each interrupted run leaves its gate open.
    with (public / 'estate/plots.bin').open('rb') as f:
        assert f.read(4) == b'AWP1'
        count = int(np.fromfile(f, '<u4', 3)[0])
        edge = np.fromfile(f, dtype=[('xy', '<i2', (2, 2)), ('kind', 'u1'), ('fields', 'u1', 3)],
                           count=count)
    live = np.isin(edge['kind'], [2, 3, 7])
    beds.runs(edge['xy']/3., np.where(live, 1.46, 1.03),
              np.where(live[:, None], [48, 71, 36], [123, 114, 95]), np.ones(count, bool))
    # A limestone verge is exposed at worn road shoulders. Follow actual
    # centre lines and private access walks, including their surveyed widths.
    beds.runs(streets, width+1.54, [152, 144, 123], (tag == 1))
    beds.runs(streets, width, [148, 128, 100], np.isin(tag, [0, 6]))
    beds.runs(streets, width, [163, 151, 135], np.isin(tag, [3, 5]))
    beds.runs(streets, width, [82, 81, 76], (tag == 1))
    count = beds.resolve(image, codes)
    return {'plots': int(active.sum()), 'vegetableBeds': int(np.sum(vegetable & active)),
            'materialPixels': count}

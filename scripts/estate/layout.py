"""Ground-truth constraints and compact formats for the inhabited plots.

All coordinates are intrinsic s,z in metres, except the final packed records.
Use the same Python requirements as the street and vegetation surveys.
"""
from dataclasses import dataclass
import base64
from pathlib import Path

import numpy as np
import shapely as sh
from scipy.spatial import cKDTree

from gardens import ROOT, World, CROWD, FORMAT, public_items, reserve, streets, stems, selected

STEP = np.dtype([('kind', 'u1'), ('width', 'u1'), ('xy', '<i2', (2, 2))])
EDGE = np.dtype([('xy', '<i2', (2, 2)), ('kind', 'u1'), ('high', 'u1'),
                 ('color', 'u1'), ('seed', 'u1')])
PAD = np.dtype([('xy', '<i2', 2), ('yaw', '<i2'), ('kind', 'u1'), ('width', 'u1'),
                ('depth', 'u1'), ('color', 'u1'), ('code', 'u1'), ('seed', 'u1')])
CIVIC = np.dtype([('xy', '<i2', 2), ('yaw', '<i2'), ('kind', 'u1'), ('seed', 'u1')])
APPROACHES = 36953
ASSET = ROOT / 'public' / 'estate'
PATHS = [
    (-224., -132., 174., 152.), (-166., -144., -78., -65.),
    (79., -350., 86.34, -132.), (74.409, -343.5, 90.925, -332.),
    (80.667, -365., 84.667, -343.5)
]
LANDING = np.array([[77.049, -338.43], [88.474, -339.521]])
CIVIL = [
    ('bicycle', 2., .82, 1.18), ('rack', 2.58, 2.08, 1.18),
    ('cart', .56, .48, 1.14), ('fountain', .82, .84, 1.38),
    ('recycle', 1.62, .78, 1.33), ('parcel', 1.84, .68, 1.96),
    ('bench', 1.95, .74, .94), ('bollard', .22, .22, .88),
    ('cafe', 2.08, 1.1, .93)
]
CIVIL_DIMS = np.array([r[1:] for r in CIVIL])
EDGE_DEPTH = np.array([.34, .31, .78, .927, .27, .384, .263, .837])


def original_steps():
    a = np.fromfile(ASSET / 'steps.bin', dtype=STEP, count=APPROACHES)
    assert len(a) == APPROACHES
    return a


def decode(path, dtype):
    data = (ROOT / 'src' / 'land' / 'estate' / (path + '.js')).read_text()
    start = data.index("const rows='") + len("const rows='")
    return np.frombuffer(base64.b64decode(data[start:data.index("';", start)]), dtype=dtype)


def points(v):
    return sh.points(np.asarray(v))


def sizes(v):
    return np.linalg.norm(v, axis=-1)


def unit(v):
    return v / np.maximum(1e-8, sizes(v)[..., None])


def perpendicular(v):
    return np.stack([-v[..., 1], v[..., 0]], axis=-1)


def bearing(direction):
    return np.arctan2(-direction[..., 1], direction[..., 0])


def rounded(a):
    return np.rint(a * 3.) / 3.


def angle(a):
    return np.rint(a * (32768./np.pi)).astype(np.int32).astype(np.int16)


def directions(theta):
    return np.stack((np.cos(theta), -np.sin(theta)), axis=-1)


def squares(center, yaw, width, depth):
    """Returns oriented polygons. The positive front is local +Z."""
    p = np.array([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]])
    u = directions(yaw)
    x = u * np.asarray(width)[..., None]
    z = perpendicular(u) * np.asarray(depth)[..., None]
    return sh.polygons(center[..., None, :] + p[:, 0, None] * x[..., None, :] +
                       p[:, 1, None] * z[..., None, :])


def roads(extra=None):
    segments = list(streets())
    geometry = np.vstack([np.stack((p[1:, :2], p[:-1, :2]), axis=1)
                          for _, _, p in segments])
    widths = np.concatenate([np.full(len(p)-1, width*.5) for _, width, p in segments])
    kinds = np.concatenate([np.full(len(p)-1, kind) for kind, _, p in segments])
    steps = original_steps()
    if extra is not None:
        steps = np.concatenate([steps, extra])
    return (np.concatenate([geometry, steps['xy']/3.]),
            np.concatenate([widths, steps['width']*.05]),
            np.concatenate([kinds, steps['kind']]))


def collision(tree, tested, width, margin=0., extra=None):
    if extra is None:
        a, _ = tree.query(tested, predicate='dwithin', distance=width+margin)
        return a
    i, j = tree.query(tested, predicate='dwithin', distance=width+margin+extra.max())
    gap = sh.distance(tested[i], tree.geometries[j])
    clearance = width[i]+margin+extra[j]
    return i[gap < clearance]


class Conditions:
    def __init__(self):
        self.w = World()
        self.active = selected(self.w)
        self.side = decode('entrances', np.uint8)
        self.set_routes()
        public = reserve()
        self.keep = sh.STRtree(np.concatenate([public.geometries,
            np.array([sh.box(*k) for k in PATHS]),
            sh.buffer(points(LANDING), 3.78)]))
        self.post, self.post_radius = public_items()
        tree = decode('trees', FORMAT)
        self.extra = np.column_stack([tree['s'], tree['z']])/3.
        self.canopy = CROWD[tree['tree']]*tree['scale']/159.
        self.grove = sh.STRtree(points(self.extra))
        self.stands = stems()
        self.walk = original_steps()
        self.starts = self.walk['xy'][:, 0]/3.
        self.cluster = sizes(self.w.centers)
        self.turn = self.w.homes['yaw'].astype(float)*(-np.pi/256.)

    def set_routes(self, extra=None):
        self.routes, self.half, self.kinds = roads(extra)
        self.segments = sh.STRtree(sh.linestrings(self.routes))

    def viable(self, items, r, front=.4, road=.35, tree=.6, crown=.24):
        """Filter all proposed structures in a single occupancy domain."""
        r = np.broadcast_to(np.asarray(r), items.shape)
        good = np.ones(len(items), bool)
        for t, margin, extra in (
            (self.w.tree, front, None), (self.keep, .37, None),
            (self.stands, tree, None),
            (self.post, .416, self.post_radius),
            (self.grove, tree, crown*self.canopy)
        ):
            ids = np.flatnonzero(good)
            hit = collision(t, items[ids], r[ids], margin, extra)
            good[ids[hit]] = False
        if road is not None:
            ids = np.flatnonzero(good)
            hit = collision(self.segments, items[ids], r[ids], road, self.half)
            good[ids[hit]] = False
        return good


def read_plots(file):
    with Path(file).open('rb') as f:
        assert f.read(4) == b'AWP1'
        counts = np.fromfile(f, '<u4', 3)
        sections = [np.fromfile(f, dtype, int(n)) for n, dtype in zip(counts, (EDGE, PAD, CIVIC))]
        assert f.read(1) == b''
        return sections


def write_plots(file, edges, pads, civic):
    assert edges.dtype == EDGE and pads.dtype == PAD and civic.dtype == CIVIC
    with Path(file).open('wb') as f:
        f.write(b'AWP1')
        f.write(np.asarray([len(edges), len(pads), len(civic)], '<u4').tobytes())
        for data in (edges, pads, civic):
            f.write(data.tobytes())


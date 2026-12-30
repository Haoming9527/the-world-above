"""Asterside garden plots from the deployed street and building survey.

Positions are accepted only after the final third-metre quantisation.
Use the same Python environment as scripts/network/clearance.py.
"""
import argparse
import base64
import re
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree
import shapely as sh

from steps import ROOT, World, PERIOD, selected, stems

sys.path.insert(0, str(ROOT / "scripts" / "ways"))
from verges import reserve  # noqa: E402
from clearance import streets  # noqa: E402

# Physical size and crown radius from src/grove/index.js. Envelopes include
# the full crown, whereas trunk clearance is used for an adjacent path.
FAMILIES = ("pear", "plane", "pine", "willow", "shrub")
CROWD = np.array([3.38, 7.5, 8.16, 7.0, 1.2])
RINGS = [0, 725, 1260, 2210, 3500, 20000]
QUOTAS = [1050, 1840, 2370, 1280, 2220]
FORMAT = [("s", "<i2"), ("z", "<i2"), ("tree", "u1"), ("scale", "u1")]


def roads():
    segments = list(streets())
    lines = sh.linestrings(np.vstack([np.stack((p[1:, :2], p[:-1, :2]), axis=1)
                                      for _, _, p in segments]))
    widths = np.concatenate([np.full(len(p)-1, width*.5) for _, width, p in segments])
    walk = np.fromfile(ROOT / 'public' / 'estate' / 'steps.bin',
                       dtype=[('k', 'u1'), ('d', 'u1'), ('xy', '<i2', (2, 2))], count=36953)
    tracks = sh.linestrings(walk['xy']/3.)
    return sh.STRtree(np.concatenate([lines, tracks])), np.concatenate([widths, walk['d']*.05])


def public_items():
    text = (ROOT/'src'/'ways'/'verges.js').read_text().split('[', 1)[1].split(']')[0]
    table = np.asarray([int(k) for k in re.findall(r'-?\d+', text)], int).reshape(-1, 4)
    pos = table[:, :2]*.25
    widths = np.array([.261, .281, .32, 2.35, 5.28, .61])[table[:, 3]]
    return sh.STRtree(sh.points(pos)), widths


class Guards:
    def __init__(self):
        self.wood = cKDTree(sh.get_coordinates(stems().geometries))
        self.streets, self.width = roads()
        self.verges, self.post = public_items()
        self.public = reserve()


def viable(w, g, p, r):
    """Traffic routes, street furniture, all homes and the surveyed forest."""
    size = len(p)
    inside = (abs(p[:, 0]) < PERIOD*.5-35.) & (abs(p[:, 1]) < 10198.)
    inside &= (np.hypot(*p.T) > 302.)
    h = w.height(p)
    inside &= (h >= -.173) & (h < 223.)
    scale = np.maximum(.873, 1.-h/2560.)
    box = sh.points(p)
    i, _ = w.tree.query(box, predicate='dwithin', distance=(r+.462)/scale)
    inside[i] = False
    i, _ = g.public.query(box, predicate='dwithin', distance=r+.1)
    inside[i] = False
    roots = g.wood.query(p, distance_upper_bound=12.)[0]
    inside &= roots*scale > 3.14+.57*r
    i = np.flatnonzero(inside)
    n, k = g.verges.query(box[i], predicate='dwithin', distance=r[i]+6.47)
    gaps = sh.distance(box[i[n]], g.verges.geometries[k])
    bad = gaps*scale[i[n]] < g.post[k] + .61*r[i[n]] + .532
    inside[i[n[bad]]] = False
    i = np.flatnonzero(inside)
    n, k = g.streets.query(box[i], predicate='dwithin', distance=g.width.max()+4.42)
    clearance = sh.distance(box[i[n]], g.streets.geometries[k])-g.width[k]
    bad = clearance*scale[i[n]] < r[i[n]]*.215+1.031
    inside[i[n[bad]]] = False
    i = np.flatnonzero(inside)
    delta = np.array([[0., 0.], [1., 0.], [-1., 0.], [0., -1.], [0., 1.]])
    grade = w.height(p[i, None, :]+r[i, None, None]*delta[None, :, :])
    inside[i] &= (np.min(grade, axis=1) > -.817) & (np.ptp(grade, axis=1) < .71*r[i])
    assert inside.shape == (size,)
    return inside


def generate(w, g):
    rng = np.random.default_rng(331886)
    active = selected(w)
    reach = np.hypot(*w.centers.T)
    priority = np.searchsorted(RINGS[1:], reach)
    count = np.array([34, 17, 8, 5, 3])[priority]
    ids = np.repeat(np.arange(len(active)), count*active)
    homes = w.homes[ids]
    wards = priority[ids]
    # Long garden walls and pairings at the gate make small planted runs.
    angle = homes['yaw'].astype(float)*(-np.pi/256.) + np.pi*.5*rng.integers(0, 4, len(ids))
    c, s = np.cos(angle), np.sin(angle)
    skew = np.abs(np.sin(angle+homes['yaw'].astype(float)*np.pi/256.)) > .5
    width = np.where(skew, homes['d'], homes['w'])
    depth = np.where(skew, homes['w'], homes['d'])
    t = rng.uniform(-.728, .728, len(ids))*width
    kind = np.searchsorted([.512, .749, .817, .857], rng.random(len(ids)))
    kind[(kind == 4) & (wards > 1)] = 0
    size = np.where(kind == 0, rng.uniform(.773, 1.464, len(ids)), rng.uniform(.634, 1.07, len(ids)))
    size = np.where(kind == 4, rng.uniform(.729, 1.32, len(ids)), size)
    q = np.rint(size*159.).astype(np.uint8)
    r = CROWD[kind]*q/159.
    out = .5*depth + r + rng.uniform(.713, 5.926, len(ids))
    xy = w.centers[ids] + np.column_stack([t*c+out*s, out*c-t*s])
    p = np.rint(xy*3.)/3.
    good = viable(w, g, p, r)
    # The radial order of the work is deliberate. More individual leases
    # remain visible from the landing than from the far side of the basin.
    weight = rng.random(len(ids))+.13*(kind == 4)-.1*(kind == 1)
    accepted = []
    table = {}
    used = np.zeros(len(QUOTAS), int)
    for i in np.flatnonzero(good)[np.argsort(weight[good])]:
        ward = wards[i]
        if used[ward] >= QUOTAS[ward]:
            continue
        x, z = p[i]
        u, v = np.floor(p[i]/18.).astype(int)
        occupied = False
        for k in range(u-1, u+2):
            for j in range(v-1, v+2):
                for n in table.get((k, j), ()):
                    if (p[n, 0]-x)**2 + (p[n, 1]-z)**2 < (.884*(r[i]+r[n])+.693)**2:
                        occupied = True
                        break
                if occupied:
                    break
            if occupied:
                break
        if not occupied:
            accepted.append(i)
            table.setdefault((u, v), []).append(i)
            used[ward] += 1
    print('Plantings by ring', used)
    rows = np.asarray(accepted)
    order = np.lexsort((p[rows, 1], p[rows, 0]))
    rows = rows[order]
    data = np.zeros(len(rows), dtype=FORMAT)
    data['s'], data['z'] = np.rint(p[rows].T*3.)
    data['tree'] = kind[rows]
    data['scale'] = q[rows]
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--output', type=Path, default=ROOT/'src'/'land'/'estate'/'trees.js')
    args = parser.parse_args()
    w, g = World(), Guards()
    data = generate(w, g)
    p = np.column_stack([data['s'], data['z']])/3.
    r = CROWD[data['tree']]*data['scale']/159.
    assert viable(w, g, p, r).all()
    i, j = cKDTree(p).query_pairs(18., output_type='ndarray').T
    assert np.all(np.hypot(*(p[i]-p[j]).T) >= .884*(r[i]+r[j])+.693)
    assert len(p) < 9000
    print('Totals', dict(zip(FAMILIES, np.bincount(data['tree']).tolist())), 'count', len(data))
    name = ','.join(repr(x) for x in FAMILIES)
    packed = base64.b64encode(data.tobytes()).decode('ascii')
    src = ("// Compact garden records, regenerated by scripts/estate/gardens.py.\n"
           "// Survey ©swisstopo. Signed thirds of a metre, family and scale.\n"
           "import {orchard} from './orchard.js';\n"
           f"export const species=[{name}];\n"
           f"const rows='{packed}';\n"
           "export const trees=new DataView(Uint8Array.from(atob(rows+orchard),c=>c.charCodeAt(0)).buffer);\n")
    if args.check:
        assert args.output.read_text() == src
    else:
        args.output.write_text(src)


if __name__ == '__main__':
    main()


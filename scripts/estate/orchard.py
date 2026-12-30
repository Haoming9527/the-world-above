"""Survey paired fruit trees and shelter belts beyond the river gardens.

Run after gardens.py and plots.py. Uses packaged geography, forest, lanes,
inspection walks, bearings, building leases and the occupied estate plots.
"""
import argparse
import base64
import subprocess
from pathlib import Path

import numpy as np
import shapely as sh
from PIL import Image
from scipy.spatial import cKDTree

from layout import (ROOT, FORMAT, STEP, ASSET, APPROACHES, EDGE_DEPTH, Conditions, CROWD,
                    read_plots, collision, perpendicular, directions, rounded, points, sizes)
from gardens import FAMILIES, PERIOD
from gardens_access import paving_shapes, amenity_shapes


class Clearances:
    def __init__(self):
        site = self.site = Conditions()
        site.set_routes(np.fromfile(ASSET/'steps.bin', dtype=STEP)[APPROACHES:])
        edges, pads, civic = read_plots(ASSET/'plots.bin')
        self.parcels = sh.STRtree(np.concatenate([paving_shapes(pads), amenity_shapes(civic)]))
        self.walls = sh.STRtree(sh.linestrings(edges['xy']/3.))
        self.half = EDGE_DEPTH[edges['kind']]*.5
        self.crops = np.asarray(Image.open(ROOT/'public/geography/land.webp').getchannel('A'))
        script = Path(__file__).with_name('orchard-reserve.mjs')
        taken = np.frombuffer(subprocess.check_output(['node', script]), dtype=np.float32).reshape(-1, 3)
        self.reserve = sh.STRtree(points(taken[:, :2]))
        self.radius = taken[:, 2]

    def allowed(self, p, r):
        g = self.site
        h = g.w.height(p)
        scale = np.minimum(1., 1.-h/2560.)
        use = (sizes(p)>812.) & (abs(p[:, 0])<PERIOD*.5-42.) & (abs(p[:, 1])<10193.)
        use &= (h>-.15) & (h<211.)
        # Check the final quantized positions, including the rotation
        # envelope of neighbouring crowns on the contracted radius.
        grid = np.floor((p/[PERIOD, 20480.]+.5)*2048).astype(int).clip(0, 2047)
        use &= self.crops[grid[:, 1], grid[:, 0]] == 255
        q = points(p)
        for obstacle, limit, extra in [
            (g.w.tree, (r+.67)/scale, None), (g.keep, (r+.36)/scale, None),
            (g.segments, (.25*r+1.2)/scale, g.half), (g.post, (.71*r+.7)/scale, g.post_radius),
            (self.walls, (.18*r+.64)/scale, self.half), (self.parcels, (.64*r+.79)/scale, None),
            (g.grove, (r+.3)/scale, g.canopy*1.11), (self.reserve, (r+.35)/scale, self.radius*1.11)
        ]:
            i = np.flatnonzero(use)
            hit = collision(obstacle, q[i], limit[i], extra=extra)
            use[i[hit]] = False
        i = np.flatnonzero(use)
        around = p[i, None, :]+r[i, None, None]*np.array([[1., 0.], [-1., 0.], [0., -1.], [0., 1.]])
        grade = g.w.height(around)
        use[i] &= (grade.min(axis=1)>-.23) & (np.ptp(grade, axis=1)<.64*r[i])
        return use


def orchard(land):
    g = land.site
    rng = np.random.default_rng(187589)
    homes = g.w.homes
    # Service from the market valley is strongest in the lower villages.
    # Keep some rows on higher hill farms around the full circumference.
    priority = .038 + np.exp(-(g.cluster/3250.)**2.83)
    use = g.active & (g.cluster>823.) & (homes['kind']!=2) & (homes['w']<40)
    use &= rng.random(len(use)) < .26+.74*priority
    site = np.flatnonzero(use)
    # A back orchard or side run, following the actual party-wall axis.
    ids = np.repeat(site, 2)
    n = len(ids)
    side = ((g.side[ids]&3) + np.where(np.arange(n)%2 == 0, 2, rng.choice([1, 3], n)))%4
    x = directions(g.turn[ids]+side*np.pi*.5)
    y = perpendicular(x)
    d = np.where(side%2, homes['w'][ids], homes['d'][ids])*.5
    kind = rng.choice([0, 1, 2], n, p=[.556, .305, .139])
    scale = np.where(kind == 0, rng.uniform(.824, 1.425, n), rng.uniform(.718, 1.036, n))
    crown = CROWD[kind]*scale
    shift = crown/2*rng.uniform(-1., 1., n)
    first = g.w.centers[ids]+y*(d+crown+rng.uniform(1.12, 6.51, n))[:, None]+x*shift[:, None]
    # Offset each stem a little from the cord. The cultivar and age class
    # stay with the run. The changing height, rotation and leaf tone do not.
    spread = 2.31*crown+1.53
    k = np.repeat(np.arange(n), 5)
    offset = np.tile(np.arange(-2, 3), n)*spread[k]
    p = rounded(first[k]+x[k]*offset[:, None]+rng.uniform(-.45, .45, (len(k), 2)))
    size = np.rint(scale[k]*rng.uniform(.924, 1.061, len(k))*159).astype(np.uint8)
    r = CROWD[kind[k]]*size/159.
    ok = land.allowed(p, r)
    pair = ok.reshape(-1, 5)
    score = np.sum(pair[:, 1:] & pair[:, :-1], axis=1)
    weight = (score+.52)*priority[ids]/rng.exponential(size=n)
    selected = []
    buckets = {}
    for j in np.argsort(-weight, kind='stable'):
        if not score[j]:
            continue
        free = np.zeros(5, bool)
        for i in np.flatnonzero(pair[j])+j*5:
            a, b = np.floor(p[i]/20.).astype(int)
            free[i%5] = all(np.sum((p[i]-p[m])**2) > (1.11*(r[i]+r[m])+.19)**2
                            for s in range(a-1, a+2) for z in range(b-1, b+2)
                            for m in buckets.get((s, z), ()))
        # Leave a failed or occupied station open. Never continue on the
        # other side of a road or courtyard as an isolated single tree.
        group = np.flatnonzero(free & np.convolve(free, [1, 0, 1], 'same').astype(bool))+j*5
        if len(group) < 2:
            continue
        for i in group:
            buckets.setdefault(tuple(np.floor(p[i]/20.).astype(int)), []).append(i)
        selected.extend(group)
        if len(selected) >= 6800:
            break
    chosen = np.array(selected)
    result = np.zeros(len(chosen), dtype=FORMAT)
    result['s'], result['z'] = np.rint(3.*p[chosen].T)
    result['tree'], result['scale'] = kind[k[chosen]], size[chosen]
    print('Planted groups', len(np.unique(k[chosen])), 'trees', len(chosen))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--output', type=Path, default=ROOT/'src/land/estate/orchard.js')
    opt = parser.parse_args()
    plan = Clearances()
    rows = orchard(plan)
    p = np.column_stack([rows['s'], rows['z']])/3.
    r = CROWD[rows['tree']]*rows['scale']/159.
    assert plan.allowed(p, r).all()
    a, b = cKDTree(p).query_pairs(21., output_type='ndarray').T
    assert np.all(sizes(p[a]-p[b]) > (r[a]+r[b])*1.10)
    print('By family', dict(zip(FAMILIES, np.bincount(rows['tree']).tolist())))
    print('Across the hills', np.histogram(sizes(p), [800, 1500, 2100, 3000, 4500, 20000])[0])
    payload = base64.b64encode(rows.tobytes()).decode('ascii')
    text = ('// Hillside plantings from scripts/estate/orchard.py. Survey ©swisstopo.\n'
            f"export const orchard='{payload}';\n")
    if opt.check:
        assert opt.output.read_text() == text
    else:
        opt.output.write_text(text)


if __name__ == '__main__':
    main()

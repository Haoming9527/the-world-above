"""Grow two riverside willows and coarse branch levels for two weeping forms.

Run with the dependencies of scripts/grove and the released sprigs.webp.
The single additional TGR2 does not change any original geometry or images.
"""
from __future__ import annotations

import argparse
import json
from math import pi, sin, tau
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
GROVE = ROOT / 'scripts/grove'
sys.path.insert(0, str(GROVE))
from geometry import UP, along, direction, unit
from trees import Tree, shape_light
from trained import Trained, STOCK
from streamers import Streamers


# The few old polls were cut back above the path and now carry a fan of
# new wood. On the deep ground behind, a silver willow lost its low bank
# lateral but retains three long leaders competing for the light.
# Each tuple is bearing, radial reach, height, lateral and vertical spread,
# density at the tips and the fraction of trailing shoots. See habits.py.
STOCK['willow', 2] = (.376, 8, 2.91, [
    ( 23, .713, .522, .251, .107, .96, .54),
    (125, .415, .681, .289, .134, .91, .09),
    (196, .707, .759, .233, .158, .88, .29),
    (325, .513, .823, .266, .108, .97, .08),
    (173, .229, .844, .198, .119, .83, .09)])
STOCK['willow', 3] = (.478, 7, 3.38, [
    (204, .737, .627, .211, .138, .80, .13),
    (323, .621, .658, .306, .143, .92, .12),
    ( 59, .518, .714, .224, .136, .95, .15),
    (147, .331, .891, .266, .083, .79, .03)])


class RiverWillow(Trained):
    """Thin and supple terminal wood with leaves on silvery curved shoots."""
    def arm(self, start, end, r, width, depth):
        # Leave the lower trunk open underneath the poll. Small branches
        # in the middle of the forks are spring shoots from dormant eyes.
        near, mid = Tree.arm(self, start, end, r, width, depth)
        if depth == 0 or (depth == 1 and self.stock == 3):
            self.flush(near, mid, r, depth)
        if depth == 0:
            self.low.stem(mid, np.linspace(1.19*r, width, len(mid)), self.bark, 4)
        if depth != 1:
            return near, mid
        self.low.stem(mid[[0, -1]], [r*1.19, width], self.bark, 3)
        foot = mid[-1]
        # The last mesh retains each exposed cluster and its actual branch
        # attachment. The terminal clusters borrow baked sun/sky transfer
        # from the full shape rather than shading a flat facing surface.
        for i, p in enumerate(next(self.lobes)):
            d = unit(p-foot)
            lift = .49 if self.stock == 2 else .86
            tip = p+unit(.84*d+lift*UP)*self.vigour
            side = direction(2.4*i+foot[2])+UP*.34*sin(.87*i+foot[0])
            n = unit(.42*UP+.87*d)
            across = unit(np.cross(tip-foot, side))
            extent = self.vigour*(2.22 if self.stock == 2 else 1.95)
            self.low.leaflet('willowCap', foot, tip, side, extent, n,
                             shade=.88+.13*d[1], shade_tip=.21, rows=2, cols=2,
                             flutter=.28, flip=i%2 == 1, fold=0.)
            shape_light(self.low.positions[-1], self.center, .56)
            if i != 2:
                tangent = tip-foot
                plume = tip+tangent*.18+across*.19
                self.low.leaflet('willowCap', foot, plume, across, extent*.92,
                                 n+across*.22, shade=.84, shade_tip=.29,
                                 rows=2, cols=2, flutter=.33, flip=i%2 == 0, fold=0.)
                shape_light(self.low.positions[-1], self.center, .51)
            # A fan of upright leaders presents a sparse section from
            # above. Keep one of the real near-horizontal return sprays
            # on each lobe so the vertical shadow still has its width.
            if i==2 or (self.stock==3 and i==5):
                out=unit(np.array([d[0],.06,d[2]]))
                fan=unit(np.cross(UP,out))
                origin=foot+(tip-foot)*.49
                reach=out*self.vigour*1.49
                self.low.leaflet('willowCap',origin,origin+reach,fan,extent*.91,UP+d*.19,
                                 rows=2,cols=2,shade=.92,shade_tip=.13,
                                 flutter=.28,flip=i==2,fold=0.)
        return near, mid

    def tips(self, twig, midroot, dest, centroid, center):
        q = self.rand
        polar = q(0., tau)
        tangent = unit(twig[-1]-twig[-2])
        radial = unit(dest-centroid)
        for i in range(self.sprays):
            a = polar + 2.399*i
            d = direction(a)
            cross = direction(a+pi*.5)
            # The current shoots of the poll rise out of the pruning
            # heads, older sprays turn outward and downward under weight.
            lift = q(.04,.94) if self.stock == 3 else q(-.36,.72)
            aim = unit(d*.67+UP*lift+tangent*.46+radial*.34)
            base = along(twig, q(.12,1.)) if i else dest
            tip = base + aim*q(.77,1.46)*self.vigour
            side = cross+UP*q(-.86,.93)
            n = unit(.62*UP + d*q(.43,.87) + radial*.58 + side*q(-.44,.44))
            span = self.vigour*q(.74,1.29)
            self.near.leaflet('willowCap', base, tip, side, span, n, bow=.132,
                              shade=q(.79,1.21), shade_tip=.16, flutter=.41,
                              flip=i%2 == 1, rows=3, cols=3, tilt=q(-.18,.21))
            shape_light(self.near.positions[-1], centroid, .32)
            if i < 4:
                self.mid.leaflet('willowCap', midroot, tip+aim*.094, side, span*1.51,
                                 n, rows=2, cols=2, fold=0., shade=.93, shade_tip=.16,
                                 flutter=.32, flip=i%2 == 0)
                shape_light(self.mid.positions[-1], centroid, .48)
            if q(0.,1.) < self.hanging and i < 4:
                skirt = tip+d*.29-UP*q(.44,1.73)
                self.near.leaflet('willow'+str(i%2), tip, skirt, side, .38, n,
                                  bow=.07, shade=.94, flutter=.78, flutter_start=.41)
                if i < 3:
                    self.mid.leaflet('willowM', tip+aim*.094, skirt, side, .51, n,
                                     shade=.9, rows=2, cols=2, flutter=.74,
                                     flutter_start=.32)


def produce(cache, out):
    cache.mkdir(exist_ok=True, parents=True)
    out.parent.mkdir(exist_ok=True, parents=True)
    frame = cv2.imread(str(ROOT/'public/grove/sprigs.webp'), cv2.IMREAD_UNCHANGED)
    assert frame.shape == (2048, 2048, 4)
    frame[:, :, 3].tofile(cache/'sprigs.mask')
    plans = [RiverWillow('willow', k).export(cache) for k in (2, 3)]
    plans.extend(Streamers(k).export(cache) for k in (0, 1))
    (cache/'plants.json').write_text(json.dumps(plans, indent=2)+'\n')
    subprocess.run(['node', str(GROVE/'pack.mjs'), str(cache), str(cache)], check=True)
    out.write_bytes((cache/'grove.bin').read_bytes())


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache', type=Path)
    parser.add_argument('--out', type=Path, default=ROOT/'public/forest/forks.bin')
    args = parser.parse_args()
    with TemporaryDirectory() as scratch:
        produce(args.cache or Path(scratch), args.out)

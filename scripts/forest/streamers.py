"""Coarse hanging shoots attached to the survey's two open-grown willows.

Inherit both close meshes from the grove. Reading their generated attachment
points here keeps wind, spread, and the folding habits at every scale.
"""
import numpy as np

from geometry import Shape, UP, unit
from trees import Tree, shape_light


class Streamers(Tree):
    def __init__(self, variant):
        self.low = Shape(2)
        super().__init__('willow', variant)

    def trunk(self):
        near, mid = super().trunk()
        radii = self.foot*np.array([1.51, 1.39, 1.25, 1.04, 1.03, .99, 1.19, 1.07, .70])
        self.low.stem(mid, radii, self.bark, 5, base=True, seed=.882)
        return near, mid

    def arm(self, start, end, r, width, depth):
        near, mid = super().arm(start, end, r, width, depth)
        if depth == 0:
            self.low.stem(mid, np.linspace(1.19*r, width, len(mid)), self.bark, 4)
        elif depth == 1:
            self.low.stem(mid[[0, -1]], [r*1.19, width], self.bark, 3)
            self.origin = mid[-1]
        return near, mid

    def lashes(self, twig, midroot, dest, outward, central):
        first = len(self.mid.positions)
        super().lashes(twig, midroot, dest, outward, central)
        a, cap, b, second, c = self.mid.positions[first:]
        assert [len(x) for x in (a, cap, b, second, c)] == [4, 6, 4, 6, 4]
        # Each original spray runs horizontally towards a bright elbow,
        # then bends down into three trailing clusters. Keep the actual
        # longest skirt and the second plane of leaves behind it.
        top = .5*(cap[-2:,:3].mean(axis=0) + second[-2:,:3].mean(axis=0))
        tangent = unit(top - self.origin)
        tip = top + .34*unit(tangent + .08*UP)
        fan = unit(np.cross(UP,tangent)) + .26*unit(cap[1, :3]-cap[0, :3])
        self.low.leaflet('willowCap', self.origin, tip, fan, self.vigour*2.65,
                         outward+.2*UP, rows=2, cols=2, shade=.94, shade_tip=.16,
                         flutter=.23, fold=0.)
        shape_light(self.low.positions[-1], midroot, .35)
        curtains = sorted([a, b, c], key=lambda x:x[-2:, 1].mean())
        for i, blade in enumerate(curtains[:2]):
            skirt = blade[-2:, :3].mean(axis=0)
            if i and top[1]-skirt[1]<1.65:
                continue
            side = unit(blade[1, :3]-blade[0, :3])
            self.low.leaflet('willowM', tip, skirt, side, self.vigour*(1.34-.21*i),
                             blade[:, 3:6].mean(axis=0), rows=2, cols=2,
                             shade=float(blade[0, 9]), flip=bool(i), fold=0.,
                             flutter_start=.23, flutter=.61)

    def export(self, cache):
        return {**super().export(cache), 'trained':True, 'coarseOnly':True}

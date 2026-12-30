"""Survey connected surface extensions for two of Aster's built-up wards.

The primary lane, garden path, hedge and entrance surveys remain immutable.
Intersect horizontal courses with the full reservations before packing.
Uses scripts/network/requirements.txt and the project's Node dependencies.
"""

import argparse
import base64
from collections import Counter
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import shapely as sh

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from layout import (ASSET, APPROACHES, STEP, ROOT, World, sizes, points, public_items,
                    reserve, roads, read_plots, EDGE_DEPTH, CIVIL_DIMS, squares, stems)

# Plan grid at 16 m per chamber. Include a guard beyond the widest filter.
X0, Z0, X1, Z1 = -1280, -1696, 1216, -320
TABLE = ROOT/'src/land/estate/frontages/runs.js'
FILE = np.dtype([('x', '<i2'), ('z', '<i2'), ('yaw', '<i2'),
                 ('a', '<u2'), ('b', '<u2'), ('coat', 'u1'), ('age', 'u1')])
STONE, BRICK, POUR, TAR, FINES, LIME = range(6)
DRIVE, STOOP, VERGE, INVERT = 8, 16, 32, 64


def district(x, z):
    east = ((x-548)/535)**2+((z+778)/466)**2
    west = ((x+630)/583)**2+((z+1045)/598)**2
    return min(east, west) < 1 and z < -358


def normal(u):
    return np.array([-u[1], u[0]])


def unit(u):
    return u/np.hypot(*u)


def row(p, u, w, d, coat, seed):
    # Pack in the unrolled chart. The texture builder expands both cosines
    # once, never reconstructing an angle at the street or footfall sample.
    yaw = int(round(np.arctan2(-u[1], u[0])*32768/np.pi))
    return (round(p[0]*16), round(p[1]*16), (yaw+32768) % 65536-32768,
            round(w*64), round(d*64), coat, int(seed*256) % 256)


def outline(table):
    p = np.column_stack([table['x'], table['z']])/16
    return squares(p, table['yaw']*(np.pi/32768), table['a']/64, table['b']/64)


def filtered(x, z):
    return (x > X0-90) & (x < X1+90) & (z > Z0-90) & (z < Z1+90)


def relief(w):
    # A broad forecourt cannot run up a cut. Leave slopes steeper than
    # 15 percent measured across four metres in the old turf. Use the true
    # elevation field, including the transition between the two scales.
    x = np.arange(X0, X1+2, 2)
    z = np.arange(Z0, Z1+2, 2)
    p = np.stack(np.meshgrid(x, z), -1)
    h = w.height(p)
    steep = (np.hypot(*np.gradient(h, 2)) > .15) | (h < 1.28)
    j, i = np.nonzero(steep)
    return sh.box(x[i]-1.3, z[j]-1.3, x[i]+1.3, z[j]+1.3)


def public_ground():
    # Public equipment includes a ring of seed heads at each avenue tree.
    # Geometric reservations cover plants rejected at load time as well.
    avenue, radius = public_items()
    p = sh.get_coordinates(avenue.geometries)
    use = filtered(*p.T)
    rings = np.where(radius > .55, np.maximum(1.65, radius), .56)
    forest = stems().geometries
    woods = forest[filtered(*sh.get_coordinates(forest).T)]
    return np.concatenate([sh.buffer(avenue.geometries[use], rings[use]+.10),
                           sh.buffer(woods, 1.81)])


def boundaries():
    edges, pads, civic = read_plots(ASSET/'plots.bin')
    use = filtered(*(edges['xy'][:, 0]/3).T)
    kind = edges['kind'][use]
    depth = np.where(np.isin(kind, [2, 3, 7]), 1., .531)
    fences = sh.buffer(sh.linestrings(edges['xy'][use]/3.), .5*EDGE_DEPTH[kind]+depth)
    pads = pads[filtered(*(pads['xy']/3).T)]
    # Link to the hard perimeters of ground-floor furniture. Leave the
    # wider gravel and soil margins around every raised planting bed.
    planted = pads['kind'] == 3
    courts = squares(pads['xy']/3, pads['yaw']*(np.pi/32768),
                     .1*pads['width']+np.where(planted, 1.44, .19),
                     .1*pads['depth']+np.where(planted, 1.93, .39))
    civic = civic[filtered(*(civic['xy']/3).T)]
    w, d = CIVIL_DIMS[civic['kind'], :2].T
    fittings = squares(civic['xy']/3, civic['yaw']*(np.pi/32768), w+.36, d+.49)
    return np.concatenate([fences, courts, fittings])


def unique_gaps(segments, length):
    """Complement a union of intervals, leaving room for packing error."""
    start = 0.
    for low, high in sorted(segments):
        if low > start:
            yield start, low
        start = max(start, high)
    if start < length:
        yield start, length


class Ward:
    def __init__(self):
        package = json.loads(subprocess.check_output(['node', HERE/'plots.mjs']))
        beds = np.asarray(package['beds'])
        self.homes = package['homes']
        self.w = w = World()
        extra = np.fromfile(ASSET/'steps.bin', dtype=STEP)[APPROACHES:]
        paths, widths, kind = roads(extra)
        use = filtered(*paths.mean(axis=1).T)
        self.ids = np.flatnonzero(use)
        self.ends, self.span, self.kind = paths[use], widths[use], kind[use]
        self.lines = sh.linestrings(self.ends)
        self.public = sh.STRtree(self.lines[self.kind < 5])
        self.drives = sh.STRtree(points(self.ends[self.kind >= 5, 0]))
        self.access = np.flatnonzero(self.kind >= 5)
        # The survey's 5.6 m and wider streets have raised kerbs 0.737 m
        # or more inside the road edge. Keep the new surfacing within the
        # outermost 0.18 m of those sidewalks, including at corner returns.
        raised = (self.kind == 1) & (self.span >= 2.8)
        old = sh.buffer(self.lines[raised], self.span[raised]-.180, quad_segs=16)
        # Keep all existing gate clearances. Set the edge of the district
        # back from the Strand and the express works even at the widest LOD.
        limit = sh.box(X0+6, Z0+6, X1-6, Z1-6)
        self.inside = limit.difference(sh.box(-294, -550, 438, 0))
        self.guard = {
            'district': [sh.box(X0-120, Z0-120, X1+120, Z1+120).difference(self.inside)],
            'terrain': relief(w), 'transport': reserve().geometries,
            'trees': public_ground(), 'gardens': sh.buffer(points(beds[:, :2]), beds[:, 2]+.12),
            'plots': boundaries(), 'kerbs': old
        }
        # Foundation returns can overlap their own drained apron. The owner
        # exemption below applies only to that one oriented face.
        self.protected = sh.STRtree(np.concatenate([sh.buffer(w.blocks, .29), *self.guard.values()]))
        self.output = []
        self.owners = []

    def course(self, p, u, length, near, far, coat, seed, *, owner=-1, minimum=2.7):
        """Fit each extension to the space between trees and other reservations.

        U follows a façade, the lane or the road. Intersect all the polygonal
        reservations with a strip of that depth and use the complement of
        their projections. A return can only grow out of its own reference
        line; this prevents disconnected pieces behind an obstacle.
        """
        v = normal(u)
        pose = np.stack([u, v])
        bounds = np.array([[0., near], [0., far], [length, near], [length, far]]) @ pose + p
        keys = self.protected.query(sh.box(*bounds.min(0), *bounds.max(0)))
        shapes = self.protected.geometries[keys[keys != owner]]
        frame = sh.transform(shapes, lambda xy: (xy-p) @ pose.T)
        reserved = []
        drive = bool(coat & DRIVE)
        for ratio in (1., .681, .446, .275, .167, .11):
            if ratio < 1 and (far-near)*ratio < (1.67 if drive else 1.12):
                break
            lo, hi = (near*ratio, far*ratio) if drive else (near, near+(far-near)*ratio)
            clipped = sh.clip_by_rect(frame, -.09, lo-.082, length+.09, hi+.082)
            extents = sh.bounds(sh.get_parts(clipped[~sh.is_empty(clipped)]))
            blocked = [(a-.084, b+.084) for a, _, b, _ in extents]
            gaps = list(unique_gaps(blocked+reserved, length))
            for start, stop in gaps:
                distance = stop-start
                if distance < minimum:
                    continue
                centre = p+u*(start+stop)*.5+v*(lo+hi)*.5
                self.output.append(row(centre, u, distance, hi-lo, coat, seed))
                self.owners.append(owner)
                # Adjacent steps overlap even after the 1/16 m packing.
                # Every step is independently clipped against every guard.
                reserved.append((start+.11, stop-.11))
            if sum(b-a for a, b in reserved) >= length-.48:
                break

    def house(self, a):
        p = np.array([a['x'], a['z']])
        if not district(*p):
            return
        seed = a['seed']
        tower = a['higher']
        factory = a['use'] == 3 or a['kind'] == 2 and a['floors'] <= 3
        block = tower or factory or a['floors'] >= 5
        apron = 2.307 if a['floors'] > 4 or a['w'] > 32 else .514 if a['kind'] == 3 else .73+seed*.477
        for side in range(4):
            door = side == a['door']
            w, d = a['sw'], a['sd']
            if side % 2:
                w, d = d, w
            angle = a['yaw']+side*np.pi*.5
            face = np.array([np.sin(angle), np.cos(angle)])
            edge = p+face*(d*.5+.154)/np.array([1.-a['level']/2560., 1.])
            target = sh.Point(edge+face*3.)
            road = self.public.geometries[self.public.nearest(target)]
            approach = np.array(road.interpolate(road.project(target)).coords)[0]-edge
            faces = np.dot(approach, face) > .43*sizes(approach)
            near = faces and sizes(approach) < (23. if block else 11.3)
            frontage = door or tower or near or factory and w > 22
            # A wide block can carry a maintenance return around its short
            # side, still accessible from the original perimeter apron.
            if not frontage and not (block and w > 18. and a['path']):
                continue
            full = min(.53*w+1.62, .5*w+apron*.75)
            left, right = full, full
            if tower:
                coat = LIME if door or near else STONE
                depth = min(15., 6.35+w*.122+seed*1.54)
            elif factory:
                coat = POUR if door or seed < .58 else TAR
                depth = min(16., 4.12+w*.211+seed*2.42)
            elif block:
                coat = STONE if door or seed > .25 else BRICK
                depth = min(9.72, 3.86+w*.19+seed*1.47)
            else:
                coat = BRICK if seed < .47 else FINES if seed < .69 else STONE
                depth = 2.48+seed*2.26
                wing = .35 if not door else .7
                left *= wing+.31*seed
                right *= wing+.31*(1-seed)
            if not frontage:
                coat = FINES if seed > .53 else STONE
                depth = min(depth, 2.14+seed*3.14)
            # Keep the drainage chase at the wall. The first course overlaps
            # the old apron by at least a few centimetres.
            start = min(.47*apron, .964)
            u = np.array([face[1], -face[0]])
            self.course(edge-u*left, u, left+right, start, start+depth, coat+STOOP,
                        seed, owner=a['i'], minimum=min(3.6, max(1.8, (left+right)*.11)))
            if not door or not a['path']:
                continue
            j = self.access[self.drives.nearest(sh.Point(edge))]
            start, end = self.ends[j]
            if sizes(start-edge) > 2.1:
                continue
            delta = end-start
            # An ordinary front path stays narrow. A straight approach to a
            # loading floor or a block entrance has a hard turning margin.
            wide = factory or tower or block and self.kind[j] == 5
            shoulder = (3.28 if tower else 2.65 if factory else 2.08) if wide else 1.315
            shoulder *= .93+.25*seed
            if sizes(delta) < 4.1 or shoulder < self.span[j]+.26:
                continue
            surface = TAR if factory else STONE if wide else coat
            if self.kind[j] == 6:
                surface = FINES
            self.course(start, unit(delta), sizes(delta), -shoulder, shoulder, surface+DRIVE,
                        seed, minimum=2.9)

    def sidewalk(self, j):
        k = self.kind[j]
        if k > 3 or self.span[j] < .69:
            return
        ab = self.ends[j]
        p = ab.mean(axis=0)
        if not district(*p):
            return
        # The small lanes behind the towers inherit the widths of the old
        # gravel drives. Keep their centres but pave the occupied edges.
        street = k in (1, 2)
        half = self.span[j]
        u = unit(ab[1]-ab[0])
        length = float(sizes(ab[1]-ab[0]))
        if length < 2.3:
            return
        line = self.lines[j]
        near = self.w.tree.query(line, predicate='dwithin', distance=30 if street else 15)
        if not len(near):
            return
        # A contiguous installation shares its stone and age through a bend.
        seed = .5+.36*np.sin(p[0]*.0153+p[1]*.0081)
        for side in (1, -1):
            v = side*normal(u)
            start = ab[0 if side == 1 else 1]
            dist = (self.w.centers[near]-p) @ v
            odd = not np.any(dist > 1.5)
            if odd and (not street or half < 1.81):
                continue
            if street:
                broad = half >= 2.8
                depth = (.96 if odd else 1.52)+(.76 if broad else .42)+seed*.69
                coat = FINES if odd else STONE
            else:
                depth = .83+seed*.71
                coat = FINES
            self.course(start-side*u*.61, side*u, length+1.22, half-.066, half+depth,
                        coat+VERGE, seed, minimum=2.41)

    def centres(self):
        # The long block and the row of trees frame a sloping common.
        # Widen its existing walks at the market side and slip the gravel
        # bays in among the avenue trees. Beside the single-storey shed
        # there is room for a concrete yard next to the footpath.
        for key, side, along, span, depth, coat in [
            (1819, -1, 7., 36., 6.8, FINES),
            (1820, -1, 0., 35., 10.6, FINES),
            (1821, -1, 0., 38., 11.48, LIME),
            (1852, -1, 1., 45., 10.2, LIME),
            (1876, -1, 8., 74., 9.4, STONE),
            (8478, 1, 0., 97., 5.1, FINES),
            (8478, 1, 6., 27., 8.6, FINES),
            (8478, 1, 39., 49., 13.4, FINES),
            (8437, 1, 0., 12., 6.2, FINES),
            (8436, 1, 0., 11., 6.2, FINES),
            (8435, 1, 0., 51., 5.9, FINES),
            (8428, 1, 0., 46., 4.4, POUR),
            (35316, -1, 0., 46., 6.1, FINES),
            (35317, -1, 0., 29., 10.3, LIME),
            (35237, -1, 5., 57., 7.7, FINES),
            (55218, 1, 1., 57., 8.6, FINES),
            (55219, 1, 2., 17., 8.4, FINES),
            (8428, -1, -1., 52., 7.8, STONE),
            (8435, -1, 0., 56., 6.3, LIME),
            (35316, 1, -1., 46., 4.1, STONE),
            (35317, 1, 0., 28., 12., LIME),
            (55293, 1, 0., 46., 6.2, POUR),
            (55293, -1, 2., 44., 5.7, FINES),
            (35238, 1, 0., 15., 5.2, FINES),
            (35239, -1, 0., 18., 5.5, FINES),
            (35262, -1, 3., 39., 3.8, STONE),
            (35309, -1, 0., 42., 9.6, POUR),
            (35309, 1, 0., 31., 4.6, FINES),
            (35310, 1, 0., 17., 5.1, FINES),
            (35277, 1, 0., 41., 4.8, STONE),
            (58536, -1, 1., 20., 6.6, TAR),
            (8623, 1, 0., 14., 8.2, FINES),
            (8624, 1, 0., 37., 7.6, LIME),
            (8624, -1, 0., 31., 5.2, STONE),
            (8444, -1, 3., 24., 4.8, FINES),
            (8445, -1, 2., 39., 5.4, STONE),
            (8446, -1, 0., 42., 5.4, STONE),
            (8409, 1, 0., 33., 5.5, POUR),
            (8410, 1, 0., 29., 3.2, FINES),
            (17671, 1, 12., 78., 4.1, FINES),
            (55218, -1, 1., 59., 5.2, STONE),
            (55219, -1, 0., 18., 5.4, FINES),
            (55220, 1, 0., 8., 6.4, FINES)
        ]:
            j, = np.flatnonzero(self.ids == key)
            a, b = self.ends[j]
            u = unit(b-a)*side
            start = a if side == 1 else b
            half = self.span[j]
            span = min(span, sizes(b-a)-along+.45)
            self.course(start+u*along, u, span, half-.066, half+depth, coat+VERGE, .558)

    def run(self):
        for j in range(len(self.lines)):
            self.sidewalk(j)
        for a in self.homes:
            self.house(a)
        self.centres()
        table = np.array(self.output, dtype=FILE)
        # Drain the lower edge of each broad hard court. Measure three
        # cross sections, keeping the run continuous across terrain LODs.
        active = ((table['coat'] & 7) != FINES) & (table['a'] > 13*64) & (table['b'] > 2.9*64)
        bays = table[active]
        centre = np.column_stack([bays['x'], bays['z']])/16
        a = bays['yaw']*(np.pi/32768)
        u = np.column_stack([np.cos(a), -np.sin(a)])
        v = np.column_stack([-u[:, 1], u[:, 0]])
        mid = centre[:, None]+(u*bays['a'][:, None]/128)[:, None]*np.array([-.67, 0., .67])[:, None]
        sample = (v*bays['b'][:, None]/128)[:, None]
        fall = self.w.height(mid-sample)-self.w.height(mid+sample)
        table['coat'][active] |= (fall.mean(axis=1) < 0.).astype('u1')*INVERT
        return table

    def verify(self, table):
        outlines = outline(table)
        assert sh.is_valid(outlines).all() and np.all(sh.area(outlines) > 0.)
        conflicts = {}
        for name, area in self.guard.items():
            tree = sh.STRtree(area)
            i, _ = tree.query(outlines, predicate='intersects')
            if len(i):
                conflicts[name] = np.unique(i)[:20].tolist()
        i, j = self.w.tree.query(outlines, predicate='intersects')
        wrong = i[np.array(self.owners)[i] != j]
        if len(wrong):
            conflicts['buildings'] = np.unique(wrong)[:20].tolist()
        if conflicts:
            raise ValueError(conflicts)
        print('Runs', len(table), 'covered hectares', round(sh.area(sh.union_all(outlines))/1e4, 4))
        print('Surfaces', dict(Counter(int(k & 7) for k in table['coat'])))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--output', type=Path, default=TABLE)
    options = parser.parse_args()
    ward = Ward()
    table = ward.run()
    ward.verify(table)
    packed = base64.b64encode(table.tobytes()).decode('ascii')
    body = ('// Chart runs generated by scripts/estate/frontages/plan.py. Survey ©swisstopo.\n'
            "export const courses='"+packed+"';\n")
    if options.check:
        assert body == options.output.read_text()
    else:
        options.output.write_text(body)


if __name__ == '__main__':
    main()

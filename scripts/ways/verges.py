"""Place gate plantings and sparse lane markers against the actual survey.

Run in the Python environment used for scripts/network. The compact output
contains the derived positions only. Distances are in unrolled metres.
"""

import argparse
import math
import sys
from pathlib import Path

import numpy as np
import shapely

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts' / 'network'))
from world import ASSETS, PERIOD, World, read, unit, wrap  # noqa: E402
from clearance import streets  # noqa: E402
from streets import sockets  # noqa: E402


def reserve():
    zones = [shapely.box(-232, -139, 181, 161)]
    for name in ('rim', 'express'):
        data = read(ASSETS / (name + '.json'))
        points = np.asarray(data['points'])[:, :2]
        for cycle in (0, -1) if name == 'rim' else (0,):
            zones.append(shapely.buffer(shapely.LineString(points + [PERIOD * cycle, 0]), 11.1))
        for stop in data['stations']:
            x, z, h = stop['point']
            axis = np.asarray(stop['tangent'])
            center = np.array([wrap(x), z])
            zones.append(shapely.buffer(shapely.LineString([center - axis * 64, center + axis * 64]), 20.1))
    for b in read(ASSETS / 'bridges.json'):
        for key in ('points', 'ramp'):
            if key not in b:
                continue
            line = shapely.LineString(np.asarray(b[key])[:, :2])
            zones.append(shapely.buffer(line, b['width'] * .5 + 2.68))
    for _, p, _, _ in sockets():
        zones.append(shapely.buffer(shapely.Point(p), 6.1))
    return shapely.STRtree(zones)


def generate():
    district = World()
    inputs = list(streets())
    rng = np.random.default_rng(6710909)
    lines = [shapely.LineString(p[:, :2]) for _, _, p in inputs]
    half = np.asarray([w * .5 for _, w, _ in inputs])
    roads = shapely.STRtree(lines)
    fixed = reserve()
    entries = []
    bins = {}

    # Small footway light, full-height town light, survey marker, orchard
    # pear, plane, shrub. Keep the trunk inside its assigned right of way.
    radius = [.16, .17, .22, 2.35, 5.28, .61]
    separation = [18, 23, 72, 5.8, 10.5, 1.38]

    def emit(path, t, side, kind, margin):
        p = lines[path]
        if t < 1 or t > p.length - 1:
            return
        a, b = [np.array(p.interpolate(v).coords[0]) for v in (t - .85, t + .85)]
        tangent = unit(b - a)
        outward = np.array([-tangent[1], tangent[0]]) * side
        q = np.array(p.interpolate(t).coords[0]) + outward * (half[path] + margin)
        q = np.rint(q * 4) * .25
        x, z = q
        if abs(x) > PERIOD * .5 - 45 or abs(z) > 10195:
            return
        point = shapely.Point(q)
        r = radius[kind]
        if len(fixed.query(point, predicate='dwithin', distance=r + .1)):
            return
        if len(district.tree.query(point, predicate='dwithin', distance=r + .84)):
            return
        conflict = roads.query(point, predicate='dwithin', distance=6 + r)
        if len(conflict):
            distances = shapely.distance(roads.geometries[conflict], point)
            if np.any(distances - half[conflict] < r + .097):
                return
        samples = district.height(q + np.array([[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]))
        if samples.min() < -.47 or np.ptp(samples) > r * .53:
            return
        ix, iz = math.floor(x / 80), math.floor(z / 80)
        for i in range(ix - 1, ix + 2):
            for j in range(iz - 1, iz + 2):
                for old, value in bins.get((i, j), []):
                    d = np.linalg.norm(old - q)
                    if d < max(radius[value] + r + .12, min(separation[value], separation[kind])):
                        return
        bins.setdefault((ix, iz), []).append((q, kind))
        # The luminaire faces the path (-local Z).
        yaw = math.atan2(outward[0], outward[1])
        entries.append([int(x * 4), int(z * 4), round(yaw * 128 / math.pi), kind])

    gates = [[-224, -48], [4, 152], [82.667, -350], [485.25, -38.85]]
    for index, (kind, w, p) in enumerate(inputs):
        if kind != 3:
            continue
        d = np.linalg.norm(p[:, None, :2] - gates, axis=2)
        if d.min() > .4:
            continue
        gate = d.min(axis=0).argmin()
        at = lambda u: u if d[0].min() < .4 else lines[index].length - u
        for j, distance in enumerate(np.arange(12., lines[index].length - 3, 27.)):
            emit(index, at(distance), (-1) ** j, 1 if j % 3 == 0 else 0, .765)
        # A loose grove of shelter trees by the south and west walks.
        if gate not in (0, 1, 2):
            continue
        for j, distance in enumerate(np.arange(12., lines[index].length - 3, 9.7)):
            side = [-1, 1, -1, -1, 1][j % 5]
            emit(index, at(distance + rng.uniform(-1.4, 1.4)), side, 3, rng.uniform(3., 4.1))
            if j % 3 == 2:
                emit(index, at(distance + rng.uniform(-2., 2.)), -side, 4, rng.uniform(6., 9.))
            if j % 4:
                centre = distance + rng.uniform(-4.4, 3.3)
                rim = rng.uniform(1.49, 2.57)
                emit(index, at(centre), -side, 5, rim)
                for next_to in range(1, rng.integers(1, 5)):
                    offset = (-1) ** next_to * ((next_to + 1) // 2)
                    emit(index, at(centre + offset * rng.uniform(1.59, 2.06)), -side, 5,
                         rim + rng.uniform(-.37, 1.31))
        # Keep the overhead wayleave open at the west entrance. Pear trees
        # on the edge of the clearing frame the row of viaduct supports.
        if gate == 0:
            for j in range(7):
                emit(index, at(9+j*9.93), (-1)**j, 3, rng.uniform(11.9, 15.1))
                emit(index, at(12+j*10.3), (-1)**j, 5, rng.uniform(11.6, 15.22))
    for index, (kind, w, p) in enumerate(inputs):
        length = lines[index].length
        if kind not in (1, 2) or length < 72:
            continue
        center = lines[index].interpolate(length * .5)
        nearby = shapely.distance(center, district.blocks[district.tree.nearest(center)]) < 58
        if kind == 1 and w < (3.76 if nearby else 5.3):
            continue
        interval = (135 if nearby else 310) if kind == 2 else (206 if nearby else 495)
        t = rng.uniform(22, interval + 22)
        j = rng.integers(2)
        while t < length - 5:
            style = 1 if nearby and w >= 5 else 0 if nearby or kind == 2 else 2
            emit(index, t, (-1) ** int(j), style, .75 if style != 2 else 1.01)
            t += rng.uniform(.79, 1.21) * interval
            j += 1
    entries.sort(key=lambda r: (r[3], r[1], r[0]))
    return entries


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, default=ROOT / 'src' / 'ways' / 'verges.js')
    path = parser.parse_args().output
    rows = generate()
    data = '// Road furniture and gate plantings. Rebuild with scripts/ways/verges.py.\n'
    data += '// Quarter-metre s,z, orientation in 1/128 turns of pi, and type.\n'
    # Quarter metres across 20.48 km require signed 17-bit addresses.
    data += 'export const vergeSites=new Int32Array([\n'
    for i in range(0, len(rows), 8):
        data += '  ' + ', '.join(','.join(map(str, row)) for row in rows[i:i+8]) + ',\n'
    data += ']);\n'
    path.write_text(data)
    print(path, len(data), np.bincount(np.asarray(rows)[:, 3]))

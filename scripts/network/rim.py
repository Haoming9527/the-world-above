"""Periodic local railway through the valley, terraces, farms and plateau."""

import numpy as np
from scipy.interpolate import CubicSpline

from solver import Fit, cubic, samples
from world import (
    ACROSS,
    ASSETS,
    BRIDGE,
    PERIOD,
    World,
    normal,
    plan_lengths,
    save,
    unit,
    wrap,
)

OFFSET = 4.0
N = 1608
STEP = PERIOD / N
X = np.arange(N) * STEP + OFFSET

# Station s, z, dz/ds. Signed stations beyond the seam use their local bearings.
EAST_Z = BRIDGE[1] + (449.0 - BRIDGE[0]) * ACROSS[1] / ACROSS[0] - 32.0 / ACROSS[0]
SITES = [
    ("tamarind", 4.0, -48.0, 0.0),
    ("east", 449.0, EAST_Z, ACROSS[1] / ACROSS[0]),
    ("orchards", 1780.0, -1431.2, -0.28),
    ("market", 3240.0, -984.0, 0.32),
    ("silk", 4790.0, -1400.5, 0.04),
    ("fields", 6190.0, -379.9, 0.05),
    ("quarry", -3600.0, 1234.2, -0.14),
    ("groves", -2500.0, 919.8, -0.34),
    ("harbor", -910.0, 126.4, -0.06),
]


def portal_x(s):
    return (s - OFFSET) % PERIOD + OFFSET


# Bearing stakes in open country. The constrained fit adds easements.
STAKES = [
    (4.0, -48.0),
    (135, -48.0),
    (290, -13.0),
    (350, -18.0),
    (449, EAST_Z),
    (635, -62.0),
    (810, -85.0),
    (1010, -300.0),
    (1290, -905.0),
    (1620, -1360.0),
    (1780, -1431.2),
    (2050, -1391.0),
    (2440, -1450.0),
    (2850, -1230.0),
    (3240, -984.0),
    (3750, -1050.0),
    (4060, -1140.0),
    (4460, -1350.0),
    (4790, -1400.5),
    (5030, -1330.0),
    (5630, -670.0),
    (5930, -441.0),
    (6190, -379.9),
    (6910, -115.0),
    (7350, -21.0),
    (8500, 201.0),
    (10200, 648.0),
    (11650, 1160.0),
    (-3600.0, 1234.2),
    (-3020, 1030.0),
    (-2500.0, 919.8),
    (-1800, 462.0),
    (-1230.0, 292.0),
    (-910.0, 126.4),
    (-690, 94.0),
    (-400, -12.0),
    (-175, -48.0),
]


def horizontal():
    nodes = np.asarray(STAKES)
    nodes[:, 0] = portal_x(nodes[:, 0])
    baseline = CubicSpline(
        np.r_[nodes[:, 0], PERIOD + OFFSET], np.r_[nodes[:, 1], nodes[0, 1]], bc_type="periodic"
    )
    positions = Fit(baseline(X), periodic=True)
    positions.smooth(2, 12.0)
    positions.smooth(3, 1950.0)
    positions.bound(2, STEP**2 / 188.0)
    positions.bound(3, STEP**3 / 8300.0)
    stations = []
    anchors = []
    for name, s, z, slope in SITES:
        x = portal_x(s)
        tangent = unit(np.array([1.0, slope]))
        interval = 57.5 * tangent[0]
        dx = wrap(X - x)
        straight = np.abs(dx) <= interval + 2 * STEP + 0.5
        positions.fixed[straight] = z + dx[straight] * slope
        anchors.extend(portal_x(np.array([x - interval, x, x + interval])))
        stations.append({"id": name, "point": [x, z], "tangent": tangent.tolist(), "length": 115.0})
    return positions.solve(), stations, anchors


def sample(value, x):
    return cubic(value, (x - OFFSET) / STEP, True)


def lateral(value, x):
    return np.column_stack([x, sample(value, x)])


def terrain(w, positions, x):
    path = lateral(positions, x)
    side = normal(unit(np.gradient(path, axis=0)))
    return w.height(path[:, None, :] + side[:, None, :] * np.arange(-7.0, 7.1, 1.0)[None, :, None])


def vertical(world, v, stations):
    from scipy.ndimage import maximum_filter1d, minimum_filter1d

    n = 10
    dense = OFFSET + np.arange(n * N) * STEP / n
    band = terrain(world, v, dense)
    axis = lateral(v, X)
    grade = np.roll(axis, -1, axis=0) - axis
    grade[-1, 0] += PERIOD
    run = np.hypot(grade[:, 0] * 0.945, grade[:, 1])
    # A spline ordinate uses controls up to two intervals away. Fold a broad
    # swath of the shoulder into every crest and sag clearance constraint.
    floor = maximum_filter1d(np.maximum(band.max(axis=1), -2.5), 25, mode="wrap")[::n]
    roof = minimum_filter1d(band.min(axis=1), 25, mode="wrap")[::n]
    target = floor + 10.0
    bore = (X >= 510) & (X <= 1500)
    target[bore] = np.interp(
        X[bore],
        [510, 625, 800, 1030, 1200, 1290, 1400, 1500],
        [9.0, 5.5, 4.4, 4.5, 15.0, 20.0, 26.0, 29.0],
    )
    ridge = (X >= 7210) & (X <= 12465)
    target[ridge] = np.interp(
        X[ridge], [7210, 7430, 11500, 12220, 12465], [45.0, 54.0, 109.0, 117.0, 120.0]
    )
    q = Fit(target, True)
    q.smooth(2, 280.0)
    q.smooth(3, 1450.0)
    q.bound(1, 0.046 * run)
    q.bound(2, (0.5 * (run + np.roll(run, -1))) ** 2 / 1010.0)
    minimum = floor + 6.2
    minimum[(X < 410) | (X > PERIOD - 200)] = floor[(X < 410) | (X > PERIOD - 200)] + 6.0
    minimum[(X >= 410) & (X < 520)] = floor[(X >= 410) & (X < 520)] + 3.0
    minimum[((X >= 510) & (X < 1445)) | ((X >= 7330) & (X <= 12345))] = -np.inf
    maximum = np.full_like(X, np.inf)
    tunnel = ((X >= 584) & (X <= 1260)) | ((X >= 7520) & (X <= 11915))
    maximum[tunnel] = roof[tunnel] - 8.25
    q.lower(0, minimum)
    q.upper(0, maximum)
    levels = [9.0, 9.0, 34.5, 32.0, 31.5, 38.0, 120.0, 79.5, 20.0]
    for st, h in zip(stations, levels):
        s = st["point"][0]
        straight = np.abs(wrap(X - s)) <= 57.5 * st["tangent"][0] + 2 * STEP + 0.5
        q.fixed[straight] = h
        print(st["id"], "minimum", np.max(minimum[straight]), "planned", h)
    return q.solve()


def build(world):
    v, stations, anchors = horizontal()
    h = vertical(world, v, stations)
    # Split the line at every station centre and platform end, then partition
    # the intervals in nearly equal increments of true rail travel.
    fine = np.linspace(OFFSET, OFFSET + PERIOD, 16081)
    trace = np.column_stack([lateral(v, fine), sample(h, fine)])
    arc = np.r_[0.0, plan_lengths(trace)[1].cumsum()]
    distance = samples(0.0, arc[-1], np.interp(anchors, fine, arc), 7.0)
    x = np.interp(distance, arc, fine)
    path = np.column_stack([lateral(v, x), sample(h, x)]).round(5)
    flat, real = plan_lengths(path)
    for st in stations:
        i = int(np.argmin(abs(st["point"][0] - x)))
        st["index"] = i
        st["point"] = path[i].tolist()
        st["tangent"] = np.round(st["tangent"], 10).tolist()

    # A shell overlaps the hillside, entering in daylight a little before the
    # underside of the deck meets the terrain. Keep the full cut until there
    # is earth over the crown at both shoulders, not just at the centreline.
    ground = terrain(world, v, x)
    shell = path[:, 2] - ground.max(axis=1) < 3.75
    cover = ground.min(axis=1) - path[:, 2]
    start = np.flatnonzero(shell[1:] & ~shell[:-1])
    end = np.flatnonzero(~shell[1:] & shell[:-1]) + 1
    assert len(start) == len(end) == 2
    tunnels = []
    for name, i, j in zip(("orchard", "ridge"), start, end):
        buried = cover[i:j] >= 8.5
        ia, ib = np.flatnonzero(buried)[[0, -1]] + i
        # Resolve an isolated trough in the cover by retaining the continuous
        # central stretch with a full 7.5 m of headroom plus working tolerance.
        if np.any(cover[ia : ib + 1] < 7.7):
            weak = np.flatnonzero(cover[ia : ib + 1] < 7.7) + ia
            early, late = weak[weak < 0.5 * (i + j)], weak[weak >= 0.5 * (i + j)]
            if len(early):
                ia = int(early.max()) + 1
            if len(late):
                ib = int(late.min()) - 1
        tunnels.append({"id": name, "start": int(i), "end": int(j), "inside": [int(ia), int(ib)]})
    exclude = world.exclude(path, stations)
    result = {"points": path.tolist(), "stations": stations, "exclude": exclude, "tunnels": tunnels}
    print("Distance", real.sum(), "peak grade", np.max(np.abs(np.diff(path[:, 2])) / flat))
    print("Exclusions", len(exclude))
    print(stations)
    for t in tunnels:
        i, j = t["start"], t["end"]
        inside = np.array(t["inside"])
        print(t, path[[i, j]], "length", round(real[i:j].sum()), "ramp", path[inside])
    save(ASSETS / "rim.json", result)
    return result


if __name__ == "__main__":
    build(World())

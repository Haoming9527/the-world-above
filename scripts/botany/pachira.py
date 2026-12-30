"""Survey palmate leaflet spines against the original CC0 UV atlas."""

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.ndimage import map_coordinates, gaussian_filter1d
from scipy.interpolate import CubicSpline
from source import PACHIRA
from mesh import unit, normals, faces

# Centre of each palmate fan and five axes in the 2K UV atlas.
FANS = np.array(
    [
        [[590, 786], [411, 95], [928, 309], [936, 895], [671, 1096], [86, 818]],
        [[1518, 638], [1245, 88], [1776, 184], [1817, 762], [1497, 929], [1004, 710]],
        [[583, 1685], [388, 945], [942, 1176], [946, 1805], [666, 2013], [50, 1712]],
        [[1573, 1525], [1281, 937], [1850, 1040], [1750, 1626], [1549, 1831], [1023, 1600]],
    ],
    float,
)


def split(p, f):
    _, rev = np.unique(p.round(5), axis=0, return_inverse=True)
    ij = rev[f]
    graph = csr_matrix((np.ones(ij.size), (ij.ravel(), np.roll(ij, 1, axis=1).ravel())))
    _, labels = connected_components(graph, directed=False)
    ids = labels[rev]
    return [np.flatnonzero(ids == i) for i in range(ids.max() + 1)]


def veins(scan):
    pigment = np.asarray(scan.image(PACHIRA, "leaves_diff").convert("RGB"), float) / 255
    mask = np.asarray(scan.image(PACHIRA, "leaves_alpha").convert("L")) > 128
    vas = 0.38 * pigment[:, :, 0] + 0.62 * pigment[:, :, 1]
    t = np.linspace(0.05, 0.96, 114)
    w = np.linspace(-0.45, 0.45, 361)
    curves = []
    for j, fan in enumerate(FANS):
        blades = []
        for k, tip in enumerate(fan[1:]):
            d = tip - fan[0]
            side = np.array([-d[1], d[0]])
            xy = fan[0] + t[:, None, None] * d + w[:, None] * side
            q = (xy[:, :, ::-1] - 0.5).transpose(2, 0, 1)
            raw = map_coordinates(vas, q, order=1)
            valid = map_coordinates(mask.astype(float), q, order=1) > 0.5
            # Locate the paler rib separating the two lamina halves. Trace its
            # continuity through shadows and along irregular edges.
            signal = gaussian_filter1d(raw, 1.25, axis=1) - gaussian_filter1d(raw, 6.8, axis=1)
            merit = (signal - 0.82 * w**2) * valid - 0.42 * (~valid)
            prior = np.arange(len(w))
            steps = np.stack([np.clip(prior + i, 0, len(w) - 1) for i in range(-4, 5)])
            cost = 0.0012 * (steps - prior) ** 2
            path = np.zeros(merit.shape, int)
            for i in range(1, len(t)):
                val = merit[i - 1][steps] - cost
                best = val.argmax(axis=0)
                merit[i] += val[best, prior]
                path[i] = steps[best, prior]
            rib = [int(merit[-1].argmax())]
            for row in path[:0:-1]:
                rib.append(row[rib[-1]])
            rib = np.array(rib[::-1])
            axis = w[rib]
            # Nearest outline to each side of the rib.
            left = np.where((prior < rib[:, None]) & (~valid), prior, 0).max(1) + 1
            right = np.where((prior > rib[:, None]) & (~valid), prior, len(w) - 1).min(1) - 1
            half = np.column_stack([axis - w[left], w[right] - axis])
            half = np.clip(half, 0.002, 0.29)
            centre = fan[0] + t[:, None] * d + gaussian_filter1d(axis, 2)[:, None] * side
            width = gaussian_filter1d(half, 2, axis=0) * np.linalg.norm(side)
            blades.append((t, centre, width, unit(side)))
        curves.append(blades)
    return curves


def survey(scans):
    p, n, uv, tri = scans.read(PACHIRA, 4)
    x, y, z = p.T.copy()
    p[:, 0] = (1.18 + np.minimum(0.51, np.maximum(y - 0.45, 0) * 2.7)) * x - 0.035 + 0.09 * y
    p[:, 1] = 1.16 * y + 0.414
    p[:, 2] = 1.18 * z
    n = unit(n / [1.69, 1.16, 1.18])
    uv *= 2048
    groups = split(p, tri)
    stems = []
    for ids in groups:
        if len(ids) > 100:
            continue
        rings = p[ids[np.argsort(uv[ids, 1])]].reshape((-1, 6, 3)).mean(1)
        stems.append(rings)
    shape = veins(scans)
    shoots = []
    for ids in groups:
        if len(ids) < 100:
            continue
        fan = np.linalg.norm(FANS[:, 0] - uv[ids].mean(0), axis=1).argmin()
        c = p[ids[np.argsort(np.linalg.norm(uv[ids] - FANS[fan, 0], axis=1))[:4]]].mean(0)
        stem = min(stems, key=lambda x: np.linalg.norm(x[0] - c))
        choose = tri[np.isin(tri[:, 0], ids)]
        a, b, d = uv[choose.T]
        basis = np.stack([b - a, d - a], 2)
        inv = np.linalg.inv(basis)

        def locate(points):
            inner = np.einsum("mij,nmj->nmi", inv, points[:, None] - a)
            weights = np.concatenate([(1 - inner.sum(2))[..., None], inner], axis=2)
            i = np.argmax(weights.min(2), axis=1)
            w = np.maximum(0.0, weights[np.arange(len(i)), i])
            w /= w.sum(1)[:, None]
            return [(v[choose[i]] * w[..., None]).sum(1) for v in (p, n)]

        branches = []
        for t, centre, width, side in shape[fan]:
            curve, norm = locate(centre)
            left, _ = locate(centre - width[:, :1] * side)
            right, _ = locate(centre + width[:, 1:] * side)
            branches.append((curve, norm, left, right))
        shoots.append((fan, stem, branches))
    return shape, shoots


# Per scanned shoot, (total stations, stations with five rails) for
# each of its five blades. Allocate extra samples to long, free edges,
# especially the highest fan (row 13) and the three lowest fans against
# the light. Store the chosen counts to keep tessellation independent
# of how equal length estimates are sorted on the build machine.
STATIONS = np.array(
    [
        [(14, 5), (14, 5), (11, 4), (10, 4), (20, 7)],
        [(25, 7), (17, 5), (11, 5), (13, 5), (18, 5)],
        [(11, 4), (11, 4), (9, 4), (10, 4), (10, 4)],
        [(13, 5), (14, 5), (10, 4), (10, 4), (15, 5)],
        [(16, 5), (13, 5), (10, 4), (10, 4), (12, 4)],
        [(13, 5), (12, 4), (10, 4), (10, 4), (13, 5)],
        [(17, 5), (14, 5), (13, 5), (10, 4), (14, 5)],
        [(11, 4), (12, 4), (10, 4), (9, 4), (10, 4)],
        [(12, 4), (11, 4), (9, 4), (10, 4), (10, 4)],
        [(13, 5), (14, 5), (10, 5), (11, 5), (13, 5)],
        [(10, 4), (10, 4), (10, 4), (10, 4), (9, 4)],
        [(17, 5), (18, 5), (10, 4), (10, 4), (16, 5)],
        [(10, 4), (10, 4), (10, 4), (10, 4), (10, 4)],
        [(33, 16), (40, 27), (25, 13), (17, 11), (35, 17)],
        [(15, 5), (15, 5), (10, 4), (10, 4), (13, 5)],
        [(13, 5), (14, 5), (10, 4), (9, 4), (12, 5)],
        [(21, 7), (21, 6), (12, 6), (12, 6), (15, 6)],
        [(29, 8), (13, 5), (11, 5), (11, 5), (16, 5)],
    ]
)


def layout(length, span):
    u = np.linspace(0, 1, length)
    samples = 0.34 * u + 0.66 * 0.5 * (1.0 - np.cos(np.pi * u))
    samples[1] = min(samples[1], 0.0068 / span)
    return samples


def strip(rows):
    # Join rows in order of the centre of the next edge. This places
    # transitions from three vertices to five symmetrically about the rib.
    ix = []
    off = 0
    for a, b in zip(rows, rows[1:]):
        p = off
        q = off + a
        i = j = 0
        while i + 1 < a or j + 1 < b:
            if i + 1 < a and (j + 1 == b or (2 * i + 1) * (b - 1) <= (2 * j + 1) * (a - 1)):
                ix.append([p + i, p + i + 1, q + j])
                i += 1
            else:
                ix.append([p + i, q + j + 1, q + j])
                j += 1
        off += a
    return np.array(ix, dtype=np.uint32)


def basis(t):
    x = 2 * t - 1
    r = 4 * t * (1 - t)
    return np.column_stack([t, r, r * x, r * x * x])


def fit(a, b, t):
    # Regularized fit to the spine in three dimensions.
    X = basis(a)
    lhs = X.T @ X + np.diag([0.016, 0.065, 0.29, 0.94])
    return basis(t) @ np.linalg.solve(lhs, X.T @ b)


# Prune contact at the base of the trained canopy. Coordinates are
# local adjustments in millimetres to the traced axes. Each grows out
# smoothly from the junction so the emergence points remain seated.
ROOT = {3: (6, -3, -1), 6: (-9, 4, -1), 13: (2, 2, 4), 16: (2, -9, -1), 17: (2, -5, -1)}
STALK = {4: (-4, -7, -7), 6: (-9, 0, -5), 12: (-18, 2, 0), 13: (-6, -3, 7), 17: (0, -17, -4)}
TIP = {
    (1, 0): (9, -31, 21),
    (1, 1): (-8, 29, -19),
    (6, 0): (-56, 17, -13),
    (7, 1): (3, 31, 32),
    (8, 4): (-18, 22, -19),
    (9, 2): (23, -4, -22),
    (10, 1): (-44, 13, 24),
    (12, 4): (-14, 52, 1),
    (13, 1): (2, 22, -9),
    (13, 2): (-10, -20, 14),
    (13, 3): (39, 11, 10),
    (13, 4): (-7, -7, 23),
}


def move(book, id):
    return 0.001 * np.asarray(book.get(id, (0.0, 0.0, 0.0)))


# Adjust the trained tips to leave neighboring branches clear. Each
# vector carries the distance in mm and a bend mode along the rib.
TUCK = {
    "1.1": (6, -2, -10, 1),
    "10.0": (2, 0, 8, 1),
    "10.1": (-25, -8, -6, 1),
    "10.s": (-2, -16, 4, 0),
    "12.1": (1, 3, -2, 1),
    "12.4": (-13, 1, 2, 0),
    "12.s": (-6, -4, 3, 0),
    "13.3": (-10, 3, -2, 0),
    "13.s": (7, -5, 10, 0),
    "14.s": (1, 0, 4, 0),
    "16.s": (1, 0, 4, 0),
    "17.s": (-4, -11, -5, 0),
    "3.3": (2, 0, 8, 1),
    "4.s": (5, -4, -11, 0),
    "7.1": (5, -10, 7, 1),
    "7.2": (3, 3, 1, 0),
    "7.s": (-2, -22, 6, 0),
    "9.2": (-8, 0, 1, 1),
    "9.3": (4, 7, -1, 0),
}


# Measured in the room, the outer leaflets have space to unfurl.
# At tight junctions adjust the travel of the blade, never its insertion.
# The final term is an azimuthal twist, in radians, towards the point.
UNFURL = {
    (13, 0): (0.37, 0.05),
    (13, 1): (0.73, -0.38),
    (13, 2): (0.61, -0.41),
    (13, 3): (0.39, 0.32),
    (13, 4): (0.58, 0.45),
    (16, 0): (0.62, -0.17),
    (17, 0): (0.64, 0.34),
    (1, 0): (0.46, 0.22),
    (1, 4): (0.43, -0.32),
    (0, 4): (0.53, 0.25),
}
LIMIT = {
    (13, 2): 0.47,
    (13, 3): 0.67,
    (13, 1): 0.88,
    (9, 2): 0.0,
    (1, 1): 0.53,
    (1, 0): 0.61,
    (12, 1): 0.13,
    (7, 3): 0.61,
    (17, 4): 0.46,
    (17, 0): 0.5,
    (11, 0): 0.18,
    (8, 3): 0.53,
    (11, 2): 0.15,
    (15, 0): 0.31,
    (8, 4): 0.23,
    (12, 4): 0.61,
    (14, 1): 0.3,
    (11, 1): 0.58,
}


# The outer leaflets have free space to turn. Angles in radians, scale
# factors relative to the width of the uncurled scan. The more horizontal
# shoots arch before dropping, and twist out of plane near the drip point.
#                         fall, roll, breadth, crease
EXPOSED = {
    (13, 0): (0.54, 0.33, 0.95, 0.55),
    (13, 1): (0.31, 0.39, 1.05, 0.69),
    (13, 2): (0.52, 0.32, 0.96, 0.44),
    (13, 3): (-0.01, -0.61, 0.99, 0.49),
    (13, 4): (0.40, -0.44, 1.06, 0.68),
    (16, 1): (-0.59, 0.38, 0.86, 0.36),
    (17, 0): (0.84, 0.61, 1.02, 0.65),
    (17, 1): (0.14, 0.20, 0.98, 0.45),
    (17, 4): (0.55, -0.51, 0.96, 0.43),
    (1, 0): (0.42, 0.56, 1.02, 0.57),
    (1, 2): (-0.21, -0.72, 0.93, 0.41),
    (1, 3): (0.43, 0.36, 0.93, 0.38),
    (1, 4): (0.69, -0.65, 1.02, 0.47),
    (0, 4): (0.44, -0.65, 1.03, 0.51),
    (3, 0): (0.44, 0.28, 0.98, 0.31),
    (3, 1): (-0.34, -0.52, 0.90, 0.26),
    (3, 4): (0.31, 0.39, 0.96, 0.20),
    (11, 1): (0.31, -0.57, 0.99, 0.51),
    (11, 2): (0.04, 0.75, 0.91, 0.30),
    (11, 4): (0.31, 0.41, 0.92, 0.21),
}


def ramp(t, start, end):
    q = np.clip((t - start) / (end - start), 0.0, 1.0)
    return q * q * (3 - 2 * q)


# Integrate each half from the raised rib to the rolled margin. The angles
# change asymmetrically across the width. Keeping arc length while rolling
# the lip lets one side become a narrow sliver without a rubbery stretch.
NODES, WEIGHTS = np.polynomial.legendre.leggauss(7)
NODES = (NODES + 1) / 2
WEIGHTS /= 2


def section(u, h, crease, turn, phase, width, outline):
    flank = np.sign(u)
    a = np.abs(u)[:, None] * NODES
    # Constraints from the branch veins relax toward the margin.
    trough = 1 - ramp(a, 0.0, 0.42)
    roll = ramp(a, 0.44, 1.0)
    angle = crease * (0.67 + 0.44 * trough)
    arch = np.sin(8.6 * h + phase + flank * 1.12)
    flex = np.cos(17.3 * h + 2.0 * phase - flank * 2.11)
    rim = np.sin(34.9 * h + phase + flank * 0.93 + 0.57 * flex)
    opening = (0.84 + 0.22 * arch) * np.sin(np.pi * h) ** 0.52
    blade = angle + (opening * (0.118 * arch + 0.11 * flex))[:, None] * a
    fold = (0.21 + 0.71 * arch + 0.18 * flex + 0.16 * rim + turn * flank * 0.60)
    blade += (opening * fold)[:, None] * roll
    # Width imbalance follows the margin in the colour scan. Unequal
    # flanks keep the left and right silhouette changes out of phase.
    ratio = (width[1] - width[0]) / max(0.01, width.sum())
    bias = np.clip(ratio, -0.18, 0.18) * (1 - ramp(h, 0.72, 0.92))
    stretch = 1 + 0.72 * flank * bias + 0.021 * flex + 0.018 * rim
    arc = outline * stretch
    return u * arc * (np.cos(blade) @ WEIGHTS), -np.abs(u) * arc * (np.sin(blade) @ WEIGHTS)


def form(j, i, ts, spine, side):
    """Rotate each segment about the transverse axis without stretching it."""
    f = np.random.default_rng(3807 + j * 13 + i).uniform
    sag, roll = UNFURL.get((j, i), (f(0.19, 0.62), f(-0.34, 0.34)))
    release = LIMIT.get((j, i), 1.0)
    # The narrow drip points bend under their own weight. Near the
    # petiole the increasing bundle radius resists further curvature.
    h = 0.5 * (ts[:-1] + ts[1:])
    segment = np.diff(spine, axis=0)
    s = np.linalg.norm(segment, axis=1)
    axis = segment / s[:, None]
    gravity = np.array([0.0, -1.0, 0.0])
    cross = np.cross(axis, gravity)
    azimuth = np.linalg.norm(cross, axis=1)
    axis_down = np.cross(unit(cross), axis)
    force = h**4.6 + 0.33 * h**10.0
    bend = (sag * force * azimuth - f(0.052, 0.115) * np.sin(2 * np.pi * h) * np.sqrt(h)) * release
    bend *= np.clip((h - 0.04) * 5, 0.0, 1.0)
    # Small differential tension between the two halves turns the drip
    # point sideways. A mild earlier countercurve keeps the apex attached.
    turn = f(-0.145, 0.145) * (h**2 - 0.43 * np.sin(np.pi * h)) * release
    new = unit(axis * np.cos(bend[:, None]) + axis_down * np.sin(bend[:, None]) + side * turn[:, None])
    if (j, i) == (13, 0):
        # An exposed tip, with its long axis curving across the fall line.
        asymmetry = np.clip((h - 0.61) / 0.39, 0.0, 1.0)
        new = unit(new + asymmetry[:, None] * [-0.71, 0.29, 0.43])
    if (j, i) in EXPOSED:
        fall = EXPOSED[j, i][0]
        # Retain an arch at the shoulder as the unsupported tip falls.
        bend2 = fall * (ramp(h, 0.57, 0.98) ** 1.7 - 0.111 * np.sin(np.pi * h))
        direction = np.cross(unit(np.cross(new, gravity)), new)
        az = np.linalg.norm(np.cross(new, gravity), axis=1)
        angle = (bend2 * np.sqrt(az))[:, None]
        new = unit(new * np.cos(angle) + direction * np.sin(angle))
    out = np.vstack((spine[0], spine[0] + np.cumsum(s[:, None] * new, axis=0)))
    return out, roll * release, f(0.64, 1.1) * release


def petiole(j, line, knots, radius, pale, cap_height=0.0048):
    tangent = unit(np.gradient(line, axis=0))
    ax = np.eye(3)[np.argmin(np.abs(tangent[0]))]
    cross = []
    for t in tangent:
        ax = unit(ax - t * np.dot(ax, t))
        cross.append([ax, np.cross(t, ax)])
    d = np.arange(6) * np.pi / 3
    circular = np.column_stack([np.cos(d), np.sin(d)]) @ np.asarray(cross)
    p = line[:, None, :] + circular * radius[:, None, None]
    p = np.vstack([p.reshape((-1, 3)), line[-1] + cap_height * tangent[-1]])
    tri = faces(len(knots), 7)
    tri = tri % 7 % 6 + tri // 7 * 6
    base = 6 * (len(knots) - 1)
    cap = base + np.array([[k, (k + 1) % 6, 6] for k in range(6)])
    tri = np.concatenate([tri, cap])
    # Interior of the measured stem strip. Stay clear of the
    # dark gutter on the right in the smaller texture mips.
    uv = np.column_stack([np.tile(1891 + 6 * np.sin(d), len(knots)), np.repeat(1900 - 535 * knots, 6)])
    uv = np.vstack([uv, [1891, 1341]])
    tint = np.array([1.1, 1.26, 0.85]) * (0.82 + pale * 0.42)
    return p, uv, tri, tint, 0.11, j, -1, np.zeros((len(p), 2))


# The young shoot is still opening, its blades suspended from the
# pulvinus like an umbrella. Each tip has its own angle of descent.
def new_shoot(shape):
    knots = np.array([0.0, 0.08, 0.273, 0.46, 0.68, 0.864, 0.968, 1.0])
    t = knots[:, None]
    path = np.array([[-87, 1363, 14], [-133, 1517, 75], [-177, 1708, 91], [-252, 1806, 35]])
    line = 0.001 * np.hstack([(1 - t)**3, 3 * t * (1 - t)**2, 3 * t**2 * (1 - t), t**3]) @ path
    radius = 0.001 * np.array([3.85, 3.8, 3.69, 3.51, 3.36, 3.18, 4.94, 4.53])
    pieces = [petiole(18, line, knots, radius, 1.07, 0.0036)]
    # Azimuth, length, open width, inclination at midspan, half-fold,
    # torsion, number of midrib samples and rows with an extra pair of rails.
    unfolding = [
        (164, 121, 30, 56, 51, -47, 11, 4),
        (112, 148, 34, 71, 51, 42, 12, 5),
        (64, 134, 30, 55, 48, 31, 11, 4),
        (-23, 98, 27, 27, 44, -46, 11, 4),
        (-97, 104, 25, 67, 53, -31, 10, 4),
    ]
    for i, (az, mm, width, fall, crease, turn, n, detail) in enumerate(unfolding):
        h = layout(n, mm * 0.001)
        s = 0.5 * (h[:-1] + h[1:])
        angle = np.deg2rad(az) + 0.165 * np.sin(i * 1.9 + 5.11 * s)
        incline = np.deg2rad(fall) * (1 - 1.3 * np.exp(-s * 6.9))
        incline += (0.53 + 0.21 * np.cos(2.24 * i)) * s**2 - 0.129 * np.cos(8 * s + 2.13 * i)
        d = np.column_stack((np.cos(angle) * np.cos(incline), -np.sin(incline), np.sin(angle) * np.cos(incline)))
        ds = 0.001 * mm * np.diff(h)
        spine = line[-1] + np.vstack(([0, 0, 0], (d * ds[:, None]).cumsum(axis=0)))
        tangent = unit(np.gradient(spine, h, axis=0))
        wide = np.array([-np.sin(np.deg2rad(az)), 0, np.cos(np.deg2rad(az))])
        wide = unit(wide - tangent * (tangent @ wide)[:, None])
        normal = np.cross(wide, tangent)
        rotation = np.deg2rad(turn) * (h + 0.215 * np.sin(6.97 * h + i * 2.8))
        c, s = np.cos(rotation[:, None]), np.sin(rotation[:, None])
        wide, normal = c * wide + s * normal, c * normal - s * wide
        rails = np.full(n, 3)
        rails[-1] = 1
        rails[np.argsort(abs(h - 0.50))[:detail]] = 5
        outline = 0.0005 * width * np.sin(np.pi * h)**0.76 * (1.07 - 0.32 * h**3)
        outline[:2] = [0.00127, 0.00135]
        outline[2] *= 0.75
        a, tex, extent, U = shape[1][i]
        p, uv, guide = [], [], []
        for k, q in enumerate(h):
            u = np.linspace(-1, 1, rails[k]) if rails[k] > 1 else np.array([0.0])
            angle = np.deg2rad(crease) + 0.08 * np.sin(8.3 * q + u + i)
            envelope = ramp(q, 0.03, 0.32) * (1 - ramp(q, 0.84, 1.0))
            fold = angle * (0.37 + 0.43 * envelope) + 0.12 * np.abs(u) * np.sin(12.9 * q + i)
            x, y = u * np.cos(fold), -np.abs(u) * np.sin(fold)
            p.extend(spine[k] + outline[k] * (x[:, None] * wide[k] + y[:, None] * normal[k]))
            station = 0.115 + 0.726 * q
            A = np.array([np.interp(station, a, sample) for sample in tex.T])
            E = np.array([np.interp(station, a, sample) for sample in extent.T])
            uv.extend(A + (u * np.where(u < 0, E[0], E[1]) * 0.79)[:, None] * U)
            guide.extend(np.column_stack([u, q + u * 0]))
        tint = np.array([1.54, 2.0, 1.06])
        pieces.append((np.array(p), np.array(uv), strip(rails), tint, 0.99 - 0.007 * i, 18, i, np.array(guide)))
    return pieces


def relax_margin(p, guide, spine):
    # Tension along the edge opposes short kinks. Relax the wing offset
    # in a neighbourhood approximately the width of a single side vein
    # pair, preserving the midrib and the narrow attachment and point.
    h = guide[:, 1]
    u = guide[:, 0]
    _, row = np.unique(h, return_inverse=True)
    for rail in (-1.0, -0.5, 0.5, 1.0):
        mask = u == rail
        x = h[mask]
        if len(x) < 4:
            continue
        origin = spine[row[mask]]
        wing = p[mask] - origin
        smooth = gaussian_filter1d(wing, 0.94, axis=0, mode="nearest")
        envelope = ramp(x, 0.075, 0.24) * (1 - ramp(x, 0.819, 0.976))
        p[mask] += envelope[:, None] * (smooth - wing)
    return p


def grow(shape, shoots):
    pieces = []
    assert len(shoots) == len(STATIONS)
    y = np.array([0.0, 1.0, 0.0])
    for j, (fan, path, blades) in enumerate(shoots):
        r = np.random.default_rng(1457 + j).uniform
        # Retain the silhouette of the long windward leaflet but carry
        # more of its span in the supporting petiole.
        shift = np.zeros(3)
        if j == 16:
            shift = np.array([0.068, 0.012, -0.006])
        if j == 10:
            shift = np.array([-0.024, 0, 0.017])
        if j == 13:
            shift = np.array([0.0, 0.014, 0.0])
        centre = path[0] + shift
        growth = np.clip((centre[1] - 1.35) / 0.46, 0, 1)
        pale = r(0.015, 0.18) + 0.36 * growth
        if j in [13, 5, 16]:
            pale += {13: 0.43, 5: 0.32, 16: 0.045}[j]
        # Smoothly thickening collar and a terminal swelling. The base
        # lies inside the bark, below the first visible growth ring.
        nodes = path[::-1].copy()
        nodes[0] += 0.012 * unit(nodes[0] - nodes[2])
        distance = np.cumsum(np.r_[0.0, np.linalg.norm(np.diff(nodes, axis=0), axis=1)])
        curves = CubicSpline(distance / distance[-1], nodes)
        knots = np.array([0.0, 0.055, 0.185, 0.365, 0.55, 0.735, 0.862, 0.934, 0.976, 1.0])
        line = curves(knots) + knots[:, None] ** 1.6 * shift
        line += (1.0 - knots[:, None]) ** 3 * move(ROOT, j)
        line += np.sin(np.pi * knots[:, None]) * move(STALK, j)
        line[-1] = centre
        # Smooth short kinks in the tessellated scan without shifting
        # the point of insertion or the terminal pulvinus.
        a = knots[:-2]
        b = knots[1:-1]
        c = knots[2:]
        l = ((b - a) / (c - a))[:, None]
        for _ in range(2):
            line[1:-1] = 0.47 * line[1:-1] + 0.53 * ((1 - l) * line[:-2] + l * line[2:])
        size = r(0.89, 1.12) * np.clip(np.linalg.norm(line[-1] - line[0]) * 1.2 + 0.69, 0.88, 1.13)
        radius = (
            np.array([0.0055, 0.0053, 0.0048, 0.00435, 0.0039, 0.00365, 0.0035, 0.00425, 0.00775, 0.00675])
            * size
        )
        pieces.append(petiole(j, line, knots, radius, pale))
        for i, (c, n, l, rgt) in enumerate(blades):
            t, tex, extent, U = shape[fan][i]
            density, channels = STATIONS[j, i]
            ts = layout(density, np.linalg.norm(c[-1] - path[0]))
            depth = np.clip(pale + r(-0.093, 0.115), 0, 1)
            old = path[0]
            # Recover each lamina around the midrib of the captured fan.
            spine = fit(t, c - old, ts) - ts[:, None] * shift * 0.91
            span = np.linalg.norm(spine[-1])
            goal = np.clip(span, 0.095, 0.312)
            if j == 16 and i == 0:
                goal = 0.398
            if j == 13 and i == 1:
                goal = 0.302
            spine *= goal / span
            chord = spine[-1]
            side = unit((rgt - l)[27:79].mean(0))
            side = unit(side - chord * np.dot(side, chord) / np.dot(chord, chord))
            # Loading from water held at the outer end changes droop.
            sag = r(0.024, 0.108)
            if j == 13 and i == 0:
                sag = -0.051
            if j == 16:
                sag = r(0.056, 0.095)
            if j == 0:
                sag *= 0.4
            spine += goal * (
                (r(0.013, 0.046) * 4 * ts * (1 - ts) - sag * ts**3)[:, None] * y
                + r(-0.045, 0.045) * np.sin(ts[:, None] * np.pi * 1.29) * side
            )
            if (j, i) == (13, 0):
                spine += ts[:, None] ** 1.56 * np.array([-0.187, 0.035, 0.137])
            spine += ts[:, None] * move(TIP, (j, i))
            if i == 3 and fan in [1, 3]:
                spine -= 0.023 * unit(blades[4][0][52] - old) * ts[:, None]
            # Limit laminae to 290 mm and allow a 5–23 mm petiolule.
            run = np.linalg.norm(np.diff(spine, axis=0), axis=1).sum()
            cap = 0.30 + 0.007 * np.sin(3.1 + 1.69 * i + 0.96 * j)
            if run > cap:
                spine *= cap / run
            spine, winding, lip = form(j, i, ts, spine, side)
            spine += centre
            tangent = unit(np.gradient(spine, ts, axis=0))
            natural = unit(gaussian_filter1d(rgt - l, 16, axis=0))
            fit_w = np.polynomial.polynomial.polyfit(t[9:105], natural[9:105], 3)
            guide = np.polynomial.polynomial.polyval(np.clip(ts, 0.08, 0.91), fit_w).T
            wide = unit(0.53 * side + 0.47 * guide)
            wide = unit(wide - tangent * np.sum(wide * tangent, 1)[:, None])
            up = unit(np.cross(wide, tangent))
            order = np.dot(up[len(ts) // 2], n[55]) > 0
            if not order:
                up *= -1
            twist = r(-0.15, 0.15) + r(-0.37, 0.37) * ts + r(-0.14, 0.14) * np.sin(np.pi * ts)
            if (j, i) == (13, 4):
                twist += 0.21 * ts
            if (j, i) == (13, 2):
                twist -= 0.145 * ts
            twist += winding * np.sin(np.pi * ts * 0.76) * ts + 0.48 * winding * ts**5
            if (j, i) in EXPOSED:
                turn = EXPOSED[j, i][1]
                twist += turn * (0.75 * np.sin(np.pi * ts * 0.87) + 0.88 * ramp(ts, 0.73, 1.0))
                if j in (0, 1, 17):
                    twist += 0.32 * np.sin(11.5 * ts + 1.13 * j + i) * ramp(ts, 0.12, 0.56)
            normal = up * np.cos(twist[:, None]) - wide * np.sin(twist[:, None])
            wide = wide * np.cos(twist[:, None]) + up * np.sin(twist[:, None])
            width = np.quantile(np.linalg.norm(rgt - l, axis=1), 0.91)
            width = np.clip(0.936 * width, 0.281 * goal, 0.412 * goal)
            width = np.clip(width, 0.032, min(cap, 0.355 * min(cap, goal) + 0.016))
            # Long curled blade on the sheltered side narrows at
            # the bend so tissue does not pinch over the central vein.
            if (j, i) == (6, 0):
                width *= 0.811
            outline = np.sin(np.pi * ts) ** r(0.65, 0.87) * (0.82 + r(0.23, 0.55) * ts)
            outline *= 1 - r(0.08, 0.16) * ts**4
            # A narrow acumen past the last lateral bundle, with the
            # centre of mass biased towards the outer half of each blade.
            acumen = np.clip((ts - 0.758) / 0.22, 0.0, 1.0)
            outline *= 1 - LIMIT.get((j, i), 1.0) * (0.38 + 0.10 * np.sin(j + 2 * i)) * acumen**2 * (
                3 - 2 * acumen
            )
            outline[:2] = [0.0048 / width, 0.0045 / width]
            if len(ts) > 15:
                if (j, i) in EXPOSED:
                    open_base = 0.52 + 0.48 * ramp(ts[2:], 0.012, 0.089)
                    outline[2:] *= open_base
                else:
                    outline[2] *= 0.58
            outline[2:] *= np.clip(0.59 + 2.84 * ts[2:], 0.70, 1.0)
            asym = r(-0.105, 0.105)
            phase = r(0, 2 * np.pi)
            fold = r(0.185, 0.411)
            curl = r(-0.205, 0.189)
            rails = [3] * (len(ts) - 1) + [1]
            detail = np.argsort(abs(ts - 0.51))[:channels]
            for k in detail:
                rails[k] = 5
            tissue = 0.635 + 0.345 * depth
            tint = (0.95 + depth * 0.14) * np.array(
                [0.85 + depth * 0.16, 1.19 + 0.49 * depth, 1.06 + 0.14 * depth]
            )
            p, uv, guide = [], [], []
            for k, h in enumerate(ts):
                u = np.linspace(-1, 1, rails[k]) if rails[k] > 1 else np.array([0.0])
                row = spine[k]
                g = 0.5 * width * outline[k]
                shift1 = (
                    1
                    + u * asym
                    + 0.019 * np.sin(16 * h + phase + u)
                    + 0.013 * np.sin(32 * h + phase + u * 2.0)
                )
                tilt = fold + 0.057 * np.cos(12 * h + phase)
                edge = (
                    -(tilt * np.abs(u) + curl * u**4)
                    + (0.037 * np.sin(22 * h + u + phase) + 0.019 * np.cos(31 * h + phase - u)) * u * u
                )
                # The young folded fan opens about its rib. Its paper-thin
                # flanks relax at different rates. The concave lip rolls
                # back on one side before the terminal acumen.
                open_leaf = np.sin(np.pi * h) ** 0.59 * lip
                pleat = (0.15 + 0.115 * depth) * open_leaf * (0.93 + 0.18 * np.cos(9 * h + phase))
                reverse = open_leaf * (0.325 * np.sin(6 * h + phase + u * 1.46) + 0.022)
                edge -= pleat * np.abs(u) + reverse * u**4
                # The hydrated cells between secondary veins hold a slight
                # fullness. At the long unfurled tip it reaches the margin.
                if j == 13:
                    step = 9.2 + 0.0235 * 1000.0 * goal
                    wave = (h - (0.29 + 0.37 * h) * g / goal * np.abs(u)) * step
                    wave += 0.145 * np.sin(18.1 * h + 2.9 * step) + 0.095 * np.sin(41.7 * h + depth * 4.0)
                    wave += 0.21 * np.sign(u)
                    edge += 0.010 * np.cos(wave * 2 * np.pi) * u * u
                # Conserve the transverse length as the margin rotates.
                breadth = u * shift1 * (1 - 0.61 * pleat - 0.062 * reverse)
                if (j, i) in EXPOSED:
                    _, turn, factor, crease = EXPOSED[j, i]
                    s0 = 0.08 + 0.85 * h
                    halves = np.array([np.interp(s0, t, x) for x in extent.T])
                    narrow = ramp(h, 0.68 + 0.07 * np.sin(phase), 0.96)
                    factor *= 1 - narrow * (0.33 + 0.14 * np.cos(phase))
                    side_x, side_y = section(u, h, crease, turn, phase, halves, factor)
                    alpha = ramp(h, 0.04, 0.22)
                    breadth += alpha * (side_x - breadth)
                    edge += alpha * (side_y - edge)
                p.extend(row + g * (breadth[:, None] * wide[k] + edge[:, None] * normal[k]))
                s = np.clip(0.108 + h * 0.788, 0.11, 0.897)
                if fan == 3 and i == 2:
                    s = 0.169 + h * 0.522
                A = np.array([np.interp(s, t, a) for a in tex.T])
                E = np.array([np.interp(s, t, a) for a in extent.T])
                UV = A + (u * np.where(u < 0, E[0], E[1]) * (0.847 if k > 1 else 0.59))[:, None] * U
                uv.extend(UV)
                guide.extend(np.column_stack([u, h + u * 0]))
            if (j, i) in EXPOSED:
                p = relax_margin(np.asarray(p), np.asarray(guide), spine)
            tri = strip(rails)
            if not order:
                tri = tri[:, ::-1]
            pieces.append((np.asarray(p), np.asarray(uv), tri, tint, tissue, j, i, np.asarray(guide)))
    for p, uv, tri, tint, tissue, j, i, guide in pieces:
        key = f"{j}." + ("s" if i < 0 else str(i))
        if key not in TUCK:
            continue
        x, y, z, mode = TUCK[key]
        if i < 0:
            factor = np.sin(np.pi * np.r_[np.repeat(knots, 6), 1])
        else:
            h = guide[:, 1]
            factor = h if mode == 0 else np.sin(np.pi * 0.77 * h) if mode == 1 else 4 * h * (1 - h)
        p += 0.001 * factor[:, None] * np.array([x, y, z])
    return pieces + new_shoot(shape)


def crowns(scans):
    return grow(*survey(scans))


def leaflet_normals(p, tri):
    # Weight each triangle by its angle at this vertex. This bisects a
    # folded rib even where the number of vertices differs left and right.
    n = np.zeros_like(p)
    for i in range(3):
        a, b, c = p[np.roll(tri, -i, axis=1).T]
        u, v = b - a, c - a
        axis = np.cross(u, v)
        angle = np.arctan2(np.linalg.norm(axis, axis=1), (u * v).sum(1))
        np.add.at(n, tri[:, i], unit(axis) * angle[:, None])
    return unit(n)


def write(pieces, cache):
    import json

    index = []
    vertex = []
    labels = []
    optical = []
    count = 0
    for p, uv, tri, tint, tissue, branch, leaf, guide in pieces:
        index.extend(tri + count)
        labels.append([branch, leaf, count, len(p), len(tri)])
        count += len(p)
        n = normals(p, tri) if leaf < 0 else leaflet_normals(p, tri)
        assert np.isfinite(n).all() and (np.linalg.norm(n, axis=1) > 0.99).all()
        x, y, z = p.T
        h = (y - 0.414) / 1.16
        lateral = np.clip(np.hypot((x + 0.035 - 0.09 * h) / 1.69, z / 1.18) * 3.0, 0.0, 1.0)
        growth = np.clip(h / 1.28, 0.0, 1.0)
        swing = 0.34 * growth**2 + 0.10 * lateral * growth
        flutter = 0.45 * lateral * growth
        if leaf >= 0:
            flutter += 0.065 * guide[:, 1]
        tex = (6.5 + 1011 * uv / 2048) / [2816.0, 2048.0]
        vertex.extend(
            np.column_stack([p, n, tex, tint + np.zeros_like(n), np.full(len(p), tissue), swing, flutter])
        )
        # Parameterize the true signed distance to the central vein and
        # the length of this blade. Two bytes are free in the padded stream.
        shape = np.zeros((len(p), 4))
        if leaf >= 0:
            centre = p[guide[:, 0] == 0]
            _, rows = np.unique(guide[:, 1], return_inverse=True)
            radius = np.sign(guide[:, 0]) * np.linalg.norm(p - centre[rows], axis=1)
            distance = np.linalg.norm(np.diff(centre, axis=0), axis=1).sum()
            shape[:, :2] = guide
            shape[:, 2] = radius
            shape[:, 3] = distance
        optical.extend(shape)
    assert count == 5784, count
    assert len(index) <= 8987, len(index)
    np.asarray(vertex, "<f4").tofile(cache / "fronds.vert")
    np.asarray(index, "<u4").tofile(cache / "fronds.tri")
    np.asarray(optical, "<f4").tofile(cache / "fronds.veins")
    (cache / "fronds.json").write_text(json.dumps(labels))
    p = np.array(vertex)[:, :3]
    print("Foliage", len(index), p.min(0).round(4), p.max(0).round(4))

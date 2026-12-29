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


# Individual short stalks start within the swollen end of the petiole.
# Each sheet has two pairs of lateral rails across its broadest section.
# Extra stations at the neck and point keep their silhouette smooth.
def stations(shoots):
    # Allocate more stations to blades with longer, more curved midribs.
    scale = np.array(
        [
            sum(np.linalg.norm(np.diff(c[::4], axis=0), axis=1))
            for fan, path, blades in shoots
            for c, n, left, right in blades
        ]
    )
    demand = np.clip(scale - 0.102, 0.018, 0.266) ** 1.52
    for i in range(5):
        demand[13 * 5 + i] *= 1.24
    n = 11 + np.floor(demand * 270 / demand.sum()).astype(int)
    priority = np.argsort(-(11 + demand * 270 / demand.sum() - n))
    n[priority[: 1260 - n.sum()]] += 1
    # The fully unfolded five leaflets on the highest shoot see sky
    # through almost their entire perimeter. Keep the shared motion
    # buffer size by using fewer stations on short blades in the core.
    top = np.arange(65, 70)
    more = np.array([10, 10, 7, 5, 10])
    n[top] += more
    priority = np.argsort(scale)
    release = [k for k in priority if k // 5 not in (1, 9, 13, 16, 17)]
    n[release[: more.sum()]] -= 1
    detail = np.full_like(n, 6)
    detail[66] += 1
    detail[69] += 1
    detail[80] += 1
    detail[top] += more
    detail[release[: more.sum()]] -= 1
    return n.reshape(18, 5), detail.reshape(18, 5)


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
    out = np.vstack((spine[0], spine[0] + np.cumsum(s[:, None] * new, axis=0)))
    return out, roll * release, f(0.64, 1.1) * release


def grow(shape, shoots):
    pieces = []
    density, channels = stations(shoots)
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
        tangent = unit(np.gradient(line, axis=0))
        ax = np.eye(3)[np.argmin(np.abs(tangent[0]))]
        cross = []
        for t in tangent:
            ax = unit(ax - t * np.dot(ax, t))
            cross.append([ax, np.cross(t, ax)])
        d = np.arange(6) * np.pi / 3
        circular = np.column_stack([np.cos(d), np.sin(d)]) @ np.asarray(cross)
        size = r(0.89, 1.12) * np.clip(np.linalg.norm(line[-1] - line[0]) * 1.2 + 0.69, 0.88, 1.13)
        radius = (
            np.array([0.0055, 0.0053, 0.0048, 0.00435, 0.0039, 0.00365, 0.0035, 0.00425, 0.00775, 0.00675])
            * size
        )
        p = line[:, None, :] + circular * radius[:, None, None]
        p = np.vstack([p.reshape((-1, 3)), centre + 0.0048 * tangent[-1]])
        tri = faces(len(knots), 7)
        tri = tri % 7 % 6 + tri // 7 * 6
        cap = np.array([[54 + k, 54 + (k + 1) % 6, 60] for k in range(6)])
        tri = np.concatenate([tri, cap])
        uv = np.column_stack([np.tile(1964 + 8 * np.sin(d), len(knots)), np.repeat(1900 - 535 * knots, 6)])
        uv = np.vstack([uv, [1964, 1341]])
        tint = np.array([1.1, 1.26, 0.85]) * (0.82 + pale * 0.42)
        pieces.append((p, uv, tri, tint, 0.11, j, -1, np.zeros((len(p), 2))))
        for i, (c, n, l, rgt) in enumerate(blades):
            t, tex, extent, U = shape[fan][i]
            ts = layout(density[j, i], np.linalg.norm(c[-1] - path[0]))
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
                outline[2] *= 0.58
            outline[2:] *= np.clip(0.59 + 2.84 * ts[2:], 0.70, 1.0)
            asym = r(-0.105, 0.105)
            phase = r(0, 2 * np.pi)
            fold = r(0.185, 0.411)
            curl = r(-0.205, 0.189)
            rails = [3] * (len(ts) - 1) + [1]
            detail = np.argsort(abs(ts - 0.51))[: channels[j, i]]
            for k in detail:
                rails[k] = 5
            tissue = 0.635 + 0.345 * depth
            tint = (0.95 + depth * 0.14) * np.array(
                [0.85 + depth * 0.16, 1.19 + 0.49 * depth, 1.06 + 0.14 * depth]
            )
            p = []
            uv = []
            guide = []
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
                p.extend(row + g * (breadth[:, None] * wide[k] + edge[:, None] * normal[k]))
                s = np.clip(0.108 + h * 0.788, 0.11, 0.897)
                if fan == 3 and i == 2:
                    s = 0.169 + h * 0.522
                A = np.array([np.interp(s, t, a) for a in tex.T])
                E = np.array([np.interp(s, t, a) for a in extent.T])
                UV = A + (u * np.where(u < 0, E[0], E[1]) * (0.847 if k > 1 else 0.59))[:, None] * U
                uv.extend(UV)
                guide.extend(np.column_stack([u, h + u * 0]))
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
    return pieces


def crowns(scans):
    return grow(*survey(scans))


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
        n = normals(p, tri)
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

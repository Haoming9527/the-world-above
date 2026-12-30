"""Bind the short hems into knots and settle their free warps on the cover."""

import itertools

import numpy as np
from cloth import Support, perimeter, quads, ramp, strip, unit
from scipy.spatial import cKDTree

# The two edge intervals turn the long hems. Each remaining group of warp
# ends leaves the fabric as three to five twisted cords.
INTERVALS = 38


def counts(sign):
    rng = np.random.default_rng(1860 + sign)
    return rng.choice([3, 4, 5], size=INTERVALS, p=[0.075, 0.54, 0.385])


def transport(t, d, h):
    """Carry a section along the minimum rotation between tangents."""
    axis = np.cross(t, d)
    rotated = (
        h
        + np.cross(axis, h)
        + np.cross(axis, np.cross(axis, h)) / (1 + np.sum(t * d, axis=-1, keepdims=True))
    )
    return rotated, np.cross(rotated, d)


class Ends:
    def __init__(self, p, uv, idx):
        self.p = list(p)
        self.uv = list(uv)
        self.cords = []
        self.rng = np.random.default_rng(135)
        self.n = idx.size
        loop = perimeter(idx)
        first, last = uv[idx[4, 0], 1], uv[idx[-5, 0], 1]
        a, b = uv[loop], uv[np.roll(loop, -1)]
        open_end = (
            (np.abs(a[:, 0] - b[:, 0]) < 1e-8)
            & (np.minimum(a[:, 1], b[:, 1]) >= first)
            & (np.maximum(a[:, 1], b[:, 1]) <= last)
        )
        assert open_end.sum() == 2 * (INTERVALS - 2)
        cap = strip(loop + self.n, loop).reshape(2, len(loop), 3)[:, ~open_end]
        self.faces = list(np.r_[quads(idx), quads(idx)[:, ::-1] + self.n, cap.reshape(-1, 3)])
        for sign in (-1, 1):
            edge = idx[::-1, 0] if sign < 0 else idx[:, -1]
            self.knots(sign, p, uv, edge[4:-4])

    def ring(self, p, uv):
        start = len(self.p)
        self.p.extend(p)
        self.uv.extend(uv)
        return np.arange(start, len(self.p))

    def join(self, old, new):
        # Two horizontal rows per section. Zip unequal arc counts so all
        # cords share their first four vertices with the closed binding.
        a, b = old
        c, d = new
        self.faces.extend(
            [[a[0], b[0], c[0]], [b[0], d[0], c[0]], [b[-1], a[-1], d[-1]], [a[-1], c[-1], d[-1]]]
        )
        for first, last in ((b, d), (a[::-1], c[::-1])):
            x, y = len(first) - 1, len(last) - 1
            i = j = 0
            while i < x or j < y:
                if i < x and (i + 1) * y <= (j + 1) * x:
                    self.faces.append([first[i], first[i + 1], last[j]])
                    i += 1
                else:
                    self.faces.append([first[i], last[j + 1], last[j]])
                    j += 1

    def knots(self, sign, p, uv, edge):
        rng = self.rng
        warp = counts(sign)
        fold = (p[edge] + p[edge + self.n]) * 0.5
        center = (fold[1:] + fold[:-1]) * 0.5
        h = unit(np.diff(fold, axis=0))
        cross = p[edge] - p[edge + self.n]
        axis = unit(np.cross(cross[1:] + cross[:-1], h))
        down = np.array([0.0, -1.0, 0.0])
        tip = center + axis * 0.009
        space = cKDTree(tip).query(tip, k=2)[0][:, 1]
        comb = rng.normal(size=(len(axis), 3))
        comb = 0.27 * np.roll(comb, 1, 0) + 0.51 * comb + 0.22 * np.roll(comb, -1, 0)
        for j, (a, b) in enumerate(itertools.pairwise(edge)):
            end = int(warp[j + 1 if sign > 0 else -2 - j])
            old = np.array([[a + self.n, b + self.n], [a, b]])
            packing = np.clip(space[j] / 0.012, 0.55, 1)
            width = min(0.00099 * end, 0.362 * space[j])
            length = rng.uniform(0.0085, 0.0107)
            pitch = rng.uniform(-0.16, 0.16)
            inward = rng.uniform(0.18, 0.31)
            bend = rng.uniform(-0.00042, 0.00042)
            uv0, span = uv[a], uv[b] - uv[a]
            direction = np.array([sign, 0.0])
            for f, w, r, cells in [
                (0.34, 0.00329, 0.00175, 2),
                (0.67, 0.00468, 0.00287, 2),
                (1.0, width, 0.00109, end),
            ]:
                tangent = unit(axis[j] * (1 - f * inward) + down * f * inward)
                run = center[j] + f * length * unit(axis[j] + tangent) + bend * h[j] * f
                across, rise = transport(axis[j], tangent, h[j])
                x = np.cos(pitch * f) * across + np.sin(pitch * f) * rise
                y = np.cross(x, tangent)
                w = min(0.366 * space[j], w)
                r *= packing
                offsets = np.linspace(-1, 1, cells + 1)
                points, ties = [], []
                for side in [-1, 1]:
                    for u in offsets:
                        roll = 0.94 + 0.18 * (1 - u * u)
                        points.append(run + x * u * w + y * r * side * roll)
                        ties.append(
                            uv0 + span * (0.5 + 0.5 * u) + direction * (length * f + 0.00023 * side)
                        )
                new = self.ring(points, ties).reshape(2, cells + 1)
                self.join(old, new)
                old = new
            free = rng.uniform(0.037, 0.055)
            free += 0.0019 * np.sin(8.4 * uv0[1] + 2 * sign)
            lay = 0.208 * comb[j] + rng.normal(size=3) * 0.062
            for k in range(end):
                ids = old[:, k : k + 2]
                self.cords.append(
                    (
                        ids,
                        x,
                        tangent,
                        width,
                        width / end,
                        (2 * k + 1 - end) / end,
                        free + rng.uniform(-0.006, 0.005),
                        lay,
                        uv0 + span * ((k + 0.5) / end),
                        span / end,
                        direction,
                        length,
                    )
                )

    def tails(self, duvet):
        starts, h, t, width, radii, lane, reach, sweep, uv, span, side, lengths = [
            np.asarray(q) for q in zip(*self.cords)
        ]
        p = np.asarray(self.p)
        start = p[starts].mean(axis=(1, 2))
        rng = self.rng
        total = len(start)
        phase = rng.random((total, 1)) * 2 * np.pi
        lift = rng.uniform(-0.0018, 0.0018, (total, 1))
        drift = 0.043 * lane + rng.normal(size=total) * 0.017
        # Segment lengths decrease at the turn out of the knot. A little
        # retained comb direction in each group joins neighbouring threads.
        s = np.array([0.0, 0.14, 0.325, 0.54, 0.764, 1.0])
        u = (s[:-1] + s[1:]) * 0.5
        weight = np.exp(-reach[:, None] * u / rng.uniform(0.0043, 0.0095, (total, 1)))
        gravity = np.array([0.0, -1.0, 0.0])
        direction = unit(
            t[:, None, :] * weight[:, :, None]
            + gravity * (1 - weight[:, :, None])
            + (sweep + drift[:, None] * h)[:, None, :]
        )
        distance = reach[:, None] * np.diff(s)
        curve = np.repeat(start[:, None, :], len(s), axis=1)
        curve[:, 1:] += np.cumsum(direction * distance[:, :, None], axis=1)
        a, b = transport(t, gravity, h)
        bound = width * lane
        curve += (a - h)[:, None, :] * (ramp(s / 0.42)[None, :] * bound[:, None])[:, :, None]
        knot = np.r_[0, np.cumsum(np.diff(lane) < 0)]
        roll = rng.uniform(0, 2 * np.pi, size=(knot[-1] + 1, 1))[knot]
        wave = 0.00187 * s * np.sin(8.0 * s + roll)
        curl = 0.00132 * s * np.sin(8.6 * s + phase) + 0.00069 * s * s * np.sin(14.8 * s - phase) + wave
        curve += (lift * s + curl)[:, :, None] * b[:, None, :]
        curve += (0.00124 * s * np.sin(7.8 * s + phase) + 1.26 * wave)[:, :, None] * a[:, None, :]
        radii = np.minimum(radii, 0.00099)
        thick = (
            rng.uniform(0.00098, 0.00132, (total, 1))
            * (1 + 0.061 * np.sin(10.0 * s + phase))
            * (1 - 0.115 * s * s)
        )
        thick[:, -1] *= 0.69
        thick[:, 0] = radii
        thick[:, 1] *= np.clip(radii / 0.00091, 0.72, 1.0)
        # Close the mouths of the knots for contact queries only. In the
        # exported mesh these openings join the fabric to the free cords.
        caps = []
        for lower, upper in starts:
            a0, b0 = lower
            c0, d0 = upper
            caps.extend([[a0, c0, d0], [a0, d0, b0]])
        knots = Support(p, np.r_[self.faces, caps])
        curve = settle(curve, thick, duvet, knots, lane, unit(a + h))
        turns = rng.uniform(-0.76, 0.76, (total, 1)) * s + 0.17 * np.sin(8 * s + phase) * s
        signs = np.array([[-1, -1], [1, -1], [-1, 1], [1, 1]])
        rounds = []
        for j in range(1, len(s)):
            tangent = unit(curve[:, min(j + 1, len(s) - 1)] - curve[:, j - 1])
            h, _ = transport(t, tangent, h)
            t = tangent
            upright = np.cross(h, t)
            angle = turns[:, j, None]
            x = h * np.cos(angle) + upright * np.sin(angle)
            y = np.cross(x, tangent)
            dims = (
                np.stack([x * 0.76, y * 0.625], axis=1)
                * thick[:, j, None, None]
                * (0.81 if j == 1 else 1.0)
            )
            points = curve[:, j, None, :] + signs @ dims
            # Shade each fine cord as a continuous elliptic cylinder.
            # Its surface normal follows the gradient of the ellipse.
            radial = unit(signs @ np.stack([x / 0.76, y / 0.625], axis=1))
            rounds.append(radial.reshape(-1, 3))
            coords = (uv + side * (lengths + reach * s[j])[:, None])[:, None, :]
            coords = (
                coords
                + span[:, None, :] * signs[:, 0:1] * 0.33
                + side[:, None, :] * signs[:, 1:2] * 0.00022
            )
            new = self.ring(points.reshape(-1, 3), coords.reshape(-1, 2)).reshape(total, 2, 2)
            for old, ring in zip(starts, new):
                self.join(old, ring)
            starts = new
        tips = self.ring(curve[:, -1] + t * 0.00116, uv + side * (lengths + reach + 0.00116)[:, None])
        for end, (lower, upper) in zip(tips, starts):
            a, b = lower
            c, d = upper
            self.faces.extend([[a, c, end], [c, d, end], [d, b, end], [b, a, end]])
        return np.vstack([*rounds, t])


def dot(a, b):
    return np.einsum("ij,ij->i", a, b)


def pairs(curve):
    # Each centerline segment is a capsule. Broad phase against its
    # midpoint and the AABB of the two ends, refreshed as the yarn settles.
    a, b = curve[:, :-1].reshape(-1, 3), curve[:, 1:].reshape(-1, 3)
    ctr = (a + b) * 0.5
    box = np.abs(a - b) * 0.5 + 0.0029
    m = curve.shape[1] - 1
    i, j = cKDTree(ctr).query_pairs(0.021, output_type="ndarray").T
    live = (i // m != j // m) & np.all(np.abs(ctr[i] - ctr[j]) < box[i] + box[j], axis=1)
    return i[live] + i[live] // m, j[live] + j[live] // m


def separate(curve, radii, active):
    # Project the closest points of two finite segments, sharing the
    # correction between the four endpoints. Knot endpoints are fixed.
    pts = curve.reshape(-1, 3)
    width = curve.shape[1]
    i, j = active
    a, b = pts[i], pts[j]
    u = pts[i + 1] - a
    v = pts[j + 1] - b
    w = a - b
    uu, uv, vv, uw, vw = dot(u, u), dot(u, v), dot(v, v), dot(u, w), dot(v, w)
    s = np.clip((uv * vw - vv * uw) / np.maximum(1.0e-19, uu * vv - uv * uv), 0, 1)
    t = np.clip((uv * s + vw) / vv, 0, 1)
    s = np.clip((uv * t - uw) / uu, 0, 1)
    # The first section opens directly from the flat seam of the knot.
    # Exclude their shared edge, and include the two emerging fibres.
    s = np.maximum(s, 0.24 * (i % width == 0))
    t = np.clip((uv * s + vw) / vv, 0.24 * (j % width == 0), 1)
    s = np.clip((uv * t - uw) / uu, 0.24 * (i % width == 0), 1)
    direction = w + s[:, None] * u - t[:, None] * v
    dist = np.sqrt(dot(direction, direction))
    shield = radii[i] + s * (radii[i + 1] - radii[i]) + radii[j] + t * (radii[j + 1] - radii[j])
    shortage = shield - dist
    pick = shortage > 0
    if not np.any(pick):
        return
    s, t, i, j = s[pick], t[pick], i[pick], j[pick]
    away = direction[pick] * (shortage[pick] / np.maximum(1.0e-12, dist[pick]))[:, None]
    s0 = (1 - s) * (i % width != 0)
    t0 = (1 - t) * (j % width != 0)
    force = 0.46 * away / (s * s + t * t + s0 * s0 + t0 * t0)[:, None]
    for ids, value in [(i, s0), (i + 1, s), (j, -t0), (j + 1, -t)]:
        np.add.at(pts, ids, value[:, None] * force)


def settle(curve, thick, duvet, knots, lane, across):
    lengths = np.linalg.norm(np.diff(curve, axis=1), axis=2)
    span = curve.shape[1] - 1
    x = curve.copy()
    gap = thick * 1.015 + 0.000235
    radius = (thick * 1.04 + 0.000041).copy()
    radius[:, 0] = thick[:, 0]
    # March along the starting curves so a long loose end encountering
    # a tight return always finds the outside of the correct layer.
    for j in range(1, span + 1):
        d, n = duvet.near(x[:, j])
        x[:, j:] += n[:, None, :] * np.maximum(0, gap[:, j] - d)[:, None, None]
    # Work in material space. Retain a little of the lay set by the comb
    # while gravitational load draws the ends over the support.
    adjacent = np.flatnonzero(np.diff(lane) > 0)
    spacing = (thick[adjacent, 1] + thick[adjacent + 1, 1]) * 0.88
    h = across[adjacent]
    dl, dr = lengths[:, :-1, None], lengths[:, 1:, None]
    bend = (dr * curve[:, :-2] + dl * curve[:, 2:]) / (dl + dr) - curve[:, 1:-1]
    t = np.array([0.25, 0.5, 0.75])[None, None, :, None]
    reserve = (1 - t[..., 0]) * gap[:, :-1, None] + t[..., 0] * gap[:, 1:, None]
    for step in range(100):
        memory = max(0, 1 - step / 63) ** 0.5
        x[:, 1:] += 0.082 * memory * (curve[:, 1:] - x[:, 1:])
        x[:, 1:, 1] -= 0.00037 * memory
        # A thread has modest bending stiffness. Remove sharp kinks that
        # could appear at a change in contact direction.
        mid = (dr * x[:, :-2] + dl * x[:, 2:]) / (dl + dr)
        x[:, 1:-1] += 0.146 * memory * (mid - x[:, 1:-1] - bend)
        ids = range(span) if step % 2 else reversed(range(span))
        for j in ids:
            q = x[:, j + 1] - x[:, j]
            correction = 0.84 * q * (1 - lengths[:, j] / np.linalg.norm(q, axis=1))[:, None]
            if j:
                x[:, j] += 0.5 * correction
                correction *= 0.5
            x[:, j + 1] -= correction
        if step % 5 == 0:
            active = pairs(x)
        separate(x, radius.ravel(), active)
        # Keep the exit order until the fibres have cleared their shared
        # edge. After the first free section they can pass one another.
        bound = dot(x[adjacent + 1, 1] - x[adjacent, 1], h)
        move = 0.46 * np.maximum(spacing - bound, 0)[:, None] * h
        x[adjacent, 1] -= move
        x[adjacent + 1, 1] += move
        # Comb the last few ends back inside the bed's 1.85 m envelope,
        # allowing for the width of a cord beyond its centreline.
        x[:, :, 0] = np.clip(x[:, :, 0], -0.9234, 0.9234)
        d, n = duvet.near(x[:, 1:])
        x[:, 1:] += n * np.maximum(0, gap[:, 1:] - d)[:, :, None]
        d, n = knots.near(x[:, 1:3])
        x[:, 1:3] += n * np.maximum(0, gap[:, 1:3] - d)[:, :, None]
        if step % 4 == 3:
            m = (1 - t) * x[:, :-1, None, :] + t * x[:, 1:, None, :]
            d, n = duvet.near(m)
            shift = 0.45 * n * np.maximum(0, reserve - d)[:, :, :, None]
            kd, kn = knots.near(m[:, 1:3])
            shift[:, 1:3] += 0.45 * kn * np.maximum(0, reserve[:, 1:3] - kd)[:, :, :, None]
            x[:, 1:] += np.sum(t * shift, axis=2)
            x[:, 1:-1] += np.sum((1 - t) * shift, axis=2)[:, 1:]
    extent = np.linalg.norm(np.diff(x, axis=1), axis=2) / lengths
    print("    warp extension %", np.round(np.percentile(100 * (extent - 1), [0, 1, 50, 99, 100]), 2))
    assert np.max(abs(extent - 1)) < 0.015
    return x


def hem(points, coords, idx, duvet):
    ends = Ends(points, coords, idx)
    rounds = ends.tails(duvet)
    return np.asarray(ends.p), np.asarray(ends.uv), np.asarray(ends.faces), rounds

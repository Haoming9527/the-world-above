"""Short knotted warp ends, grown continuously out of the throw's selvedge."""

import itertools

import numpy as np
from cloth import unit
from scipy.spatial import cKDTree


def sample_hem(surface):
    # A cheap contact field for the tuft guides. Only the two sleeves
    # nearest the mattress edge can touch the fringe.
    samples = []
    for s in surface:
        for a, b, c in [(s[:-1, :-1], s[:-1, 1:], s[1:, 1:]), (s[:-1, :-1], s[1:, :-1], s[1:, 1:])]:
            near = (np.abs(a[:, :, 0]) > 0.73) & (a[:, :, 2] < -0.25)
            aa, bb, cc = [p[near] for p in (a, b, c)]
            for i in range(11):
                for j in range(11 - i):
                    samples.append(aa + (i * (bb - aa) + j * (cc - aa)) * 0.1)
    return cKDTree(np.vstack(samples))


def guide_fit(target, prior, guide_rng, start, tangent, down):
    # Choose a low potential-energy curve from a family of elastic yarn
    # bundles. Curvature decreases as the thread becomes vertical. Cloth
    # beneath the tuft and adjacent knots constrain its free fall.
    trials = 420
    step = 0.002
    s = np.arange(0, 0.068, step)[:, None]
    length = guide_rng.uniform(0.0035, 0.100, (trials, 1, 1))
    length[: trials // 3] *= 0.38
    drift = guide_rng.normal(size=(trials, 1, 3)) * np.linspace(0.015, 0.46, trials)[:, None, None]
    drift[:, :, 1] = 0
    drift[-trials // 3 :, :, 0] = np.sign(start[0]) * np.abs(drift[-trials // 3 :, :, 0]) + 0.25
    blend = np.exp(-np.maximum(0, s[1:] - 0.5 * step - 0.003) / length)
    motion = unit(tangent * blend + down * (1 - blend) + drift * np.sqrt(1 - blend))
    q = np.tile(start, (trials, len(s), 1))
    q[:, 1:] += step * np.cumsum(motion, axis=1)
    gravity = q[:, -1, 1] - start[1]
    twist = np.sum(drift**2, axis=(1, 2)) * 0.016
    energy = gravity + twist + np.abs(length[:, 0, 0] - 0.012) * 0.056
    shield = np.minimum(1, s[:, 0] / 0.005)
    envelope = np.maximum(np.abs(q[:, :, 0]) - 0.9213, 0)
    bed = np.maximum(0.0051 * shield - target.query(q, distance_upper_bound=0.008)[0], 0)
    others = np.vstack(prior)
    others = others[np.sum((others - start) ** 2, axis=1) > 0.003**2]
    passages = np.maximum(0.0106 * shield - cKDTree(others).query(q, distance_upper_bound=0.014)[0], 0)
    err = (envelope**2 + 4.0 * bed**2 + passages**2).sum(axis=1)
    pick = np.argmin(energy + err * 2e5)
    path = q[pick]

    def at(dist):
        index = dist / step
        i = int(index)
        return path[i] + (path[i + 1] - path[i]) * (index - i)

    return at, path


def orientation(d, t, h, v):
    # Rotation with the least twist between two unit tangents.
    axis = np.cross(t, d)

    def rotate(a):
        return a + np.cross(axis, a) + np.cross(axis, np.cross(axis, a)) / (1 + t.dot(d))

    return rotate(h), rotate(v)


def hem(p, uv, idx, faces, bed):
    # Each opening in the end hem is necked into a small knot and split
    # into three warp bundles. Existing vertices close the root of each knot.
    # The bundles hang away from the filaments they extend. Their inclination
    # eases from the exit tangent of the drape to the local gravity vector.
    rng = np.random.default_rng(123)
    guide_rng = np.random.default_rng(418)
    target = sample_hem(bed)
    count = len(p)
    n = idx.size
    extra = []
    coords = []
    out = []
    g = np.array([0, -1.0, 0])

    def ring(points, tex):
        nonlocal count
        start = count
        extra.extend(points)
        coords.extend(tex)
        count += len(points)
        return np.arange(start, count)

    def band(a, b):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            out.extend([[a[i], a[j], b[i]], [a[j], b[j], b[i]]])

    # Align the cyclic order of each cut with the corresponding cap.
    for sign in (-1, 1):
        hemline = idx[::-1, 0] if sign == -1 else idx[:, -1]
        crease = (p[hemline] + p[hemline + n]) * 0.5
        origin = (crease[1:] + crease[:-1]) * 0.5
        forward = unit(
            np.cross(
                (p[hemline[1:]] - p[hemline[1:] + n]) + (p[hemline[:-1]] - p[hemline[:-1] + n]),
                crease[1:] - crease[:-1],
            )
        )
        prior = [origin]
        for j, (j0, j1) in enumerate(itertools.pairwise(hemline)):
            root = np.array([j0 + n, j0, j1, j1 + n])
            corners = p[root]
            start = corners.mean(axis=0)
            h = unit(corners[2] + corners[3] - corners[0] - corners[1])
            v = unit(corners[1] + corners[2] - corners[3] - corners[0])
            t = unit(np.cross(v, h))
            v = np.cross(h, t)
            begin, end = uv[j0], uv[j1]
            span = end - begin
            offset = np.array([sign, 0])

            # Reserve room where the knot on the next part of a folded
            # edge will sit, so two returns can slide past one another.
            future = origin[j + 1 :] + forward[j + 1 :] * 0.007
            provisional = [*prior, future]
            guide, path = guide_fit(target, provisional, guide_rng, start, t, g)
            prior.append(path)
            d = unit(guide(0.0061) - guide(0.0001))
            dh, dv = orientation(d, t, h, v)
            run = guide(0.0061)
            width = rng.uniform(0.00387, 0.00435)
            radius = rng.uniform(0.0013, 0.00165)
            points = [run + (k / 1.5 - 1) * width * dh + y * radius * dv for y in (-1, 1) for k in range(4)]
            tex = [
                begin + span * (k / 3) + offset * (0.0061 + y * 0.0002) for y in (-1, 1) for k in range(4)
            ]
            join = ring(points, tex).reshape(2, 4)
            l, r = join
            a, b, c, e = root
            out.extend(
                [
                    [a, b, l[0]],
                    [b, r[0], l[0]],
                    [b, c, r[2]],
                    [b, r[2], r[1]],
                    [b, r[1], r[0]],
                    [c, r[3], r[2]],
                    [c, e, r[3]],
                    [e, l[3], r[3]],
                    [e, a, l[1]],
                    [e, l[1], l[2]],
                    [e, l[2], l[3]],
                    [a, l[0], l[1]],
                ]
            )
            overall = rng.uniform(0.043, 0.056)
            for k in range(3):
                prev = [l[k], r[k], r[k + 1], l[k + 1]]
                spread = rng.uniform(1.0, 1.15)
                length = overall + rng.uniform(-0.005, 0.006)
                twist = rng.uniform(-0.66, 0.66)
                drift = rng.normal() * 0.0016
                phase = rng.random() * 6.28
                for step, s in enumerate((0.013, length * 0.58, length, length + 0.00084)):
                    a = s / length
                    d = unit(guide(s + 0.0001) - guide(s))
                    dh, dv = orientation(d, t, h, v)
                    center = guide(s) + (k - 1) * width / 1.5 * (1 + a * (spread - 0.95)) * dh
                    center += dv * (a * drift + 0.00082 * np.sin(phase + 6.12 * a))
                    if step == 3:
                        last = ring([center], [begin + span * ((k + 0.5) / 3) + offset * s])[0]
                        for i in range(4):
                            out.append([prev[i], prev[(i + 1) % 4], last])
                        continue
                    angle = twist * a
                    x = np.cos(angle) * dh + np.sin(angle) * dv
                    y = -np.sin(angle) * dh + np.cos(angle) * dv
                    rw = rng.uniform(0.00076, 0.00122) * (1 - 0.14 * a)
                    rh = rng.uniform(0.0007, 0.00101) * (1 - 0.11 * a)
                    sides = [(-1, -1), (-1, 1), (1, 1), (1, -1)]
                    points = [center + x * (cw * rw) + y * (ch * rh) for cw, ch in sides]
                    tex = [
                        begin + span * ((k + 0.5 + cw * 0.32) / 3) + offset * (s + ch * 0.0002)
                        for cw, ch in sides
                    ]
                    curr = ring(points, tex)
                    band(prev, curr)
                    prev = curr
    return np.r_[p, extra], np.r_[uv, coords], np.r_[faces, out]

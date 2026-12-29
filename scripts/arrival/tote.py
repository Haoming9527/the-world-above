"""Lian's well-repaired canvas tote. Gravity acts downward along the warp."""

import numpy as np
from maps import tote_atlas
from model import Pattern, facing, field, noise, normal, ramp
from scipy.interpolate import CubicHermiteSpline

X = 0.502
Y = 1.756
R = 27
C = 30
STRAPS = (C // 2 - 7, C // 2 + 7)
WRAP = 6


def body(front):
    # Two panels, with a tapered gusset growing towards the base. The
    # sides sag below the paired attachment points at the mouth.
    seed = 153 if front else 257
    s, r = np.meshgrid(np.linspace(-1, 1, C + 1), np.linspace(0, 1, R + 1))
    shift = 0.003 + 0.008 * r + 0.004 * np.sin(8 * r)
    span = 0.157 - 0.023 * r**2 - 0.0035 * np.cos(7 * r + 3)
    x = X + shift + s * span
    y0 = 1.467 + 0.023 * s - 0.018 * ramp((abs(s) - 0.5) / 0.5) - 0.018 * (1 - ramp(abs(s) / 0.47))
    y1 = 1.118 + 0.009 * s + 0.007 * s**2 + 0.005 * np.sin(4 * s + 0.342)
    y = y0 * (1 - r) + y1 * r
    seam = 0.097 + 0.011 * s + 0.004 * np.cos(3.5 * s + 5 * r) + 0.004 * np.sin(7 * r)
    depth = (0.034 + 0.017 * r) * np.maximum(0, 1 - s**8) ** 0.526
    depth *= np.sqrt(np.maximum(0, 1 - r**9))
    z = seam + depth * (1 if front else -1)
    bias = ramp((1 - r) / 0.12) * ramp((1 - abs(s)) / 0.13)
    z += (0.0082 * noise(seed, s.shape, (4.7, 2.13)) + 0.0035 * noise(seed + 2, s.shape, (1.6, 3))) * bias
    y += 0.005 * noise(seed + 1, s.shape, (3.35, 4)) * bias
    return np.stack([x, y, z], axis=-1)


def drape():
    cloth = Pattern()
    hold = np.full((R + 1, C + 1), 0.0034)
    hold[0] = 0.0084
    for a in STRAPS:
        hold[:2, a - 1 : a + 2] = 0.722
    f = cloth.piece("front", body(True), hold=hold, give=0.029, bend=0.096, skin=0.0049)
    cloth.piece(
        "back",
        body(False),
        [((slice(None), 0), f[:, 0]), ((slice(None), -1), f[:, -1]), ((-1, slice(None)), f[-1])],
        hold=hold,
        give=0.025,
        bend=0.096,
        skin=0.0049,
    )
    return cloth.solve(
        "tote", [[0, 1, -0.03, 1, 1, 0.03, 0.001], [0.2, 1, 0.14, 0.138, 1, 0.14, 0.004]], 103
    )


def straps(m, p, front):
    # One continuous tape per face. Twist each straight run from the
    # panel into the curved contact arc across the top of the oak peg.
    sign = 1 if front else -1
    name = "front" if front else "back"
    edges = []
    for i, side in zip(STRAPS, (-1, 1)):
        tape = p[:-1, i - 1 : i + 2].copy()
        tape[:, :, 2] += 0.0029 * sign
        tape[0, :, 2] += 0.0015 * sign
        edges.append(tape)
    z = 0.130 if front else 0.086
    angles = np.linspace(np.pi, 0, WRAP * 2 + 1)
    radius = 0.00190 + 0.013 - 0.002 * (z - 0.034) / 0.126
    center = np.stack([X + radius * np.cos(angles), Y + radius * np.sin(angles), z + 0 * angles], axis=1)
    width = np.array([-0.0125, 0, 0.0125])
    crown = center[:, None, :] + np.array([0, 0, sign]) * width[None, :, None]
    u = np.linspace(0, 1, 17)[:, None, None]
    runs = []
    for i, side in enumerate((-1, 1)):
        stitched = edges[i][0]
        anchor = crown[0 if i == 0 else -1]
        if i:
            anchor = anchor[::-1]
        a, b = stitched[1], anchor[1]
        tangent0 = (b - a) * [1.28, 1, 1]
        tangent1 = np.array([0, b[1] - a[1], 0])
        center = CubicHermiteSpline([0.0, 1.0], [a, b], [tangent0, tangent1])(u.ravel())
        # A tape rotates around its tension axis. Width stays constant.
        theta = np.pi * 0.5 * ramp((u - 0.098) / 0.885) ** 0.88
        theta += 0.137 * np.sin(6.26 * u) * sign
        r = np.concatenate([np.cos(theta), 0 * theta, -side * sign * np.sin(theta)], axis=2)
        path = center[:, None, :] + r * width[None, :, None]
        path[0] = stitched
        path[-1] = anchor
        runs.append(path)
    web = np.concatenate([edges[0][:0:-1], runs[0][:-1], crown, runs[1][-2::-1, ::-1], edges[1][1:, ::-1]])
    v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(web[:, 1], axis=0), axis=1))]
    # Fold over the long edges. The warp stays continuous around the
    # contact arc and ends under a bar tack at the bottom of the bag.
    n = -sign * normal(web)
    lower = web - 0.00164 * n
    h = R - 1
    for region in (slice(0, h), slice(-h, None)):
        lower[region] = web[region] - np.array([0, 0, 0.00164 * sign])
    for i, panel in enumerate((web, lower)):
        for j in range(0, len(panel) - 1, 18):
            q = panel[j : j + 19]
            uv = field(q.shape, (0.079, 0.456, 0.025, 0.245))
            t = v[j : j + len(q)] - v[j]
            uv[:, :, 1] = 0.456 + 0.245 * t[:, None] / t[-1]
            m.grid("canvas", name + " strap", q, uv=uv, n=-sign * n[j : j + len(q)], flip=front != (i > 0))
    for j in (0, 2):
        seam = np.stack([web[:, j], lower[:, j]], axis=1)
        m.grid("canvas", name + " strap hem", seam, (0.085, 0.458, 0.004, 0.24), flip=front != (j > 0))
    for j in (0, -1):
        seam = np.stack([web[j], lower[j]])
        m.grid("canvas", name + " strap end", seam, (0.079, 0.456, 0.025, 0.0016), flip=front != (j < 0))


def pouch(m, p):
    # The reinforced patch is stitched along both sides and at its base.
    q = p[9:-1, 9:22].copy()
    s, r = np.meshgrid(np.linspace(0, 1, q.shape[1]), np.linspace(0, 1, q.shape[0]))
    q[:, :, 2] += (
        0.00089
        + 0.012 * np.sin(np.pi * s) ** 0.7 * (1 - ramp(r))
        + 0.00141 * np.sin(12 * s) * np.sin(s * np.pi) * np.sin(np.pi * r)
    )
    m.grid("canvas", "pear pocket", q, (0.201, 0.434, 0.163, 0.236))
    base = p[9:-1, 9:22]
    for i in (0, -1):
        hem = np.stack([q[:, i], base[:, i]], axis=1)
        m.grid("canvas", "pocket seam", hem, (0.205, 0.434, 0.002, 0.217), flip=i == 0)
    hem = np.stack([q[-1], base[-1]])
    m.grid("canvas", "pocket bottom", hem, (0.204, 0.664, 0.163, 0.002))
    facing(m, "canvas", "pocket opening", q, 1, (0.201, 0.434, 0.163, 0.004), 0.00078)


def build(m):
    dye = tote_atlas()
    m.maps["canvas"] = dye.info
    cut = drape()
    for front in (True, False):
        name = "front" if front else "back"
        rect = (0.008 if front else 0.381, 0.008, 0.35, 0.405)
        p = cut[name]
        dye.lift(p, rect, not front)
        m.grid("canvas", name + " tote", p, rect, flip=not front)
        straps(m, p, front)
        if front:
            pouch(m, p)
    edge = np.concatenate([cut["front"][:, :-1], cut["back"][:, ::-1]], axis=1)
    facing(m, "canvas", "rim", edge, 1, (0.008, 0.008, 0.718, 0.003), 0.0021)

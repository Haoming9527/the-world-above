"""Lian's waxed-cotton orchard jacket. Side seams, shoulders and sleeves are sewn."""

import numpy as np
from model import Pattern, facing, field, noise, normal, ramp, smooth, snap, unit

CX = 0.012
CZ = 0.122
R = 40
S = 16
NECK = 5
ARM = 12
SUPPORTS = [
    [0, 1.03, -0.052, 1.1, 1.03, 0.052, 0.001],
    [-0.545, 1.18, 0.197, 0.18, 1.15, 0.197, 0.003],
    [0.895, 1.15, 0.155, 0.184, 1.15, 0.155, 0.003],
]


def shoulder(x):
    return 1.653 - 0.072 * (np.abs(x) / 0.212) ** 1.29 - 0.033 * x


def body(side, back=False):
    # The neck is low at the front and shallow at the back. A rounded
    # scye begins at each shoulder and ends at the underarm.
    s, r = np.meshgrid(np.linspace(0, 1, S + 1), np.linspace(0, 1, R + 1))
    arm = ARM / R
    neck = NECK / S
    shape = s.shape
    seed = 21 if side > 0 else 391
    if back:
        seed += 7
    opening = (0.014 + 0.023 * (1 - ramp(r / 0.25)) + 0.027 * ramp((r - 0.62) / 0.38)) * (
        1 - ramp(s / 0.68)
    )
    opening = opening * ramp(r / 0.26) + 0.025 * np.maximum(0, 1 - s / neck) * (1 - ramp(r / 0.26))
    if back:
        opening = 0
    width = 0.192 + 0.061 * r + 0.012 * np.sin(2.98 * r)
    x = s * width + opening
    yTop = shoulder(s * 0.192) - (0.006 if back else 0.083) * (1 - ramp(s / neck))
    hem = 0.895 + 0.014 * side * s + 0.011 * np.sin(s * 7.4 + side) + 0.017 * (1 - s) ** 2
    y = yTop * (1 - r) + hem * r
    fan = 1 - ramp((s - 0.60) / 0.4)
    scye = np.sin(np.pi * np.minimum(r / arm, 1))
    zBase = CZ + 0.003 * side * s + 0.016 * np.sin(r * 3.64) * s
    depth = (0.063 + 0.013 * s) * ramp(r / 0.195) + 0.044 * (1 - ramp(s / neck)) * (1 - ramp(r / 0.17))
    depth = depth * (1 - s**7) ** 0.56 + 0.061 * scye * s**7
    depth = np.maximum(depth, 0.029 * ramp(r / 0.027))
    z = zBase + (-1 if back else 1) * depth
    # Small biases in the cut direct long tension folds away from the
    # shoulder. The pressure solve gathers the extra width between seams.
    x = (
        x * side
        + 0.013 * np.sin(3.37 * r + 0.72) * r
        + 0.011 * noise(seed + 1, shape, (4.3, 2.3)) * ramp(r / 0.41)
    )
    x += 0.014 * np.sin(5.37 * r + 1.3) * fan * ramp(r / 0.17)
    y += 0.005 * noise(seed + 2, shape, (2.7, 3.5)) * ramp(r / 0.18)
    z += 0.014 * noise(seed + 3, shape, (5.6, 1.29)) * ramp(r / 0.21) * (0.53 + 0.47 * fan)
    z += 0.0048 * noise(seed + 5, shape, (1.32, 2.3)) * ramp(r / 0.24)
    p = np.stack([CX + x, y, z], axis=-1)
    return p


def jacket():
    cloth = Pattern()
    back = np.concatenate([body(-1, True)[:, ::-1], body(1, True)[:, 1:]], axis=1)
    # Ease the centre back across the spine.
    back[:, S - 2 : S + 3] = smooth(back, 0.78)[:, S - 2 : S + 3]
    r = np.linspace(0, 1, R + 1)[:, None]
    hold = 0.00165 + 0.009 * (1 - ramp(r / 0.17))
    hold[0] = 0.83
    b = cloth.piece("back", back, hold=hold, give=0.029, skin=0.0061)
    for side in (-1, 1):
        name = "left" if side < 0 else "right"
        seam = b[:, S::side]
        u = body(side)
        u[0, NECK:] = back[0, S::side][NECK:]
        u[ARM:, -1] = back[ARM:, S::side][:, -1]
        hold = 0.00193 + 0.006 * (1 - ramp(r / 0.25))
        hold[0] = 0.81
        front = cloth.piece(
            name,
            u,
            [((0, slice(NECK, None)), seam[0, NECK:]), ((slice(ARM, None), -1), seam[ARM:, -1])],
            hold=hold,
            give=0.036,
            skin=0.0061,
        )
        # The sleeve is a tube sewn to the two halves of the armhole.
        ring = np.r_[front[:ARM, -1], seam[ARM::-1, -1]]
        origin = np.asarray(cloth.points)[ring]
        steps = 33
        theta, t = np.meshgrid(np.linspace(0, 2 * np.pi, 2 * ARM + 1), np.linspace(0, 1, steps))
        seed = 149 if side < 0 else 227
        envelope = np.sin(t * np.pi) ** 0.87

        def rip(offset, seed=seed, shape=t.shape):
            a = noise(seed + offset, shape, (2.33, 1.75))
            a[:, -1] = a[:, 0]
            return a

        w = 0.038 + 0.011 * t
        shift = 0.006 if side > 0 else 0.001
        x = CX + side * (0.229 + 0.047 * t - shift * ramp((t - 0.57) / 0.43) + w * np.cos(theta))
        z = CZ + 0.016 + 0.062 * t + (0.067 - 0.035 * t) * np.sin(theta)
        x += 0.006 * rip(1) * envelope
        z += 0.012 * rip(2) * envelope + 0.007 * rip(5) * ramp(t / 0.24)
        y = (0.938 if side > 0 else 0.984) + 0.006 * np.cos(theta) + 0.016 * side * np.sin(theta)
        growth = 1 - np.exp(-t * 6.32)
        x = origin[None, :, 0] * (1 - growth) + x * growth
        z = origin[None, :, 2] * (1 - growth) + z * growth
        y = origin[None, :, 1] * (1 - t) + t * y + envelope * 0.011 * rip(3)
        sleeve = np.stack([x, y, z], axis=-1)
        sleeve[:, -1] = sleeve[:, 0]
        ringIndex = np.arange(len(cloth.points), len(cloth.points) + (steps - 1) * (2 * ARM), 2 * ARM)
        cloth.piece(
            name + "Sleeve",
            sleeve,
            [((0, slice(None)), ring), ((slice(1, None), -1), ringIndex)],
            hold=0.0028 + 0.003 * ramp(t / 0.35),
            bend=0.072,
            give=0.022,
            skin=0.0061,
        )
    x = np.linspace(-0.173, 0.173, 80)
    bar = np.c_[CX + x, shoulder(x) - 0.015, np.full_like(x, CZ), np.full_like(x, 0.00999)]
    cut = cloth.solve("jacket", SUPPORTS, 150, bar)
    fit(cut)
    return cut


def fit(cut):
    # Resolve contact at the narrow underarm gussets. The arm opening
    # moves with both panels, while the sleeve hangs on the outer side.
    for sign, name in [(-1, "left"), (1, "right")]:
        front = cut[name]
        back = cut["back"][:, S::sign]
        sleeve = cut[name + "Sleeve"]

        def divide(p, sign=sign):
            h = p[..., 1]
            return 0.187 + 0.003 * np.sin(17 * h + sign) + 0.048 * ramp((1.60 - h) / 0.61)

        for panel in (front, back):
            x = sign * (panel[..., 0] - CX)
            border = divide(panel)
            d = border - 0.006 - x
            panel[..., 0] = CX + sign * (border - 0.006 - 0.5 * (d + np.sqrt(d * d + 0.009**2)))
            panel[: ARM + 1, -1, 0] = CX + sign * divide(panel[: ARM + 1, -1])
        # Share the depth of the side seam between front and back.
        # This also preserves some room for the pocket linings.
        w = ramp(np.linspace(-0.02, 1, R - ARM + 1) / 0.25)
        center = 0.5 * (front[ARM:, -3, 2] + back[ARM:, -3, 2])
        for panel in (front, back):
            z = panel[ARM:, :, 2]
            z[:, -1] = z[:, -1] * (1 - w) + center * w
            z[:, -2] = z[:, -2] * (1 - w) + (0.43 * center + 0.57 * z[:, -3]) * w
        x = (sleeve[..., 0] - CX) * sign
        border = divide(sleeve)
        d = x - border - 0.006
        sleeve[..., 0] = CX + sign * (border + 0.006 + 0.5 * (d + np.sqrt(d * d + 0.011**2)))
        front[ARM - 1, -1] = 0.68 * front[ARM - 1, -1] + 0.16 * (front[ARM - 2, -1] + front[ARM, -1])
        # Lay the shoulder seam precisely onto the hanger, letting
        # the front and back turn smoothly over opposite sides.
        for panel, direction in ((front, 1), (back, -1)):
            for j in range(NECK, S + 1):
                x = (j / S) * 0.192
                a = np.array([CX + x * sign, shoulder(x * sign) - 0.001, CZ])
                if j == S:
                    a[1] -= 0.0084
                panel[0, j] = a
                panel[1, j] = a + [0, -0.0052, direction * 0.0175]
                panel[2, j] = 0.7 * panel[2, j] + 0.3 * (a + [0, -0.026, direction * 0.029])
        # The neckline must roll over the shoulder instead of cutting
        # inside the hanger along the seam's diagonal.
        back[1, NECK - 1, 2] = min(back[1, NECK - 1, 2], CZ - 0.022)
        back[1, NECK - 1, 1] = max(back[1, NECK - 1, 1], back[0, NECK - 1, 1] - 0.0102)
        sleeve[0] = np.vstack([front[:ARM, -1], back[ARM::-1, -1]])
        # Canvas cuffs are folded over and hold an opening, even under
        # the weight of the loose sleeve above.
        angle, t = np.meshgrid(np.linspace(0, 2 * np.pi, 2 * ARM + 1), np.linspace(0, 1, len(sleeve)))
        target = np.stack(
            [
                CX + sign * (0.277 + 0.044 * np.cos(angle) - 0.004 * np.sin(angle)),
                (0.916 if sign > 0 else 0.972)
                + 0.014 * np.sin(angle) * sign
                + 0.008 * np.cos(angle)
                + (1 - t) * 0.455,
                0.198 + 0.028 * np.sin(angle) + 0.008 * np.cos(angle) - 0.009 * (1 - t),
            ],
            axis=-1,
        )
        cuff = ramp((t - 0.731) / 0.246)[..., None]
        sleeve[:] = sleeve * (1 - cuff) + target * cuff
        from scipy.ndimage import gaussian_filter

        for q in [1.12, 0.79]:
            relaxed = gaussian_filter(sleeve[:, :-1], (q, q, 0), mode=("nearest", "wrap", "nearest"))
            blend = (1 - ramp(t[1:, :-1] / 0.33))[..., None]
            sleeve[1:, :-1] = sleeve[1:, :-1] * (1 - blend) + relaxed[1:] * blend
        # The side seam lays flat inside the cuff. Retain a small part of
        # the section's width at the elbow, where the cloth is compressed.
        for j in [0, 2]:
            width = 0.27 * ramp((t - 0.16) / 0.25) * ramp((1 - t) / 0.21)
            sleeve[:, :, j] += (target[:, :, j] - sleeve[:, :, j]) * width
        sleeve[:, -1] = sleeve[:, 0]


def build(model):
    from maps import jacket_atlas

    dye = jacket_atlas()
    model.maps["coat"] = dye.info
    cut = jacket()
    for sign, name in [(-1, "left"), (1, "right")]:
        dye.lift(cut[name], (0.01 if sign < 0 else 0.305, 0.01, 0.275, 0.74), sign < 0)
        dye.lift(cut[name + "Sleeve"], (0.012 if sign < 0 else 0.544, 0.777, 0.508, 0.651), sign > 0)
    dye.lift(cut["back"], (0.6, 0.01, 0.553, 0.74), True)
    for side, name in [(-1, "left"), (1, "right")]:
        u = cut[name]
        model.grid("coat", name, u, (0.01 if side < 0 else 0.305, 0.01, 0.275, 0.74), flip=side < 0)
        sleeve = cut[name + "Sleeve"]
        model.grid(
            "coat",
            name + " sleeve",
            sleeve,
            (0.012 if side < 0 else 0.544, 0.777, 0.508, 0.651),
            flip=side > 0,
            join=True,
        )
    model.grid("coat", "back", cut["back"], (0.6, 0.01, 0.553, 0.74), flip=True)
    collar(model, cut)
    trim(model, cut)


def collar(m, cut):
    # The corduroy facing turns up from the neck opening then rolls out
    # over both shoulders. The pointed ends stand proud of the placket.
    from scipy.interpolate import PchipInterpolator

    path = np.vstack(
        [cut["left"][0, :NECK], cut["back"][0, S - NECK : S + NECK], cut["right"][0, NECK::-1]]
    )
    from maps import corduroy

    m.maps["cord"] = corduroy()
    # Keep the seam continuous while refining the silhouette of the fold.
    knots = np.linspace(-1, 1, len(path))
    s = np.linspace(-1, 1, 3 * len(path) - 2)
    path = np.stack([np.interp(s, knots, path[:, i]) for i in range(3)], axis=1)
    stations = [0, 0.15, 0.32, 0.51, 0.69, 0.86, 1]

    def curve(v):
        return PchipInterpolator(stations, v)(abs(s))

    x = curve([0, 0.036, 0.063, 0.099, 0.125, 0.104, 0.054])
    y = curve([1.589, 1.590, 1.618, 1.645, 1.626, 1.544, 1.505])
    z = curve([0.028, 0.026, 0.052, 0.084, 0.148, 0.198, 0.191])
    x += 0.003 * np.sin(s * 7.1) * s + 0.0037 * np.sin(s * 5)
    y += -0.011 * s - 0.005 * np.sin(8.21 * s)
    z += 0.0048 * s + 0.0029 * np.sin(6 * s)
    edge = np.stack([CX + x * np.sign(s), y, z], axis=-1)
    section = np.linspace(0, 1, 15)[:, None, None]
    collar = path * (1 - section) + edge * section
    collar[:, :, 1] += (0.020 + 0.018 * abs(s)) * np.sin(section[:, :, 0] * np.pi) ** 0.70
    collar[:, :, 2] += 0.016 * np.sin(section[:, :, 0] * np.pi) * ramp((abs(s) - 0.51) / 0.19)
    # Finish all three exposed edges of the facing. The loose tips
    # curl differently because the jacket is seldom fastened.
    uv = field(collar.shape, (0, 0, 0.532, 0.114))
    n = -normal(collar)
    m.grid("cord", "rolled collar", collar[1:], uv=uv[1:], n=-n[1:], flip=True)

    # Stitch every third root vertex to the coarser coat panel. No
    # intermediate vertex is left hanging in the middle of a seam.
    def seam(p):
        return np.vstack([p[0, ::3], p[1]])

    faces = []
    for i in range(len(knots) - 1):
        a = i * 3 + len(knots)
        faces.extend([[i, a, a + 1], [i, a + 1, i + 1], [i + 1, a + 1, a + 2], [i + 1, a + 2, a + 3]])
    m.add("cord", "neck seam", seam(collar), faces, seam(uv), n=-seam(n), flip=True)

    def hem(a):
        return np.vstack([a[:-1, 0], a[-1, :-1], a[::-1, -1]])

    line = hem(collar)
    inward = -hem(n)
    tangents = unit(np.gradient(line, axis=0))
    away = unit(np.cross(tangents, inward))
    if away[len(away) // 2, 1] > 0:
        away = -away
    roll = np.linspace(0, np.pi, 4)[:, None, None]
    strip = line + 0.00186 * ((1 - np.cos(roll)) * inward + np.sin(roll) * away)
    m.grid(
        "cord", "rolled edge", strip, (0, 0.105, 0.756, 0.008), flip=np.sum(normal(strip)[0] * inward) > 0
    )


def pocket(m, side, name, front, rows, cols, rect, depth, flap=False):
    # A separate open patch extends from a stitched U. Small folds run
    # along the mouth, where the tape stiffens the outer edge.
    p = front[rows, cols].copy()
    u, v = np.meshgrid(np.linspace(0, 1, p.shape[1]), np.linspace(0, 1, p.shape[0]))
    lip = (1 - ramp(v)) if not flap else ramp(v)
    offset = 0.00145 + 0.00212 * lip
    drape = depth * np.sin(np.pi * u) ** 0.45 * (0.23 + 0.77 * lip)
    if not flap:
        drape *= 1 - ramp((v - 0.64) / 0.36)
    drape += 0.0021 * np.sin(9 * u + v * 1.8) * np.sin(u * np.pi) ** 0.6 * lip
    if flap:
        drape += 0.0003 + 0.023 * ramp((v - 0.15) / 0.47)
    p += offset[:, :, None] * normal(front)[rows, cols] * side
    p[:, :, 2] += drape
    m.grid("coat", name, p, rect, flip=side < 0)
    if not flap:

        def seam(q):
            return np.vstack((q[:-1, 0], q[-1, :-1], q[:0:-1, -1], q[:1, -1]))

        m.grid(
            "binding",
            name + " stitches",
            np.stack([seam(p), seam(front[rows, cols])]),
            (0, 0, 0.515, 0.003),
            flip=side < 0,
        )
    q = p[::-1] if flap else p
    x, y, w, d = rect
    facing(
        m,
        "coat",
        name + " edge",
        q,
        side * (-1 if flap else 1),
        (x, y + (d if flap else 0), w, 0.004),
        0.0025,
    )
    if flap:
        row, col = p.shape[0] - 2, p.shape[1] // 2
        snap(m, name + " stud", p[row, col], normal(p)[row, col] * side)


def trim(m, cut):
    tag = cut["back"][1:3, S - 2 : S + 3].copy()
    tag[:, :, 2] += 0.00104
    m.grid("coat", "laundry mark", tag, (1.133, 0.907, 0.074, 0.034))
    for sign, label in [(-1, "left"), (1, "right")]:
        front = cut[label]
        arm = cut[label + "Sleeve"]
        y0 = 0.019 if sign < 0 else 0.334
        pocket(
            m,
            sign,
            label + " cargo patch",
            front,
            slice(24, 36),
            slice(3, 15),
            (1.177, y0, 0.154, 0.185),
            0.015,
        )
        if sign < 0:
            pocket(
                m,
                sign,
                label + " flap",
                front,
                slice(22, 27),
                slice(3, 15),
                (1.177, y0 + 0.201, 0.154, 0.067),
                0.004,
                True,
            )
        else:
            pocket(
                m,
                sign,
                label + " chest pocket",
                front,
                slice(10, 18),
                slice(4, 14),
                (1.177, 0.582, 0.124, 0.121),
                0.009,
            )
        # Double front plackets and turned hems.
        band = front[:, :3].copy()
        band[1:, :, 2] += [0.00168, 0.0031, 0.00164]
        m.grid(
            "coat",
            label + " placket",
            band,
            (1.354 if sign > 0 else 1.4, 0.015, 0.032, 0.737),
            flip=sign < 0,
        )
        if sign < 0:
            normals = normal(band) * sign
            for i in [5, 11, 17, 23, 29, 35]:
                snap(m, f"front button {i}", band[i, 1], normals[i, 1])
        facing(m, "binding", label + " opening", band.transpose(1, 0, 2), -sign, (0, 0, 0.724, 0.006))
        facing(m, "binding", label + " cuff", arm[::-1], sign, (0, 0, 0.31, 0.007), 0.0043)
        # Let the cuff tab curve with the closed sleeve rather than
        # placing a planar metal stud over a fabric texture.
        u = arm[-4:-1, :9].copy()
        n = -sign * normal(arm)[-4:-1, :9]
        u += n * np.linspace(0.0011, 0.0036, 9)[None, :, None]
        m.grid("coat", label + " tab", u, (1.121, 0.801, 0.104, 0.036), flip=sign > 0)
        snap(m, label + " cuff stud", u[1, 6], n[1, 6], 0.0059)
    bottom = np.concatenate(
        [cut["left"][::-1, :-1], cut["back"][::-1, :-1], cut["right"][::-1, ::-1]], axis=1
    )
    facing(m, "binding", "hem", bottom, 1, (0, 0, 1.04, 0.006))

"""Braided wheat-straw sun hat. Profile in mm. The front third overhangs the shelf."""

import numpy as np
from maps import straw_tile
from model import normal, ramp, unit

X = 0.354
Z = 0.191
Y = 1.912
N = 68
A = np.linspace(0, 2 * np.pi, N + 1)
F = np.cos(A)
S = np.sin(A)
PROFILE = [
    [183, 3.2],
    [172, 3.55],
    [154, 4.2],
    [135, 6.3],
    [117, 8.1],
    [103, 9.67],
    [99, 10.6],
    [96.4, 12.1],
    [94.8, 14.5],
    [94.25, 17.4],
    [93.5, 23],
    [92.4, 48],
    [91.7, 62],
    [89.33, 74],
    [85.21, 87],
    [79.51, 98],
    [71, 107],
    [60, 114],
    [47, 119],
    [33, 122],
    [21, 123.6],
    [10.2, 124],
    [4.1, 124.2],
]


def point(r, h):
    edge = ramp((r - 104) / 79)
    # Two low spots either side of the brim and a third at the back.
    # The part beyond the shelf carries an upward crimp from handling.
    bend = 0.69 * np.sin(4 * A + 0.57) + 0.32 * np.cos(7 * A + 1.41)
    rise = 7.9 * (F - 0.21) ** 2 * ramp((F + 1) / 0.47)
    radius = r * (1 + 0.0024 * bend) + edge * (1.7 * np.sin(3 * A + 0.51) + 0.8 * np.sin(8 * A + 1))
    x = radius * S * 0.963
    z = radius * F * 1.029
    y = h + (rise - 1.3 + bend * 0.75) * edge + 0.51 * bend * ramp((r - 8) / 48)
    y += 1.42 * np.sin(3 * A + 1.91) * ramp((h - 49) / 50) * ramp((r - 11) / 51)
    y -= 2.45 * np.exp(-(((x + 17) / 18) ** 2) - ((z - 33) / 46) ** 2) * ramp((h - 48) / 44)
    return 0.001 * np.stack([x, y, z], axis=-1) + np.array([X, Y, Z])


def top(m, name, p, flip):
    edge = p[-1, :-1]
    center = np.mean(edge, axis=0)
    q = np.vstack([edge, center])
    uv = q[:, [0, 2]] - [X, Z]
    ids = np.arange(N)
    f = np.c_[ids, np.roll(ids, -1), np.full(N, N)]
    m.add("straw", name, q, f, uv, flip=flip)


def build(m):
    m.maps["straw"] = straw_tile()
    p = np.stack([point(r, h) for r, h in PROFILE])
    n = -normal(p)
    n[:, 0] = n[:, -1] = unit(n[:, 0] + n[:, -1])
    b = p - 0.00286 * n
    correction = np.maximum(0, Y - b[:, :, 1])
    p[:, :, 1] += correction
    b[:, :, 1] += correction
    lengths = np.r_[0, np.cumsum(np.mean(np.linalg.norm(np.diff(p, axis=0), axis=2), axis=1))]
    for src, flip, name in ((p, True, "outside"), (b, False, "inside")):
        for j, k, turns in ((0, 3, 19), (3, 6, 14), (6, 16, 11), (16, 18, 7), (18, 20, 4), (20, 22, 2)):
            # Finish a row at each change of braid count. The density
            # follows the shrinking circumference up to the centre.
            s = src[j : k + 1]
            num = max(1, round((lengths[k] - lengths[j]) / 0.0064))
            u, v = np.meshgrid(
                np.linspace(0, 0.0512 * turns, N + 1),
                (lengths[j : k + 1] - lengths[j]) / (lengths[k] - lengths[j]) * 0.0064 * num,
            )
            m.grid("straw", name + " braid", s, uv=np.stack([u, v], axis=2), n=-n[j : k + 1], flip=flip)
        top(m, name + " knot", src, not flip)
    direction = unit((p[0] + b[0]) - (p[1] + b[1]))
    rim = np.stack([b[0], 0.5 * (p[0] + b[0]) + 0.0011 * direction, p[0]])
    m.grid("straw", "turned edge", rim, (0, 0, 0.0512 * 20, 0.0039), flip=True, join=True)
    # Woven hat band with lapped edges and a turned keeper.
    ribbon = np.stack(
        [
            point(r, y)
            for r, y in [
                (93.91, 21),
                (94.92, 21),
                (95.38, 21.7),
                (95.16, 23.6),
                (94.34, 39),
                (94.19, 49.4),
                (93.92, 51.1),
                (93.31, 51.43),
                (92.58, 51.38),
            ]
        ]
    )
    m.grid("ribbon", "band", ribbon, (0, 0, 0.587, 0.033), flip=True, join=True)
    tab = ribbon[:, 4:8].copy()
    tab[:, :, 0] += 0.00228 * S[4:8]
    tab[:, :, 2] += 0.00228 * F[4:8]
    tab[0, :, 1] -= 0.00183
    tab[-1, :, 1] += 0.00186
    tab[:, :, 1] += np.linspace(-0.001, 0.001, 4)
    tab = np.concatenate([ribbon[:1, 4:8], tab, ribbon[-1:, 4:8]], axis=0)
    m.grid("ribbon", "keeper", tab, (0.033, 0.026, 0.027, 0.036), flip=True)

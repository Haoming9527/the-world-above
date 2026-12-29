"""Garden slip-ons. Last profiles and tread dimensions below are in millimetres."""

import numpy as np
from maps import shoe_maps
from model import quads, ramp, unit
from scipy.interpolate import CubicSpline

# Positive X is the inside edge of the left shoe.
LAST = [
    (-4, 134),
    (17, 129),
    (31, 114),
    (35, 88),
    (36, 54),
    (39, 20),
    (49, -28),
    (54, -66),
    (50, -103),
    (34, -128),
    (12, -138),
    (-10, -134),
    (-33, -118),
    (-50, -88),
    (-55, -50),
    (-50, -10),
    (-44, 27),
    (-43, 61),
    (-41, 95),
    (-30, 123),
    (-4, 134),
]
OPENING = [
    (-4, 128),
    (12, 124),
    (24, 114),
    (28, 99),
    (29, 82),
    (28, 64),
    (26, 44),
    (25, 28),
    (22, 6),
    (13, -8),
    (0, -12),
    (-13, -9),
    (-22, 6),
    (-26, 28),
    (-31, 45),
    (-35, 62),
    (-36, 79),
    (-35, 99),
    (-29, 114),
    (-19, 124),
    (-4, 128),
]
N = 64


def profile(data):
    return CubicSpline(np.linspace(0, 1, len(data)), data, bc_type="periodic")(np.linspace(0, 1, N + 1))


def outward(p):
    a = p[:-1]
    b = np.roll(a, -1, axis=0) - np.roll(a, 1, axis=0)
    u = unit(np.stack([-b[:, 1], b[:, 0]], axis=1))
    return np.vstack([u, u[0]])


def wall(p, h):
    return np.stack([p[:, 0], np.broadcast_to(h, len(p)), p[:, 1]], axis=1)


def bed_height(p):
    x, z = p.T
    arch = 6 * np.exp(-(((z - 35) / 34) ** 2)) * ramp((x + 18) / 42)
    cup = 2.4 * ramp((z - 83) / 43)
    return 15.7 + 14.3 * ramp((z + 48) / 113) + 9 * ramp((-z - 84) / 59) + arch + cup


def underside(z):
    return (
        6.1
        + 11.3 * ramp((-z - 82) / 60)
        + 11.4 * ramp((z - 7) / 42) * ramp((76 - z) / 18)
        + 1.65 * ramp((z - 110) / 26)
    )


def welt(z):
    return 12.4 + 14.6 * ramp((z + 44) / 115) + 10.7 * ramp((-z - 83) / 57)


class Clog:
    def __init__(self, m, left, x, z, yaw):
        self.left = left
        self.label = "left clog" if left else "right clog"
        s = 1 if left else -1
        c, d = np.cos(yaw), np.sin(yaw)
        self.matrix = 0.001 * np.array([[s * c, 0, -s * d], [0, 1, 0], [d, 0, c]])
        self.origin = np.array([x, 0, z])
        self.m = m
        self.outer = profile(LAST)
        self.inner = profile(OPENING)
        self.on = outward(self.outer)
        self.inn = outward(self.inner)
        self.sole()
        self.upper()
        self.tread()

    def world(self, p):
        return p @ self.matrix + self.origin

    def loop(self, material, name, rings, v=None):
        p = np.stack(rings)
        if v is None:
            v = np.r_[0, np.cumsum(np.mean(np.linalg.norm(np.diff(p, axis=0), axis=2), axis=1))]
        u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(self.outer, axis=0), axis=1))]
        u = 0.676 * u / u[-1] + 0.002
        uv = np.stack(np.meshgrid(u, 0.001 * np.array(v)), axis=2)
        self.m.grid(material, self.label + " " + name, self.world(p), uv=uv, flip=self.left, join=True)

    def fill(self, edge):
        rows = []
        for f in [1, 0.89, 0.66, 0.405, 0.17]:
            q = edge * f
            y = bed_height(q) + 2.7 * ramp((f - 0.78) / 0.22)
            rows.append(wall(q, y))
        p = np.concatenate([r[:-1] for r in rows])
        center = np.array([[0.0, 0.0]])
        y = bed_height(center)[0]
        p = np.vstack([p, [0, y, 0]])
        ids = np.arange(N * len(rows)).reshape(len(rows), -1)
        faces = quads(np.c_[ids, ids[:, 0]])
        f = np.r_[faces, np.c_[ids[-1], np.full(N, len(p) - 1), np.roll(ids[-1], -1)]]
        uv = np.c_[0.062 + 0.001 * p[:, 0] * (1 if self.left else -1), 0.144 - 0.001 * p[:, 2]]
        self.m.add("insole", self.label + " insole", self.world(p), f, uv, flip=self.left)

    def sole(self):
        # A stiff tread band under a fine moulding seam.
        o, n = self.outer, self.on
        foot = o - 3.5 * n
        z = o[:, 1]
        h = welt(z)
        low = underside(foot[:, 1])
        self.footprint = foot
        self.loop(
            "outsole", "heel", [wall(o - 2 * n, low + 0.45), wall(o - n, h - 1.27), wall(o - 0.67 * n, h)]
        )
        height = h + 16.2 - 5.7 * ramp((z - 14) / 62)
        self.chine = wall(o - 1.46 * n, height)
        self.loop(
            "boot",
            "welt",
            [
                wall(o - 0.67 * n, h),
                wall(o - 0.04 * n, h + 0.41),
                wall(o + 0.14 * n, h + 1.11),
                wall(o - 0.74 * n, h + 1.72),
                wall(o - 0.54 * n, h + 2.42),
                wall(o + 0.36 * n, h + 2.99),
                wall(o + 0.6 * n, h + 4.21),
                wall(o + 0.48 * n, height - 2.4),
                wall(o + 0.11 * n, height - 1.12),
                wall(o - 0.53 * n, height - 0.31),
                self.chine,
            ],
            [1.0, 1.7, 2.4, 3.0, 3.8, 4.7, 5.5, 11.5, 12.8, 13.6, 14.6],
        )

    def upper(self):
        o, n, i, t = self.outer, self.on, self.inner, self.inn
        arc = i + 1.83 * t
        top = 59 + 62 * (1 - ramp((i[:, 1] + 13) / 99)) ** 1.29
        last_in = wall(i - 2.8 * t, top - 5.6)
        bottom = o - 1.46 * n
        a = self.chine[:, 1]
        rows = [self.chine]
        v = [14.6]
        for f in [0.037, 0.093, 0.17, 0.257, 0.366, 0.492, 0.624, 0.747, 0.853, 0.932, 0.971, 1]:
            # The lid rises sharply over the instep. The vamp has a low
            # toe and a curved crease where it bends during a step.
            toe = ramp((-o[:, 1] + 52) / 144)
            shape = (1 - toe) * f + toe * (0.317 * np.sqrt(f) + 0.683 * f**2.91)
            height = a + (top - 5.6 - a) * shape
            q = (1 - f) * bottom + f * arc
            q += (np.sin(np.pi * f) ** 0.91 * (1.72 + 2.25 * toe))[:, None] * n
            crease = np.exp(-(((q[:, 1] + 45 + 0.171 * q[:, 0]) / 5.28) ** 2)) * 0.84
            height -= crease * np.sin(f * np.pi) ** 2
            rows.append(wall(q, height))
            v.append(14.6 + f * 106.2)
        # Small relief on the edge of the throat gives grip when pulling
        # the heel on with a wet hand.
        for x, y in [
            (2.24, -5),
            (2.67, -4.6),
            (2.76, -1.12),
            (2.26, 0.1),
            (1.31, 0.69),
            (-0.39, 0.85),
            (-1.7, 0.38),
            (-2.6, -0.61),
            (-2.92, -1.66),
            (-2.8, -5.6),
        ]:
            rows.append(wall(i + x * t, top + y))
            v.append(v[-1] + np.linalg.norm(rows[-1] - rows[-2], axis=1).mean())
        self.loop("boot", "upper", rows, v)
        lining = [last_in]
        root = o - 5.37 * n
        base = wall(root, bed_height(root) + 2.7)
        for row in rows[2:13][::-1][1:]:
            q = row[:, [0, 2]] - 4.84 * n
            u = wall(q, row[:, 1] - 4.31 * ramp((-o[:, 1] + 51) / 114))
            lining.append(u)
        lining.append(base)
        self.loop("lining", "lining", lining)
        self.fill(root)

    def tread(self):
        # The bottoms and sidewalls of all ten lugs share a connected
        # sole. Z sections follow the ends and bevels of each moulded rib.
        # A continuous edge strip closes around the curved last.
        contour = self.footprint
        start = contour[:-1, 1]
        end = contour[1:, 1]
        ribs = [
            (-131, -118),
            (-113, -94),
            (-90, -72),
            (-68, -49),
            (-45, -26),
            (-22, -5),
            (-1, 14),
            (68, 86),
            (90, 108),
            (112, 127),
        ]
        stations = [(start.max() - 0.6, 0.0), (start.min() + 0.6, 0.0)]
        for a, b in ribs:
            stations.extend(
                [
                    (a, 0),
                    (a + 0.39, 0.093),
                    (a + 1.64, 0.92),
                    (a + 2.5, 1.0),
                    (b - 2.5, 1.0),
                    (b - 1.64, 0.92),
                    (b - 0.39, 0.093),
                    (b, 0),
                ]
            )
        stations.extend([(34, 0.0), (49, 0.0), (61, 0.0)])
        sections = []
        outer = []
        loc = []
        for z, drop in sorted(stations, reverse=True):
            j = np.flatnonzero((start > z) != (end > z))
            frac = (z - start[j]) / (end[j] - start[j])
            x = contour[j, 0] * (1 - frac) + contour[j + 1, 0] * frac
            ix = np.argsort(x)
            lo, hi = x[ix]
            heel = 1.24 if z > 52 else 0
            shoulder = min((hi - lo) * 0.045, 0.25 + heel * 0.19)
            outer.append([[lo + shoulder, underside(z), z], [hi - shoulder, underside(z), z]])
            inset = min((hi - lo) * 0.144, 1.47 + heel + 1.42 * drop)
            x1, x2 = lo + inset, hi - inset
            y = underside(z) * (1 - drop) + drop * 10 * ramp((-z - 82) / 57)
            sections.append([[x1, y, z], [x2, y, z]])
            loc.append((j + frac)[ix])
        for j, delta in [(0, -0.84), (-1, 0.84)]:
            for q in sections[j]:
                q[2] += delta
        p = np.vstack([wall((self.outer - 2 * self.on)[:-1], underside(start) + 0.45), *outer, *sections])
        order = np.argsort(np.ravel(loc))
        ids = np.arange(N, N + 2 * len(sections)).reshape(-1, 2)
        contact = ids + 2 * len(sections)
        inner = ids.ravel()[order]
        lug = contact.ravel()[order]
        strip = quads(np.stack([np.r_[inner, inner[0]], np.r_[lug, lug[0]]]))
        f = np.r_[quads(contact), strip]
        times = np.sort(np.ravel(loc))
        # Start at the last ring sample before the first outer corner.
        inner = np.r_[inner[-1], inner]
        edge = []
        a = b = 0
        while a < N or b < len(times):
            if b < len(times) and times[b] < a + 1:
                edge.append([a % N, inner[b], inner[b + 1]])
                b += 1
            else:
                edge.append([a % N, inner[b], (a + 1) % N])
                a += 1
        self.m.add(
            "outsole",
            self.label + " tread",
            self.world(p),
            np.r_[f, edge],
            p[:, [0, 2]] * 0.001,
            flip=not self.left,
        )


def build(m):
    shoe_maps(m)
    Clog(m, True, 0.422, 0.195, -0.134)
    Clog(m, False, 0.592, 0.238, 0.211)

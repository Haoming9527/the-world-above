"""Seams, press creases and dyes in cloth coordinates.

The solver handles folds at the centimetre scale. Below that, lay narrow
creases along the local tensile direction. Allow fans to start at hems or
grow out from the depression in the used pillowcase. All dye patterns and
relief are independent of the light direction and the camera.
"""

import json
import subprocess
from functools import lru_cache

import cv2
import numpy as np
from cloth import CACHE, HERE, flat, ramp
from fringe import INTERVALS, counts
from PIL import Image
from scipy.ndimage import gaussian_filter
from wool import weave


@lru_cache(maxsize=1)
def catalog():
    out = subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            'import {surfaceCatalog} from "../../src/surfaces/catalog.js";console.log(JSON.stringify(surfaceCatalog))',
        ],
        cwd=HERE,
    )
    return json.loads(out)


def linear(rgb):
    c = np.float32(rgb) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def srgb(rgb):
    return 255 * np.where(rgb <= 0.0031308, 12.92 * rgb, 1.055 * np.maximum(rgb, 0) ** (1 / 2.4) - 0.055)


def direction(rgb):
    v = np.float32(rgb) - 127.5
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1.0e-8)


def bytes_rgb(rgb):
    return np.rint(rgb).clip(0, 255).astype(np.uint8)


def check_bands(path, panel):
    """Measure the decoded border in mm at each end of the cut cloth."""
    data = linear(Image.open(path).convert("RGB"))
    light = data @ np.float32([0.2126, 0.7152, 0.0722])
    step = panel[2] * 1000 / light.shape[1]
    u = (np.arange(light.shape[1]) + 0.5) * step + panel[0] * 1000
    rows = np.arange(len(light))
    shifts = []
    # The 111 mm meeting of the pale and dark bands is the highest
    # contrast transition. Interpolate the half-contrast crossing to
    # separate the intended slow meander from single-row aliasing.
    for field in (light, light[:, ::-1]):
        pale = field[:, (u > 98) & (u < 106)].mean(axis=1)
        dark = field[:, (u > 113) & (u < 117)].mean(axis=1)
        assert (pale - dark).mean() > 0.45
        half = 0.5 * (pale + dark)
        mask = (u > 106) & (u < 115)
        values = field[:, mask]
        first = np.argmax(values < half[:, None], axis=1)
        assert np.all(first > 0)
        left = values[rows, first - 1]
        right = values[rows, first]
        edge = u[mask][first] - step * (half - right) / (left - right)
        assert abs(edge.mean() - 111) < 0.5
        shifts.append(np.quantile(abs(np.diff(edge)), 0.95))
    print(f"    {path.name:<29} 95th percentile edge step in mm {shifts[0]:.3f}, {shifts[1]:.3f}")
    assert max(shifts) < 0.32


def write_texture(fn, rgb, normal=False):
    # Both tiers quantize tangent vectors directly. Conventional lossy
    # WebP subsamples the two slope channels and blurs the fine yarn.
    path = CACHE / fn
    size = (rgb.shape[1] // 2, rgb.shape[0] // 2)
    dye = fn == "throw-dye.webp"
    method = 5 if dye else 4
    if normal:
        rgb7 = bytes_rgb(np.rint((np.float32(rgb) - 128) / 7) * 7 + 128)
        Image.fromarray(rgb7).save(path, lossless=True, method=6, quality=90)
        half = cv2.resize(direction(rgb), size, interpolation=cv2.INTER_AREA)
        half /= np.maximum(np.linalg.norm(half, axis=-1, keepdims=True), 1.0e-8)
        compact = bytes_rgb(half * 127.5 + 127.5)
    else:
        Image.fromarray(rgb).save(path, quality=96 if dye else 88, method=method)
        compact = bytes_rgb(srgb(cv2.resize(linear(rgb), size, interpolation=cv2.INTER_AREA)))
    small = CACHE / ("compact-" + fn)
    if not normal:
        Image.fromarray(compact).save(small, quality=95 if dye else 87, method=method)
    else:
        rgb9 = bytes_rgb(np.rint((np.float32(compact) - 128) / 9) * 9 + 128)
        Image.fromarray(rgb9).save(small, lossless=True, method=6, quality=90)
        for source, asset in ((rgb, path), (compact, small)):
            decoded = np.asarray(Image.open(asset).convert("RGB"))
            cosine = np.sum(direction(decoded) * direction(source), axis=-1)
            rms = np.mean(np.rad2deg(np.arccos(cosine.clip(-1, 1))) ** 2) ** 0.5
            print(f"    {asset.name:<29} normal RMS error {rms:.2f} degrees")
            assert rms < (1.4 if asset == path else 1.8)


def source(fiber, channel):
    name = HERE.parent.parent / "public" / "surfaces" / f"{fiber}-{channel}.webp"
    return np.asarray(Image.open(name).convert("RGB"), dtype=np.float32)[::-1].copy()


def compress_pattern(surface, w, d):
    # Coarse-scale Cauchy-Green metric. Compression is perpendicular to
    # the long tongue of a crease, shear steers it off the yarn axes.
    stepu = w / (surface.shape[1] - 1)
    stepv = d / (surface.shape[0] - 1)
    pu = gaussian_filter(np.gradient(surface, stepu, axis=1), [1.25, 1.25, 0])
    pv = gaussian_filter(np.gradient(surface, stepv, axis=0), [1.25, 1.25, 0])
    gu = np.sum(pu * pu, axis=-1)
    gv = np.sum(pv * pv, axis=-1)
    sh = np.sum(pu * pv, axis=-1)
    k = 0.5 * (gu + gv - np.hypot(gu - gv, 2 * sh))
    a = 0.5 * np.arctan2(2 * sh, gu - gv)
    return np.clip(1 - np.sqrt(np.maximum(k, 0)), 0, 0.4), a


# Densities of the stored maps relative to the physical cloth patterns.
# This is deliberately lower than the independent micro-weave/basecolor tiles.
sizes = {
    "left": (832, 576, 285),
    "right": (832, 576, 3),
    "accent": (576, 416, 15),
    "duvet": (1536, 1664, 63),
    "throw": (1536, 448, 99),
    "sheet": (1216, 1536, 14),
}


class Textile:
    def __init__(self, tag, uv, surface=None):
        nu, nv, seed = sizes[tag]
        self.tag = tag
        self.rng = np.random.default_rng(seed)
        self.nu, self.nv = nu, nv
        self.uv = flat(uv)
        self.origin = self.uv.min(axis=0)
        self.w, self.d = self.uv.max(axis=0) - self.origin
        self.su, self.sv = self.w / nu, self.d / nv
        self.u, self.v = np.meshgrid(
            (np.arange(nu, dtype=np.float32) + 0.5) * self.su,
            (np.arange(nv, dtype=np.float32) + 0.5) * self.sv,
        )
        self.relief = np.zeros((nv, nu), np.float32)
        self.fiber = "weave" if tag in ("accent", "throw") else "linen"
        self.edge = np.minimum.reduce([self.u, self.w - self.u, self.v, self.d - self.v])
        self.sizes = [*self.origin, self.w, self.d]
        self.sizes = [float(v) for v in self.sizes]
        self.extension = 56 if tag == "throw" else 0
        self.sizes[0] -= self.extension * self.su
        self.sizes[2] += self.extension * 2 * self.su
        self.info = {"panel": self.sizes}
        if surface is None:
            self.sheet()
        else:
            self.panels(surface)
        self.bake()

    def fiber_tile(self, channel):
        w, d = catalog()[self.fiber]["meters"]
        a = source(self.fiber, channel)
        tile_w, tile_d = int(w / self.su + 0.5), int(d / self.sv + 0.5)
        if channel == "c":
            tile = srgb(cv2.resize(linear(a), (tile_w, tile_d), interpolation=cv2.INTER_AREA))
        else:
            tile = cv2.resize(a, (tile_w, tile_d), interpolation=cv2.INTER_AREA)
        sx = int(np.rint((self.origin[0] % w) / self.su))
        sz = int(np.rint((self.origin[1] % d) / self.sv))
        return np.tile(tile, (self.nv // tile_d + 3, self.nu // tile_w + 3, 1))[
            sz : sz + self.nv, sx : sx + self.nu
        ]

    def rough(self, length):
        y = self.rng.normal(
            size=(max(3, int(self.d / length + 0.5)), max(3, int(self.w / length + 0.5)))
        ).astype(np.float32)
        return cv2.resize(y, (self.nu, self.nv), interpolation=cv2.INTER_CUBIC)

    def crease(self, x, y, theta, length, radius, height, sweep=0, lean=0):
        """A compressed fold with an offset trough which feathers out to flat."""
        ct = np.cos(theta)
        st = np.sin(theta)
        offset = radius * 4 + abs(sweep) * 1.55
        rx = length * abs(ct) * 1.37 + offset
        ry = length * abs(st) * 1.37 + offset
        i0 = max(0, int((x - rx) / self.su))
        j0 = max(0, int((y - ry) / self.sv))
        i1 = min(self.nu, int((x + rx) / self.su) + 1)
        j1 = min(self.nv, int((y + ry) / self.sv) + 1)
        if i0 >= i1 or j0 >= j1:
            return
        view = np.s_[j0:j1, i0:i1]
        u = self.u[view] - np.float32(x)
        v = self.v[view] - np.float32(y)
        t = (u * np.float32(ct) + v * np.float32(st)) / np.float32(length)
        n = v * np.float32(ct) - u * np.float32(st) - np.float32(sweep) * t * t
        q = n / (np.float32(radius) * np.maximum(0.31, 1 + np.float32(lean) * t))
        fold = np.exp(-q * q) * (0.91 - 0.91 * q * q - 0.2 * q)
        tip = np.maximum(1 - (t * 0.794) ** 2, 0) ** 2
        self.relief[view] += fold * tip * np.float32(height)

    def cluster(self, x, y, theta, length, radius, amount):
        rnd = self.rng
        curve = rnd.normal() * 0.14 * length
        height = radius * amount
        if rnd.random() < 0.38:
            height *= -1
        self.crease(x, y, theta, length, radius, height, curve, rnd.uniform(-0.54, 0.54))
        # Slip on the bias produces shorter parallel folds. Occasionally fork.
        if rnd.random() < 0.44:
            direction = 1 if rnd.random() < 0.5 else -1
            s = rnd.uniform(-0.33, 0.45) * length
            off = radius * rnd.uniform(1.6, 3.1) * direction
            self.crease(
                x + s * np.cos(theta) - off * np.sin(theta),
                y + s * np.sin(theta) + off * np.cos(theta),
                theta + rnd.normal() * 0.118,
                length * rnd.uniform(0.44, 0.95),
                radius * 0.65,
                height * 0.36,
                curve * 0.56,
                0.31,
            )
        if rnd.random() < 0.20:
            self.crease(
                x + 0.42 * length * np.cos(theta),
                y + 0.42 * length * np.sin(theta),
                theta + rnd.normal() * 0.30,
                length * 0.72,
                radius * 0.53,
                -height * 0.47,
                curve * 0.32,
                -0.39,
            )

    def panels(self, p):
        rnd = self.rng
        w, d = self.w, self.d
        case = self.tag in ("left", "right", "accent")
        compression, angles = compress_pattern(p, w, d)
        dist = gaussian_filter(0.036 + compression, 1.05).ravel()
        dist /= dist.sum()
        density = 410 if case else 193 if self.tag == "duvet" else 108
        for count in range(int(w * d * density)):
            a, b = np.unravel_index(rnd.choice(dist.size, p=dist), compression.shape)
            x = (b + rnd.uniform(-0.75, 0.75)) * w / (compression.shape[1] - 1)
            y = (a + rnd.uniform(-0.75, 0.75)) * d / (compression.shape[0] - 1)
            theta = angles[a, b] + rnd.normal() * 0.167
            width = rnd.uniform(0.0028, 0.0069) if case else rnd.uniform(0.0045, 0.010)
            length = rnd.uniform(0.036, 0.112) if case else rnd.uniform(0.053, 0.182)
            amp = rnd.uniform(0.069, 0.191) * (0.79 + 1.23 * compression[a, b])
            self.cluster(x, y, theta, length, width, amp)
        # Hem gathering. Narrow dart-like wrinkles emerge at right angles and
        # follow the gravity or tension vector further into the loose panel.
        for side in range(4):
            side_len = w if side < 2 else d
            for _ in range(int(side_len * (24 if case else 12))):
                q = rnd.random() * side_len
                length = rnd.uniform(0.028, 0.107) * (1.0 if case else 1.52)
                t = rnd.uniform(0.05, 0.71) * length
                x, y = [(q, t), (q, d - t), (t, q), (w - t, q)][side]
                theta = (np.pi / 2 if side < 2 else 0) + rnd.normal() * 0.4
                width = rnd.uniform(0.003, 0.008)
                self.cluster(x, y, theta, length, width, rnd.uniform(0.125, 0.284))
        if self.tag == "right":
            for theta in rnd.uniform(0, 2 * np.pi, 34):
                x = w * 0.548 + 0.145 * np.cos(theta)
                y = d * 0.55 + 0.127 * np.sin(theta)
                self.cluster(
                    x,
                    y,
                    theta + rnd.normal() * 0.21,
                    rnd.uniform(0.083, 0.167),
                    rnd.uniform(0.0035, 0.009),
                    rnd.uniform(0.11, 0.238),
                )
        if case:
            # Deeper pleats in the mass of down take a longer line toward
            # the edge where the fabric is trapped in the seam. A handful
            # of gathered areas carry much of the compression.
            for side in range(4):
                for _ in range(3):
                    centre = rnd.uniform(0.06, 0.94) * (w if side < 2 else d)
                    direction = (np.pi / 2 if side < 2 else 0) + rnd.uniform(-0.48, 0.48)
                    for j in range(rnd.integers(2, 5)):
                        q = centre + rnd.normal() * 0.043
                        t = rnd.uniform(0.035, 0.122)
                        x, y = [(q, t), (q, d - t), (t, q), (w - t, q)][side]
                        self.cluster(
                            x,
                            y,
                            direction + rnd.normal() * 0.197,
                            rnd.uniform(0.119, 0.203),
                            rnd.uniform(0.012, 0.026),
                            rnd.uniform(0.153, 0.318),
                        )
        elif self.tag == "duvet":
            for i in range(94):
                a, b = np.unravel_index(rnd.choice(dist.size, p=dist), compression.shape)
                x = (b + rnd.uniform(-0.75, 0.75)) * w / (compression.shape[1] - 1)
                y = (a + rnd.uniform(-0.75, 0.75)) * d / (compression.shape[0] - 1)
                theta = angles[a, b] + rnd.normal() * 0.283
                for j in range(rnd.integers(1, 4)):
                    self.cluster(
                        x + rnd.normal() * 0.029,
                        y + rnd.normal() * 0.031,
                        theta + rnd.normal() * 0.161,
                        rnd.uniform(0.114, 0.267),
                        rnd.uniform(0.011, 0.023),
                        rnd.uniform(0.13, 0.285),
                    )
        self.relief += self.rough(0.014) * 0.00039 + self.rough(0.028) * 0.00045
        if self.tag == "throw":
            self.relief *= 0.64
        distance = self.edge + self.rough(0.022) * 0.00039
        s = 0.013 if case else 0.014 if self.tag == "throw" else 0.021
        profile = (distance - s) * 1000.0
        channel = np.exp(-0.15 * profile**2)
        self.relief -= 0.00118 * channel
        self.relief += 0.0012 * np.exp(-0.10 * (profile + 4.7) ** 2)
        self.relief += 0.00057 * np.exp(-0.11 * (profile - 3.9) ** 2)
        self.relief += 0.00072 * np.exp(-0.16 * (distance * 1000 - 2) ** 2)
        pitch = 0.0041 if case else 0.0058
        self.relief -= channel * 0.00038 * np.sin((self.u + self.v) * (2 * np.pi / pitch)) ** 2

    def sheet(self):
        rnd = self.rng
        w, d = self.w, self.d
        # Fitted corner seams pull in different directions. Around the raised
        # pillow, longer alignments indicate more local shear than under it.
        for i in range(190):
            x = rnd.uniform(0, w)
            y = rnd.uniform(0.4 * d, d)
            direction = -0.36 - 0.88 * (x / w - 0.7)
            self.cluster(
                x,
                y,
                direction + rnd.normal() * 0.27,
                rnd.uniform(0.075, 0.256),
                rnd.uniform(0.004, 0.010),
                rnd.uniform(0.037, 0.135),
            )
        for i in range(170):
            x = rnd.uniform(0, w)
            y = rnd.uniform(0, d)
            self.cluster(
                x,
                y,
                rnd.uniform(0, np.pi),
                rnd.uniform(0.057, 0.152),
                rnd.uniform(0.004, 0.011),
                rnd.uniform(0.027, 0.095),
            )
        for sx in (-1, 1):
            for sy in (-1, 1):
                cx = w / 2 + sx * 0.798
                cy = d / 2 + sy * 1.003
                for j in range(11):
                    theta = np.arctan2(-sy, -sx) + rnd.uniform(-1.24, 1.24)
                    self.cluster(
                        cx + 0.09 * np.cos(theta),
                        cy + 0.089 * np.sin(theta),
                        theta,
                        rnd.uniform(0.08, 0.165),
                        rnd.uniform(0.004, 0.012),
                        rnd.uniform(0.062, 0.188),
                    )
        # Crease fans pull between the last shoulder load and the open
        # flank. These broad irregular folds are much shallower than those
        # in the loose cover.
        for i in range(11):
            x = w * 0.5 + rnd.uniform(0.18, 0.75)
            y = d * 0.5 + rnd.uniform(0.13, 0.565)
            angle = rnd.uniform(-1.36, 0.08)
            for j in range(rnd.integers(2, 5)):
                self.cluster(
                    x + rnd.normal() * 0.059,
                    y + rnd.normal() * 0.038,
                    angle + rnd.normal() * 0.13,
                    rnd.uniform(0.095, 0.217),
                    rnd.uniform(0.006, 0.019),
                    rnd.uniform(0.079, 0.176),
                )
        # Four sewn darts turn the square pattern into fitted corners.
        sx = np.abs(self.u - w * 0.5) - 0.787
        sy = np.abs(self.v - d * 0.5) - 0.992
        hinge = (sx - sy) * 707.0 + self.rough(0.043) * 0.34
        gathered = ramp((sx + sy + 0.013) / 0.044)
        self.relief -= 0.00148 * gathered * np.exp(-0.15 * hinge**2)
        self.relief += 0.00074 * gathered * np.exp(-0.084 * (hinge + 4.6) ** 2)
        self.relief += self.rough(0.016) * 0.00019 + self.rough(0.025) * 0.00019

    def warp(self, rgb, normal=False):
        # Preserve a continuous UV domain beyond the tied ends. One dye
        # interval follows each of the cords emerging from its own knot.
        pad = self.extension
        if not pad:
            return rgb
        rng = np.random.default_rng(226)
        t, v = np.meshgrid((np.arange(pad) + 0.5) * self.su, (np.arange(self.nv) + 0.5) * self.sv)
        fade = ramp((t - 0.0035) / 0.0055)[:, :, None]
        q = v / self.d * INTERVALS
        row = q.astype(int)
        threads = []
        for side in (-1, 1):
            per_knot = counts(side)
            cord = (q - row) * per_knot[row]
            lane = np.r_[0, np.cumsum(per_knot)][row] + cord.astype(int)
            pitch = rng.uniform(0.0032, 0.0051, per_knot.sum())
            phase = 2 * np.pi * (t / pitch[lane] + (cord % 1) * 0.51)
            variation = rng.normal(size=q.shape) * 0.069
            border = np.float32(rgb[:, 0:1] if side < 0 else rgb[:, -1:])
            if normal:
                col = np.stack(
                    [
                        127 + 16 * np.cos(phase) + 72 * variation,
                        127 - 23 * np.sin(phase) + 81 * variation,
                        251 + variation * 17,
                    ],
                    axis=-1,
                )
            else:
                colors = np.array(
                    [[192, 156, 118], [149, 91, 62], [214, 183, 147], [125, 81, 56], [180, 110, 74]]
                )
                picks = rng.choice(len(colors), size=per_knot.sum(), p=[0.16, 0.33, 0, 0.21, 0.30])
                # One pale thread follows the middle of each group from
                # the woven field through the cinch into the open fringe.
                picks[np.cumsum(per_knot) - 1 - per_knot // 2] = 2
                yarn = colors[picks[lane]]
                col = yarn * (1 + 0.032 * np.sin(phase) + variation)[:, :, None]
            end = np.clip(np.rint(border + fade * (col - border)), 0, 255).astype(np.uint8)
            threads.append(end[:, ::-1] if side < 0 else end)
        return np.concatenate([threads[0], rgb, threads[1]], axis=1)

    def color(self):
        # Only the right-hand case and the blanket have an over-dyed motif.
        if self.tag not in ("right", "throw"):
            return
        color = self.fiber_tile("c")
        u = (
            self.u
            + self.rough(0.12) * 0.00066
            + self.rough(0.009 if self.tag == "throw" else 0.005) * 0.00013
        )
        if self.tag == "right":
            p = ((u + 0.004) / 0.0197 + 0.5) % 1 - 0.5
            band = np.maximum(1 - (np.abs(p) - 0.027) * 22, 0).clip(max=1)
            fine = np.maximum(1 - (np.abs(p - 0.147) - 0.006) * 24, 0).clip(max=1)
            stripe = 0.31 * band + 0.163 * fine
            color *= 1 - stripe[:, :, None] * np.array([1, 0.81, 0.66], np.float32)
        else:
            # A dyed pick can straddle two texels. Integrate each contiguous
            # interval at its two edges. The pale and dark bands share a
            # single transition, with no exposed ground at their junction.
            end = np.minimum(u, self.w - u)
            # The repeating swatch supplies the fine yarns. Keep only
            # broader variation in this layer of dyed pigment.
            broad = cv2.GaussianBlur(linear(color), (0, 0), 0.00186 / self.su)
            color = srgb(broad)
            color *= 1 + 0.012 * self.rough(0.006)[:, :, None]
            body = linear(color * np.array([1.231, 0.81, 0.624], np.float32))
            mixed = body.copy()
            radius = np.hypot(0.65 * self.su, 0.00042)
            for a, b, tint in [
                (-0.010, 0.022, [1.05, 0.62, 0.528]),
                (0.030, 0.034, [1.63, 1.451, 1.29]),
                (0.069, 0.111, [1.71, 1.59, 1.44]),
                (0.111, 0.119, [0.578, 0.499, 0.425]),
                (0.147, 0.161, [1.68, 1.57, 1.38]),
                (0.1955, 0.1985, [1.68, 1.57, 1.38]),
                (0.2085, 0.2135, [1.57, 1.41, 1.17]),
                (0.270, 0.272, [0.68, 0.54, 0.46]),
            ]:
                cover = ramp(0.5 + (end - a) / (2 * radius)) - ramp(0.5 + (end - b) / (2 * radius))
                target = linear(color * np.array(tint, np.float32))
                mixed += cover[:, :, None] * (target - body)
            color = srgb(mixed)
        fn = self.tag + "-dye.webp"
        rgb = bytes_rgb(color)
        write_texture(fn, self.warp(rgb))
        if self.tag == "throw":
            check_bands(CACHE / fn, self.sizes)
            check_bands(CACHE / ("compact-" + fn), self.sizes)
        self.info["colormap"] = fn
        self.info["albedo"] = np.mean(linear(rgb), axis=(0, 1), dtype=np.float64).tolist()

    def bake(self):
        self.color()
        if self.tag == "throw":
            self.info.update(weave())
        h = self.relief
        # Let the coarse mesh carry broad silhouettes. The baked normal carries
        # only the residual. Seeded yarn variation breaks up specular glints.
        low = cv2.GaussianBlur(h, (0, 0), sigmaX=0.010 / self.su, sigmaY=0.010 / self.sv)
        self.coarse = low * 0.78
        detail = h - self.coarse
        if self.tag == "throw":
            # Submillimeter tucks where the warp draws into each tie.
            pitch = self.d / INTERVALS
            distance = np.minimum(self.u, self.w - self.u)
            phase = 2 * np.pi * (self.v / pitch + 0.026 * self.rough(0.014))
            detail -= 0.000418 * np.cos(phase) * np.exp(-distance / 0.012)
        warp = self.fiber_tile("n")[:, :, :2] / 127.5 - 1.0
        nx = -np.gradient(detail, self.su, axis=1) + warp[:, :, 0] * 1.42
        ny = -np.gradient(detail, self.sv, axis=0) + warp[:, :, 1] * 1.42
        n = np.stack([nx, ny, np.ones_like(nx)], axis=-1)
        n /= np.sqrt(np.maximum(0.00001, np.sum(n * n, axis=-1, keepdims=True)))
        fn = self.tag + "-crease.webp"
        rgb = bytes_rgb(n * 127.5 + 127.5)
        write_texture(fn, self.warp(rgb, normal=True), normal=True)
        self.info["normalmap"] = fn

    def displacement(self, uv):
        coords = (uv - self.origin) / [self.su, self.sv] - 0.5
        a = cv2.remap(
            self.coarse, coords.astype(np.float32), None, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE
        )
        return a[:, :, None]

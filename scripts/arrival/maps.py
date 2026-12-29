"""Dye, tension creases and stitching in the garment's uncut coordinates."""

import cv2
import numpy as np
from model import CACHE, field, normal, ramp
from PIL import Image
from textile import Textile, bytes_rgb, direction, linear


class Paint(Textile):
    def __init__(self, seed, fiber, w, h, nu, nv):
        self.rng = np.random.default_rng(seed)
        self.nu, self.nv = nu, nv
        self.w, self.d = w, h
        self.fiber = fiber
        self.su, self.sv = w / nu, h / nv
        self.origin = (0, 0)
        self.u, self.v = np.meshgrid(
            (np.arange(nu, dtype=np.float32) + 0.5) * self.su,
            (np.arange(nv, dtype=np.float32) + 0.5) * self.sv,
        )
        self.relief = np.zeros_like(self.u)
        self.color = self.fiber_tile("c")
        self.gain = np.ones_like(self.u)
        self.info = {"panel": [0, 0, w, h]}

    def edge(self, x, y, w, d, thick=False, mask=(1, 1, 1, 1)):
        pad = 0.005
        j = slice(max(0, int((y - pad) / self.sv)), min(self.nv, int((y + d + pad) / self.sv)))
        i = slice(max(0, int((x - pad) / self.su)), min(self.nu, int((x + w + pad) / self.su)))
        u = self.u[j, i] - x
        v = self.v[j, i] - y
        dist = np.stack([u, w - u, v, d - v], axis=-1)
        k = np.min(np.where(np.asarray(mask, dtype=bool), dist, 1), axis=-1)
        mm = k * 1000
        edge = (
            0.56 * np.exp(-0.26 * (mm - 2.2) ** 2)
            - 0.85 * np.exp(-0.45 * (mm - 6) ** 2)
            + 0.66 * np.exp(-0.22 * (mm - 8.4) ** 2)
        )
        if thick:
            edge += 0.52 * np.exp(-0.18 * (mm - 11.4) ** 2) - 0.64 * np.exp(-0.43 * (mm - 13.8) ** 2)
        along = (u + v) * 1000
        stitch = np.abs(np.cos(along * np.pi / 4.5)) ** 0.74
        seam = np.exp(-0.91 * (mm - 5.6) ** 2)
        if thick:
            seam += np.exp(-0.91 * (mm - 13.65) ** 2)
        self.relief[j, i] += edge * 0.001 + seam * stitch * 0.00066
        self.gain[j, i] *= (
            1 + edge * 0.05 + seam * (0.46 * stitch - 0.19) + np.exp(-0.85 * (mm - 2.4) ** 2) * 0.089
        )

    def spot(self, x, y, rx, ry, angle=0):
        ct, st = np.cos(angle), np.sin(angle)
        u, v = self.u - x, self.v - y
        return np.exp(-(((u * ct + v * st) / rx) ** 2 + ((v * ct - u * st) / ry) ** 2))

    def save(self, name, q=9, normal_strength=1.37):
        self.color *= self.gain[:, :, None]
        rgb = bytes_rgb(self.color)
        self.info["colormap"] = name + "-dye.webp"
        self.info["normalmap"] = name + "-relief.webp"
        self.info["albedo"] = np.mean(linear(rgb), axis=(0, 1), dtype=np.float64).tolist()
        Image.fromarray(rgb).save(CACHE / self.info["colormap"], quality=87, method=4)
        self.coarse = (
            cv2.GaussianBlur(self.relief, (0, 0), sigmaX=0.010 / self.su, sigmaY=0.010 / self.sv) * 0.74
        )
        detail = self.relief - self.coarse
        warp = direction(self.fiber_tile("n"))
        nx = -np.gradient(detail, self.su, axis=1) + warp[:, :, 0] * normal_strength
        ny = -np.gradient(detail, self.sv, axis=0) + warp[:, :, 1] * normal_strength
        n = np.stack([nx, ny, np.ones_like(nx)], axis=-1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        vectors = bytes_rgb(np.rint(127.5 * n / q) * q + 128)
        Image.fromarray(vectors).save(CACHE / self.info["normalmap"], lossless=True, method=4)
        a, b = ((CACHE / self.info[k]).stat().st_size for k in ("colormap", "normalmap"))
        print(name, "maps", a, b, "bytes")

    def lift(self, p, rect, flip):
        uv = field(p.shape, rect)
        x, y, w, d = rect
        u, v = uv[:, :, 0] - x, uv[:, :, 1] - y
        fade = ramp(np.minimum.reduce([u, w - u, v, d - v]) / 0.036)
        h = self.displacement(uv) * fade[:, :, None]
        p += h * normal(p) * (-1 if flip else 1)


def jacket_atlas():
    p = Paint(342, "linen", 1.455, 1.462, 1248, 1248)
    rnd = p.rng
    p.color *= [0.419, 0.512, 0.536]
    p.gain *= 1 + p.rough(0.14) * 0.039 + p.rough(0.031) * 0.026 + p.rough(0.006) * 0.018
    p.relief += p.rough(0.012) * 0.00027 + p.rough(0.031) * 0.00037
    for x, w in ((0.01, 0.275), (0.305, 0.275), (0.6, 0.553)):
        p.edge(x, 0.01, w, 0.74, True)
        p.edge(x, 0.01, w, 0.706, False, (0, 0, 0, 1))
        for _ in range(int(w * 149)):
            a = rnd.uniform(x + 0.012, x + w - 0.012)
            b = rnd.uniform(0.036, 0.721)
            angle = np.pi * 0.5 + rnd.normal() * 0.64
            p.cluster(
                a, b, angle, rnd.uniform(0.05, 0.166), rnd.uniform(0.005, 0.016), rnd.uniform(0.079, 0.233)
            )
        # Gather from sleeve seams and pockets.
        for row in [0.193, 0.409, 0.608, 0.701]:
            for _ in range(10):
                z = rnd.uniform(x, x + w)
                p.cluster(
                    z,
                    row + rnd.normal() * 0.035,
                    rnd.normal() * 0.48,
                    rnd.uniform(0.03, 0.127),
                    rnd.uniform(0.003, 0.012),
                    rnd.uniform(0.086, 0.193),
                )
    for x in [0.012, 0.544]:
        y = 0.777
        p.edge(x, y, 0.508, 0.651, True, (1, 0, 1, 1))
        p.edge(x, y, 0.508, 0.586, False, (0, 0, 0, 1))
        for _ in range(69):
            a = rnd.uniform(x + 0.025, x + 0.481)
            b = rnd.uniform(0.803, 1.393)
            angle = np.pi * 0.43 + rnd.normal() * 0.74
            p.cluster(
                a, b, angle, rnd.uniform(0.044, 0.141), rnd.uniform(0.004, 0.012), rnd.uniform(0.066, 0.164)
            )
        for _ in range(57):
            a = rnd.uniform(x + 0.036, x + 0.457)
            b = rnd.normal() * 0.064 + 1.167
            angle = rnd.normal() * 0.45
            p.cluster(
                a, b, angle, rnd.uniform(0.078, 0.196), rnd.uniform(0.006, 0.027), rnd.uniform(0.132, 0.27)
            )
        p.gain += 0.119 * p.spot(x + 0.089, 1.164, 0.076, 0.063)
        p.gain += 0.093 * p.spot(x + 0.354, 1.17, 0.086, 0.104)
        p.color[:, :, 2] -= 5.0 * p.spot(x + 0.162, 1.391, 0.151, 0.029)
    for x, y, w, h in [
        (1.177, 0.019, 0.154, 0.185),
        (1.177, 0.334, 0.154, 0.185),
        (1.177, 0.220, 0.154, 0.067),
        (1.177, 0.582, 0.124, 0.121),
        (1.354, 0.015, 0.032, 0.737),
        (1.40, 0.015, 0.032, 0.737),
    ]:
        p.edge(x, y, w, h, True)
        for _ in range(16):
            a, b = x + rnd.uniform(0, w), y + rnd.uniform(0, h)
            p.cluster(
                a,
                b,
                rnd.normal() * 0.54,
                rnd.uniform(0.017, 0.06),
                rnd.uniform(0.002, 0.008),
                rnd.uniform(0.106, 0.195),
            )
        p.gain += p.spot(x + w * 0.36, y + h * 0.78, w * 0.73, h * 0.41) * rnd.uniform(0.03, 0.10)
    # Buttonholes and the rubbed rim around each brass stud.
    for i in [5, 11, 17, 23, 29, 35]:
        y = 0.015 + 0.737 * i / 40
        p.gain -= 0.52 * p.spot(1.37, y, 0.009, 0.00183)
        p.gain += 0.19 * p.spot(1.37, y - 0.0022, 0.011, 0.00121)
        p.relief -= 0.0016 * p.spot(1.37, y, 0.01, 0.0021)
        p.gain += 0.111 * p.spot(1.416, y, 0.012, 0.013)
    p.gain *= 1 + np.tanh(p.relief * 300) * 0.065
    p.edge(1.121, 0.801, 0.104, 0.036)
    # Flax laundry mark with an indigo mill symbol in the neck.
    u = (p.u - 1.133) / 0.074
    v = (p.v - 0.907) / 0.034
    label = (u >= -0.07) & (u < 1.07) & (v >= -0.09) & (v < 1.09)
    p.color[label] *= [1.77, 1.45, 1.26]
    ink = (
        (0.19 < v)
        & (v < 0.745)
        & (np.abs(u - 0.5) < 0.233)
        & (np.abs(v - 0.249 - 2.33 * np.abs(u - 0.5)) < 0.121)
    )
    ink |= (np.abs(u - 0.5) < 0.178) & (np.abs(v - 0.771) < 0.034)
    p.color[ink] = [49, 65, 73]
    p.edge(1.133, 0.907, 0.074, 0.034)
    p.save("coat", q=9)
    return p


def tote_atlas():
    p = Paint(6341, "linen", 0.74, 0.74, 736, 736)
    rnd = p.rng
    p.color *= [0.929, 0.891, 0.83]
    p.gain *= 1 + p.rough(0.038) * 0.018 + p.rough(0.006) * 0.024
    for x in [0.008, 0.381]:
        p.edge(x, 0.008, 0.35, 0.405, True)
        p.edge(x, 0.008, 0.35, 0.383, False, (0, 0, 0, 1))
        p.edge(x, 0.008, 0.35, 0.036, False, (0, 0, 0, 1))
        for _ in range(39):
            p.cluster(
                rnd.uniform(x, x + 0.35),
                rnd.uniform(0.008, 0.41),
                np.pi * 0.51 + rnd.normal() * 0.63,
                rnd.uniform(0.046, 0.165),
                rnd.uniform(0.004, 0.016),
                rnd.uniform(0.063, 0.19),
            )
        for a in (x + 0.0933, x + 0.2567):
            for _ in range(9):
                p.cluster(
                    a + rnd.normal() * 0.014,
                    0.043 + rnd.normal() * 0.016,
                    np.pi * 0.5 + rnd.normal() * 0.33,
                    rnd.uniform(0.042, 0.079),
                    rnd.uniform(0.003, 0.01),
                    rnd.uniform(0.11, 0.17),
                )
            p.gain -= 0.113 * p.spot(a, 0.406, 0.078, 0.032)
            p.color[:, :, 2] -= 6 * p.spot(a, 0.409, 0.069, 0.028)
    # The original hem picked up the dark clay of the propagation room.
    p.gain -= 0.098 * p.spot(0.054, 0.385, 0.081, 0.039)
    mask = (p.u < 0.15) & (p.v > 0.423)
    p.color[mask] *= [0.87, 0.821, 0.736]
    p.edge(0.079, 0.456, 0.025, 0.245, False, (1, 1, 0, 0))
    p.edge(0.201, 0.434, 0.163, 0.236, True)
    art(p)
    p.save("tote", q=12, normal_strength=1.28)
    return p


def art(p):
    # An original single-colour linocut printed on the small outer pocket.
    from PIL import ImageDraw, ImageFont

    n = 4
    x0, y0 = 0.201, 0.434
    n * 1000
    im = Image.new("L", (163 * n, 236 * n))
    draw = ImageDraw.Draw(im)

    def text(s, cy, sz):
        f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf", round(sz * n))
        draw.text((81 * n, cy * n), s, fill=255, anchor="mm", font=f)

    def path(xy, ink=255, width=1.8):
        draw.line([(x * n, y * n) for x, y in xy], fill=ink, width=round(width * n), joint="curve")

    def leaf(center, w, h, angle, ink=255, pear=False):
        u = np.linspace(0, 2 * np.pi, 79)
        if pear:
            x = w * np.sin(u) * (0.83 + 0.31 * np.cos(u) + 0.14 * np.sin(2 * u + 0.56))
            y = h * np.cos(u) - 0.076 * h * np.cos(3 * u)
        else:
            x = w * np.sin(u) ** 3
            y = h * np.cos(u)
        a, b = center
        co, si = np.cos(angle), np.sin(angle)
        pts = np.stack([a + x * co + y * si, b + y * co - x * si], axis=1)
        draw.polygon([tuple(f) for f in n * pts], fill=ink)
        if not pear:
            path(
                [
                    (a + 0.84 * h * si, b + 0.84 * h * co),
                    (a - w * 0.16, b),
                    (a - 0.56 * h * si, b - 0.56 * h * co),
                ],
                0,
                1.32,
            )

    path([(63, 82), (66, 65), (78, 53), (93, 48), (107, 37)], 255, 3.1)
    path([(102, 91), (98, 73), (81, 55)], 255, 2.4)
    leaf((55, 104), 26, 40, -0.26, pear=True)
    leaf((108, 109), 25, 37, 0.23, pear=True)
    leaf((57, 47), 13, 25, 1.14)
    leaf((110, 58), 16, 25, -1.28)
    path([(34, 117), (34, 111), (35, 106), (37, 103)], 0, 2.3)
    path([(116, 96), (120, 100), (123, 106)], 0, 2.1)
    path([(56, 128), (60, 125)], 0)
    path([(98, 126), (102, 128)], 0)
    text("Old Seed", 165, 21)
    text("Garden", 186, 20)
    path([(53, 203), (109, 203)], 255, 1.42)
    x, y = round(x0 / p.su), round(y0 / p.sv)
    w, h = round(0.163 / p.su), round(0.236 / p.sv)
    a = np.asarray(im.resize((w, h), Image.Resampling.LANCZOS), np.float32) / 255
    opacity = (a * (0.86 + 0.071 * p.rng.standard_normal(a.shape))).clip(0, 0.98)
    pigment = p.color[y : y + h, x : x + w]
    pigment[:] = pigment * (1 - opacity[:, :, None]) + np.asarray([42, 78, 61]) * opacity[:, :, None]


def shoe_maps(m):
    # Original stippled compound and diamond tread moulding. The metre
    # coordinates wrap once around the last and follow the opening edge.
    rng = np.random.default_rng(531)
    w, h = 0.68, 0.152
    nu, nv = 1120, 256
    u, v = np.meshgrid(np.linspace(0, w, nu), np.linspace(0, h, nv))

    def field(sigma):
        t = cv2.GaussianBlur(rng.normal(size=(nv, nu)), (0, 0), sigma)
        return t / np.std(t)

    pebble = field(1.126) * 0.000041 + field(0.51) * 0.000019
    diamond = np.sin(2354 * (u + v)) ** 2 * np.sin(2354 * (u - v)) ** 2
    mask = ramp((v - 0.002) / 0.002) * ramp((0.01465 - v) / 0.003) + ramp((v - 0.121) / 0.001) * ramp(
        (0.128 - v) / 0.001
    )
    height = pebble + mask * diamond * 0.00031
    gx = -np.gradient(height, w / nu, axis=1)
    gy = -np.gradient(height, h / nv, axis=0)
    n = np.stack([gx, gy, np.ones_like(gx)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    q = 9
    normal = bytes_rgb(np.rint(127.5 * n / q) * q + 128)
    # The heel edge and instep polish, the raised welt holds fine dust.
    coat = np.array([109, 49, 57])
    gain = 1 + field(19) * 0.019 + field(7) * 0.023 + field(0.92) * 0.028
    gain += 0.133 * np.exp(-(((v - 0.129) / 0.005) ** 2))
    gain += 0.036 * mask * diamond
    dust = (0.11 + 0.071 * field(1.3) + 0.099 * field(7)) * ramp((0.036 - v) / 0.034)
    dust += 0.44 * ramp(field(1.1) + field(4) * 0.29 - 1.96) * ramp((0.063 - v) / 0.042)
    dust = dust.clip(0, 0.78)
    rgb = bytes_rgb(
        coat * gain[:, :, None] * (1 - dust[:, :, None]) + np.array([158, 117, 85]) * dust[:, :, None]
    )

    def store(key, u, v, img, relief=None):
        info = {
            "panel": [0, 0, u, v],
            "colormap": key + "-colour.webp",
            "albedo": linear(img).mean(axis=(0, 1), dtype=np.float64).tolist(),
        }
        Image.fromarray(img).save(CACHE / info["colormap"], quality=86, method=4)
        if relief is not None:
            info["normalmap"] = key + "-relief.webp"
            Image.fromarray(relief).save(CACHE / info["normalmap"], lossless=True, method=4)
        m.maps[key] = info

    store("boot", w, h, rgb, normal)
    # Uncoated mottled insoles, with a rubbed-in inventory stamp.
    nu, nv = 212, 480
    u, v = np.meshgrid(np.linspace(-0.062, 0.062, nu), np.linspace(-0.144, 0.144, nv))
    cork = 1 + field(0.5) * 0.079 + field(1.13) * 0.097 + field(3.1) * 0.051
    cork -= 0.271 * np.exp(-(((v + 0.079) / 0.049) ** 2) - (u / 0.024) ** 2)
    cork -= 0.242 * np.exp(-(((v - 0.07) / 0.048) ** 2) - (u / 0.035) ** 2)
    from PIL import ImageDraw, ImageFont

    stamp = Image.new("L", (nu, nv))
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 24)
    draw = ImageDraw.Draw(stamp)
    draw.ellipse((72, 81, 130, 139), outline=226, width=2)
    draw.text((101, 110), "39", fill=245, font=font, anchor="mm")
    cork *= 1 - np.asarray(stamp) / 414
    rgb = bytes_rgb(np.array([172, 127, 91]) * cork[:, :, None])
    store("insole", 0.124, 0.288, rgb)


def straw_tile():
    # Eight rows of interlaced strands, spaced 6.4 mm apart. Compute
    # their surface slopes before filtering so the fibres hold the sun.
    n = 208
    w = 0.0512
    rng = np.random.default_rng(118)
    u, v = np.meshgrid((np.arange(n) + 0.5) / n, (np.arange(n) + 0.5) / n)
    rows = v * 8 + 0.014 * np.sin(2 * np.pi * u * 2.0 + 1.3)
    r = rows % 1.0
    block = rows.astype(int)
    offset = rng.uniform(0, 1, 8)[block]
    gu = u * 14 + offset
    a = gu + 1.55 * r
    b = gu - 1.55 * r + 0.5
    over = (np.floor(a) + np.floor(b)) % 2
    grain = np.where(over == 1, a, b)
    across = np.where(over == 1, b, a)
    edge = np.sin(np.pi * r) ** 0.34
    ridge = np.sin(np.pi * (grain % 1)) ** 0.36
    turn = np.sin(np.pi * (across % 1)) ** 1.3
    h = edge * (0.00031 + 0.000346 * ridge + 0.000143 * turn)
    h += 0.000016 * np.sin(53 * grain) * ridge + 0.000016 * rng.normal(size=h.shape)

    def slope(axis):
        return (np.roll(h, 1, axis=axis) - np.roll(h, -1, axis=axis)) / (2 * w / n)

    direction = np.stack([slope(1), slope(0), np.ones_like(h)], axis=-1)
    direction /= np.linalg.norm(direction, axis=-1, keepdims=True)
    relief = bytes_rgb(np.rint(127.5 * direction / 9) * 9 + 128)
    tone = (
        0.59
        + 0.20 * edge
        + 0.17 * ridge
        + 0.075 * turn
        + 0.021 * np.sin(42 * grain)
        + 0.047 * rng.normal(size=h.shape)
    )
    tone += 0.056 * rng.normal(size=(8, 24))[block, np.floor(grain).astype(int) % 24]
    color = bytes_rgb(np.array([202, 163, 106]) * tone[:, :, None])
    Image.fromarray(relief).save(CACHE / "straw-n.webp", lossless=True, method=4)
    Image.fromarray(color).save(CACHE / "straw-c.webp", quality=89, method=4)
    return {
        "panel": [0.0, 0.0, w, w],
        "normalmap": "straw-n.webp",
        "colormap": "straw-c.webp",
        "albedo": linear(color).mean(axis=(0, 1), dtype=np.float64).tolist(),
    }


def corduroy():
    rng = np.random.default_rng(834)
    nu, nv = 144, 272
    w, d = 0.057, 0.114
    u, v = np.meshgrid((np.arange(nu) + 0.5) / nu, (np.arange(nv) + 0.5) / nv)
    line = np.abs(np.sin(np.pi * 24 * u + 0.19 * np.sin(2 * np.pi * v))) ** 0.68
    yarn = np.sin(2 * np.pi * 71 * v) ** 2
    grain = rng.standard_normal(u.shape)
    crease = np.exp(-(((v - 0.943) / 0.009) ** 2))
    stitch = np.sin(np.pi * u * 14) ** 2 * crease
    color = (
        np.array([88.0, 60.0, 46.0])
        * (0.71 + 0.37 * line + 0.084 * yarn + 0.079 * grain + 0.37 * stitch)[:, :, None]
    )
    h = 0.000271 * line + 0.000017 * grain + 0.000072 * yarn - 0.000535 * crease + 0.000318 * stitch

    def slope(axis):
        return (np.roll(h, 1, axis=axis) - np.roll(h, -1, axis=axis)) / (2 * w / nu)

    n = np.stack([slope(1), slope(0), np.ones_like(h)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    relief = bytes_rgb(np.rint(n * 127.5 / 11) * 11 + 128)
    dye = bytes_rgb(color)
    Image.fromarray(relief).save(CACHE / "cord-n.webp", lossless=True, method=4)
    Image.fromarray(dye).save(CACHE / "cord-c.webp", quality=87, method=4)
    return {
        "panel": [0.0, 0.0, w, d],
        "normalmap": "cord-n.webp",
        "colormap": "cord-c.webp",
        "albedo": linear(dye).mean(axis=(0, 1), dtype=np.float64).tolist(),
    }

"""Surface finishes for distant interiors, generated in the UV frame of each wall."""

from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

from luminaires import style

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "public" / "surfaces"


def linear(rgb):
    srgb = np.asarray(rgb, dtype=np.float32) / 255
    return np.where(srgb < 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)


def color(code):
    return linear(bytes_to_channels(code))


def bytes_to_channels(code):
    code = int(code, 16) if isinstance(code, str) else code
    return [(code >> 16) & 255, (code >> 8) & 255, code & 255]


@lru_cache(maxsize=12)
def sample(name):
    im = cv2.imread(str(SOURCE / (name + "-c.webp")))
    if im is None:
        raise ValueError(name)
    return im


@lru_cache(maxsize=34)
def filtered(name, level):
    source = sample(name)
    if level == 0:
        return source
    shape = tuple(np.maximum(2, np.array(source.shape[:2][::-1]) // (2**level)).astype(int))
    return cv2.resize(source, shape, interpolation=cv2.INTER_AREA)


def swatch(name, u, v):
    size = {
        "floor": 1.7,
        "ash": 1.0,
        "linen": 0.2707,
        "weave": 0.2701,
        "oak": 1.83,
        "plaster": 3.2,
        "concrete": 1.805,
        "terrazzo": 2.0,
    }[name]
    # Integrate fine weave over each chart sample to avoid phase-dependent
    # stripes when source texels greatly outnumber the lightmap samples.
    du = max(abs(float(u[0, 1] - u[0, 0])), abs(float(u[1, 0] - u[0, 0])))
    dv = max(abs(float(v[0, 1] - v[0, 0])), abs(float(v[1, 0] - v[0, 0])))
    level = max(0, int(np.log2(max(1.0, min(du, dv) * sample(name).shape[1] / size))))
    source = filtered(name, level)
    img = cv2.remap(
        source,
        np.float32(u * (source.shape[1] / size)),
        np.float32((size - v) * (source.shape[0] / size)),
        interpolation=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_WRAP,
    )
    return linear(img[:, :, ::-1])


TINT = {
    "sage": "9bafa3",
    "cinnamon": "b16c50",
    "backrest": "9cae9d",
    "pillow": "e4ddc8",
    "bedding": "d7c9ad",
    "walnut": "815944",
    "oak": "b38a67",
    "ash": "d6c0a2",
    "porcelain": "dcd9cb",
    "linen": "e4ded0",
    "lime": "d4c9ac",
    "clay": "bb8e6c",
    "earth": "a5957d",
    "almond": "d5c3aa",
    "cool": "9aa8ac",
}
RUG = {"sand": "bcad93", "wool": "988a75", "straw": "c7aa75", "blue": "52656b", "rust": "9b5338"}
PALETTE = [
    "d5c9ac",
    "987f63",
    "363c41",
    "746e69",
    "495251",
    "a15c42",
    "8b8068",
    "d2ac75",
    "ac963f",
    "857267",
    "567265",
    "485456",
    "766855",
    "cf996f",
    "6b5141",
    "4e666c",
]


@lru_cache(maxsize=6)
def artwork(id):
    # Small, hand-composed studies of the river, blown seeds and bankside trees.
    rnd = np.random.default_rng(id * 542 + 18)
    w = 320
    im = Image.new("RGB", (w, w), "#d8c5a4")
    q = ImageDraw.Draw(im)

    def p(points):
        return [(u * w, v * w) for u, v in points]

    def block(v, c):
        q.polygon(p([(0, 0), *v, (1, 0)]), fill="#" + c)

    if id == 1:
        q.ellipse([169, 165, 242, 238], fill="#b26242")
        block([(0, 0.45), (0.28, 0.33), (0.58, 0.51), (1, 0.64)], "8a9281")
        block([(0, 0.33), (0.24, 0.376), (0.63, 0.31), (1, 0.5)], "4d655c")
        block([(0, 0.19), (0.34, 0.22), (0.67, 0.19), (1, 0.23)], "81775d")
    elif id == 2:
        q.rectangle([17, 23, 301, 302], fill="#40565d")
        for j in range(21):
            x = np.linspace(0.07, 0.93, 66)
            y = 0.13 + j * 0.022 + 0.039 * np.sin(x * (8 + j * 0.27) + 0.4 * j)
            q.line(p(zip(x, y)), fill="#bba681", width=2)
        q.ellipse([45, 172, 134, 261], fill="#d39456")
    elif id == 3:
        q.rectangle([14, 14, 306, 306], fill="#a86444")
        q.ellipse([45, 96, 251, 297], fill="#d1bf9d")
        q.rectangle([64, 56, 266, 177], fill="#4b5347")
        q.polygon(p([(0.19, 0.27), (0.68, 0.38), (0.73, 0.88), (0.51, 0.73)]), fill="#b59b66")
    elif id == 4:
        for i in range(11):
            root = np.array([0.38, 0.08])
            tip = np.array([rnd.uniform(0.09, 0.86), rnd.uniform(0.31, 0.93)])
            q.line(p([root, tip]), fill="#725842", width=2)
            a, b = tip * w
            q.ellipse([a - 11, b - 17, a + 11, b + 17], fill=["#526652", "#a06a3f", "#393e32"][i % 3])
    else:
        q.rectangle([9, 19, 311, 301], fill="#c6b28b")
        block([(0, 0.51), (0.21, 0.64), (0.42, 0.55), (0.61, 0.58), (0.93, 0.32), (1, 0.4)], "718b85")
        block([(0, 0.42), (0.19, 0.23), (0.5, 0.21), (0.76, 0.42), (1, 0.37)], "56594b")
        q.line(p([(0.19, 0), (0.73, 0.49), (0.82, 0.54), (1, 0.59)]), fill="#d7b985", width=8)
    return linear(im)


class Surface:
    def __init__(self, panel, room, key):
        self.panel = panel
        self.room = room
        self.frame = panel.face
        self.slot = panel.slot
        self.w, self.h = panel.span
        self.rng = np.random.default_rng(key)
        w, h = panel.raster
        # Fine stripes and book spines are averaged in linear light.
        ss = 3
        self.x, self.y = np.meshgrid(
            (np.arange(w * ss, dtype=np.float32) + 0.5) * self.w / (w * ss),
            (np.arange(h * ss, dtype=np.float32) + 0.5) * self.h / (h * ss),
        )
        self.rgb = np.zeros(self.x.shape + (3,), np.float32)
        self.tone = np.ones(self.x.shape, np.float32)
        if self.slot < 0:
            if self.frame == 3:
                self.floor()
            elif self.frame == 4:
                self.ceiling()
            else:
                self.wall()
        else:
            self.fitting(room.fittings[self.slot])
        paint = self.rgb * self.tone[:, :, None]
        panel.albedo = cv2.resize(paint, (w, h), interpolation=cv2.INTER_AREA).clip(0.009, 0.93)

    def fill(self, mask, c):
        self.rgb[mask] = color(c) if isinstance(c, str) else c

    def box(self, x, y, w, h):
        return (abs(self.x - (x + w / 2)) < w / 2) & (abs(self.y - (y + h / 2)) < h / 2)

    def rect(self, x, y, w, h, c):
        self.fill(self.box(x, y, w, h), c)

    def wooden(self, timber=None, grain="v"):
        name = timber or self.room.timber
        x, y = self.x, self.y
        if grain == "u":
            x, y = y, x
        sample = "ash" if name == "ash" else "oak"
        hue = swatch(sample, x + 0.047 * self.slot, y + 0.32 * self.frame)
        target = color(TINT[name])
        average = color("d5bc97" if sample == "ash" else "bf9469")
        self.rgb[:] = hue * (target / average)
        self.tone *= 1 - 0.12 * np.exp(-self.margin() / 0.016)

    def margin(self):
        return np.minimum.reduce([self.x, self.y, self.w - self.x, self.h - self.y])

    def floor(self):
        x, y = self.x, self.y
        if self.room.boards == "stone":
            self.rgb[:] = swatch("terrazzo", x, y) * [0.69, 0.75, 0.72]
            joint = np.minimum(np.abs(x % 0.509 - 0.2545), np.abs(y % 0.509 - 0.2545))
            self.tone[joint < 0.0025] *= 0.3
        else:
            boards = np.floor(x / 0.1889)
            self.rgb[:] = swatch("floor", x, y + 0.613 * boards)
            self.tone *= 0.77 + 0.088 * np.sin(boards * 268.4)
            joint = np.minimum(
                np.abs((x + 0.09445) % 0.1889 - 0.09445), np.abs((y + boards * 0.613) % 1.7 - 0.85)
            )
            self.tone[joint < 0.0024] *= 0.22
        if self.room.rug:
            a, b, c, d, name = self.room.rug
            border = np.minimum.reduce([x - a, c - x, y - b, d - y])
            weave = swatch("weave", x, y)
            rug = color(RUG[name]) * weave / np.array([0.224, 0.192, 0.154])
            rug *= np.where(
                ((border < 0.149) & (border > 0.106)) | ((border < 0.072) & (border > 0.057)), 0.49, 1
            )[:, :, None]
            if name == "straw":
                rug[np.abs((x - a) % 0.814 - 0.017) < 0.014] *= 0.47
            self.rgb[border > 0] = rug[border > 0]

    def ceiling(self):
        self.rgb[:] = swatch("plaster", self.x, self.y) * [0.964, 0.994, 1.063]
        self.tone *= 0.96 + 0.04 * np.minimum(1.0, self.margin() / 0.163)
        x, _, z, *_ = self.room.light
        d = np.hypot(self.x - x, self.y - z)
        if style(self.room)[0] == 2:
            offset = 0.68 * self.room.light[3]
            d = np.hypot(np.abs(self.x - x) - offset, self.y - z)
        if self.room.name != "Cove":
            self.fill(d < 0.082, "514a40")
            self.fill(d < 0.061, "897d68")
        if self.room.name in ("Reader", "Screens", "The long table"):
            u = np.minimum(self.x % 1.041, 1.041 - self.x % 1.041)
            self.fill(u < 0.021, "806044")
        else:
            self.fill(abs(self.y - 0.185) < 0.017, "776859")

    def wall(self):
        wall = ["back", "left", "right"][self.frame]
        self.rgb[:] = swatch("plaster", self.x, self.y) * color(TINT[self.room.plaster]) / color("dfdfd9")
        if self.room.name == "Evening shift" and wall == "back":
            self.fill((self.y > 0.913) & (self.y < 1.54), "b9b59d")
            self.tone[
                (self.y > 0.913) & (self.y < 1.54) & ((self.x % 0.223 < 0.007) | (self.y % 0.118 < 0.005))
            ] *= 0.56
        self.rect(0, 0, self.w, 0.103, TINT[self.room.timber])
        self.tone[abs(self.y - 0.105) < 0.009] *= 0.59
        self.rect(0, self.h - 0.043, self.w, 0.033, "a59477")
        for side, cx, cy, w, h, id in self.room.art:
            if side != wall:
                continue
            x = self.x - cx
            y = self.y - cy
            self.fill((abs(x) < w / 2) & (abs(y) < h / 2), "49382a")
            self.fill((abs(x) < w / 2 - 0.041) & (abs(y) < h / 2 - 0.041), "e5d6b9")
            u = x / (w * 0.801) + 0.5
            v = y / (h * 0.799) + 0.5
            inside = (abs(u - 0.5) < 0.5) & (abs(v - 0.5) < 0.5)
            art = cv2.remap(artwork(id), np.float32(u * 319), np.float32(v * 319), cv2.INTER_LINEAR)
            self.rgb[inside] = art[inside]
        if wall == "back" and self.room.door:
            x, w, mode = self.room.door
            self.rect(x - w / 2 - 0.069, 0, w + 0.138, 2.302, "755640")
            self.rect(x - w / 2, 0, w, 2.243, "443327")
            wood = swatch("ash", self.x, self.y)
            interior = self.box(x - w / 2 + 0.021, 0.019, w - 0.042, 2.2)
            self.rgb[interior] = (
                wood[interior]
                * (
                    {
                        "white": [1.07, 1.19, 1.39],
                        "walnut": [0.34, 0.312, 0.344],
                        "ash": [0.87, 0.91, 0.966],
                        "glazed": [0.49, 0.462, 0.41],
                    }[mode]
                )
            )
            if mode == "glazed":
                self.rect(x - w * 0.386, 0.466, w * 0.772, 1.566, "303b38")
                for j in range(4):
                    self.rect(x - w * 0.386, 0.66 + 0.39 * j, w * 0.772, 0.027, "967453")
            else:
                self.tone[interior & ((self.x - x) % 0.144 < 0.004)] *= 0.36
            self.rect(x - w * 0.39, 0.933, 0.048, 0.144, "57483a")
            self.rect(x - w * 0.39, 0.994, 0.163, 0.029, "bb9a67")

    def rails(self, name):
        w, h = self.w, self.h
        k = max(1, round(w / 0.55))
        period = w / k
        y = self.y
        delta = self.x % period
        if name == "lockers":
            self.fill(y > 0.065, "59706f")
        if name == "paper":
            self.fill(y > 0.065, "d4c6a5")
        if name == "kitchen":
            self.fill(y > 0.066, "98a69a")
        if name != "upper":
            self.fill(y < 0.083, "48423b")
        if name in ("paper", "drawers", "chest"):
            levels = max(1, round((h - 0.08) / (0.132 if name == "paper" else 0.235)))
            step = (h - 0.08) / levels
            f = (y - 0.08) % step
            self.tone[(y > 0.084) & (f < 0.012)] *= 0.18
            self.fill((abs(delta - period / 2) < 0.074) & (abs(f - 0.65 * step) < 0.012), "564135")
            if name == "paper":
                self.fill((abs(delta - period / 2) < 0.053) & (abs(f - 0.31 * step) < 0.016), "f0d7a6")
        elif name == "kitchen":
            self.fill((delta < 0.187) & (abs(y - h + 0.106) < 0.015), "584a40")
            self.rect(w * 0.33, 0.14, w * 0.225, h - 0.25, "383d38")
            self.rect(w * 0.35, 0.212, w * 0.18, h - 0.409, "192322")
            self.rect(w * 0.338, h - 0.194, w * 0.207, 0.03, "959487")
            self.rect(0, h - 0.061, w, 0.061, "d2c4a6")
        elif name == "lockers":
            self.fill((delta < 0.063) & (abs(y - 1) < 0.13), "283a39")
            self.fill(
                (abs(delta - period * 0.5) < 0.154) & (abs(y - h + 0.21) < 0.081) & (y % 0.039 < 0.014),
                "2d4240",
            )
        else:
            pos = 0.13 if name == "upper" else 0.94
            self.fill(((delta < 0.058) & (delta > 0.032)) & (abs(y - pos) < 0.1), "625341")
        self.tone[(delta < 0.008) | (delta > period - 0.006)] *= 0.26

    def books(self, name):
        rnd = self.rng
        cols = max(1, round(self.w / 0.72))
        rows = max(1, round(self.h / 0.426))
        dx = self.w / cols
        dy = self.h / rows
        for k in range(cols):
            for j in range(rows):
                y = dy * j + 0.038
                x0 = k * dx + 0.029
                last = (k + 1) * dx - 0.029
                self.rect(x0, y, last - x0, dy - 0.046, "3b2e23")
                if rnd.random() < 0.18:
                    for _ in range(rnd.integers(2, 5)):
                        h = rnd.uniform(0.039, 0.076)
                        self.rect(x0, y, rnd.uniform(0.196, 0.391), h - 0.005, rnd.choice(PALETTE))
                        y += h
                    continue
                x = x0
                while x < last - 0.02:
                    width = min(last - x, rnd.uniform(0.024, 0.083))
                    h = rnd.uniform(0.51, 0.92) * (dy - 0.055)
                    tone = rnd.choice(PALETTE)
                    lean = rnd.random() < 0.092 and x + width + 0.077 < last
                    if lean:
                        x += 0.068
                        local = self.x - x + (self.y - y) * 0.192
                        self.fill(
                            (local >= 0) & (local < width - 0.004) & (self.y > y) & (self.y < y + h), tone
                        )
                    else:
                        self.rect(x, y, width - 0.004, h, tone)
                        if rnd.random() < 0.5:
                            self.rect(x + 0.004, y + h * 0.77, width - 0.013, 0.014, "d0bc91")
                    x += width
                    if rnd.random() < 0.13:
                        break
                self.rect(x0, y, last - x0, 0.011, "62523c")

    def seedcases(self):
        # The outer tray stack projects into the shop. Bottles, tags and
        # shallow seed drawers are below the texel scale of separate geometry.
        cols = 4
        level = 0.266
        for j in range(9):
            y = 0.113 + j * level
            for i in range(cols):
                x = 0.019 + i * (self.w - 0.038) / cols
                width = (self.w - 0.038) / cols - 0.018
                if j <= 4:
                    self.rect(x, y, width, level - 0.021, "75553b")
                    self.rect(x + 0.013, y + 0.013, width - 0.026, level - 0.045, "ba9369")
                    self.rect(x + 0.092, y + 0.091, 0.149, 0.067, "715a3e")
                    self.rect(x + 0.103, y + 0.105, 0.127, 0.039, "d2c5a6")
                else:
                    self.rect(x, y, width, level - 0.023, "594e38")
                    for k in range(3):
                        u = x + 0.027 + k * 0.093
                        h = self.rng.uniform(0.111, 0.176)
                        c = self.rng.choice(["94a176", "b56543", "92724d", "38453d"])
                        self.rect(u, y, 0.076, h, c)
                        self.rect(u + 0.018, y + h, 0.034, 0.033, "493424")
                        self.rect(u + 0.008, y + h * 0.263, 0.061, 0.054, "d8d1b6")

    def fitting(self, piece):
        name = piece.name
        special = self.frame == ["front", "left", "right"].index(piece.facing)
        self.wooden(grain="u" if self.w > self.h else "v")
        x, y, w, h = self.x, self.y, self.w, self.h
        if name in ("bedding", "sage", "backrest", "pillow", "cinnamon"):
            mat = "linen" if name in ("bedding", "pillow") else "weave"
            fabric = swatch(mat, x, y)
            self.rgb[:] = (
                fabric
                * color(TINT[name])
                / np.asarray([0.822, 0.745, 0.588] if mat == "linen" else [0.224, 0.192, 0.153])
            )
            d = self.margin()
            self.tone *= 1 - 0.39 * np.exp(-d / 0.036)
            self.tone *= 1 + 0.042 * np.sin(32 * x + 11 * y + 0.13 * np.sin(94 * y)) * np.exp(-d / 0.14)
            self.tone *= 1 - 0.18 * np.exp(-abs(d - 0.021) / 0.008)
            if name in ("bedding", "pillow"):
                wrinkle = np.sin(33 * x + 8 * y + 1.62 * np.sin(9 * y + 2.0 * x)) + np.sin(
                    54 * y + 6 * x + 1.73 * np.sin(7 * x)
                )
                self.tone *= 1 + 0.107 * wrinkle * np.exp(-d / 0.202)
            if name == "bedding":
                if self.frame in (0, 4):
                    fold = (y + 0.027 * np.sin(13 * x)) < 0.49 if self.frame == 4 else y >= 0
                    self.rgb[fold] *= [0.49, 0.249, 0.186]
                elif self.frame in (1, 2):
                    self.rgb[x < 0.49] *= [0.49, 0.249, 0.186]
            if name in ("sage", "backrest", "cinnamon"):
                seam = (abs(x - 0.497 * w) < 0.007) & (w > 1.6)
                self.tone[seam] *= 0.53
        elif name == "kitchen" and self.frame == 4:
            self.rgb[:] = swatch("terrazzo", x, y) * [0.67, 0.75, 0.76]
            self.rect(2.376, 0.081, 0.72, 0.343, "686a64")
            self.rect(2.394, 0.095, 0.684, 0.315, "373f3f")
            self.rect(1.228, 0.118, 0.862, 0.332, "403f36")
            for cx in (1.474, 1.851):
                self.fill(np.hypot(x - cx, y - 0.274) < 0.124, "2e322e")
        elif name == "stone":
            self.rgb[:] = swatch("terrazzo", x, y)
        elif name == "cypress":
            if self.frame <= 2:
                joint = x % 0.037
                self.tone[joint < 0.007] *= 0.25
                self.tone[(joint > 0.009) & (joint < 0.014)] *= 1.19
        elif name == "seedcases" and special:
            self.seedcases()
        elif name == "plaster":
            self.rgb[:] = swatch("plaster", x, y) * [0.916, 0.932, 0.989]
            self.tone[y < 0.029] *= 0.285
        elif name in ("wall", "header"):
            self.rgb[:] = swatch("plaster", x, y) * color(TINT[self.room.plaster]) / color("e1ddd8")
            self.fill(y < 0.088, TINT[self.room.timber])
        elif name == "screen" and special:
            self.fill(y > 0.055, "d4c5a6")
            self.tone[(x % 0.186 < 0.013) | (y % 0.266 < 0.014)] *= 0.381
            self.fill(x % 0.978 < 0.046, "66553d")
        elif name == "notebooks":
            self.fill(y > 0, "c4aa8a")
            if self.frame != 4:
                self.tone[y % 0.033 < 0.008] *= 0.25
        elif name == "piano" and special:
            self.fill(y >= 0, "342a24")
            self.rect(0, 0.71, w, 0.1, "d0c19f")
            self.fill((x % 0.024 < 0.009) & (y > 0.766) & (y < 0.823), "312822")
            self.rect(0, 1.12, w, 0.019, "967451")
        elif name == "crates":
            self.tone[(y % 0.116) < 0.018] *= 0.36
            if special:
                self.fill((abs(x - w / 2) < 0.1) & (abs(y - h + 0.097) < 0.023), "3b3025")
        elif special and name in ("bookcase", "books"):
            self.books(name)
        elif special and name in (
            "drawers",
            "kitchen",
            "pantry",
            "upper",
            "closet",
            "lockers",
            "paper",
            "chest",
            "island",
        ):
            self.rails(name)
        elif name == "headboard":
            self.tone[x % 0.129 < 0.011] *= 0.42

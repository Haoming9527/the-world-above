"""Generate metric face charts and precompute light transport inside each apartment."""

import argparse
import os
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True
import cv2
import numpy as np
from PIL import Image

from finishes import ROOT, Surface
from fittings import SLOTS, START, STRIDE, collection
from luminaires import emit, style
from plans import rooms

SIDE = 2048
COMPACT = 960
PADDING = 8
ROWS = SLOTS
NLEAVES = 12
BASIS = np.eye(3)
UL = (0, 2, 2, 0, 0)
VL = (1, 1, 1, 2, 2)
DIM = (2, 0, 0, 1, 1)
LOW = (0, 1, 0, 1, 0)


@dataclass
class Chart:
    slot: int
    face: int
    low: np.ndarray
    high: np.ndarray
    detail: float

    def __post_init__(self):
        self.span = (self.high - self.low)[[UL[self.face], VL[self.face]]]
        self.U = BASIS[UL[self.face]] * self.span[0]
        self.V = BASIS[VL[self.face]] * self.span[1]
        self.N = BASIS[DIM[self.face]].copy()
        side = (self.face == 0 and self.slot >= 0) or LOW[self.face]
        self.O = self.low.copy()
        if not side:
            self.O[DIM[self.face]] = self.high[DIM[self.face]]
        self.N *= (1 if side else -1) * (1 if self.slot < 0 else -1)
        self.uv = 6 + self.face if self.slot < 0 else 13 + self.slot * 7 + self.face

    def samples(self):
        w, h = self.raster
        y, x = np.indices((h, w), np.float32)
        p = self.O + self.U * ((x + 0.5) / w)[:, :, None] + self.V * ((y + 0.5) / h)[:, :, None]
        return np.concatenate([p, np.broadcast_to(self.N, p.shape)], axis=2).reshape(-1, 6)


def panels(room):
    faces = [Chart(-1, i, np.zeros(3), np.array(room.extent), [59, 37, 37, 35, 27][i]) for i in range(5)]
    for j, item in enumerate(room.fittings):
        for i in range(5):
            if i > 0:
                axis = DIM[i]
                contact = 0 if LOW[i] else room.extent[axis]
                if (item.low if LOW[i] else item.high)[axis] == contact:
                    continue
            focal = i == ["front", "left", "right"].index(item.facing)
            density = (
                (
                    69
                    if item.name in ("books", "kitchen", "bookcase", "pantry", "paper", "seedcases")
                    else 54
                )
                if focal
                else 32
            )
            if focal and room.commercial:
                density *= 1.31
            faces.append(
                Chart(j, i, np.array(item.low, dtype=float), np.array(item.high, dtype=float), density)
            )
    return faces


def pack(charts):
    def trial(factor):
        for p in charts:
            p.raster = tuple(max(8, 4 * round(d * p.detail * factor / 4)) for d in p.span)
        silhouette = np.zeros(SIDE // 4, dtype=int)
        for p in sorted(charts, key=lambda p: p.raster[::-1], reverse=True):
            w, h = p.raster
            length = (w + PADDING * 2) // 4
            top = np.lib.stride_tricks.sliding_window_view(silhouette, length).max(axis=-1)
            x = top.argmin()
            y = top[x]
            if y + h + 2 * PADDING > SIDE:
                return False
            silhouette[x : x + length] = y + h + 2 * PADDING
            p.pos = (4 * x + PADDING, int(y) + PADDING)
        return True

    lo, hi = 0.4, 1.4
    for _ in range(12):
        mid = (lo + hi) * 0.5
        if trial(mid):
            lo = mid
        else:
            hi = mid
    assert trial(lo)
    used = sum(w * h for w, h in (p.raster for p in charts))
    print(len(charts), "charts,", used, "texels, density", round(lo, 3), flush=True)


def leaves(room, idx):
    if not room.plant:
        return np.empty((0, 4), float)
    rand = np.random.default_rng(idx + 15704)
    theta = np.arange(NLEAVES) * 2.398 + rand.uniform(0, 6.28)
    reach = rand.uniform(0.216, 0.428, NLEAVES)
    y = rand.uniform(0.342, 0.691, NLEAVES) + (0.295 - reach) * 2
    width = rand.uniform(0.047, 0.107, NLEAVES)
    return np.c_[reach * np.cos(theta), y, reach * np.sin(theta), width]


def scene(room, charts, foliage, extras):
    records = []

    def tri(a, b, c, base, energy=(0.0, 0.0, 0.0)):
        records.append([*a, *b, *c, *base, *energy])

    def quad(a, b, c, d, base, emission=(0.0, 0.0, 0.0)):
        tri(a, b, c, base, emission)
        tri(a, c, d, base, emission)

    # Use chart means for light bouncing from one surface to another.
    # The primary receiver uses its own texel reflectance at runtime.
    for p in charts:
        mean = p.albedo.mean(axis=(0, 1))
        quad(p.O, p.O + p.U, p.O + p.U + p.V, p.O + p.V, mean)
    for item in room.fittings:
        x, y, z = item.low
        u, v, w = item.high
        quad((x, y, w), (u, y, w), (u, v, w), (x, v, w), (0.203, 0.14, 0.071))
    w, h, _ = room.extent
    x0, y0, x1, y1, _ = room.opening
    for l, b, r, t in [(0, 0, x0, h), (x1, 0, w, h), (x0, 0, x1, y0), (x0, y1, x1, h)]:
        quad((l, b, 0), (r, b, 0), (r, t, 0), (l, t, 0), (0.56, 0.51, 0.438))
    for x in (x0, x1):
        quad((x, y0, 0), (x, y1, 0), (x, y1, -0.131), (x, y0, -0.131), (0.23, 0.2, 0.18))
    for y in (y0, y1):
        quad((x0, y, 0), (x1, y, 0), (x1, y, -0.131), (x0, y, -0.131), (0.34, 0.321, 0.26))
    emit(room, tri)
    if room.plant:
        x, y, z, scale = room.plant
        o = np.array([x, y, z])
        theta = np.linspace(0, 2 * np.pi, 17)
        rim = np.c_[np.cos(theta), theta * 0, np.sin(theta)] * scale
        bottom = o + 0.114 * rim
        top = o + 0.175 * rim + np.array([0, 0.313, 0]) * scale
        crown = o + np.array([0, 0.313, 0]) * scale
        for j in range(len(rim) - 1):
            quad(bottom[j], bottom[j + 1], top[j + 1], top[j], (0.327, 0.148, 0.083))
            tri(crown, top[j], top[j + 1], (0.09, 0.067, 0.044))
        for data in foliage:
            tip = crown + data[:3] * scale
            side = np.cross(data[:3], np.array([0, 1, 0]))
            side *= data[3] * scale / np.linalg.norm(side)
            c = (crown + tip) * 0.5
            quad(crown, c + side * 0.973, tip, c - side * 0.973, (0.087, 0.176, 0.05))
    for group in extras:
        group.geometry(tri)
    return np.asarray(records, dtype="<f4")


def solve(room, charts, foliage, extras, baker, work, spp):
    triangles = scene(room, charts, foliage, extras)
    triangles.tofile(work / "panels.bin")
    samples = np.vstack([p.samples() for p in charts]).astype("<f4")
    samples.tofile(work / "receivers.bin")
    command = [
        str(baker),
        "panels.bin",
        "receivers.bin",
        "result.bin",
        "--quiet",
        "--spp",
        str(spp),
        "--bounces",
        "3",
        "--portal",
        *map(str, room.opening),
        "--sun",
        ".14",
        ".23",
        "-1",
        "--sun",
        "-.19",
        ".81",
        "-1",
        "--epsilon",
        ".00017",
    ]
    subprocess.run(command, cwd=work, check=True)
    response = np.fromfile(work / "result.bin", "<f4").reshape(-1, 4, 3)
    assert np.isfinite(response).all() and len(response) == len(samples)
    light = response @ np.float32([0.2126, 0.7152, 0.0722])
    i = 0
    for p in charts:
        w, h = p.raster
        values = light[i : i + w * h].reshape(h, w, 4)
        # Separate lamp transport from daylight and directional bounce.
        energy = np.stack(
            [values[:, :, 0], values[:, :, 2], 0.5 * (values[:, :, 1] + values[:, :, 3])], axis=2
        )
        energy = cv2.GaussianBlur(energy, (0, 0), 0.74)
        p.energy = energy
        i += w * h
    print(f"{room.name:17} {i:7} samples, {len(triangles):4} faces", flush=True)


def averages(room, charts):
    # Estimate a filtered view through the whole opening at a few common
    # viewing elevations. These radiances take over only below 5 pixels.
    x0, y0, x1, y1, _ = room.opening
    y, x = np.mgrid[y0:y1:48j, x0:x1:60j]
    origins = np.stack([x, y, np.zeros_like(x)], axis=-1)
    radiances = []
    for dx, dy in [(0, 0), (0.41, -0.13), (-0.36, 0.22), (0.01, 0.52), (0.068, -0.423)]:
        D = np.array([dx, dy, 1])
        nearest = np.full(x.shape, 40.0)
        color = np.zeros((*x.shape, 3, 4))
        for p in charts:
            incidence = -p.N @ D
            if incidence <= 1e-7:
                continue
            t = ((origins - p.O) @ p.N) / incidence
            relative = origins + D * t[:, :, None] - p.O
            u = relative[:, :, UL[p.face]] / p.span[0]
            v = relative[:, :, VL[p.face]] / p.span[1]
            good = (t > 0) & (t < nearest) & (u >= 0) & (v >= 0) & (u <= 1) & (v <= 1)
            nearest[good] = t[good]
            w, h = p.raster
            s = np.minimum((u[good] * w).astype(int), w - 1)
            r = np.minimum((v[good] * h).astype(int), h - 1)
            gains = np.c_[p.energy[r, s], np.ones(len(r))]
            color[good] = p.albedo[r, s, :, None] * gains[:, None, :]
        assert nearest.max() < 40
        radiances.append(color.mean(axis=(0, 1)))
    return np.mean(radiances, axis=0)


def encode(energy):
    # Light gains are smoothly compressed to survive WebP 8-bit channels.
    sky, bulb, sun = energy.transpose(2, 0, 1)
    return np.stack([np.sqrt(sky), np.sqrt(bulb / (bulb + 0.28)), np.sqrt(sun * 4.0)], axis=-1)


def atlas(out, charts, name, fn):
    plate = np.zeros((SIDE, SIDE, 3), np.float32)
    for p in charts:
        x, y = p.pos
        w, h = p.raster
        g = PADDING
        section = fn(p)
        tile = np.pad(section, ((g, g), (g, g), (0, 0)), mode="edge")
        plate[y - g : y + h + g, x - g : x + w + g] = tile
    for path, size in [(out, SIDE), (out / "compact", COMPACT)]:
        if size == SIDE:
            raw = plate
        else:
            raw = np.sqrt(cv2.resize(plate * plate, (size, size), interpolation=cv2.INTER_AREA))
        path.mkdir(exist_ok=True, parents=True)
        pixels = np.rint(raw * 255).clip(0, 255).astype("uint8")
        dest = path / (name + ".webp")
        Image.fromarray(pixels).save(dest, quality=92, method=5)
        print(dest.name, size, dest.stat().st_size)
    return plate


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baker", type=Path)
    parser.add_argument("--out", type=Path, default=ROOT / "public/windows/court")
    parser.add_argument("--spp", type=int, default=2048)
    args = parser.parse_args()
    apartments = rooms()
    groups = [panels(r) for r in apartments]
    all_charts = [chart for group in groups for chart in group]
    pack(all_charts)
    records = np.zeros((len(groups), ROWS, 4), dtype="<f4")
    with TemporaryDirectory(prefix="aster-windows-") as tmp:
        work = Path(tmp)
        if args.baker:
            baker = args.baker.resolve()
        else:
            baker = work / "trace"
            subprocess.run(
                ["bash", str(ROOT / "scripts/transport/build.sh"), str(baker)],
                env=dict(os.environ, CPU_ONLY="1"),
                check=True,
            )
        for j, (room, charts, row) in enumerate(zip(apartments, groups, records)):
            row[0] = (*room.extent, len(room.fittings))
            row[1] = (*room.light[:3], room.light[-1])
            row[2, :3] = room.light[3:6]
            leaves3d = leaves(room, j)
            if room.plant:
                row[3] = room.plant
                row[60 : 60 + NLEAVES] = leaves3d
            for i, q in enumerate(room.fittings):
                row[11 + 7 * i] = (*q.low, q.soft)
                row[12 + 7 * i, :3] = q.high
                row[12 + 7 * i, 3] = 0.002 if q.soft else 0.087 if q.name in ("kitchen", "stone") else 0.022
            for i, p in enumerate(charts):
                Surface(p, room, 1735 + j * 791 + i)
                row[p.uv] = np.array([*p.pos, *p.raster]) / SIDE
            extras = collection(room)
            row[74, 0] = len(extras)
            row[74, 1] = style(room)[4]
            row[75] = style(room)[:4]
            for i, g in enumerate(extras):
                g.record(row[START + i * STRIDE :])
            solve(room, charts, leaves3d, extras, baker, work, args.spp)
            mean = averages(room, charts)
            row[4] = (*mean[:, 0], 0.0)
            row[5] = (*mean[:, 1], 0.0)
            row[72] = (*mean[:, 2], 0.0)
            row[73] = (*mean[:, 3], 0.0)
    atlas(args.out, all_charts, "paint", lambda p: np.sqrt(p.albedo))
    atlas(args.out, all_charts, "light", lambda p: encode(p.energy))
    records.tofile(args.out / "rooms.bin")
    print("Atlas assets", sum(f.stat().st_size for f in args.out.rglob("*") if f.is_file()), "bytes")


if __name__ == "__main__":
    main()

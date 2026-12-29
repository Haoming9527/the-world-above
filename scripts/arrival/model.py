"""Garment model building blocks for the apartment entrance. Distances in metres."""

import json
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter

HERE = Path(__file__).resolve().parent
BED = HERE.parent / "bed"
sys.path.insert(0, str(BED))
from cloth import CACHE, flat, noise, normal, quads, ramp, settle, springs, unit

__all__ = [
    "CACHE",
    "Model",
    "Pattern",
    "facing",
    "field",
    "noise",
    "normal",
    "quads",
    "ramp",
    "smooth",
    "snap",
    "unit",
]


def smooth(a, sigma=0.52):
    return gaussian_filter(a, [sigma, sigma, 0], mode="nearest")


def field(shape, rect):
    x, y, w, h = rect
    u, v = np.meshgrid(np.linspace(x, x + w, shape[1]), np.linspace(y, y + h, shape[0]))
    return np.stack([u, v], axis=-1)


class Model:
    def __init__(self):
        self.parts = {}
        self.maps = {}
        self.ranges = []

    def add(self, tag, name, p, f, uv, n=None, flip=False):
        p, uv, f = flat(p), flat(uv), np.int32(f).reshape(-1, 3)
        if flip:
            f = f[:, ::-1]
        if n is None:
            a, b, c = [p[i] for i in f.T]
            fn = np.cross(b - a, c - a)
            n = np.zeros_like(p)
            for i in f.T:
                np.add.at(n, i, fn)
        elif flip:
            n = -n
        n = unit(flat(n))
        assert len(n) == len(p) == len(uv) and np.isfinite(p).all(), name
        assert np.all(np.linalg.norm(n, axis=-1) > 0.999), (name, "bad normal")
        parts = self.parts.setdefault(tag, [])
        first = sum(len(faces) for _, _, _, faces in parts)
        offset = sum(len(pos) for pos, _, _, _ in parts)
        parts.append((p, uv, n, f + offset))
        self.ranges.append([tag, name, first, len(f), len(p)])
        return p

    def grid(self, tag, name, p, rect=(0, 0, 0.25, 0.25), flip=False, uv=None, n=None, join=False):
        ids = np.arange(p.shape[0] * p.shape[1]).reshape(p.shape[:2])
        if join:
            n = normal(p) if n is None else n
            n[:, 0] = n[:, -1] = unit(n[:, 0] + n[:, -1])
        if uv is None:
            uv = field(p.shape, rect)
        self.add(tag, name, p, quads(ids), uv, n=n, flip=flip)
        return -normal(p) if flip else normal(p)

    def write(self):
        items = []
        for tag, parts in self.parts.items():
            p, uv, n, f = [np.vstack(x) for x in zip(*parts)]
            # Match coordinates across material boundaries before each
            # mesh gets its own shared exponent during compression.
            p = np.rint(p * 2**17) / 2**17
            info = {"tag": tag, "n": len(p), "tri": len(f), "attr": {}, **self.maps.get(tag, {})}
            for attr, data in [("position", p), ("normal", n), ("uv", uv), ("indices", f)]:
                fn = f"{tag}-{attr}.bin"
                np.ascontiguousarray(data, dtype="<u4" if attr == "indices" else "<f4").tofile(CACHE / fn)
                info["attr"][attr] = fn
            items.append(info)
            print(f"{tag:14}{len(f):5} triangles  {p.min(axis=0).round(4)}  {p.max(axis=0).round(4)}")
        (CACHE / "manifest.json").write_text(json.dumps(items))
        (CACHE / "labels.json").write_text(json.dumps(self.ranges))
        target = Path(os.getenv("ENTRY_OUT", HERE.parent.parent / "public" / "arrival" / "orchard.glb"))
        target.parent.mkdir(exist_ok=True, parents=True)
        subprocess.run(["node", str(BED / "pack.mjs"), str(CACHE), str(target)], check=True)
        print(sum(i["tri"] for i in items), "triangles", target.stat().st_size, "bytes")


class Pattern:
    """Assemble tailored panels with shared seam vertices and compliant fold memory."""

    def __init__(self):
        self.points = []
        self.indices = {}
        self.links = []
        self.bends = []
        self.anchors = []
        self.skin = []

    def piece(
        self,
        name,
        p,
        stitches=(),
        stretch=0.917,
        shear=0.48,
        bend=0.073,
        give=0.038,
        hold=0.0017,
        skin=0.0088,
    ):
        rows, cols = p.shape[:2]
        ids = np.full((rows, cols), -1)
        for loc, target in stitches:
            ids[loc] = target
        fresh = ids == -1
        base = len(self.points)
        ids[fresh] = base + np.arange(np.count_nonzero(fresh))
        self.indices[name] = ids
        self.points.extend(p[fresh])
        self.skin.extend(np.broadcast_to(skin, ids.shape)[fresh])
        edges, curves = springs(ids, 1, 1, stretch, shear, bend)
        a, b = np.int32(edges[:, :2]).T
        lengths = np.linalg.norm(np.asarray(self.points)[a] - np.asarray(self.points)[b], axis=1)
        edges[:, 2] = lengths * (1 + give)
        assert np.min(lengths) > 0.0001, name
        self.links.extend(edges)
        self.bends.extend(curves)
        w = np.broadcast_to(hold, ids.shape)
        self.anchors.extend(
            np.c_[ids[fresh], p[fresh], w[fresh], np.zeros(np.sum(fresh)), np.full(np.sum(fresh), 500)]
        )
        return ids

    def solve(self, name, boxes, steps=138, support=None):
        result = settle(
            name,
            np.asarray(self.points),
            np.asarray(self.points),
            np.asarray(self.skin),
            np.asarray(self.links),
            np.asarray(self.bends),
            boxes=boxes,
            anchors=self.anchors,
            support=support,
            steps=steps,
            iterations=6,
            dt=1 / 196,
            damping=0.932,
            friction=0.62,
            self_skip=1.48,
            max_speed=0.68,
        )
        return {tag: result[ids] for tag, ids in self.indices.items()}


def facing(model, tag, name, points, sign, rect, depth=0.003):
    # A turned cotton edge. The outside of the roll remains continuous
    # with the front face and ends two seam thicknesses behind it.
    p = points[0]
    n = normal(points)[0] * sign
    along = unit(np.gradient(p, axis=0))
    out = unit(np.cross(n, along)) * sign
    if np.sum((p - points[1]) * out) < 0:
        out = -out
    a = np.linspace(0, np.pi, 4)[:, None, None]
    q = p + depth * 0.5 * ((np.cos(a) - 1) * n + np.sin(a) * out)
    if np.allclose(p[0], p[-1]):
        q[:, 0] = q[:, -1] = 0.5 * (q[:, 0] + q[:, -1])
    flip = np.sum(normal(q)[0] * n) < 0
    model.grid(tag, name, q, rect, flip=flip)


def snap(m, name, at, n, size=0.007):
    # A low-domed brass press stud, with a rounded rim and a shallow dimple.
    n = unit(n)
    u = unit(np.cross([0.0, 1.0, 0.0], n))
    v = np.cross(n, u)
    seg = 14
    arc = 2 * np.pi * np.arange(seg)[:, None] / seg
    rim = u * np.cos(arc) + v * np.sin(arc)
    profile = [(0.78, -0.16), (0.97, 0.025), (1, 0.238), (0.89, 0.391), (0.36, 0.446), (0.29, 0.353)]
    p = np.vstack([at + size * (rim * r + n * z) for r, z in profile])
    p = np.vstack([p, at + n * 0.328 * size, at - n * 0.16 * size])
    ids = np.arange(seg * len(profile)).reshape(len(profile), seg)
    q = quads(np.c_[ids, ids[:, 0]])
    f = np.r_[
        q[:, ::-1],
        np.c_[ids[-1], np.roll(ids[-1], -1), np.full(seg, len(p) - 2)],
        np.c_[ids[0], np.roll(ids[0], 1), np.full(seg, len(p) - 1)],
    ]
    uv = np.c_[p @ u, p @ v]
    m.add("snaps", name, p, f, uv)

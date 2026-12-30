"""Deterministic cloth patterns, contact and sampled geometry in metres, Y up."""

import ctypes as c
import os
import subprocess
import tempfile
import time
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "public" / "bed"
_scratch = (
    tempfile.TemporaryDirectory(prefix="the-world-above-bed-") if "BED_TMP" not in os.environ else None
)
CACHE = Path(_scratch.name if _scratch else os.environ["BED_TMP"])
CACHE.mkdir(parents=True, exist_ok=True)
MAT = [0, 0.385, 0, 0.825, 0.115, 1.03, 0.038]
BOARD = [0, 0.6075, 1.061, 0.9, 0.35, 0.018, 0.008]
PLATFORM = [0, 0.249, 0, 0.915, 0.021, 1.105, 0.006]
BLOCKS = [MAT, BOARD, PLATFORM]


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def normal(p):
    return unit(np.cross(np.gradient(p, axis=0), np.gradient(p, axis=1)))


def ramp(x):
    u = np.clip(x, 0, 1)
    return u * u * (3 - 2 * u)


def noise(seed, shape, width):
    rng = np.random.default_rng(seed)
    v = gaussian_filter(rng.standard_normal(shape), width)
    return (v - v.mean()) / v.std()


def box_gap(p, box):
    d = np.abs(p - np.array(box[:3])) - np.array(box[3:6]) + box[6]
    return np.linalg.norm(d.clip(min=0), axis=-1) + np.minimum(d.max(axis=-1), 0) - box[6]


def grid(nx, nz, w, d):
    u, v = np.meshgrid(np.linspace(0, w, nx), np.linspace(0, d, nz))
    return u, v, np.minimum.reduce([u, w - u, v, d - v])


def quads(index):
    a = index[:-1, :-1].ravel()
    b = index[:-1, 1:].ravel()
    c1 = index[1:, :-1].ravel()
    d = index[1:, 1:].ravel()
    return np.array([[a, c1, d], [a, d, b]]).transpose(0, 2, 1).reshape(-1, 3)


def perimeter(idx):
    return np.r_[idx[0, :-1], idx[:-1, -1], idx[-1, :0:-1], idx[:0:-1, 0]]


def strip(a, b):
    return quads(np.array([np.r_[a, a[0]], np.r_[b, b[0]]]))


@lru_cache(maxsize=1)
def compile_so():
    so = CACHE / "drape.so"
    subprocess.run(
        [
            os.environ.get("CXX", "c++"),
            "-O3",
            "-std=c++17",
            "-shared",
            "-fPIC",
            "-ffp-contract=off",
            str(HERE / "drape.cpp"),
            "-o",
            str(so),
        ],
        check=True,
    )
    lib = c.CDLL(str(so))
    solve = lib.drape
    solve.argtypes = (
        [c.c_void_p, c.c_int, c.c_void_p, c.c_void_p]
        + [c.c_void_p, c.c_int] * 6
        + [c.c_double] * 8
        + [c.c_int, c.c_int]
    )
    solve.restype = None
    lib.surface_tree.argtypes = [c.c_void_p, c.c_void_p, c.c_int]
    lib.surface_tree.restype = c.c_void_p
    lib.nearest_surface.argtypes = [c.c_void_p, c.c_void_p, c.c_int, c.c_void_p, c.c_void_p]
    lib.nearest_surface.restype = None
    lib.release_surface.argtypes = [c.c_void_p]
    lib.release_surface.restype = None
    return lib


class Support:
    """Static collision surface for the final, finite-thickness drape."""

    def __init__(self, p, faces):
        self.lib = compile_so()
        points = np.ascontiguousarray(p, dtype=np.float64)
        triangles = np.ascontiguousarray(faces, dtype=np.int32)
        assert points.ndim == triangles.ndim == 2
        assert points.shape[1] == triangles.shape[1] == 3
        assert len(triangles) > 0 and 0 <= np.min(triangles) and np.max(triangles) < len(points)
        self.tree = self.lib.surface_tree(points.ctypes.data, triangles.ctypes.data, len(triangles))

    def near(self, q):
        pts = np.ascontiguousarray(q, dtype=np.float64)
        assert pts.shape[-1] == 3
        normals = np.empty_like(pts)
        gap = np.empty(pts.shape[:-1])
        self.lib.nearest_surface(self.tree, pts.ctypes.data, gap.size, gap.ctypes.data, normals.ctypes.data)
        return gap, normals

    def __del__(self):
        if getattr(self, "tree", None):
            self.lib.release_surface(self.tree)


def springs(ids, dx, dz, stretch=0.88, shear=0.42, bend=0.08):
    def link(a, b, length, k):
        return np.array([a.ravel(), b.ravel(), np.full(a.size, length), np.full(a.size, k)]).T

    def beam(a, b, d, k):
        return np.array([a.ravel(), b.ravel(), d.ravel(), np.full(a.size, k)]).T

    diag = np.hypot(dx, dz)
    s = np.vstack(
        [
            link(ids[:, :-1], ids[:, 1:], dx, stretch),
            link(ids[:-1], ids[1:], dz, stretch),
            link(ids[:-1, :-1], ids[1:, 1:], diag, shear),
            link(ids[:-1, 1:], ids[1:, :-1], diag, shear),
        ]
    )
    b = np.vstack(
        [
            beam(ids[:, :-2], ids[:, 1:-1], ids[:, 2:], bend),
            beam(ids[:-2], ids[1:-1], ids[2:], bend),
            beam(ids[:-2, :-2], ids[1:-1, 1:-1], ids[2:, 2:], bend * 0.13),
            beam(ids[2:, :-2], ids[1:-1, 1:-1], ids[:-2, 2:], bend * 0.13),
        ]
    )
    return s, b


def flat(x):
    return np.ascontiguousarray(x.reshape(-1, x.shape[-1]), dtype=np.float64)


def contact_spheres(p, r=0.009):
    return np.c_[flat(p), np.broadcast_to(r, p.shape[:-1]).ravel()]


def settle(
    tag,
    pos,
    uv3,
    radii,
    links,
    beams,
    support=None,
    tri=None,
    anchors=(),
    fill=0,
    fill_k=0.55,
    max_speed=1.4,
    damping=0.965,
    friction=0.45,
    self_skip=1.75,
    dt=1 / 180,
    steps=240,
    iterations=5,
    grow=0,
    boxes=BLOCKS,
):
    """Integrate one loose sewn object, returning the settled pose in rest-index order."""
    seed = np.random.default_rng(103)
    start = time.monotonic()
    x = flat(pos).copy()
    uv = flat(uv3)
    r = np.ascontiguousarray(np.broadcast_to(radii, pos.shape[:-1]).ravel(), dtype=np.float64)
    params = [
        links[seed.permutation(len(links))],
        beams[seed.permutation(len(beams))],
        support if support is not None else [],
        boxes,
        tri if tri is not None else [],
        anchors,
    ]
    sizes = [4, 4, 4, 7, 3, 7]
    arrays = [
        np.ascontiguousarray(v, dtype=np.int32 if i == 4 else np.float64).reshape(-1, size)
        for i, (v, size) in enumerate(zip(params, sizes))
    ]
    assert x.shape == uv.shape and len(r) == len(x)
    f = compile_so().drape
    f(
        x.ctypes.data,
        len(x),
        uv.ctypes.data,
        r.ctypes.data,
        *[a for v in arrays for a in (v.ctypes.data, len(v))],
        fill,
        fill_k,
        max_speed,
        damping,
        friction,
        self_skip,
        dt,
        grow,
        steps,
        iterations,
    )
    if not np.all(np.isfinite(x)):
        raise ValueError("simulation diverged")
    gap = np.min([box_gap(x, b) - r for b in boxes], axis=0)
    a, b = links[:, :2].astype(np.int32).T
    strain = np.linalg.norm(x[a] - x[b], axis=1) / links[:, 2] - 1
    # Opposing fill ties are deliberately compressible. Report just the
    # panel's stretch and shear springs for the in-plane strain estimate.
    fabric = strain[links[:, 3] > 0.2]
    stats = np.round(100 * np.percentile(fabric, [1, 10, 50, 90, 99]), 1)
    print(
        f"{tag:12} {len(x):5} nodes {time.monotonic() - start:5.2f}s  panel strain %, p1/10/50/90/99 {stats}  contact {gap.min() * 1000:.2f}mm, {np.sum(gap < 0.001)} at <1mm"
    )
    return x.reshape(pos.shape)


def volume(p, f):
    a, b, d = (flat(p)[i] for i in f.T)
    return np.sum(a * np.cross(b, d)) / 6


def shell_ids(nx, nz):
    top = np.arange(nx * nz).reshape(nz, nx)
    bottom = top.copy()
    bottom[1:-1, 1:-1] = nx * nz + np.arange((nz - 2) * (nx - 2)).reshape(nz - 2, nx - 2)
    return top, bottom, np.r_[quads(top), quads(bottom)[:, ::-1]]


def tilt(x, y, z, rx, ry):
    y, z = y * np.cos(rx) - z * np.sin(rx), z * np.cos(rx) + y * np.sin(rx)
    x, z = x * np.cos(ry) + z * np.sin(ry), z * np.cos(ry) - x * np.sin(ry)
    return np.stack([x, y, z], axis=-1)


def cushion(tag, w, d, nx, nz, center, rx, ry, height, seed, support=None, used=False):
    """Cut two equal rectangles, stitch the perimeter and inflate with a soft volume target."""
    u, v, _edge = grid(nx, nz, w, d)
    a, b = 2 * u / w - 1, 2 * v / d - 1
    nr = noise(seed, a.shape, 2.2)
    nt = noise(seed + 1, a.shape, 3)
    x = a * w * 0.457 * (0.982 + 0.018 * b**2)
    z = b * d * 0.436 * (0.978 + 0.022 * a**2)
    # Model a pillow's tapered gusset and loose cloth in the centre of the case.
    f = ((1 - a**2) * (1 - b**2)) ** 0.49
    y = height * 0.5 * f * (1 + 0.055 * nt)
    if used:
        y *= 1 - 0.43 * np.exp(-(((x - 0.015) / 0.131) ** 2) - ((z - 0.023) / 0.124) ** 2)
    ripple = 0.010 * nr + 0.018 * a * b
    top, bottom, faces = shell_ids(nx, nz)
    pos = np.vstack(
        [flat(tilt(x, ripple + y, z, rx, ry)), flat(tilt(x, ripple - y, z, rx, ry)[1:-1, 1:-1])]
    ) + np.array(center)
    uv = np.c_[u.ravel(), v.ravel(), np.zeros(u.size)]
    opposite = uv[bottom[1:-1, 1:-1].ravel() - nx * nz].copy()
    opposite[:, :2] = np.c_[u[1:-1, 1:-1].ravel(), v[1:-1, 1:-1].ravel()]
    opposite[:, 2] = 1
    uv = np.r_[uv, opposite]
    spring1, beams1 = springs(top, w / (nx - 1), d / (nz - 1), 0.91, 0.46, 0.069)
    spring2, beams2 = springs(bottom, w / (nx - 1), d / (nz - 1), 0.91, 0.46, 0.069)
    target = volume(pos, faces)
    r = np.full(len(pos), 0.008)
    r[perimeter(top)] = 0.003
    # Maintain a compression depression in the recently slept-in cushion.
    anchors = []
    if used:
        for i, j in zip(*np.where((x - 0.025) ** 2 + (z - 0.012) ** 2 < 0.155**2)):
            k = np.exp(-(((x[i, j] - 0.025) / 0.087) ** 2) - ((z[i, j] - 0.012) / 0.095) ** 2)
            t = pos[top[i, j]]
            anchors.append((top[i, j], t[0], 0.645 - 0.074 * k, t[2], 0.038 * k, 45, 230))
    # Loft provides a restoring force between opposite panels.
    pairs = np.c_[top.ravel(), bottom.ravel()]
    rest = np.linalg.norm(pos[pairs[:, 1]] - pos[pairs[:, 0]], axis=1)
    lofty = rest > 0.04
    lo = np.c_[pairs[lofty], rest[lofty] * 0.881, np.full(lofty.sum(), 0.021)]
    if tag == "left":
        for i in range(nx):
            if i not in range(5, 14) and i not in range(35, 43):
                continue
            j = top[-1, i]
            anchors.append((j, pos[j, 0], 0.932 - 0.028 * np.sin(i / 6), 1.037, 0.033, 10, 230))
    x = settle(
        tag,
        pos,
        uv,
        r,
        np.r_[spring1, spring2, lo],
        np.r_[beams1, beams2],
        support,
        faces,
        anchors,
        fill=target * 0.78,
        fill_k=0.34,
        friction=0.72,
        self_skip=1.54,
        steps=230,
        iterations=6,
        damping=0.963,
    )
    print("    volume L", round(volume(x, faces) * 1000, 2), "span", x.min(0).round(3), x.max(0).round(3))
    return {"upper": x[top], "lower": x[bottom], "u": u, "v": v, "support": contact_spheres(x, r)}


def duvet(support):
    w, d = 2.035, 2.322
    nx, nz = 111, 109
    u, v, edge = grid(nx, nz, w, d)
    x, z = (u - w / 2) * 0.838 + 0.022, (v - d * 0.567) * 0.805
    z -= 0.047 * (x + 0.053)
    # Fold the dismissed corner around a diagonal. A semicircular turn keeps
    # the initial material length independent of the generous bend radius.
    axis = np.array([0.31, 1.0])
    axis /= np.linalg.norm(axis)
    t = axis[0] * x + axis[1] * z - 0.284 + 0.076 * np.sin(4.35 * x + 0.62) + 0.035 * np.sin(6.1 * x - 1.0)
    radius = 0.064
    turn = t + np.pi * radius * 0.5
    a = np.clip(turn / radius, 0, np.pi)
    offset = -np.pi * radius * 0.5 + radius * np.sin(a) - np.maximum(0, turn - np.pi * radius)
    side = np.where(turn < 0, t, offset)
    x = x + (side - t) * axis[0]
    z = z + (side - t) * axis[1]
    wave = noise(13, x.shape, 4)
    diffuse = noise(23, x.shape, 11)
    y = 0.719 + radius * (1 - np.cos(a)) + 0.029 * wave + 0.042 * diffuse + 0.006 * noise(17, x.shape, 1.2)
    x += 0.015 * noise(14, x.shape, 7)
    z += 0.014 * noise(15, x.shape, 7)
    x -= 0.066 * ramp((u - 1) / 1.14) * ramp((v - 0.4) / 1.4)
    p = np.stack([x, y, z], axis=-1)
    uv = np.stack([u, v, np.zeros_like(u)], axis=-1)
    r = 0.009 + 0.015 * (1 + 0.153 * noise(19, x.shape, 6)) * ramp(edge / 0.073) ** 0.56
    ids = np.arange(x.size).reshape(x.shape)
    links, beam = springs(ids, w / (nx - 1), d / (nz - 1), 0.92, 0.44, 0.041)
    p = settle(
        "duvet",
        p,
        uv,
        r,
        links,
        beam,
        support,
        dt=1 / 200,
        steps=295,
        iterations=6,
        grow=0.136,
        damping=0.958,
        friction=0.793,
        self_skip=1.47,
    )
    print("    span", flat(p).min(0).round(3), flat(p).max(0).round(3))
    return {"surface": p, "r": r, "u": u, "v": v, "support": contact_spheres(p, r)}


def throw(support):
    w, d = 1.979, 0.558
    nx, nz = 111, 39
    u, v, edge = grid(nx, nz, w, d)
    x = (u - w / 2) * 0.869 + 0.005
    z = -0.735 + (v - d / 2) * 0.818 + 0.147 * x
    y = 0.773 + 0.021 * noise(34, x.shape, (2.6, 6)) + 0.035 * noise(33, x.shape, 10)
    x += 0.012 * noise(5, x.shape, 5)
    z += 0.018 * noise(15, x.shape, 5)
    p = np.stack([x, y, z], axis=-1)
    uv = np.stack([u, v, np.zeros_like(u)], axis=-1)
    r = 0.0092
    ids = np.arange(x.size).reshape(x.shape)
    links, beam = springs(ids, w / (nx - 1), d / (nz - 1), 0.91, 0.48, 0.028)
    p = settle(
        "throw",
        p,
        uv,
        r,
        links,
        beam,
        support,
        steps=252,
        iterations=5,
        friction=0.68,
        self_skip=1.48,
        grow=0.099,
        damping=0.971,
    )
    print("    span", flat(p).min(0).round(3), flat(p).max(0).round(3))
    return {"surface": p, "r": np.full_like(edge, r), "u": u, "v": v, "support": contact_spheres(p, r)}


def bedding():
    left = cushion("left", 0.791, 0.551, 46, 34, (-0.4, 0.76, 0.865), -1.185, -0.071, 0.218, 2)
    right = cushion(
        "right", 0.784, 0.549, 46, 34, (0.375, 0.633, 0.742), -0.084, 0.104, 0.201, 3, left["support"], True
    )
    support = np.vstack([left["support"], right["support"]])
    quilt = duvet(support)
    support = np.vstack([support, quilt["support"]])
    cover = throw(support)
    accent = cushion(
        "accent", 0.582, 0.403, 37, 25, (-0.395, 0.913, 0.645), -0.727, -0.244, 0.198, 6, support
    )
    return {"left": left, "right": right, "duvet": quilt, "throw": cover, "accent": accent}


if __name__ == "__main__":
    bedding()

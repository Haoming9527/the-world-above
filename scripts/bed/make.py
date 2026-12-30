"""Build the editable bedding and compress it for the application."""

import json
import os
import subprocess
from pathlib import Path

import numpy as np
from binding import press, rollover
from cloth import (
    BLOCKS,
    CACHE,
    HERE,
    OUT,
    Support,
    bedding,
    box_gap,
    flat,
    grid,
    noise,
    normal,
    perimeter,
    quads,
    ramp,
    strip,
    unit,
)
from fringe import hem
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from textile import Textile


def recovery(p):
    # Brief indentation left in the ticking. Apply the same smooth support
    # motion to all fabrics in contact during the first millimetres of lift.
    x, y, z = p.T
    pressure = np.exp(-(((x - 0.377) / 0.238) ** 2) - ((z - 0.311) / 0.372) ** 2)
    return 0.0026 * pressure * ramp((y - 0.395) / 0.097) * ramp((0.632 - y) / 0.128)


class Pack:
    def __init__(self):
        self.items = []
        self.total = 0

    def add(self, tag, p, uv, f, n=None, col=None, cloth=None, rounds=None):
        p, uv, f = flat(p), flat(uv), np.array(f).reshape(-1, 3)
        p[:, 1] -= recovery(p)
        if n is None:
            n = np.zeros_like(p)
            a, b, c = [p[i] for i in f.T]
            fn = np.cross(b - a, c - a)
            for i in f.T:
                np.add.at(n, i, fn)
        if rounds is not None:
            n[-len(rounds) :] = rounds
        n = unit(flat(n))
        # Area-weighted normals favor the broad face of folded cloth.
        # Keep the interpolated normal in the visible hemisphere on tiny
        # returning edge triangles too. Vertices away from a fold stay put.
        a, b, c = [p[i] for i in f.T]
        geometric = unit(np.cross(b - a, c - a))
        for _ in range(20):
            alignment = np.sum(geometric * n[f].mean(axis=1), axis=1)
            if alignment.min() >= 0.028:
                break
            for i in np.flatnonzero(alignment < 0.028):
                n[f[i]] = unit(n[f[i]] + geometric[i] * (0.061 - alignment[i]))
        assert alignment.min() > 0
        assert len(n) == len(p) == len(uv)
        assert f.max() < len(p)
        assert np.min(np.linalg.norm(n, axis=1)) > 0.98
        info = {"tag": tag, "n": len(p), "tri": len(f), "attr": {}}
        if cloth is not None:
            info.update(cloth.info)
        for key, v in (("position", p), ("uv", uv), ("normal", n), ("color", col), ("indices", f)):
            if v is None:
                continue
            fn = f"{tag}-{key}.bin"
            np.ascontiguousarray(v, dtype="<u4" if key == "indices" else "<f4").tofile(CACHE / fn)
            info["attr"][key] = fn
        print(f"{tag:<12}{len(f):6} tris    xyz", p.min(0).round(3), p.max(0).round(3))
        self.items.append(info)
        self.total += len(f)

    def write(self):
        OUT.mkdir(parents=True, exist_ok=True)
        (CACHE / "manifest.json").write_text(json.dumps(self.items, indent=2))
        target = Path(os.environ.get("BED_OUT", OUT / "sleep.glb"))
        for tier, path in (("full", target), ("compact", target.with_name(target.stem + "-compact.glb"))):
            subprocess.run(["node", str(HERE / "pack.mjs"), str(CACHE), str(path), tier], check=True)
            print(f"{tier} payload, {self.total} triangles, {path.stat().st_size} bytes.")


def smooth(p, width=0.65):
    return gaussian_filter(p, [width, width, 0], mode="nearest")


def clearance(p, n):
    # The largest normal offset before a neighbouring patch can invert is
    # the radius of a sphere tangent here and touching its other sample.
    # Local curvature and a distant returning fold both constrain this.
    centers = flat(p)
    lengths, indices = cKDTree(centers).query(centers, k=60)
    d = centers[indices[:, 1:]] - centers[:, None, :]
    dp = np.sum(d * flat(n)[:, None, :], axis=-1)
    d2 = lengths[:, 1:] ** 2

    def limit(side):
        safe = np.min(d2 / (2 * np.maximum(side, 0.000001)), axis=1) * 0.735
        return np.clip(safe, 0.0015, 0.08).reshape(p.shape[:2])

    return limit(dp), limit(-dp)


def project_mattress(p):
    # The collision skin sits at a fixed contact offset. Resolve it against
    # the rounded mattress so it is not visible as a floating fabric edge.
    h = BLOCKS[0]
    q = p - h[:3]
    d = np.abs(q) - h[3:6] + h[6]
    n = np.maximum(d, 0) * np.sign(q)
    dist = np.linalg.norm(n, axis=1)
    # A chord joining two vertex samples lies inside a convex fillet.
    # Lift by its sagitta at the mattress roundover, tapering to the panel
    # assembly tolerance on the long flat faces.
    around = np.partition(d, 1, axis=1)[:, 1]
    edge = ramp((around + 0.019) / 0.018)
    inward = np.minimum(0, dist - h[6] - 0.00012 - 0.0031 * edge)
    p -= unit(n) * inward[:, None]


def pillow(pack, tag, cushion):
    up, lo = cushion["upper"], cushion["lower"]
    u, v = cushion["u"], cushion["v"]
    idx = np.arange(u.size).reshape(u.shape)
    loop = perimeter(idx)
    center = (up + lo) / 2
    mid = smooth(center, 1.02)
    dip = smooth((up - lo) / 2, 1.18)
    seam = unit(smooth(dip, 0.7))
    # Two separate cloth panels meet a thin flange.
    textile = Textile(tag, np.stack([u, v], axis=-1), up)
    disp = textile.displacement(np.stack([u, v], axis=-1))
    edge = np.minimum.reduce([u, v, u.max() - u, v.max() - v])
    strength = ramp(edge / 0.031)
    seed = {"left": 100, "right": 200, "accent": 300}[tag]
    # Gathering across the selvage distorts both faces together.
    roll = noise(seed, u.shape, (1.9, 1.45)) * 0.0038 + noise(seed + 1, u.shape, 1.18) * 0.00155
    mid += seam * ((1 - ramp(edge / 0.105)) * roll)[:, :, None]
    dip *= 0.91 + 0.09 * strength[:, :, None]
    pp = flat(mid + dip + normal(up) * disp * strength[:, :, None])
    pn = flat(mid - dip)
    for side in (pp, pn):
        gap = box_gap(side, BLOCKS[0])
        side[:, 1] -= 0.0083 * ramp((0.067 - gap) / 0.038) * ramp((side[:, 1] - 0.48) / 0.02)
    pp[loop] = flat(mid + seam * 0.0017)[loop]
    pn[loop] = flat(mid - seam * 0.0017)[loop]
    uv = np.c_[u.ravel(), v.ravel()]
    positions = np.r_[pp, pn]
    positions[:, 2] += 0.01046 * ramp((positions[:, 2] - 0.96) / 0.075)
    project_mattress(positions)
    positions, coords, faces = flange(tag, idx, positions, uv)
    pack.add(tag, positions, coords, faces, cloth=textile)


def flange(tag, idx, positions, uv):
    loop = perimeter(idx)
    # A separate sewn flange rounds the pinched edge of the cloth. Pull
    # both faces inward at the needle line and retain a narrow folded rim.
    row, col = np.unravel_index(loop, idx.shape)
    inside = idx[row.clip(1, idx.shape[0] - 2), col.clip(1, idx.shape[1] - 2)]
    outer = np.arange(len(loop)) + len(positions)
    rim_p = positions[loop]
    rim_n = positions[loop + idx.size]
    if tag == "duvet":
        t = 0.65
        pinch = 0.212
    else:
        # Reduce the pinching where the allowance has already folded back
        # onto the underside of the case under the sleeper's weight.
        open_edge = ramp((np.minimum(rim_p[:, 1], rim_n[:, 1]) - 0.548) / 0.049)[:, None]
        t = 0.081 + 0.439 * open_edge
        pinch = 0.008 + 0.243 * open_edge
    upper = rim_p * (1 - t) + positions[inside] * t
    lower = rim_n * (1 - t) + positions[inside + idx.size] * t
    positions[loop] = upper * (1 - pinch) + lower * pinch
    positions[loop + idx.size] = lower * (1 - pinch) + upper * pinch
    positions = np.vstack([positions, rim_p, rim_n])
    project_mattress(positions)
    coords = uv[loop]
    uv[loop] = coords * (1 - t) + uv[inside] * t
    faces = np.r_[
        quads(idx),
        quads(idx)[:, ::-1] + idx.size,
        strip(outer, loop),
        strip(loop + idx.size, outer + len(loop)),
        strip(outer + len(loop), outer),
    ]
    return positions, np.r_[uv, uv, coords, coords], faces


def cover(pack, tag, g, throw=None, base=None):
    p = smooth(g["surface"], 0.80)
    n = unit(smooth(normal(p), 0.85))
    u, v = g["u"], g["v"]
    textile = Textile(tag, np.stack([u, v], axis=-1), p)
    if tag == "throw":
        up, lo, idx, uv = press(g, p, n, clearance(p, n), textile, base)
        points = np.r_[flat(up), flat(lo)]
        coords = rollover(uv)
        points, coords, faces, rounds = hem(points, coords, idx, base)
        pack.add(tag, points, coords, faces, cloth=textile, rounds=rounds)
        return
    w, d = u.max(), v.max()
    edge = np.minimum.reduce([u, w - u, v, d - v])
    idx = np.arange(u.size).reshape(u.shape)
    r = g["r"] * 0.85
    r += ramp(edge / 0.04) * noise(45, p.shape[:2], 2.3) * 0.004
    r[edge < 0.0001] = 0.0017
    disp = textile.displacement(np.stack([u, v], axis=-1))[:, :, 0]
    disp *= ramp(edge / 0.027)
    r += disp
    ru, rl = clearance(p, n)
    sphere = np.maximum(0.0014, r)
    if throw is not None:
        q = flat(smooth(throw["surface"], 0.80))
        gap = cKDTree(q).query(flat(p))[0].reshape(r.shape) - 0.0098
        sphere = np.minimum(sphere, np.maximum(0.0014, gap))

    def loft(limit):
        # A sharp bend displaces fill into adjacent cells. Limit the rate
        # at which the sectional radius can recover across one stitch.
        thickness = np.minimum(limit, sphere)
        du = np.linalg.norm(np.diff(p, axis=1), axis=-1) * 0.75
        dv = np.linalg.norm(np.diff(p, axis=0), axis=-1) * 0.75
        for _ in range(3):
            thickness[:, 1:] = np.minimum(thickness[:, 1:], thickness[:, :-1] + du)
            thickness[:, :-1] = np.minimum(thickness[:, :-1], thickness[:, 1:] + du)
            thickness[1:] = np.minimum(thickness[1:], thickness[:-1] + dv)
            thickness[:-1] = np.minimum(thickness[:-1], thickness[1:] + dv)
        return thickness[:, :, None]

    up = p + n * loft(ru)
    lo = p - n * loft(rl)
    for side in (up, lo):
        surface = flat(side)
        project_mattress(surface)
        side[:] = surface.reshape(side.shape)
    uv = np.c_[u.ravel(), v.ravel()]
    points = np.r_[flat(up), flat(lo)]
    points, coords, faces = flange(tag, idx, points, uv)
    pack.add(tag, points, coords, faces, cloth=textile)
    return Support(np.float32(points), faces)


def mattress(pack):
    # A fitted sheet wraps a 230 mm mattress. Explicit spherical patches
    # turn the corners rather than stretching a side chamfer across them.
    w, d, r = 1.65, 2.06, 0.038
    u, v, _ = grid(36, 43, w - 2 * r, d - 2 * r)
    x, z = u - u.max() / 2, v - v.max() / 2
    idx = np.arange(x.size).reshape(x.shape)
    uv = np.c_[u.ravel(), v.ravel()]
    p = np.c_[x.ravel(), np.full(x.size, 0.5), z.ravel()]
    n = np.tile(np.array([[0.0, 1.0, 0.0]]), (len(p), 1))
    f = quads(idx)
    loop = []
    off = []
    angle = {
        (0, 0): np.pi,
        (0, idx.shape[1] - 1): 1.5 * np.pi,
        (idx.shape[0] - 1, idx.shape[1] - 1): 0,
        (idx.shape[0] - 1, 0): 0.5 * np.pi,
    }
    for i in perimeter(idx):
        cell = np.unravel_index(i, x.shape)
        if cell in angle:
            a = angle[cell]
            for t in np.linspace(a, a + 0.5 * np.pi, 7):
                loop.append(i)
                off.append([np.cos(t), 0, np.sin(t)])
        else:
            loop.append(i)
            off.append(
                [0, 0, np.sign(z[cell])] if cell[0] in (0, idx.shape[0] - 1) else [np.sign(x[cell]), 0, 0]
            )
    loop = np.asarray(loop)
    off = np.asarray(off)
    prev = loop
    top = p[loop]
    # The elastic pulls a shallow depression below the mattress seam.
    side = 0.23 - 2 * r
    profile = [(a, 0.0) for a in np.linspace(0, 0.5 * np.pi, 6)[1:]]
    profile += [(0.5 * np.pi, h) for h in np.linspace(0, side, 6)[1:]]
    profile += [(a, side) for a in np.linspace(0.5 * np.pi, np.pi, 6)[1:]]
    taut = noise(144, (len(profile), len(loop)), (1.4, 1.24))
    for i, (a, h) in enumerate(profile):
        direction = off * np.sin(a) + np.array([0, np.cos(a), 0])
        stretch = 0.0024 * np.exp(-(((h - 0.116) / 0.036) ** 2))
        inset = stretch + 0.00118 * (1.47 + 0.69 * taut[i]).clip(0.1, 3) * np.sin(a) ** 2
        q = top + direction * r - [0, r + h, 0] - off * inset[:, None]
        t = np.arange(len(loop)) + len(p)
        final = i == len(profile) - 1
        if final:
            # Collapse duplicate meridians at the lower pole as well.
            ids = np.r_[True, np.diff(loop) != 0]
            incoming = np.cumsum(ids) + len(p) - 1
        else:
            ids = np.ones(len(loop), bool)
            incoming = t
        band = strip(incoming, prev)
        band = band[np.all(np.diff(np.sort(band, axis=1), axis=1) != 0, axis=1)]
        f = np.r_[f, band]
        p = np.r_[p, q[ids]]
        n = np.r_[n, direction[ids]]
        uv = np.r_[uv, uv[loop[ids]] + off[ids][:, [0, 2]] * (a * r + h)]
        prev = incoming[ids]
    c = len(p)
    p = np.r_[p, [[0, 0.27, 0]]]
    uv = np.r_[uv, [[0.825, 1.03]]]
    n = np.r_[n, [[0, -1, 0]]]
    f = np.r_[f, np.c_[prev, np.roll(prev, -1), np.full(len(prev), c)]]
    textile = Textile("sheet", uv)
    # Preserve the exact radial normal of the edge fillets and account for
    # the deformation of the top panel.
    for i in (0, 2):
        delta = np.zeros(3)
        delta[i] = 0.001
        n[:, i] += (recovery(p + delta) - recovery(p - delta)) / 0.002 * n[:, 1]
    pack.add("sheet", p, uv, f, n, cloth=textile)


if __name__ == "__main__":
    parts = bedding()
    pack = Pack()
    for tag in ("left", "right", "accent"):
        pillow(pack, tag, parts[tag])
    base = cover(pack, "duvet", parts["duvet"], parts["throw"])
    cover(pack, "throw", parts["throw"], base=base)
    mattress(pack)
    pack.write()

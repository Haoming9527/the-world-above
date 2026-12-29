"""Check registration, physical support, ray projection and both delivery tiers."""

import argparse
import sys
from pathlib import Path

sys.dont_write_bytecode = True

import numpy as np
from PIL import Image

from bake import COMPACT, NLEAVES, PADDING, SIDE, leaves, pack, panels
from finishes import ROOT
from fittings import SLOTS, START, STRIDE, collection
from luminaires import style
from plans import rooms


def close(a, b):
    np.testing.assert_allclose(a, b, rtol=0, atol=2.0e-6)


def support(room, group):
    # Bounds include cap tilt. Check floor and furniture contact, then walk
    # adjacent parts so assemblies such as chair backs inherit their supports.
    eps = 2.0e-4
    boxes = []
    for piece in group.parts:
        sub = type(group)()
        sub.parts = [piece]
        lo, hi = sub.bounds()
        assert lo.min() >= -eps and (hi - np.array(room.extent)).max() <= eps, (room.name, lo, hi)
        boxes.append((lo, hi))

    def touches(a, b):
        return np.min(np.minimum(a[1], b[1]) - np.maximum(a[0], b[0])) >= -eps

    resting = []
    for lo, hi in boxes:
        floor = lo[1] < eps
        on_top = any(
            abs(s.high[1] - lo[1]) < eps and touches((s.low, s.high), (lo, hi)) for s in room.fittings
        )
        resting.append(floor or on_top)
    for _ in range(len(boxes)):
        for j, part in enumerate(boxes):
            if not resting[j]:
                resting[j] = any(resting[k] and touches(part, other) for k, other in enumerate(boxes))
    assert all(resting), (room.name, [box for box, contact in zip(boxes, resting) if not contact])


def registration(room, idx, row, charts, allocated):
    close(row[0], [*room.extent, len(room.fittings)])
    close(row[1], [*room.light[:3], room.light[-1]])
    close(row[2, :3], room.light[3:6])
    close(row[75], style(room)[:4])
    close(row[74, 1], style(room)[4])
    if room.plant:
        close(row[3], room.plant)
        close(row[60 : 60 + NLEAVES], leaves(room, idx))
    for i, p in enumerate(room.fittings):
        close(row[11 + 7 * i], [*p.low, p.soft])
        close(row[12 + 7 * i, :3], p.high)
    groups = collection(room)
    close(row[74, 0], len(groups))
    for i, group in enumerate(groups):
        support(room, group)
        expected = np.zeros((STRIDE, 4))
        group.record(expected)
        close(row[START + i * STRIDE : START + (i + 1) * STRIDE], expected)
    for face in charts:
        x, y = face.pos
        w, h = face.raster
        np.testing.assert_allclose(row[face.uv] * SIDE, [x, y, w, h], rtol=0, atol=0.00015)
        g = PADDING
        assert x >= g and y >= g and x + w + g <= SIDE and y + h + g <= SIDE
        section = allocated[y - g : y + h + g, x - g : x + w + g]
        assert not section.any(), (room.name, face.uv)
        section[:] = True
        for width, level in [(SIDE, 3), (COMPACT, 2)]:
            period = (2**level) / width
            rect = row[face.uv]
            first = np.ceil((rect[:2] - PADDING / SIDE) / period)
            end = np.floor((rect[:2] + rect[2:] + PADDING / SIDE) / period)
            assert (end > first).all(), (room.name, face.uv, width)
    return sum(len(g.parts) for g in groups)


def rays(room, id, charts):
    # Independent reference: intersect every chart plane and retain the first
    # front-facing finite rectangle. Stay away from rounded cushion edges.
    rand = np.random.default_rng(id + 318)
    n = 2400
    x0, y0, x1, y1, _ = room.opening
    origins = rand.uniform([x0, y0, 0], [x1, y1, 0], (n, 3))
    slopes = rand.uniform([-2.4, -1.7, 1], [2.4, 1.7, 1], (n, 3))
    slopes[: n // 4, :2] *= 0.147
    limits = np.full(n, 100.0)
    chosen = np.full(n, -1)
    normal = np.zeros((n, 3))
    for p in charts:
        incidence = -slopes @ p.N
        t = ((origins - p.O) @ p.N) / np.maximum(incidence, 1.0e-9)
        local = origins + t[:, None] * slopes - p.O
        u = local @ p.U / np.dot(p.U, p.U)
        v = local @ p.V / np.dot(p.V, p.V)
        hit = (incidence > 1.0e-6) & (t > 0.0001) & (t < limits) & (u >= 0) & (v >= 0) & (u < 1) & (v < 1)
        limits[hit] = t[hit]
        chosen[hit] = p.uv
        normal[hit] = p.N
    assert (limits < 100).all()
    # Aperture parallax: an eye translated to the right must see the projection
    # of a fixed interior point move right by a fraction increasing with depth.
    axis = rand.uniform(0.38, 200.0, n)
    eye = origins - slopes * axis[:, None]
    target = origins + slopes * limits[:, None]
    alpha = axis / (axis + limits)
    front = eye + (target - eye) * alpha[:, None]
    translated = eye + [0.413, -0.234, 0.0]
    after = translated + (target - translated) * alpha[:, None]
    close(front, origins)
    close(after - front, (limits / (axis + limits))[:, None] * [0.413, -0.234, 0])
    # Samples associated with cushions may hit rounded edges. The browser
    # test compares only geometrically planar hits to this independent solver.
    planar = np.ones(n, dtype=bool)
    for j, f in enumerate(room.fittings):
        if f.soft:
            planar &= (chosen < 13 + 7 * j) | (chosen > 17 + 7 * j)
    return np.c_[origins, np.full(n, id), slopes, limits, normal, chosen][planar]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT / "public" / "windows" / "court")
    parser.add_argument(
        "--rays", type=Path, help="write optional little-endian reference intersections for WebGL tests"
    )
    args = parser.parse_args()
    plan = rooms()
    rows = np.fromfile(args.root / "rooms.bin", "<f4").reshape(len(plan), SLOTS, 4)
    assert np.isfinite(rows).all()
    groups = [panels(p) for p in plan]
    pack([chart for group in groups for chart in group])
    allocated = np.zeros((SIDE, SIDE), bool)
    samples = []
    parts = 0
    for idx, (room, row, charts) in enumerate(zip(plan, rows, groups)):
        parts += registration(room, idx, row, charts, allocated)
        samples.append(rays(room, idx, charts))
    reference = np.vstack(samples).astype("<f4")
    assert np.isfinite(reference).all()
    if args.rays:
        reference.tofile(args.rays)
    print(len(plan), "rooms,", parts, "round parts,", len(reference), "planar reference rays")
    for directory, width in [(args.root, SIDE), (args.root / "compact", COMPACT)]:
        budget = (args.root / "rooms.bin").stat().st_size
        for name in ("paint", "light"):
            src = directory / (name + ".webp")
            budget += src.stat().st_size
            with Image.open(src) as im:
                assert im.size == (width, width)
                values = np.asarray(im.convert("RGB")) / 255
                assert values.max() > 0.52
                if name == "light":
                    sky, lamp, sun = (values**2).transpose(2, 0, 1)
                    decoded = np.stack([sky, 0.28 * lamp / np.maximum(0.034, 1.0 - lamp), sun * 0.25])
                    assert np.isfinite(decoded).all() and (decoded.mean(axis=(1, 2)) > 0.00001).all()
        assert budget < 1_500_000
        print(width, "px,", budget, "bytes")


if __name__ == "__main__":
    main()

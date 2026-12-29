"""Measurement checks against delivered bytes, independent of the render loop."""

import argparse
import json
import math
from pathlib import Path

import cv2 as cv
import numpy as np
import shapely
from PIL import Image

from geography import LENGTH, PRODUCT, PROJECTED, RADIUS, WIDTH
from lighting import AZIMUTH
from objects import DTYPE, shapes
from terrain import BED, LOCAL, WATER, home_distance, sample_mesh
from transport import OUT


def unpack(path, size):
    with Image.open(path) as im:
        assert im.size == (size, size) and im.mode == "RGB", path
        return np.array(im)


def unpack_ground(path, size):
    rgb = unpack(path, size)
    h = (rgb[:, :, 0].astype(np.int32) * 256 + rgb[:, :, 1] - 128) / 10.0
    return h, rgb[:, :, 2]


def check_geometry(folder):
    ground, lighting = unpack_ground(folder / "ground.png", 2049)
    quay, _ = unpack_ground(folder / "quay.png", 1537)
    assert np.all(ground[:, 0] == ground[:, -1]), "Terrain seam"
    assert np.all(lighting[:, 0] == lighting[:, -1]), "AO seam"
    assert ground.max() <= 550 and ground.min() == BED
    axis = np.arange(-LOCAL, LOCAL + 1)
    outer = sample_mesh(ground, axis[None, :], axis[:, None])
    border = np.maximum(np.abs(axis[None, :]), np.abs(axis[:, None])) == LOCAL
    worst = np.max(np.abs(quay[border] - outer[border]))
    # Conditional error of a 0.1 m quantizer after bilinear interpolation.
    assert worst <= 0.0501, "Quay inset discrepancy exceeds half the elevation quantum"
    # Test every vertex along the straight retaining wall and the first wet span.
    x = slice(LOCAL - 215, LOCAL + 109)
    assert np.all(quay[LOCAL - 132, x] == 0)
    assert np.all(quay[LOCAL - 133 : LOCAL - 132, x] == BED)
    assert np.all(quay[LOCAL - 332, x] == 0)
    assert np.all(quay[LOCAL - 331 : LOCAL - 133, x] == BED)
    assert np.all(quay[LOCAL - 132 : LOCAL + 221, LOCAL - 320 : LOCAL + 109] == 0)
    river = np.array(json.loads((folder / "river.json").read_text()))
    assert river[0, 1] == LENGTH / 2 and river[-1, 1] == -LENGTH / 2
    # Continuous navigation from end to end, including between the waypoints.
    route = shapely.LineString(river[:, :2])
    assert route.is_simple
    samples = shapely.get_coordinates(shapely.segmentize(route, 2.0))
    bed = sample_mesh(ground, samples[:, 0], samples[:, 1])
    assert np.max(bed) < WATER - 2.99, "Obstructed canal or incorrect registration"
    summary = {
        "terrainHeightRangeM": [float(ground.min()), float(ground.max())],
        "nestedGridEdgeMaxM": float(worst),
        "quayBankZ": [-132.0, -332.0],
        "canalLengthM": round(route.length, 3),
        "canalWidthM": [round(river[:, 2].min() * 2, 2), round(river[:, 2].max() * 2, 2)],
        "minNavigableDepthM": round(WATER - np.max(bed), 3),
        "bedProbeCount": len(bed),
        "xEdgeMatchesExactly": True,
        "skyVisibilityRange": [
            round(float(lighting.min()) / 255, 4),
            round(float(lighting.max()) / 255, 4),
        ],
    }
    return ground, summary


def check_horizons(folder, h):
    horizon = unpack(folder / "horizon.webp", 1025)
    assert np.all(horizon[:, 0] == horizon[:, -1]), "Horizon seam"
    rng = np.random.default_rng(7092)
    j = rng.integers(0, 1025, 200)
    i = rng.integers(0, 1024, 200)
    x = ((i / 1024 - 0.5) * WIDTH)[:, None]
    z = ((j / 1024 - 0.5) * LENGTH)[:, None]
    eye = h[2 * j, 2 * i][:, None]
    dist = np.r_[np.arange(16.0, 450.0), np.arange(450.0, 10901.0, 2.5)][None, :]

    def reference(a):
        dx = math.sin(a) * dist
        dz = -math.cos(a) * dist
        x1 = (x + dx + WIDTH / 2) % WIDTH - WIDTH / 2
        z1 = z + dz
        alt = sample_mesh(h, x1, np.clip(z1, -LENGTH / 2, LENGTH / 2))
        theta = dx / RADIUS
        rise = RADIUS - eye - (RADIUS - alt) * np.cos(theta)
        run = np.hypot(dz, (RADIUS - alt) * np.sin(theta))
        degrees = np.where(np.abs(z1) <= LENGTH / 2, np.degrees(np.arctan2(rise, run)), 0)
        return np.maximum(0.0, np.max(degrees, axis=1))

    full = np.stack(
        [
            reference(AZIMUTH),
            reference(AZIMUTH + math.pi),
            np.maximum(reference(0.0), reference(math.pi)),
        ],
        axis=1,
    )
    packed = horizon[j, i, :].astype(float) * (90.0 / 255.0)
    delta = np.abs(full - packed)
    # The stored angle is quantized to 90/255 degrees. An error greater than
    # one code indicates a missed ridge or a change in sampling direction.
    assert np.max(delta) <= 90.0 / 255.0, "Solar horizon deviates by more than one quantization step"
    return {
        "referenceRayCount": len(i) * 3,
        "homeDegrees": np.round(horizon[512, 512, :].astype(float) * (90.0 / 255.0), 3).tolist(),
        "absDeltaDegP50P95Max": np.round(np.percentile(delta, [50, 95, 100]), 3).tolist(),
    }


def check_buildings(folder, h):
    rows = np.fromfile(folder / "homes.bin", dtype=DTYPE)
    x, z = rows["x"] * 0.5, rows["z"] * 0.5
    assert np.max(abs(x)) < WIDTH / 2 and np.max(abs(z)) < LENGTH / 2
    assert np.all(rows["long"] >= rows["short"]) and np.all(rows["short"] >= 5)
    assert np.all(home_distance(x, z) > 0), "Automated homes inside authored inset"
    blocks = shapes(rows)
    corners = shapely.get_coordinates(blocks)
    # Corners as well as centroids must be inside the full period. This also
    # excludes intersections across the cylindrical seam in the planar test.
    assert np.max(np.abs(corners[:, 0])) < WIDTH / 2
    assert np.max(np.abs(corners[:, 1])) < LENGTH / 2
    h0 = sample_mesh(h, corners[:, 0], corners[:, 1])
    assert h0.min() > WATER, "Corner in water"
    # A spatial index against final, quantized rectangles catches duplicate or
    # overlapping blocks, including off-axis pairs.
    a, b = shapely.STRtree(blocks).query(blocks, predicate="intersects")
    assert np.all(a == b), "Overlapping building rectangles"
    info = {
        "envelopes": len(rows),
        "classCounts": np.bincount(rows["kind"]).tolist(),
        "totalFootprintKm2": round(float(shapely.area(blocks).sum()) / 1e6, 4),
        "intersections": int(np.sum(a != b)),
    }
    return blocks, info


def check_transport(h, blocks):
    if not (OUT / "express.json").exists():
        return {}
    pts = np.array(json.loads((OUT / "express.json").read_text()))
    track = shapely.LineString(pts[:, :2])
    assert track.is_simple
    delta = np.diff(pts, axis=0)
    s = np.linalg.norm(delta[:, :2], axis=1)
    grade = np.abs(delta[:, 2]) / s
    yaw = np.unwrap(np.arctan2(delta[:, 0], delta[:, 1]))
    radius = 0.5 * (s[1:] + s[:-1]) / np.maximum(1.0e-7, np.abs(np.diff(yaw)))
    ground = sample_mesh(h, pts[:, 0], pts[:, 1])
    clearance = pts[:, 2] - ground
    alignments = shapely.intersects(blocks, track)
    assert np.all(delta[:, 1] > 0)
    assert np.max(grade) < 0.034
    assert np.min(radius) > 250.0
    assert np.min(clearance) > 15.0
    assert not np.any(alignments)
    bridges = json.loads((OUT / "bridges.json").read_text())
    abutments = np.array([e for b in bridges for e in b["ends"]])
    assert np.all(sample_mesh(h, abutments[:, 0], abutments[:, 1]) >= -0.15)
    return {
        "alignmentLengthM": round(track.length, 2),
        "maxGrade": round(grade.max(), 4),
        "minRadiusM": round(radius.min(), 2),
        "minGroundClearanceM": round(clearance.min(), 2),
        "centerlineFootprintConflicts": int(np.sum(alignments)),
        "potentialCrossings": len(bridges),
    }


def check_images(folder, surface=None):
    cover = unpack(folder / "cover.webp", 2049)
    assert np.all(cover[:, 0] == cover[:, -1])
    with Image.open(folder / "land.webp") as image:
        assert image.size == (2048, 2048) and image.mode in ("RGB", "RGBA")
        if image.mode == "RGBA":
            # A post-network restoration can carry the cultivation bearings
            # in the overview's fourth channel. Colour still occupies RGB.
            codes = np.array(image.getchannel("A"))
            assert np.min(codes) >= 128 and np.all(codes[:, 0] == codes[:, -1])
        low = np.array(image.convert("RGB"))
    assert np.max(cover[1024, 1024]) == 0
    source = surface or PROJECTED / "albedo.npy"
    src = np.load(source, mmap_mode="r") if source.exists() else None
    diff = 0.0
    edge = []
    for j in range(2):
        for i in range(2):
            rgb = unpack(folder / f"land-{i}{j}.webp", 4096)
            if src is not None:
                original = src[j * 4096 : (j + 1) * 4096, i * 4096 : (i + 1) * 4096]
                diff += cv.norm(original, rgb, cv.NORM_L2SQR)
            small = cv.resize(rgb, (1024, 1024), interpolation=cv.INTER_AREA)
            other = low[j * 1024 : (j + 1) * 1024, i * 1024 : (i + 1) * 1024]
            # Relative to a completely different orientation this is a tight
            # comparison of the same landmarks after independent encodes.
            err = cv.absdiff(small, other)
            if err.mean() > 12.0:
                raise ValueError("Probable orientation or tile mismatch")
            edge.append(round(err.mean(), 3))
    return {
        "mobileTileMeanAbsoluteDelta8Bit": edge,
        "compressedVsSourceRMSE8Bit": round(math.sqrt(diff / (8192**2 * 3)), 4)
        if src is not None
        else None,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--folder", type=Path, default=PRODUCT)
    parser.add_argument("--surface", type=Path, help="Alternate uncompressed RGB array to compare with the delivered atlas.")
    args = parser.parse_args()
    root = args.folder
    h, geo = check_geometry(root)
    blocks, buildings = check_buildings(root, h)
    result = {
        "terrain": geo,
        "buildings": buildings,
        "horizon": check_horizons(root, h),
        "transit": check_transport(h, blocks),
        "atlas": check_images(root, args.surface),
        "storedBytes": sum(p.stat().st_size for p in root.iterdir() if p.is_file()),
    }
    print(json.dumps(result, indent=2))

"""Restore the ground underneath the modeled settlement, ©swisstopo.

Run after the geographic and street surveys. OWA_GEO points to their shared
workspace. Every transformation operates on measured terrain, surveyed roads
and actual building leases. The only runtime files are the five albedo maps.
"""

import argparse
import io
import json
import shutil
import struct
import sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

import cv2 as cv
import numpy as np
from PIL import Image
from plots import fields, mineral_codes
from harvest import harvest
from courts import courts

APP = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(APP / "scripts/geography"))
from channel import ease
from geography import HOME
from land import data, noise
from project import DX, DZ, N
from wrap import close


LEFT = N / 2 - 0.5


def path_image(public):
    """Sheltered shoulders of the surveyed service roads."""
    dirt = np.zeros((N, N), np.uint8)
    lanes = np.zeros_like(dirt)
    route = memoryview((public / "network/streets.bin").read_bytes())
    pt = 0
    while pt < len(route):
        count, width, tag = struct.unpack_from("<HBB", route, pt)
        pt += 4
        points = (
            np.frombuffer(route[pt : pt + 6 * count], "<i2").reshape(-1, 3)[:, :2].astype(np.float32)
        )
        pt += 6 * count
        p = np.rint((points / [DX * 3, DZ * 3] + LEFT) * 16).astype(np.int32)
        # The approach table is already snapped to the generation grid.
        thickness = max(1, round(width * 0.1 / 2.236))
        dest = lanes if tag == 1 else dirt
        value = 255 if tag in [1, 2] else 169
        cv.polylines(dest, [p], False, value, thickness, cv.LINE_AA, shift=4)
    return dirt, lanes


def lot_image(public):
    """Mineral courts, shaded gardens and differences in irrigation between lots."""
    express, rim, bridges = [
        json.loads((public / "network" / (k + ".json")).read_text())
        for k in ["express", "rim", "bridges"]
    ]
    skip = {i for line in [express, rim, *bridges] for i in line.get("exclude", [])}
    image = np.zeros((N, N, 4), np.uint8)
    occupied = np.zeros((N, N), np.uint8)
    homes = (public / "geography/homes.bin").read_bytes()
    rng = np.random.default_rng(4931)
    for i, (x, z, w, d, angle, kind) in enumerate(struct.iter_unpack("<hhBBBB", homes)):
        if i in skip:
            continue
        garden = kind in [0, 3] and max(w, d) < 27
        a = angle * np.pi / 256
        dx, dz = np.cos(a), np.sin(a)
        right = np.array([dx, dz])
        back = np.array([-dz, dx])
        center = np.array([x * 0.5, z * 0.5])
        u, v = right * (w * 0.5), back * (d * 0.5)
        shell = center + [u + v, u - v, -u - v, -u + v]
        contour = np.rint(16 * (shell / [DX, DZ] + LEFT)).astype(np.int32)
        cv.fillConvexPoly(occupied, contour, 255, cv.LINE_AA, shift=4)
        # Use the unrolled, surveyed lease. The house itself is a little
        # narrower after allowing for its actual height above the datum.
        apron = 1.0 if garden else 1.67
        span = (w * 0.5 + rng.uniform(2.1, 7.7) * apron) * right
        depth = (d * 0.5 + rng.uniform(3.5, 11.4) * apron) * back
        center = (
            np.array([x * 0.5, z * 0.5])
            + right * rng.uniform(-1.3, 1.8)
            + back * rng.uniform(-2.3, 3.1)
        )
        pts = center + [0.98 * span + depth, -span + depth, -span - depth, span - depth]
        pts = np.rint(16 * (pts / [DX, DZ] + LEFT)).astype(np.int32)
        tint = rng.uniform()
        if garden:
            tone = (int(48 + 77 * tint), int(79 + 52 * tint), int(45 + 46 * tint), 255)
        else:
            tone = (int(101 + 55 * tint), int(100 + 53 * tint), int(88 + 52 * tint), 255)
        cv.fillConvexPoly(image, pts, tone, cv.LINE_AA, shift=4)
        # Irrigated plots tend to retain a damp strip at their outer boundary.
        if garden and tint > 0.42:
            edge = (pts[2], pts[3]) if tint > 0.72 else (pts[1], pts[2])
            cv.line(image, *edge, (50, 76, 44, 255), 1, cv.LINE_AA, shift=4)
    return image, occupied


def averaged(image, valid):
    """Normalized local moments, coarse to fine, without a global colour cast."""
    rgba = np.empty((*image.shape[:2], 4), np.float32)
    rgba[:, :, :3] = image * valid[:, :, None]
    rgba[:, :, 3] = valid
    result = np.full_like(image, [96, 116, 70], dtype=np.float32)
    for radius in [37, 14, 6]:
        size = (2 * radius + 1, int(1.65 * radius) | 1)
        local = cv.blur(cv.blur(rgba, size), size)
        weight = local[:, :, 3:]
        mix = ease(0.025, 0.24, weight)
        result += (local[:, :, :3] / np.maximum(0.024, weight) - result) * mix
    return result


def clean():
    src = data("albedo")
    # Roof overhang, approach lanes and old road reservations are wider than
    # their map vectors. Shadows matter even when a roof is no longer present.
    roofs = cv.dilate(close(data("roofs")), np.ones((7, 7), np.uint8))
    paved = cv.dilate(close(data("asphalt")), np.ones((3, 3), np.uint8))
    rocks = cv.dilate(close(data("rock")), np.ones((5, 5), np.uint8))
    trees = data("canopy")
    dense = data("density")
    river = data("channel")
    rng = np.random.default_rng(9371)
    weather = noise(22.0, rng) * 3.89 + noise(6.0, rng) * 3.748 + noise(2.4, rng) * 4.645
    result = np.empty_like(src)
    hard = np.empty_like(dense)
    for i in range(0, N, 512):
        lo, hi = max(0, i - 88), min(N, i + 600)
        sl = slice(lo, hi)
        take = slice(i - lo, i + 512 - lo)
        img = src[sl].astype(np.float32)
        canopy = trees[sl].astype(np.float32) / 255
        city = dense[sl].astype(np.float32) / 255
        r, g, b = (img[:, :, k] for k in [0, 1, 2])
        contrast = np.maximum(g - b, r - b)
        neutral = (1 - ease(12.0, 28.0, contrast)) * ease(86.0, 126.0, g)
        bright = ease(139.0, 172.0, g) * ease(-12.0, 1.0, r - g)
        old = np.maximum(
            ease(12, 85, roofs[sl].astype(np.float32)), ease(20, 165, paved[sl].astype(np.float32))
        )
        mineral = rocks[sl].astype(np.float32) / 255
        # Pale stubble and fallow ground can share the reflectance of
        # concrete, but cultivated land persists over a much broader area.
        feature = np.maximum(bright, neutral)
        fine = cv.morphologyEx(feature, cv.MORPH_OPEN, np.ones((11, 13), np.uint8))
        hot = ease(143.0, 169.0, g) * ease(104.0, 140.0, b)
        narrow = np.maximum(feature * (1 - ease(0.18, 0.76, fine)), hot)
        narrow *= (1 - mineral) * (1 - ease(0.064, 0.46, canopy))
        narrow = cv.dilate(narrow, np.ones((3, 3), np.uint8))
        suspect = np.maximum(old, narrow)
        urban = ease(0.007, 0.291, city)
        settled = urban * (1 - 0.86 * ease(0.12, 0.71, canopy))
        suspect = np.maximum(suspect, settled)
        bank = ease(8.0, 17.0, river[sl])
        # The surrounding field supplies the colour. Roads, signs, vegetation
        # in deep shade and very dark/hot pixels cannot become donors.
        valid = (1.0 - suspect) * (1.0 - 0.87 * ease(0.04, 0.73, canopy)) * ease(43.0, 64.0, g)
        valid *= (
            np.maximum(ease(8.0, 28.0, g - b) * ease(-12.0, 7.0, g - r), 0.42 * (1 - feature)) * bank
        )
        raw = averaged(img, valid)
        value = np.clip(weather[sl], -19.0, 22.0)
        leaf = np.stack([74.0 - 28 * canopy, 99.0 - 32 * canopy, 59.0 - 13 * canopy], axis=-1)
        cleaned = raw + (leaf - raw) * (0.05 + 0.49 * urban + 0.46 * canopy)[:, :, None]
        cleaned += value[:, :, None] * np.array([0.91, 1.0, 0.76], np.float32)
        weight = np.maximum(suspect, cv.GaussianBlur(suspect, (5, 5), 0.81)) * bank
        painted = img + (cleaned - img) * weight[:, :, None]
        result[i : i + 512] = np.rint(np.clip(painted[take], 4, 236)).astype(np.uint8)
        hard[i : i + 512] = np.rint(np.clip(weight[take], 0.0, 1.0) * 255).astype(np.uint8)
        if not i % 2048:
            print("Row", i, flush=True)
    print("Mean correction", hard.mean() / 255, flush=True)
    return result, hard


def fringes(img, dirt, lanes, lots):
    canopy, river, density = data("canopy"), data("channel"), data("density")
    urban = cv.GaussianBlur(density, (17, 15), 2.2)
    limit = cv.dilate(lanes, cv.getStructuringElement(cv.MORPH_ELLIPSE, (5, 5)))
    verge = cv.GaussianBlur(limit, (5, 5), 0.79)
    rng = np.random.default_rng(1241211)
    speck = noise(2.7, rng) * 8.4 + noise(11.5, rng) * 4.73 + noise(22.0, rng) * 3.65
    for j in range(0, N, 512):
        sl = slice(j, j + 512)
        green = canopy[sl].astype(np.float32) / 255.0
        here = ease(5.0, 14.0, river[sl]) * (1 - 0.42 * green)
        surface = img[sl].astype(np.float32)
        town = ease(0.046, 0.61, urban[sl].astype(np.float32) / 255)
        grit = np.clip(speck[sl], -24.0, 24.0)[:, :, None]
        edge = verge[sl].astype(np.float32) / 255.0
        court = np.array([122.0, 119.0, 106.0], np.float32) + grit
        surface += (court - surface) * (here * town * 0.45)[:, :, None]
        yard = lots[sl].astype(np.float32)
        parcel = yard[:, :, 3] / 255.0
        yard = yard[:, :, :3] / np.maximum(0.001, parcel[:, :, None])
        # Areas of mapped industrial buildings have pale compacted courts.
        area = ease(-22.0, -2.0, yard[:, :, 0] - yard[:, :, 1])
        mineral = np.where(area > 0.5, 0.94, 0.83)
        blend = parcel * here * mineral
        surface += (yard + grit * 0.83 - surface) * blend[:, :, None]
        shoulder = dirt[sl].astype(np.float32) / 255.0
        road = lanes[sl].astype(np.float32) / 255.0
        service = edge * (0.21 + 0.63 * town)
        for color, weight in [
            ([155, 150, 132], service),
            ([164, 156, 132], shoulder * 0.76),
            ([106, 103, 94], road * 0.97),
        ]:
            surface += (np.array(color, np.float32) + grit * 0.67 - surface) * (weight * here)[
                :, :, None
            ]
        img[sl] = np.rint(np.clip(surface, 4.0, 236.0)).astype(np.uint8)
    return img


def encode(out, img, codes, quality=83):
    m = N // 2
    thumb = cv.resize(img, (2048, 2048), interpolation=cv.INTER_AREA)
    # The overview is present on all tiers. Its fourth channel is an
    # unfiltered lookup of row bearings, never transparency in the scene.
    queue = [("land", np.dstack([thumb, codes]), 79)]
    for z in range(2):
        for x in range(2):
            queue.append((f"land-{x}{z}", img[z * m : z * m + m, x * m : x * m + m], quality))

    def process(item):
        title, source, q = item
        path = out / (title + ".webp")
        Image.fromarray(source).save(path, quality=q, method=4)
        print(path.name, path.stat().st_size, flush=True)

    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(process, queue))
    return [title + ".webp" for title, _, _ in queue]


def add_geology(path, codes):
    """Replace just the lossless WebP alpha plane, leaving the VP8 photo intact.

    Changing alpha in the ordinary colour encoder affects its RGB error weights,
    including nearby parcels which should retain identical decoded pigment.
    Both streams come from Pillow and describe the same RGBA dimensions.
    """

    def chunks(raw):
        assert raw[:4] == b"RIFF" and raw[8:12] == b"WEBP"
        assert struct.unpack_from("<I", raw, 4)[0] == len(raw) - 8
        i = 12
        parts = {}
        while i < len(raw):
            name, n = struct.unpack_from("<4sI", raw, i)
            end = i + 8 + n + (n & 1)
            parts[name] = raw[i:end]
            i = end
        assert i == len(raw) and list(parts) == [b"VP8X", b"ALPH", b"VP8 "]
        return parts

    dest = io.BytesIO()
    neutral = Image.new("RGBA", (codes.shape[1], codes.shape[0]), (127, 127, 127, 255))
    neutral.putalpha(Image.fromarray(codes))
    neutral.save(dest, "WEBP", quality=79, method=4)
    before = path.read_bytes()
    original, alpha = chunks(before), chunks(dest.getvalue())
    assert original[b"VP8X"] == alpha[b"VP8X"]
    result = b"WEBP" + original[b"VP8X"] + alpha[b"ALPH"] + original[b"VP8 "]
    after = b"RIFF" + struct.pack("<I", len(result)) + result
    with Image.open(io.BytesIO(before)) as a, Image.open(io.BytesIO(after)) as b:
        assert np.array_equal(np.asarray(a)[:, :, :3], np.asarray(b)[:, :, :3])
        assert np.array_equal(np.asarray(b)[:, :, 3], codes)
    path.write_bytes(after)


def normalize(image, reference, extent, amount=1.0, dark=0.174):
    # Use statistics over open blocks. A coarse grid carries no individual
    # roof, shadow or road information from the original urban district.
    def moments(img):
        side = 128
        rgb = img.astype(np.float32)
        mean = cv.resize(rgb, (side * 2, side * 2), interpolation=cv.INTER_AREA)
        second = cv.resize(rgb * rgb, (side * 2, side * 2), interpolation=cv.INTER_AREA)
        mean = cv.GaussianBlur(mean, (13, 13), 1.61)
        second = cv.GaussianBlur(second, (13, 13), 1.61)
        return mean, np.sqrt(np.maximum(1, second - mean * mean))

    a, std = moments(image)
    b, org = moments(reference)
    gain = np.clip((org + 7) / (std + 7), 1.0, 1.72)
    shift = np.clip(b - a, [-5.0, -5.0, -6.0], [22.0, 15.0, 21.0])
    town = np.clip(
        cv.GaussianBlur(
            cv.resize(data("density"), (256, 256), interpolation=cv.INTER_AREA), (5, 5), 0.83
        ).astype(np.float32)
        / 255.0,
        0,
        1.0,
    )
    streets = cv.resize(town, (N, N), interpolation=cv.INTER_LINEAR)
    # A little less green in the developed districts prevents bright grass
    # from dominating the small areas of aged concrete and worn footpaths.
    table = gain, shift, a
    compressed = [cv.resize(m, (N, 256), interpolation=cv.INTER_LINEAR) for m in table]
    riparian = data("channel")
    wetted = cv.GaussianBlur(extent, (7, 7), 1.0)
    output = np.empty_like(image)
    for i in range(0, N, 512):
        sl = slice(i, i + 512)
        local = ease(0.028, 0.297, streets[sl]) * ease(10.0, 19.0, riparian[sl])
        local *= 1.0 - 0.8 * ease(22.0, 183.0, data("canopy")[sl].astype(np.float32))
        s = local[:, :, None]
        # Include both neighbouring rows so a 512-row processing boundary
        # never becomes a contour in the finished map.
        row = i // 32
        lo, hi = max(0, row - 1), min(256, row + 17)
        start = (row - lo) * 32
        g, b, m = [
            cv.resize(arr[lo:hi], (N, 32 * (hi - lo)), interpolation=cv.INTER_LINEAR)[
                start : start + 512
            ]
            for arr in compressed
        ]
        src = image[sl].astype(np.float32)
        tone = np.clip((src - m) * (g - 1.0), -29, 27)
        new = src + (tone + b * 0.83) * s * amount
        near = wetted[sl].astype(np.float32) / 255.0
        new *= 1.0 - dark * near[:, :, None] * s
        output[sl] = np.rint(np.clip(new, 8, 224)).astype(np.uint8)
    # The two outermost columns are adjacent pixel centres around the rim.
    # Match their mean and let the next two samples restore the local slope.
    for j, weight in [(0, 0.5), (1, 0.21), (2, 0.068)]:
        a, b = output[:, j].astype(np.float32), output[:, -1 - j].astype(np.float32)
        output[:, j] = np.rint(a + (b - a) * weight).astype(np.uint8)
        output[:, -1 - j] = np.rint(b + (a - b) * weight).astype(np.uint8)
    return output


def verify(out, rgb, hard, lanes, occupied, files, codes):
    """Check the decoded bytes, registration and coverage of mapped surfaces."""
    assert np.all(rgb[:, 0] == rgb[:, -1])
    with Image.open(out / "land.webp") as image:
        assert image.size == (2048, 2048)
        assert image.mode == "RGBA" and np.array_equal(codes, np.array(image.getchannel("A")))
        assert np.min(codes) >= 128 and np.all(codes[:, 0] == codes[:, -1])
        low = np.array(image.convert("RGB"))
    errors = []
    rms = []
    border = []
    for j in range(2):
        for i in range(2):
            with Image.open(out / f"land-{i}{j}.webp") as image:
                assert image.size == (4096, 4096) and image.mode == "RGB"
                patch = np.array(image)
            compare = low[j * 1024 : (j + 1) * 1024, i * 1024 : (i + 1) * 1024]
            small = cv.resize(patch, (1024, 1024), interpolation=cv.INTER_AREA)
            errors.append(float(cv.absdiff(small, compare).mean()))
            src = rgb[j * 4096 : (j + 1) * 4096, i * 4096 : (i + 1) * 4096]
            rms.append(float(np.sqrt(cv.norm(src, patch, cv.NORM_L2SQR) / src.size)))
            border.append(patch[:, 0 if i == 0 else -1].copy())
    seam_delta = np.mean([cv.absdiff(border[i], border[i + 1]).mean() for i in [0, 2]])
    if max(errors) > 10 or max(rms) > 18 or seam_delta > 7.0:
        raise ValueError("Misaligned or excessively compressed terrain")
    # Old paving and roofs are removed before rebuilding the new streets.
    # The towpath and canal have their own shoreline treatments.
    original_roads = close(data("asphalt"))
    original_roofs = close(data("roofs"))
    away = data("channel") > 20

    def coverage(layer):
        mask = (layer > 188) & away
        return round(float(np.mean(hard[mask] > 250)), 6)

    report = {
        "streetCoreCoverage": coverage(original_roads),
        "roofCoreCoverage": coverage(original_roofs),
        "mappedStreetPixels": int(np.count_nonzero(lanes > 128)),
        "occupiedPixels": int(np.count_nonzero(occupied > 128)),
        "seamAbsoluteDelta8Bit": round(float(seam_delta), 4),
        "overviewMeanAbsoluteDeltas8Bit": np.round(errors, 4).tolist(),
        "compressedVsSourceRMSE8Bit": np.round(rms, 4).tolist(),
        "files": {name: (out / name).stat().st_size for name in files},
    }
    if min(report["streetCoreCoverage"], report["roofCoreCoverage"]) < 0.999:
        raise ValueError("A surveyed surface is still present in the restored soil")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--public", type=Path, default=APP / "public", help="Runtime geography and network inputs."
    )
    parser.add_argument("--output", type=Path, default=HOME / "reclaimed")
    parser.add_argument("--install", type=Path, help="Install only the five verified albedo maps.")
    parser.add_argument("--quality", type=int, choices=range(1, 101), metavar="1-100", default=83)
    args = parser.parse_args()
    cv.setNumThreads(3)
    out = args.output.resolve()
    out.mkdir(exist_ok=True, parents=True)
    if args.install and out == args.install.resolve():
        raise ValueError("Use distinct working and installation directories")
    image, hard = clean()
    dirt, lanes = path_image(args.public)
    lots, occupied = lot_image(args.public)
    fringes(image, dirt, lanes, lots)
    reserve = np.maximum(np.maximum(dirt, lanes), lots[:, :, 3])
    del lots, dirt
    result = normalize(image, data("albedo"), occupied)
    season = {}
    codes, plots = fields(season)
    harvested, stats = harvest(result, reserve, **season)
    if not np.array_equal(harvested[reserve > 0], result[reserve > 0]):
        raise ValueError("Crop pigment crossed a road or building lease")
    result = harvested
    del season, reserve
    geology = mineral_codes(codes)
    materials = courts(result, geology, args.public)
    np.save(out / "groundcover.npy", result)
    files = encode(out, result, codes, args.quality)
    codes = geology
    plots["exposedRockCells"] = int(np.count_nonzero(codes == 191))
    plots["exposedRockFraction"] = round(float(np.mean(codes == 191)), 6)
    add_geology(out / "land.webp", codes)
    report = verify(out, result, hard, lanes, occupied, files, codes)
    report["plots"] = plots
    report["season"] = stats
    report["courts"] = materials
    (out / "checks.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))
    if args.install:
        args.install.mkdir(parents=True, exist_ok=True)
        for name in files:
            target = args.install / name
            partial = target.with_suffix(".webp.part")
            shutil.copyfile(out / name, partial)
            partial.replace(target)


if __name__ == "__main__":
    main()

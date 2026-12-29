#!/usr/bin/env python3
"""Check decoded texture registration, tangent orientation and GI reflectance."""
import argparse
import json
import subprocess
from pathlib import Path
import numpy as np
from PIL import Image
from build import FINISHES, SOURCES, ROOT, fetch, linear, read_image, resize, profile


def check_joints(maps, key, pitch_count, axis):
    # Project along the joint to suppress grain and find the actual center of each seam.
    c, n, r = (maps[channel][:, :, axis].mean(axis=axis) for channel in "cnr")
    field = np.median(r)
    # The darkest part of stained grout can fall on one side of its valley.
    # Compare the entire edge instead of assuming a symmetric pair of pixels.
    nc = (np.arange(len(n)) + .5) / len(n)
    cc = (np.arange(len(c)) + .5) / len(c)
    derivative = np.gradient(np.interp(nc, cc, c))
    for i in range(1, pitch_count):
        # Scan the surrounding 16% of a tile. Cast and grouted edges do not form an exact grid.
        a, b = [round((i + e) * len(c) / pitch_count) for e in (-.08, .08)]
        center = (int(np.argmin(c[a:b])) + a + .5) / len(c)
        if c[a:b].min() >= np.median(c):
            raise ValueError(f"{key} joint {axis}:{i} missing in albedo")
        lo, hi = [round((i + e) * len(n) / pitch_count) for e in (-.08, .08)]
        # A grooved surface normal opposes the height gradient. U points right
        # and V up, while the image rows increase downwards.
        corr = np.corrcoef(n[lo:hi], derivative[lo:hi])[0, 1]
        if not np.isfinite(corr) or corr * (1 if axis else -1) <= 0:
            raise ValueError(f"{key} joint {axis}:{i} has an inverted or unregistered normal")
        x = round(center * len(r))
        if r[x-2:x+2].max() <= field:
            raise ValueError(f"{key} joint {axis}:{i} missing rough grout or end seam")


def angle_error(files, spec, decoded):
    x = read_image(files, "n") * 2 - 1
    if spec.turn:
        x = np.rot90(x).copy()
        x[:, :, :2] = np.stack((-x[:, :, 1], x[:, :, 0]), axis=2)
    x[:, :, :2] -= x[:, :, :2].mean(axis=(0, 1), dtype=np.float64)
    x = resize(x, spec.resolutions[1])
    x /= np.maximum(np.linalg.norm(x, axis=2, keepdims=True), 1e-6)
    y = decoded * 2 - 1
    y /= np.maximum(np.linalg.norm(y, axis=2, keepdims=True), 1e-6)
    angles = np.rad2deg(np.arccos(np.clip((x * y).sum(axis=2), -1, 1)))
    return [round(float(n), 3) for n in np.percentile(angles, [50, 95, 100])]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cache", type=Path, help="Include source-relative normal checks using a download cache")
    ap.add_argument("--compact", action="store_true", help="Check the compact tier")
    args = ap.parse_args()
    directory = ROOT / "public" / "surfaces"
    if args.compact:
        directory /= "compact"
    sources = fetch(args.cache) if args.cache else None
    js = "import {surfaceCatalog} from './src/surfaces/catalog.js'; console.log(JSON.stringify(surfaceCatalog));"
    catalog = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=ROOT))
    if set(catalog) != set(SOURCES):
        raise ValueError("Texture source and runtime inventories differ")
    report = {}
    texels = size = joint_count = 0
    for key in FINISHES:
        spec = profile(key, args.compact)
        maps = {}
        for suffix, side in zip("cnr", spec.resolutions):
            path = directory / f"{key}-{suffix}.webp"
            with Image.open(path) as image:
                if image.size != (side, side):
                    raise ValueError(f"Wrong resolution: {path}")
                maps[suffix] = np.asarray(image.convert("RGB"), dtype=np.float32) / 255
            size += path.stat().st_size
            texels += side * side
        mean = linear(maps["c"]).mean(axis=(0, 1), dtype=np.float64)
        # The catalog records six decimal places, rounded after compression.
        if np.max(np.abs(mean - catalog[key]["compactAlbedo" if args.compact else "albedo"])) > 5.01e-7:
            raise ValueError(f"{key} albedo differs from baked reflectance")
        if key in ("floor", "clay", "terrazzo"):
            pitches = 8 if key == "terrazzo" else 9
            for axis in [0] if key == "floor" else [0, 1]:
                check_joints(maps, key, pitches, axis)
                joint_count += pitches - 1
        report[key] = dict(roughness=round(float(maps["r"][:, :, 1].mean()), 4))
        if sources:
            report[key]["normal_error_deg_p50_p95_max"] = angle_error(sources[key], spec, maps["n"])
    print(json.dumps(dict(sets=report, joints=joint_count, bytes=size, texels=texels), indent=2))


if __name__ == "__main__":
    main()

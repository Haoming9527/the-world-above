#!/usr/bin/env python3
"""Check decoded map dimensions, metric repeats, reflectance, channel alignment and slope error."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
from build import (FINISHES, ROOT, SOURCES, fetch, grade_input, linear,
                   profile, read_image, roughness_map, color_map)
from surfaces.build import resize


def alignment(reference, decoded):
    # The strongest periodic cross-correlation should stay at zero displacement.
    a = np.fft.rfft2(reference - reference.mean())
    b = np.fft.rfft2(decoded - decoded.mean())
    peak = np.fft.irfft2(a * np.conj(b))
    if np.argmax(peak) != 0 or peak[0, 0] <= 0:
        raise ValueError("WebP pixel grid lost registration with the source")
    return round(float(np.corrcoef(reference.ravel(), decoded.ravel())[0, 1]), 5)


def wrap_gradient(im):
    # Compare the seam with the range of ordinary interior gradients. A mortar
    # joint on a tile boundary may be larger than most other gradients.
    ratio = []
    for axis in (0, 1):
        steps = np.abs(im - np.roll(im, 1, axis))
        means = steps.mean(axis=(1 - axis, 2))
        ratio.append(float(means[0] / max(1e-8, np.percentile(means[1:], 95))))
    return round(max(ratio), 3)


def source_metrics(key, spec, files, maps):
    source = grade_input(key, "c", read_image(files, "c"))
    color = color_map(source, spec)
    rough = roughness_map(read_image(files, "r"), spec)
    result = {
        "color_correlation": alignment(color[:, :, 1], maps["c"][:, :, 1]),
        "roughness_correlation": alignment(rough, maps["r"][:, :, 1]),
    }
    normal = read_image(files, "n") * 2 - 1
    normal[:, :, :2] -= normal[:, :, :2].mean(axis=(0, 1), dtype=np.float64)
    normal = resize(normal, spec.resolutions[1])
    normal /= np.maximum(np.linalg.norm(normal, axis=2, keepdims=True), 1e-6)
    decoded = maps["n"] * 2 - 1
    decoded /= np.maximum(np.linalg.norm(decoded, axis=2, keepdims=True), 1e-6)
    cosine = np.sum(normal * decoded, axis=2)
    angles = np.rad2deg(np.arccos(np.clip(cosine, -1, 1)))
    # Half the encoding step in R and G, 1.5 units in B. The diagonal of
    # this quantization box bounds the largest tilt of a unit-length normal.
    radius = np.sqrt(2 * (spec.slope_step * .5)**2 + 1.5**2) / 127.5
    bound = np.rad2deg(np.arcsin(radius))
    if not np.isfinite(angles).all() or float(angles.max()) > bound + .001:
        raise ValueError(f"{key} normal deflection exceeds the quantization bound")
    result["normal_error_deg_p50_p95_max"] = np.percentile(angles, [50, 95, 100]).round(4).tolist()
    return result


def verify(key, directory, compact, record, sources):
    spec = profile(key, compact)
    maps = {}
    size = 0
    for suffix, side in zip("cnr", spec.resolutions):
        path = directory / f"{key}-{suffix}.webp"
        with Image.open(path) as image:
            if image.size != (side, side):
                raise ValueError(f"Wrong resolution for {path}")
            maps[suffix] = np.asarray(image.convert("RGB"), dtype=np.float32) / 255
        size += path.stat().st_size
    mean = linear(maps["c"]).mean(axis=(0, 1), dtype=np.float64)
    # The catalog records six decimals after compression and decoding.
    if np.max(np.abs(mean - record["compactAlbedo" if compact else "albedo"])) > 5.01e-7:
        raise ValueError(f"{key} albedo differs from GI input")
    if record["meters"] != [SOURCES[key][dim] for dim in ("width", "height")]:
        raise ValueError(f"{key} lost its physical scale")
    result = dict(
        bytes=size, texels=sum(n * n for n in spec.resolutions),
        roughness=round(float(maps["r"][:, :, 1].mean()), 4),
        edge_vs_p95={k: wrap_gradient(v) for k, v in maps.items()},
    )
    if sources:
        result.update(source_metrics(key, spec, sources[key], maps))
    return result


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cache", type=Path, help="Also compare to original CC0 maps stored here")
    args = ap.parse_args()
    root = ROOT / "public" / "fieldmats"
    sources = fetch(args.cache) if args.cache else None
    js = "import {fieldCatalog} from './src/fieldmats/index.js'; console.log(JSON.stringify(fieldCatalog));"
    catalog = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=ROOT))
    if set(catalog) != set(SOURCES) or set(catalog) != set(FINISHES):
        raise ValueError("Field material source and runtime inventories differ")
    total = sum(f.stat().st_size for f in root.rglob("*.webp"))
    if total > 7_000_000:
        raise ValueError(f"Combined WebP data exceeds 7 MB ({total} bytes)")
    results = {"combined_bytes": total}
    for tier in ("standard", "compact"):
        compact = tier == "compact"
        directory = root / tier if compact else root
        sets = {k: verify(k, directory, compact, record, sources) for k, record in catalog.items()}
        summary = {name: sum(row[name] for row in sets.values()) for name in ("bytes", "texels")}
        results[tier] = dict(summary, sets=sets)
    if sum(results[tier]["bytes"] for tier in ("standard", "compact")) != total:
        raise ValueError("Unlisted WebP asset")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()

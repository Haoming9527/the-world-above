#!/usr/bin/env python3
"""Bake the landscape and quay finishes from the recorded CC0 source maps."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SOURCES = json.loads((HERE / "sources.json").read_text())
# The two libraries use the same encoding, axis convention and metric UVs.
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent))
from surfaces.build import (Finish, get_file, read_image, linear, color_map,
                            normal_map, roughness_map)


#                           sRGB    contrast chroma   r  r-contrast    c, n, r      quality  normal step
FINISHES = {
    "meadow":    Finish("647340", .98, .88, .78, 1.8, (1152, 448, 192), 81, 4),
    "trail":     Finish("9d866a", 1.2, .78, .81, 1.2, (1024, 448, 256), 81, 4),
    "cliff":     Finish("9b978c", .87, .74, .80, .86, (1536, 512, 256), 82, 4),
    "bank":      Finish("584c3b", .95, .83, .52, .68, (1024, 448, 256), 80, 4),
    "asphalt":   Finish("484847", .87, .75, .76, .85, (1024, 448, 256), 77, 4),
    "paving":    Finish("898278", 1.2, .78, .72, 4.5, (1536, 640, 256), 82, 3),
    "limestone": Finish("c6bbaa", .91, .72, .56, .92, (1536, 512, 384), 85, 2),
    "moss":      Finish("596036", 1.3, .88, .87, 3.5, (1024, 384, 192), 82, 3),
    "corten":    Finish("8a4d30", .85, .76, .76, .79, (1024, 384, 192), 83, 3),
    "alloy":     Finish("395663", 1.2, .84, .36, 1.3, (1024, 512, 384), 86, 1),
    "stucco":    Finish("d4cec0", .94, .58, .85, 1.7, (1024, 448, 192), 80, 3),
    "brick":     Finish("865941", .95, .73, .84, 3.6, (1536, 576, 256), 81, 4),
}


def profile(key, compact):
    spec = FINISHES[key]
    if not compact:
        return spec
    if key in ("meadow", "trail", "bank", "asphalt", "stucco", "moss", "corten"):
        sizes = (384, 192, 128)
    else:
        sizes = (512, 256, 128)
    return replace(spec, resolutions=sizes, color_quality=81)


def fetch(cache):
    cache.mkdir(parents=True, exist_ok=True)
    maps = {}
    with ThreadPoolExecutor(max_workers=3) as pool:
        for key, item in SOURCES.items():
            files = item["maps"]
            paths = pool.map(get_file, [(ref, cache) for ref in files.values()])
            maps[key] = dict(zip(files.keys(), paths))
    return maps


def grade_input(key, channel, values):
    # Let patch-scale soil color come from the survey. Reduce the two-metre
    # brightness bands in the ground samples without flattening the gravel.
    strength = {"trail": .91, "bank": .77, "meadow": .59, "moss": .46}.get(key)
    if channel != "c" or strength is None:
        return values
    luma = values @ np.float32([.2126, .7152, .0722])
    height, width = luma.shape
    fx = np.fft.rfftfreq(width) * width
    fy = np.fft.fftfreq(height) * height
    # Circular convolution keeps the filter continuous across each wrap.
    gain = np.exp(-2 * np.pi**2 * .059**2 * (fy[:, None]**2 + fx**2)).astype(np.float32)
    trend = np.fft.irfft2(np.fft.rfft2(luma) * gain)
    multiplier = (luma.mean() + .04) / (trend + .04)
    return values * np.clip(multiplier, .75, 1.33)[:, :, None] ** strength


def generate(key, files, directory, compact):
    spec = profile(key, compact)
    # Preserve subtle roughness changes in matte samples, especially compact
    # grass and stucco where a 3–4 level variation spans the useful signal.
    rough_quality = {"meadow": 96, "stucco": 96, "trail": 92, "asphalt": 92}.get(key, 84)
    settings = (
        ("c", color_map, {"quality": spec.color_quality}),
        ("n", normal_map, {"lossless": True}),
        ("r", roughness_map, {"quality": rough_quality}),
    )
    for channel, transform, options in settings:
        values = transform(grade_input(key, channel, read_image(files, channel)), spec)
        out = directory / f"{key}-{channel}.webp"
        Image.fromarray(values).save(out, method=5, **options)
    with Image.open(directory / f"{key}-c.webp") as encoded:
        image = np.asarray(encoded.convert("RGB"), dtype=np.float32) / 255
    return linear(image).mean(axis=(0, 1), dtype=np.float64).round(6).tolist()


def build_one(job):
    key, files, directory = job
    source = SOURCES[key]
    # The two sheet finishes have opaque coatings. Light strikes lacquer and iron
    # oxide rather than a clean conductor. Use a separate material at bare edges.
    return key, {
        "meters": [source["width"], source["height"]],
        "albedo": generate(key, files, directory, False),
        "compactAlbedo": generate(key, files, directory / "compact", True),
        "metalness": 0,
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cache", type=Path, help="Persistent local copy of original CC0 maps")
    ap.add_argument("--out", type=Path, default=ROOT / "public" / "fieldmats")
    ap.add_argument("--catalog", type=Path, default=ROOT / "src" / "fieldmats" / "catalog.js")
    ap.add_argument("--jobs", type=int, default=2, help="Concurrent material builds")
    args = ap.parse_args()
    (args.out / "compact").mkdir(parents=True, exist_ok=True)
    args.catalog.parent.mkdir(parents=True, exist_ok=True)
    catalog = {}
    with TemporaryDirectory() as tmp:
        paths = fetch(args.cache or Path(tmp))
        jobs = [(key, paths[key], args.out) for key in FINISHES]
        with ThreadPoolExecutor(max_workers=args.jobs) as pool:
            for key, info in pool.map(build_one, jobs):
                sizes = [sum(p.stat().st_size for p in d.glob(f"{key}-*.webp"))
                         for d in (args.out, args.out / "compact")]
                print(f"{key:10s} {sizes[0]:8d} standard  {sizes[1]:7d} compact", flush=True)
                catalog[key] = info
    js = "// Generated by scripts/fieldmats/build.py\nexport const fieldCatalog = {\n"
    for key, record in catalog.items():
        js += f"  {key}: {json.dumps(record)},\n"
    args.catalog.write_text(js + "};\n")
    total = sum(f.stat().st_size for f in args.out.rglob("*.webp"))
    print(f"{total:,d} bytes across {len(catalog)} field materials.")


if __name__ == "__main__":
    main()

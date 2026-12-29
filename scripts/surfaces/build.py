#!/usr/bin/env python3
"""Rebuild architectural PBR maps and linear base-color metadata from the CC0 sources."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, replace
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import Request, urlopen
import zipfile

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SOURCES = json.loads((HERE / "sources.json").read_text())


@dataclass(frozen=True)
class Finish:
    rgb: str                 # Mean stain or pigment color in sRGB
    contrast: float          # Scale source luminance differences
    chroma: float            # How much of the source dye variation to retain
    rough: float             # Mean perceptual roughness
    rough_contrast: float
    resolutions: tuple       # Albedo, normal and roughness sides in pixels
    color_quality: int
    slope_step: int          # Prequantization before lossless WebP
    turn: bool = False       # Align wood fibers with the V coordinate


# Color decisions change pigment. Highlights, shadow and AO are omitted from base maps.
FINISHES = {
    "floor":    Finish("b89570", 1.05, .58, .43, 1.30, (2048, 1024, 512), 88, 2),
    "oak":      Finish("be9970",  .96, .62, .48,  .52, (2048, 1024, 512), 87, 2),
    "ash":      Finish("d4bb99", 1.10, .60, .49,  .76, (1024,  768, 512), 87, 2, True),
    "plaster":  Finish("ded8cc", 1.14, .62, .87, 1.90, (1536,  768, 384), 88, 2),
    "linen":    Finish("eadfc9",  .89, .19, .82,  .76, (1024,  512, 512), 86, 3),
    "weave":    Finish("81786c", 1.06, .60, .86,  .88, (1024,  512, 512), 86, 3),
    "concrete": Finish("aca698", 1.12, .78, .79,  .94, (1536, 1024, 512), 87, 2),
    "clay":     Finish("a76448", 1.82, .42, .67, 1.42, (1536, 1024, 512), 88, 3),
    "terrazzo": Finish("b7afa2",  .91, .43, .42, 2.60, (1536,  768, 512), 85, 2),
    "steel":    Finish("bfc0c1",  .85, .35, .39, 1.36, (1024,  768, 512), 87, 2),
}


def profile(key, compact):
    spec = FINISHES[key]
    if not compact:
        return spec
    if key in ("floor", "oak", "clay"):
        sizes = (768, 384, 192)
    elif key in ("linen", "weave", "plaster"):
        sizes = (384, 256, 128)
    elif key == "concrete":
        sizes = (640, 320, 192)
    elif key == "steel":
        sizes = (512, 384, 192)
    else:
        sizes = (512, 256, 128)
    return replace(spec, resolutions=sizes, color_quality=87)


def get_file(job):
    entry, cache = job
    url = entry["url"]
    path = cache / url.split("/")[-1].split("=")[-1]
    if path.exists():
        data = path.read_bytes()
    else:
        req = Request(url, headers={"User-Agent": "TheWorldAbove/1.0 (local materials rebuild)"})
        with urlopen(req, timeout=120) as response:
            data = response.read()
    if sha256(data).hexdigest() != entry["sha256"]:
        raise ValueError(f"Source differs from recorded asset: {url}")
    if not path.exists():
        path.write_bytes(data)
    return path


def fetch(cache):
    cache.mkdir(parents=True, exist_ok=True)
    maps = {}
    with ThreadPoolExecutor(max_workers=3) as pool:
        for key, item in SOURCES.items():
            files = item["maps"]
            paths = pool.map(get_file, [(ref, cache) for ref in files.values()])
            maps[key] = dict(zip(files.keys(), paths))
    return maps


def read_image(file, channel):
    if "archive" in file:
        names = {"c": "Color", "n": "NormalGL", "r": "Roughness"}
        name = f"Metal009_2K-PNG_{names[channel]}.png"
        with zipfile.ZipFile(file["archive"]) as archive:
            source = BytesIO(archive.read(name))
    else:
        source = file[channel]
    with Image.open(source) as image:
        if channel == "r":
            if image.mode == "I;16":
                return np.asarray(image, dtype=np.float32) / 65535
            return np.asarray(image.convert("L"), dtype=np.float32) / 255
        return np.asarray(image.convert("RGB"), dtype=np.float32) / 255


def linear(srgb):
    return np.where(srgb <= .04045, srgb / 12.92, ((srgb + .055) / 1.055) ** 2.4)


def encode(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)


def resize(field, side):
    """Lanczos-filter linear channels with a periodic margin for seamless edges."""
    if field.shape[:2] == (side, side):
        return field
    if field.ndim == 3:
        return np.stack([resize(field[:, :, c], side) for c in range(field.shape[2])], axis=2)
    margin = 32
    out_margin = round(margin * side / field.shape[0])
    padded = np.pad(field, margin, mode="wrap")
    size = (side + 2 * out_margin,) * 2
    result = np.asarray(Image.fromarray(padded).resize(size, Image.Resampling.LANCZOS))
    return result[out_margin:-out_margin, out_margin:-out_margin]


def byte(x):
    return np.clip(np.rint(x * 255), 0, 255).astype(np.uint8)


def color_map(x, spec):
    target = np.asarray(tuple(bytes.fromhex(spec.rgb)), dtype=np.float32) / 255
    delta = x - x.mean(axis=(0, 1), dtype=np.float64).astype(np.float32)
    value = np.sum(delta * np.float32([.2126, .7152, .0722]), axis=2, keepdims=True)
    dye = np.clip(target + spec.contrast * (value + spec.chroma * (delta - value)), 0, 1)
    return byte(encode(resize(linear(dye), spec.resolutions[0])))


def normal_map(x, spec):
    field = x * 2 - 1
    if spec.turn:  # Rotate the tangent frame with the 90 degree CCW texture rotation
        field[:, :, :2] = np.stack((-field[:, :, 1], field[:, :, 0]), axis=2)
    field[:, :, :2] -= field[:, :, :2].mean(axis=(0, 1), dtype=np.float64)
    field = resize(field, spec.resolutions[1])
    field /= np.maximum(np.linalg.norm(field, axis=2, keepdims=True), 1e-6)
    # Quantize the two slopes without subsampling the chroma. Keep a Z term for steep lips.
    encoded = np.empty_like(field)
    step = spec.slope_step
    encoded[:, :, :2] = 128 + step * np.rint((field[:, :, :2] * 127.5 - .5) / step)
    encoded[:, :, 2] = 255 - 3 * np.rint((1 - field[:, :, 2]) * 42.5)
    return np.clip(encoded, 0, 255).astype(np.uint8)


def roughness_map(x, spec):
    r = np.clip(spec.rough + spec.rough_contrast * (x - x.mean()), .08, 1.0)
    return byte(np.sqrt(np.clip(resize(r * r, spec.resolutions[2]), 0, 1)))


def satin_grain(field):
    # Suppress the broad mottling of the source industrial sheet on interior trim.
    # Three box passes along V estimate the finish between horizontal sanding tracks.
    # A 13-sample kernel spans 3.17 mm on the 0.5 m source at 2048 px.
    trend = field
    for _ in range(3):
        padded = np.concatenate((trend[-7:], trend, trend[:6]), axis=0)
        sums = np.cumsum(padded, axis=0, dtype=np.float64)
        trend = ((sums[13:] - sums[:-13]) / 13).astype(np.float32)
    return field - .76 * (trend - trend.mean(axis=(0, 1), dtype=np.float64).astype(np.float32))


def generate(key, sources, directory, compact):
    spec = profile(key, compact)
    pixels = {}
    for channel, fn in [("c", color_map), ("n", normal_map), ("r", roughness_map)]:
        data = read_image(sources, channel)
        if key == "steel" and channel in ("c", "r"):
            data = satin_grain(data)
        if spec.turn:
            data = np.rot90(data)
        pixels[channel] = fn(data, spec)
    options = {"c": dict(quality=spec.color_quality), "n": dict(lossless=True), "r": dict(quality=85)}
    for channel, values in pixels.items():
        out = directory / f"{key}-{channel}.webp"
        Image.fromarray(values).save(out, method=5, **options[channel])
    with Image.open(directory / f"{key}-c.webp") as encoded:
        image = np.asarray(encoded.convert("RGB"), dtype=np.float32) / 255
    # Average after decoding and compression, in linear RGB for the GI bake.
    rgb = linear(image).mean(axis=(0, 1), dtype=np.float64)
    return rgb.round(6).tolist()


def build_one(job):
    key, sources, directory = job
    standard = generate(key, sources, directory, False)
    compact = generate(key, sources, directory / "compact", True)
    source = SOURCES[key]
    dims = [source["width"], source["height"]]
    if FINISHES[key].turn:
        dims.reverse()
    return key, {"meters": dims, "albedo": standard, "compactAlbedo": compact, "metalness": int(key == "steel")}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cache", type=Path, help="Optional persistent CC0 download cache")
    ap.add_argument("--out", type=Path, default=ROOT / "public" / "surfaces")
    ap.add_argument("--catalog", type=Path, default=ROOT / "src" / "surfaces" / "catalog.js")
    ap.add_argument("--jobs", type=int, default=2, help="Concurrent image transforms")
    args = ap.parse_args()
    (args.out / "compact").mkdir(parents=True, exist_ok=True)
    args.catalog.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as tmp:
        paths = fetch(args.cache or Path(tmp))
        jobs = [(key, paths[key], args.out) for key in FINISHES]
        with ThreadPoolExecutor(max_workers=args.jobs) as pool:
            catalog = {}
            for key, info in pool.map(build_one, jobs):
                sizes = [sum(p.stat().st_size for p in d.glob(f"{key}-*.webp"))
                         for d in (args.out, args.out / "compact")]
                print(f"{key:10s} {sizes[0]:8d} standard  {sizes[1]:7d} compact", flush=True)
                catalog[key] = info
    js = "// Generated by scripts/surfaces/build.py\nexport const surfaceCatalog = {\n"
    for key, record in catalog.items():
        js += f"  {key}: {json.dumps(record)},\n"
    args.catalog.write_text(js + "};\n")
    total = sum(f.stat().st_size for f in args.out.rglob("*.webp"))
    print(f"{total:,d} bytes across {len(catalog)} material sets.")


if __name__ == "__main__":
    main()

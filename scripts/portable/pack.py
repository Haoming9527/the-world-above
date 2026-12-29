"""Build compact image variants and native ASTC 6x6 level chains.

Input is sample.mjs output and original public textures. All paths are
relative to the application root. The generated maps are derived from the
same project assets and retain their respective attributions.
"""

import argparse
import gzip
import json
import os
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image


# File, transfer function, invert rows for WebGL, channel error weights.
# Normal maps prioritise the two tangent slopes. For the civic finish
# preserve roughness (green) and metalness (blue) over the spare red.
RGB = (1, 1, 1, 0)
SLOPE = (1, 1, .2, 0)
BARK = (1, 1, .64, 0)
BLOCKS = {
    "geography/cover": (False, False, RGB),
    "civic/c": (True, True, RGB),
    "civic/n": (False, True, SLOPE),
    "civic/rm": (False, True, (.25, 1.1, 1, 0)),
    "cycles/c": (True, True, RGB),
    "lido/faience-c": (True, True, RGB),
    "lido/faience-n": (False, True, SLOPE),
    "residents/compact/weave": (False, False, RGB),
    "grove/compact/wood-nr": (False, False, BARK),
    "pear/compact/orchard-nr": (False, False, BARK),
    "botany/compact/garden-nr": (False, False, BARK),
}


def plates(work, destination):
    direct = {}
    for row in json.loads((work / "manifest.json").read_text()):
        p = Path(row["file"])
        key = (p.parent / "compact" / p.stem).as_posix()
        raw = np.fromfile(work / row["raw"], dtype=np.uint8).reshape(row["h"], row["w"], 4)
        target = destination / key
        target.parent.mkdir(parents=True, exist_ok=True)
        if key in BLOCKS:
            # The native option starts from uncompressed linear RGB.
            direct[key] = raw[:, :, :3].copy()
            target = target.with_suffix(".jpg")
            Image.fromarray(raw).convert("RGB").save(
                target, "JPEG", quality=94, subsampling=0, optimize=True
            )
        else:
            target = target.with_suffix(".webp")
            if key == "residents/compact/cloth":
                # Lossy WebP subsamples colour, erasing narrow red stripes.
                # Round each channel independently, then code losslessly.
                # The original alpha values survive exactly.
                bounded = raw.copy()
                rgb = raw[:, :, :3].astype(np.uint16)
                bounded[:, :, :3] = np.minimum(255, ((rgb + 2) // 4) * 4)
                Image.fromarray(bounded).save(target, lossless=True, method=5, exact=True)
            else:
                Image.fromarray(raw).save(target, quality=97, method=5, exact=True)
        proof = np.asarray(Image.open(target).convert("RGBA"))
        np.testing.assert_array_equal(proof[:, :, 3], raw[:, :, 3])
        if key == "residents/compact/cloth":
            if np.abs(proof.astype(np.int16) - raw).max() > 2:
                raise ValueError("Colour tolerance exceeded")
        print(target, target.stat().st_size)
    return direct


def mipmap(pixels, srgb):
    """Bilinear texel centres for odd sizes, 2x2 boxes for even sizes."""
    height, width = pixels.shape[:2]
    w, h = max(width // 2, 1), max(height // 2, 1)
    x = (np.arange(w, dtype=np.float32) + .5) * (width / w) - .5
    y = (np.arange(h, dtype=np.float32) + .5) * (height / h) - .5
    p = pixels.astype(np.float32) / 255.
    if srgb:
        p = np.where(p <= .04045, p / 12.92, ((p + .055) / 1.055) ** 2.4)
    for coord, axis in ((y, 0), (x, 1)):
        idx = coord.astype(np.int32)
        shape = (-1, 1, 1) if axis == 0 else (1, -1, 1)
        weight = (coord - idx).astype(np.float32).reshape(shape)
        a = np.take(p, idx, axis=axis)
        b = np.take(p, np.minimum(idx + 1, p.shape[axis] - 1), axis=axis)
        p = a + (b - a) * weight
    if srgb:
        p = np.where(p <= .0031308, p * 12.92, 1.055 * p ** (1. / 2.4) - .055)
    return np.clip(np.round(p * 255.), 0, 255).astype(np.uint8)


def encode(target, pixels, srgb, flip, weights, encoder, block):
    width, height = pixels.shape[1], pixels.shape[0]
    if flip:
        pixels = pixels[::-1].copy()
    chunks = []
    with TemporaryDirectory() as tmp:
        image, packet = Path(tmp) / "level.tga", Path(tmp) / "level.astc"
        while True:
            h, w = pixels.shape[:2]
            Image.fromarray(pixels).save(image)
            subprocess.run([
                encoder, "-cs" if srgb else "-cl", str(image), str(packet),
                f"{block}x{block}", "-medium", "-j", "2", "-silent",
                "-cw", *[str(t) for t in weights]
            ], check=True)
            data = packet.read_bytes()
            count = ((w + block - 1) // block) * ((h + block - 1) // block)
            if len(data) != 16 + count * 16:
                raise ValueError("Invalid ASTC level")
            chunks.append(data[16:])
            if w == h == 1:
                break
            pixels = mipmap(pixels, srgb)
    header = struct.pack("<4sHHBBBB", b"ATC1", width, height, block, len(chunks), int(srgb), 0)
    target.parent.mkdir(exist_ok=True, parents=True)
    target.write_bytes(gzip.compress(header + b"".join(chunks), compresslevel=6, mtime=0))
    print(target, target.stat().st_size, "bytes,", len(chunks), "levels")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work", type=Path, default=Path(".cache/portable"))
    parser.add_argument("--output", type=Path, default=Path("public"))
    parser.add_argument("--encoder", default=os.environ.get("ASTCENC", "astcenc"))
    parser.add_argument("--block", type=int, default=6, choices=[5, 6],
                        help="5 is for private compression comparisons only")
    opts = parser.parse_args()
    if opts.block != 6 and opts.output.resolve() == Path("public").resolve():
        raise ValueError("Use a separate --output folder for 5x5 comparisons")
    direct = plates(opts.work, opts.output)
    root = opts.output / "blocks"
    root.mkdir(exist_ok=True, parents=True)
    original = Image.open(opts.work / "habitat.png").convert("RGB")
    original.save(root / "habitat.webp", lossless=True, method=5)
    np.testing.assert_array_equal(np.asarray(original), np.asarray(Image.open(root / "habitat.webp")))
    for key, settings in BLOCKS.items():
        pixels = direct.get(key)
        if pixels is None:
            src = Path("public") / (key + ".webp")
            with Image.open(src) as image:
                if image.mode not in ("RGB", "L"):
                    raise ValueError("Unexpected transparency on " + str(src))
                pixels = np.array(image.convert("RGB"))
        encode(root / (key + ".bin"), pixels, *settings, opts.encoder, opts.block)


if __name__ == "__main__":
    main()

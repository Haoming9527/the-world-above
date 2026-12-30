"""Generate the optional ASTC 6x6 images for the handheld renderer.

Run from the project root with astcenc on PATH or set ASTCENC. Keep the
original WebP files as the sources and as the non-ASTC browser path.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import gzip
import json
import os
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image

from pack import mipmap

# Ordinary colour plates only. Leave cutouts, numeric fields, fine bump
# maps and charts to the original loader. Flip orientation is the value
# expected by the uncompressed loader. Compressed rows are already final.
PLATES = {
    "geography/land": False,
    "atelier/print": True,
    "scope/marks-c": True,
    "library/pocket": True,
    "bath/hone-c": True,
    "radio/press": True,
    "home/kamata": True,
    "home/kameido": True,
    "kitchen/compact/marks": True,
    "bath/refill": True,
    "surfaces/compact/oak-c": True,
    "surfaces/compact/floor-c": True,
    "surfaces/compact/clay-c": True,
    "library/saffron": True,
    "breakfast/compact/colour": True,
    "kitchen/compact/glaze-c": True,
    "breakfast/compact/index": True,
    "surfaces/compact/concrete-c": True,
    "breakfast/compact/snyder": True,
}


def levels(pixels):
    while True:
        yield pixels
        if pixels.shape[:2] == (1, 1):
            return
        colour = mipmap(pixels[:, :, :3], True)
        if pixels.shape[2] == 4:
            # The cylinder atlas includes a linear auxiliary channel.
            alpha = mipmap(pixels[:, :, 3:], False)
            pixels = np.concatenate((colour, alpha), axis=2)
        else:
            pixels = colour


def encode(key, arguments):
    path = Path("public", key + ".webp")
    target = Path("public/blocks", key + ".bin")
    with Image.open(path) as image:
        if image.mode not in ("RGB", "RGBA"):
            raise ValueError(f"Unsupported colour mode {image.mode} for {path}")
        pixels = np.array(image)
    if PLATES[key]:
        pixels = pixels[::-1].copy()
    h, w, _ = pixels.shape
    count = max(w, h).bit_length()
    # ATC1, size, block side, mip count, sRGB, reserved
    header = struct.pack("<4sHHBBBB", b"ATC1", w, h, 6, count, 1, 0)
    payload = bytearray(header)
    if arguments.check:
        saved = gzip.decompress(target.read_bytes())
        if not saved.startswith(header):
            raise ValueError(f"Bad level header for {key}")
    with TemporaryDirectory() as temp:
        folder = Path(temp)
        source, block, decoded = (folder / f"tile.{ext}" for ext in ("tga", "astc", "png"))
        for mip in levels(pixels):
            y, x, channels = mip.shape
            size = 16 * ((x + 5) // 6) * ((y + 5) // 6)
            astc = bytes.fromhex("13aba15c060601") + b"".join(
                n.to_bytes(3, "little") for n in (x, y, 1)
            )
            if arguments.check:
                # Test the exported packet, including the orientation and
                # colour response of each level, using a real ASTC decoder.
                start = len(payload)
                block.write_bytes(astc + saved[start:start + size])
                subprocess.run([arguments.encoder, "-ds", str(block), str(decoded),
                                "-silent", "-j", "2"], check=True)
                with Image.open(decoded) as original:
                    actual = np.asarray(original.convert("RGBA"))[:, :, :channels]
                    if actual.shape != mip.shape:
                        raise ValueError(f"Wrong dimensions for {key}")
                    mean = np.abs(mip.astype(np.int16) - actual).mean(axis=(0, 1))
                    if mean.max() > 18:
                        raise ValueError(f"Large colour error for {key} {x}x{y}: {mean}")
            else:
                Image.fromarray(mip).save(source)
                subprocess.run([arguments.encoder, "-cs", str(source), str(block),
                                "6x6", "-medium", "-j", "2", "-silent"], check=True)
            data = block.read_bytes()
            if data[:16] != astc or len(data) != size + 16:
                raise ValueError(f"Bad ASTC level in {key}")
            payload.extend(data[16:])
    if arguments.check:
        if payload != saved:
            raise ValueError(f"Truncated packet or trailing data in {key}")
    else:
        target.parent.mkdir(exist_ok=True, parents=True)
        target.write_bytes(gzip.compress(payload, compresslevel=6, mtime=0))
    print(key, target.stat().st_size, "bytes,", count, "levels", flush=True)
    return target.stat().st_size


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--encoder", default=os.environ.get("ASTCENC", "astcenc"))
    parser.add_argument("--check", action="store_true", help="Decode all existing packets")
    parser.add_argument("--jobs", type=int, default=3)
    args = parser.parse_args()
    manifest = Path("src/pocket/plates.js")
    entries = ",\n".join(
        f"  ['/{key}.webp',{json.dumps(flip)}]" for key, flip in PLATES.items()
    )
    source = ("// Generated by scripts/portable/home.py. Values are raw image flipY.\n"
              "export const blocks=new Map([\n" + entries + "\n]);\n")
    if args.check:
        if manifest.read_text() != source:
            raise ValueError("Plate list out of date")
    else:
        manifest.write_text(source)
    with ThreadPoolExecutor(max_workers=args.jobs) as workers:
        total = sum(workers.map(lambda key: encode(key, args), PLATES))
    print(f"Total {total:,} bytes")


if __name__ == "__main__":
    main()

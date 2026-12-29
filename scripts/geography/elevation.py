"""Encode the checked-in swisstopo-derived decimetres without resampling."""
import argparse
import gzip
from pathlib import Path
import struct

import numpy as np
from PIL import Image


def encode(raw):
    # Mixed second differences are small even along slopes. The implicit
    # north and west boundaries are sea level (128 in the elevation PNG).
    edge = np.pad(raw - 128, ((1, 0), (1, 0)))
    delta = np.diff(np.diff(edge, axis=0), axis=1)
    folded = (delta << 1) ^ (delta >> 31)
    if folded.min() < 0 or folded.max() >= 65536:
        raise ValueError("Height residual out of range")
    # Keep high bytes together to improve the lengths of gzip matches.
    data = struct.pack("<4sI", b"DEM1", len(raw))
    data += (folded & 255).astype("uint8").tobytes()
    data += (folded >> 8).astype("uint8").tobytes()
    return gzip.compress(data, compresslevel=9, mtime=0)


def verify(packet, raw):
    data = gzip.decompress(packet)
    version, side = struct.unpack_from("<4sI", data)
    if version != b"DEM1" or side != len(raw):
        raise ValueError("Unexpected elevation header")
    decoded = np.frombuffer(data, dtype=np.uint8, offset=8)
    low, high = decoded.reshape(2, side, side).astype(np.int32)
    codes = low | (high << 8)
    delta = (codes >> 1) ^ -(codes & 1)
    heights = np.cumsum(np.cumsum(delta, axis=0), axis=1) + 128
    np.testing.assert_array_equal(heights, raw)


def pack(folder, check_only=False):
    for name, side in (("ground", 2049), ("quay", 1537)):
        source = folder / (name + ".png")
        target = source.with_suffix(".bin")
        with Image.open(source) as image:
            pixels = np.asarray(image.convert("RGB"), dtype=np.int32)
        if pixels.shape != (side, side, 3):
            raise ValueError("Unexpected dimensions for " + str(source))
        raw = pixels[:, :, 0] * 256 + pixels[:, :, 1]
        packet = target.read_bytes() if check_only else encode(raw)
        verify(packet, raw)
        if not check_only:
            temp = target.with_suffix(".bin.part")
            temp.write_bytes(packet)
            temp.replace(target)
        print(target.name, len(packet), "bytes,", raw.size, "decimetre samples verified")


if __name__ == "__main__":
    default_folder = Path(__file__).resolve().parents[2] / "public" / "geography"
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--folder", type=Path, default=default_folder)
    parser.add_argument("--check", action="store_true", help="Verify without writing")
    args = parser.parse_args()
    pack(args.folder, args.check)

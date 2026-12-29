"""Rasterize the actual reservations for tree placement in the 8k working grid."""

import struct
from itertools import pairwise

import numpy as np
import shapely
from affine import Affine
from rasterio.features import rasterize

from world import ASSETS, CACHE, LENGTH, PERIOD, World, read


def streets():
    data = (ASSETS / "streets.bin").read_bytes()
    i = 0
    while i < len(data):
        count, width, kind = struct.unpack_from("<HBB", data, i)
        i += 4
        p = np.frombuffer(data, dtype="<i2", offset=i, count=3 * count).reshape(-1, 3)
        i += 6 * count
        yield kind, width / 10.0, p / np.asarray([3.0, 3.0, 10.0])
    assert i == len(data)


def network(world, excluded):
    for _, width, p in streets():
        yield shapely.LineString(p[:, :2]), width / 2
    for bridge in read(ASSETS / "bridges.json"):
        yield shapely.LineString(np.asarray(bridge["points"])[:, :2]), bridge["width"] / 2
        if "ramp" in bridge:
            yield shapely.LineString(np.asarray(bridge["ramp"])[:, :2]), 1.5
        excluded.update(bridge["exclude"])
    for line in ("express", "rim"):
        filename = ASSETS / (line + ".json")
        if not filename.exists():
            continue
        data = read(filename)
        excluded.update(data["exclude"])
        p = np.asarray(data["points"])
        h = world.height(p[:, :2])
        outside = p[:, 2] > h - 8
        cut = np.r_[0, 1 + np.where(outside[:-1] != outside[1:])[0], len(p)]
        for a, b in pairwise(cut):
            if outside[a] and b - a >= 2:
                yield shapely.LineString(p[a:b, :2]), 6.5
        for st in data["stations"]:
            xy = np.asarray(st["point"][:2])
            u = np.asarray(st["tangent"])
            yield shapely.LineString(xy + np.array([[-1.0], [1.0]]) * u * st["length"] * 0.5), 16.5


def export(geom, padding, path):
    polys = shapely.buffer(geom, np.asarray(padding) + 2.0, quad_segs=4)
    # Roads can terminate on either side of the radial seam. Their buffered
    # shoulders must still reserve the adjacent cells on the opposite edge.
    lo, _, hi, _ = shapely.bounds(polys).T
    from_right = shapely.transform(polys[hi > PERIOD / 2], lambda xy: xy - [PERIOD, 0])
    from_left = shapely.transform(polys[lo < -PERIOD / 2], lambda xy: xy + [PERIOD, 0])
    polys = np.concatenate([polys, from_right, from_left])
    n = 8192
    tx = Affine(PERIOD / n, 0.0, -PERIOD / 2, 0.0, LENGTH / n, -LENGTH / 2)
    out = rasterize(polys, out_shape=(n, n), transform=tx, fill=0, default_value=255, dtype=np.uint8)
    tmp = path.with_suffix(".new.npy")
    np.save(tmp, out)
    tmp.replace(path)
    print(path.name, np.count_nonzero(out), flush=True)


def build(world):
    skip = set()
    geom, padding = zip(*network(world, skip))
    export(geom, padding, CACHE / "clearance.npy")
    use = np.ones(len(world.blocks), bool)
    use[list(skip)] = False
    export(world.blocks[use], 0.0, CACHE / "clearance-structures.npy")


if __name__ == "__main__":
    build(World())

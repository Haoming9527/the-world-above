"""Turn surveyed footprints into a compact, non-intersecting extrusion plan."""

import numpy as np
import shapely

from geography import LENGTH, PRODUCT, PROJECTED, UNWRAP
from project import read_layer
from terrain import home_distance, sample_mesh, sample_pixels
from vectors import LAYERS
from wrap import HW, MARGIN, convert_x, source_x

DTYPE = np.dtype(
    [("x", "<i2"), ("z", "<i2"), ("long", "u1"), ("short", "u1"), ("turn", "u1"), ("kind", "u1")]
)
assert DTYPE.itemsize == 8


def world(xy):
    e, n = xy.T[:2]
    x, z = UNWRAP * (e, n)
    return np.column_stack((x, z))


def world_stretched(xy):
    x, z = world(xy).T
    axis = np.linspace(-HW - MARGIN, HW + MARGIN, 16385)
    return np.column_stack((np.interp(x, source_x(axis), axis), z))


def ends(cx, cz, along, across, t):
    c = np.cos(t)[:, None]
    s = np.sin(t)[:, None]
    x = along[:, None] * np.array([-0.5, 0.5, 0.5, -0.5])
    y = across[:, None] * np.array([-0.5, -0.5, 0.5, 0.5])
    return cx[:, None] + x * c - y * s, cz[:, None] + x * s + y * c


def shapes(packed):
    x = packed["x"].astype(np.float32) * 0.5
    z = packed["z"].astype(np.float32) * 0.5
    theta = packed["turn"].astype(np.float32) * np.pi / 256.0
    left, right = ends(x, z, packed["long"].astype(np.float32), packed["short"].astype(np.float32), theta)
    return shapely.polygons(np.stack((left, right), axis=-1))


def resolve(candidates):
    boxes = shapes(candidates)
    tree = shapely.STRtree(boxes)
    a, b = tree.query(boxes, predicate="intersects")
    collisions = {}
    for i, j in zip(a, b):
        if i < j:
            collisions.setdefault(i, []).append(j)
    wanted = np.ones(len(boxes), dtype=bool)
    for i in sorted(collisions):
        if wanted[i]:
            wanted[collisions[i]] = False
    return candidates[wanted]


def make_homes():
    polygons, labels = read_layer(LAYERS[1])
    suitable = (shapely.area(polygons) > 29.0) & np.isin(
        labels,
        [
            "Gebaeude",
            "Hochhaus",
            "Hochkamin",
            "Kapelle",
            "Offenes Gebaeude",
            "Sakraler Turm",
            "Sakrales Gebaeude",
            "Treibhaus",
            "Turm",
        ],
    )
    polygons = polygons[suitable]
    labels = labels[suitable]
    # Apply the cartographic stretch before fitting a physical rectangle.
    geo = shapely.transform(polygons, world_stretched)
    usable = shapely.area(geo) > 24.0
    geo = geo[usable]
    labels = labels[usable]
    rect = shapely.oriented_envelope(geo)
    assert np.all(shapely.get_type_id(rect) == 3)
    xy = shapely.get_coordinates(rect).reshape(-1, 5, 2)[:, :4, :]
    u = xy[:, 1] - xy[:, 0]
    v = xy[:, 2] - xy[:, 1]
    a, b = np.linalg.norm(u, axis=1), np.linalg.norm(v, axis=1)
    major = np.where((a > b)[:, None], u, v)
    # Chamfered and irregular footprints receive less floor area than their bounds.
    ratio = np.sqrt(np.clip(shapely.area(geo) / (a * b), 0.36, 1.0))
    length = np.floor(np.maximum(a, b) * ratio * 0.975)
    depth = np.floor(np.minimum(a, b) * ratio * 0.975)
    t = np.arctan2(major[:, 1], major[:, 0]) % np.pi
    px, pz = xy.mean(axis=1).T
    sx = source_x(px)
    xx, valid = convert_x(sx, pz)
    xy[:, :, 0] += (xx - px)[:, None]
    valid &= np.all((np.abs(xy[:, :, 0]) < HW - 4) & (np.abs(xy[:, :, 1]) < LENGTH / 2 - 7), axis=1)
    valid &= (length >= 7) & (depth >= 5) & (length <= 248) & (depth <= 178)
    valid &= np.all(home_distance(xy[:, :, 0], xy[:, :, 1]) > 15, axis=1)
    # The widened canal, retained flood margin and inset park must stay clear.
    field = np.load(PROJECTED / "channel.npy", mmap_mode="r")
    sample_x = np.column_stack([xx, xy[:, :, 0]])
    sample_z = np.column_stack([pz, xy[:, :, 1]])

    def sample(arr):
        # cv.remap has a signed-short internal row limit. Sample in batches.
        return np.vstack(
            [
                sample_pixels(arr, sample_x[k : k + 24000], sample_z[k : k + 24000])
                for k in range(0, len(sample_x), 24000)
            ]
        )

    valid &= np.min(sample(field), axis=1) > 13.0
    valid &= np.max(sample(np.load(PROJECTED / "displaced.npy", mmap_mode="r")), axis=1) < 128
    relief = np.load(PROJECTED / "ground.npy", mmap_mode="r")
    heights = sample_mesh(relief, np.clip(sample_x, -HW, HW), np.clip(sample_z, -LENGTH / 2, LENGTH / 2))
    valid &= np.ptp(heights, axis=1) < np.minimum(8, 0.16 * length + 1.0)
    kind = np.zeros(len(geo), dtype="u1")
    kind[(labels == "Offenes Gebaeude") | (length * depth < 57)] = 3
    kind[(length > 37) | (depth > 27) | (labels == "Treibhaus")] = 2
    kind[np.isin(labels, ["Hochhaus", "Hochkamin", "Turm", "Sakraler Turm"])] = 1
    data = np.empty(np.sum(valid), dtype=DTYPE)
    data["x"] = np.rint(xx[valid] * 2)
    data["z"] = np.rint(pz[valid] * 2)
    data["long"] = length[valid]
    data["short"] = depth[valid]
    data["turn"] = np.rint(t[valid] * 256 / np.pi) % 256
    data["kind"] = kind[valid]
    # Reproducible coverage in early prefixes for low-end clients.
    weight = np.sqrt(length[valid] * depth[valid]) * np.random.default_rng(47396).uniform(
        0.45, 1.9, len(data)
    )
    weight[data["kind"] == 1] += 1.0e3
    data = resolve(data[np.argsort(-weight, kind="stable")])
    data.tofile(PRODUCT / "homes.bin")
    print(len(data), "footprints,", data.nbytes, "bytes by class", np.bincount(data["kind"]))
    print("Max width/depth", data["long"].max(), data["short"].max())
    return data


if __name__ == "__main__":
    make_homes()

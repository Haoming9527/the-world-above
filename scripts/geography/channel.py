"""Adapt the Aare to the constant-radius canal of the settlement.
Retain its meanders. Replace the former central crossing with a curved quay.
"""

import json
import math

import numpy as np
import shapely
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree
from shapely.affinity import affine_transform
from shapely.ops import substring

from geography import LENGTH, PRODUCT, PROJECTED, UNWRAP, VECTORS, WIDTH
from project import DX, DZ, N, read_layer, show
from vectors import LAYERS


def ease(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bezier(points, count=180):
    p0, p1, p2, p3 = np.array(points)
    t = np.linspace(0, 1, count)[:, None]
    return (1 - t) ** 3 * p0 + 3 * t * (1 - t) ** 2 * p1 + 3 * t * t * (1 - t) * p2 + t**3 * p3


def arc(x, z, r, start, stop):
    t = np.linspace(start, stop, 180)
    return np.column_stack([x + r * np.cos(t), z + r * np.sin(t)])


def main_channel():
    layer = LAYERS[-1]
    features, _ = read_layer(layer)
    with np.load(VECTORS / (layer + ".npz")) as aux:
        rivers = features[np.char.startswith(aux["NAME"], "Aare")]
    aare = shapely.line_merge(shapely.MultiLineString(list(rivers)))
    assert aare.geom_type == "LineString"
    a, b, c, d, e, f = UNWRAP[:6]
    line = affine_transform(shapely.force_2d(aare), [a, b, d, e, c, f])
    if line.coords[0][1] < line.coords[-1][1]:
        line = shapely.reverse(line)
    start = shapely.Point(396, 744)
    end = shapely.Point(-162, -1016)
    old_south = substring(line, 0, line.project(start))
    old_north = substring(line, line.project(end), line.length)
    curve = np.vstack(
        [
            old_south.coords,
            bezier([old_south.coords[-1], (418, 430), (298, 215), (298, -42)])[1:],
            arc(108, -42, 190, 0, -math.pi / 2)[1:],
            arc(-215, -385, 153, math.pi / 2, math.pi),
            bezier([(-368, -385), (-368, -622), (-178, -777), old_north.coords[0]])[1:],
            np.asarray(old_north.coords)[1:],
        ]
    )
    return shapely.LineString(curve)


def half_width(z):
    # A broad urban basin extends onto a cycle of freight reaches and narrower bends.
    gain = ease(800.0, 2300.0, np.abs(z))
    return 100.0 + gain * (
        4 * np.cos(z * 0.0013) + 11 * np.sin(z * 0.0026) + 5 * np.cos(z * 0.0075) - 5.0
    )


def channel_at_vertices(x, z, route):
    """Sub-metre local river-distance query for the detailed pavement seam."""
    i = np.arange(0, route.length, 0.5)
    xy = shapely.get_coordinates(shapely.line_interpolate_point(route, i))
    tree = cKDTree(xy)
    X, Z = np.broadcast_arrays(x, z)
    d = tree.query(np.stack([X, Z], axis=-1), workers=3)[0] - half_width(z)
    quay = (X >= -215) & (X <= 108) & (Z > -385) & (Z < -42)
    d[quay] = np.abs(Z[quay] + 232.0) - 100.0
    return d.astype(np.float32)


def channel_field(route):
    """High resolution signed distance. The entire channel lies in the valley."""
    cols = round(1950 / DX)
    line = np.ones((N, 2 * cols), dtype=bool)
    xy = shapely.get_coordinates(shapely.segmentize(route, 0.7))
    x = np.floor(xy[:, 0] / DX + cols).astype(int)
    z = np.floor(xy[:, 1] / DZ + N / 2).astype(int)
    keep = (z >= 0) & (z < N)
    line[z[keep], x[keep]] = False
    x = ((np.arange(cols * 2, dtype=np.float32) + 0.5) - cols) * DX
    z = ((np.arange(N, dtype=np.float32) + 0.5) - N / 2) * DZ
    dist = distance_transform_edt(line, sampling=(DZ, DX)).astype(np.float32)
    dist -= half_width(z[:, None])
    x_local = np.abs(x) < 870
    z_local = np.abs(z) < 900
    dist[np.ix_(z_local, x_local)] = channel_at_vertices(x[x_local][None, :], z[z_local][:, None], route)
    field = np.full((N, N), 600.0, np.float32)
    field[:, N // 2 - cols : N // 2 + cols] = np.minimum(600.0, dist)
    return field


def save_route(route):
    """For animation sample by arclength, preserving plan geometry in hairpins."""
    body = shapely.intersection(route, shapely.box(-WIDTH / 2, -LENGTH / 2, WIDTH / 2, LENGTH / 2))
    assert body.geom_type == "LineString"
    subdiv = int(np.ceil(body.length / 15))
    distance = np.linspace(0, body.length, subdiv + 1)
    xy = shapely.get_coordinates(shapely.line_interpolate_point(body, distance))
    coords = np.column_stack([xy, half_width(xy[:, 1])])
    PRODUCT.mkdir(parents=True, exist_ok=True)
    (PRODUCT / "river.json").write_text(
        json.dumps(coords.round(2).tolist(), separators=(",", ":")) + "\n"
    )
    print("Channel", round(body.length), "metres. From", coords[0], "to", coords[-1], flush=True)


if __name__ == "__main__":
    route = main_channel()
    save_route(route)
    field = channel_field(route)
    np.save(PROJECTED / "channel.npy", field)
    show("channel", np.clip(128 - field, 0, 255).astype(np.uint8))

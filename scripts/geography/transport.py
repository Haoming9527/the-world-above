"""Optional planning tables of alignments and bridge abutments.
Exports of the full road network stay local. These are references for placement
and grading, independent of the navigation layer in the browser.
"""

import itertools
import json

import cv2 as cv
import networkx as nx
import numpy as np
import shapely
from scipy.ndimage import gaussian_filter1d, maximum_filter1d

from channel import main_channel
from geography import HOME, LENGTH, PROJECTED, VECTORS, WIDTH
from objects import world, world_stretched
from project import DX, DZ, N, read_layer
from terrain import sample_mesh, sample_pixels
from vectors import LAYERS
from wrap import HW, grid_z

OUT = HOME / "transport"


def layer(i):
    name = LAYERS[i]
    g, c = read_layer(name)
    f = np.load(VECTORS / (name + ".npz"))["KUNSTBAUTE"]
    return g, c, f


def packed_json(path, items):
    path.write_text(json.dumps(items, separators=(",", ":")) + "\n")
    print(path.name, len(items), "entries", path.stat().st_size, "bytes", flush=True)


def width(label):
    if label[0].isdigit():
        return int(label.split("m")[0])
    return {
        "Autobahn": 11,
        "Autostrasse": 9,
        "Einfahrt": 5,
        "Ausfahrt": 5,
        "Zufahrt": 4,
        "Dienstzufahrt": 4,
        "Verbindung": 3,
    }.get(label, 0)


def bridge_plan():
    terrain = np.load(PROJECTED / "ground.npy", mmap_mode="r")
    field = np.load(PROJECTED / "channel.npy", mmap_mode="r")
    river = main_channel()
    result = []
    for index in (2, 3):
        paths, labels, flags = layer(index)
        paths = shapely.transform(paths, world)
        crossings = (flags == "Bruecke") & shapely.intersects(paths, river)
        for i in np.where(crossings)[0]:
            path = paths[i]
            center = path.intersection(river)
            point = np.asarray(center.coords[0])
            s = path.project(center)
            axis = np.asarray(path.interpolate(min(s + 40, path.length)).coords[0]) - np.asarray(
                path.interpolate(max(s - 40, 0)).coords[0]
            )
            axis /= np.linalg.norm(axis)
            duplicate = next(
                (
                    bridge
                    for bridge in result
                    if np.linalg.norm(np.array(bridge["center"]) - point) < 23.0
                ),
                None,
            )
            rail = index == 2
            deck = 5.8 if rail else width(labels[i]) + 1.8
            if duplicate:
                duplicate["width"] = round(duplicate["width"] + deck, 1)
                duplicate["mixed"] = True
                continue
            ends = []
            for sign in (-1.0, 1.0):
                distance = np.arange(0, 850, dtype=np.float32)
                x, z = (point + axis * sign * distance[:, None]).T
                shore = sample_pixels(field, x[None, :], z[None, :])[0]
                at = np.flatnonzero(shore >= 14.0)
                if not len(at):
                    break
                m = at[0]
                h = float(sample_mesh(terrain, np.array([x[m]]), np.array([z[m]]))[0])
                ends.append([round(float(x[m]), 1), round(float(z[m]), 1), round(h, 1)])
            if len(ends) == 2:
                result.append(
                    {"center": point.round(1).tolist(), "ends": ends, "width": deck, "rail": rail}
                )
    result.sort(key=lambda b: b["center"][1])
    packed_json(OUT / "bridges.json", result)


def public_works():
    """Survey segments in x,z. Exclude the redesigned city and shifted channel."""
    seam = np.load(PROJECTED / "seam.npy")
    z = grid_z()
    left = shapely.LineString(np.column_stack([seam[::4] - HW, z[::4]])).simplify(6)
    right = shapely.LineString(np.column_stack([seam[::4] + HW, z[::4]])).simplify(6)
    world_rect = shapely.Polygon(list(left.coords) + list(right.coords)[::-1])
    water = main_channel().simplify(3.0).buffer(115.0, quad_segs=6)
    exclusions = shapely.box(-365.0, -151.0, 365.0, 238.0).union(water)
    clip = world_rect.difference(exclusions)
    shapely.prepare(clip)
    roadbed = np.zeros((N, N), np.uint8)
    output = {"rails": [], "roads": [], "paths": []}
    for i in (2, 3):
        geo, classes, flags = layer(i)
        rail = i == 2
        actual = shapely.transform(geo, world)
        stretched = shapely.transform(shapely.segmentize(geo, 60.0), world_stretched)
        inside = shapely.contains(clip, stretched)
        hits = shapely.intersects(clip, stretched)
        for k in np.where(hits)[0]:
            w = 4.0 if rail else width(classes[k])
            if w == 0:
                continue
            flag = flags[k]
            bridge = flag in ("Bruecke", "Steg", "Bruecke mit Treppe", "Gedeckte Bruecke")
            tunnel = flag in ("Tunnel", "Unterfuehrung", "Unterfuehrung mit Treppe")
            if not tunnel:
                points = np.asarray(actual[k].coords)
                px = np.rint(points / np.array([DX, DZ]) + N / 2 - 0.5).astype(np.int32)
                cv.polylines(roadbed, [px], False, 255, max(1, round((w + 1.0) / 2)), cv.LINE_AA)
            if inside[k]:
                parts = [stretched[k]]
            else:
                parts = shapely.get_parts(stretched[k].intersection(clip))
            dest = "rails" if rail else "roads" if w >= 3 else "paths"
            for piece in parts:
                if piece.length < 6.0 or piece.geom_type != "LineString":
                    continue
                # Cut wrap crossings so no client draws a 16-km chord.
                for j in (-1, 0, 1):
                    w0, w1 = j * WIDTH - HW, j * WIDTH + HW
                    if j == 0 and piece.bounds[0] > w0 and piece.bounds[2] < w1:
                        lines = [piece]
                    elif piece.bounds[0] >= w1 or piece.bounds[2] <= w0:
                        continue
                    else:
                        lines = shapely.get_parts(
                            piece.intersection(shapely.box(w0, -LENGTH / 2, w1, LENGTH / 2))
                        )
                    for line in lines:
                        if line.length < 6.0:
                            continue
                        xz = np.array(line.simplify(1.7 if w < 4 else 2.4).coords)
                        xz[:, 0] -= j * WIDTH
                        output[dest].append([w, int(bridge) + 2 * int(tunnel), xz.round(1).tolist()])
    np.save(PROJECTED / "asphalt.npy", roadbed)
    for name, items in output.items():
        packed_json(OUT / (name + ".json"), items)


def rail_plan():
    """An existing, nearly axial alignment. Grade an optional elevated guideway."""
    g, _, _ = layer(2)
    paths = shapely.transform(g, world)
    net = nx.Graph()
    for i, path in enumerate(paths):
        a = tuple(np.round(path.coords[0], 1))
        b = tuple(np.round(path.coords[-1], 1))
        net.add_edge(a, b, k=i, weight=path.length)
    nodes = np.array(list(max(nx.connected_components(net), key=len)))
    starts = nodes[nodes[:, 1] < -LENGTH / 2]
    ends = nodes[nodes[:, 1] > LENGTH / 2]
    start = tuple(starts[np.argmin(np.abs(starts[:, 0]))])
    end = tuple(ends[np.argmin(np.abs(ends[:, 0]))])
    route = nx.shortest_path(net, start, end, weight="weight")
    coords = []
    for a, b in itertools.pairwise(route):
        part = np.array(paths[net[a][b]["k"]].coords)
        if np.linalg.norm(part[-1] - a) < 0.15:
            part = part[::-1]
        coords.extend(part)
    line = shapely.LineString(coords).intersection(shapely.box(-HW, -LENGTH / 2, HW, LENGTH / 2))
    if line.geom_type != "LineString":
        line = max(shapely.get_parts(line), key=lambda s: s.length)
    d = np.linspace(0.0, line.length, 1 + int(np.ceil(line.length / 4.0)))
    xy = shapely.get_coordinates(shapely.line_interpolate_point(line, d))
    xy[1:-1] = gaussian_filter1d(xy, sigma=2.5, axis=0, mode="nearest")[1:-1]
    terrain = np.load(PROJECTED / "ground.npy", mmap_mode="r")
    h = sample_mesh(terrain, xy[:, 0], xy[:, 1])
    deck = maximum_filter1d(h, 19) + 15.5
    limit = 0.033 * (d[1] - d[0])
    for a in (deck, deck[::-1]):
        for i in range(1, len(a)):
            a[i] = max(a[i], a[i - 1] - limit)
    deck = gaussian_filter1d(deck, 7.0)
    rows = np.column_stack([xy, deck])
    keep = np.r_[np.arange(0, len(rows) - 1, 5), len(rows) - 1]
    packed_json(OUT / "express.json", rows[keep].round(2).tolist())
    print(
        "Route",
        int(line.length),
        "m, min clearance",
        round((deck - h).min(), 2),
        "m, peak grade",
        round(np.max(np.abs(np.diff(deck) / np.diff(d))), 4),
        flush=True,
    )


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    bridge_plan()
    rail_plan()
    public_works()

"""Connect surveyed streets, farm tracks and selected converted rail beds."""

import itertools
import struct
from collections import Counter, deque
from functools import lru_cache

import networkx as nx
import numpy as np
import shapely

from world import ASSETS, CACHE, World, normal, read, save, survey_plan, unit

PATH, ROAD, GREENWAY, ACCESS = range(4)
SCALE = 3.0


def progress(*items):
    print(*items, flush=True)


def quantize(p):
    return np.rint(np.asarray(p) * SCALE).astype(np.int32)


def node(p):
    return tuple(map(int, quantize(p)))


def metre(p):
    return np.asarray(p) / SCALE


@lru_cache(maxsize=1)
def portals():
    """Reserve both cuttings of each ridge before accepting surface traffic."""
    line = read(ASSETS / "rim.json")
    p = np.asarray(line["points"])[:, :2]
    p[:, 0] = (p[:, 0] + 8042.47719319) % 16084.95438638 - 8042.47719319
    cuts = []
    for t in line["tunnels"]:
        a, b = t["inside"]
        cuts.extend(
            [shapely.LineString(p[t["start"] - 1 : a + 1]), shapely.LineString(p[b : t["end"] + 2])]
        )
    return shapely.MultiLineString(cuts)


def survey_edges():
    """Round to shipped precision before clearance tests and graph construction."""
    edges = []
    widths = []
    kinds = []
    for name in ("roads", "paths", "rails"):
        for width, flag, points in survey_plan(name):
            if flag == 2:
                continue
            kind = {"roads": ROAD, "paths": PATH, "rails": GREENWAY}[name]
            points = quantize(points)
            # Spare railway alignments have become shared walking / cycle routes.
            width = 3.4 if kind == GREENWAY else (max(1.4, width) if kind == PATH else 0.94 * width)
            edges.append(np.stack([points[:-1], points[1:]], axis=1))
            widths.extend([round(10.0 * width)] * (len(points) - 1))
            kinds.extend([kind] * (len(points) - 1))
    p = np.concatenate(edges)
    w = np.asarray(widths, dtype=np.int32)
    kind = np.asarray(kinds)
    ok = np.any(p[:, 0] != p[:, 1], axis=1)
    return p[ok], w[ok], kind[ok]


def terrain_check(world, points, widths, spacing=2.0):
    """Test the surface in both directions and across both outside shoulders."""
    start, end = points[:, 0], points[:, 1]
    length = np.linalg.norm(end - start, axis=1)
    count = np.maximum(1, np.ceil(length / spacing).astype(np.int32))
    repeat = count + 1
    first = np.r_[0, repeat.cumsum()[:-1]]
    idx = np.repeat(np.arange(len(start)), repeat)
    t = (np.arange(len(idx)) - first[idx]) / count[idx]
    xy = start[idx] + (end - start)[idx] * t[:, None]
    off = normal(unit(end - start)) * (widths * 0.05)[:, None]
    base = world.height(xy)
    left = world.height(xy + off[idx])
    right = world.height(xy - off[idx])
    grade = np.abs(np.diff(base, append=0.0))
    grade[first + count] = 0.0
    # Arc measurements contract on hills. Paved routes depend on true run.
    ds, dz = ((end - start) / count[:, None]).T
    step = np.hypot(ds[idx] * (1 - base / 2560.0), dz[idx])
    peak = np.maximum.reduceat(grade / step, first)
    wet = np.minimum.reduceat(np.minimum(base, np.minimum(left, right)), first)
    return wet, peak


def make_base(world):
    p, w, k = survey_edges()
    points = metre(p)
    lines = shapely.linestrings(points)
    a, b = world.tree.query(lines, predicate="dwithin", distance=6.0)
    closest = np.full(len(p), 100.0)
    np.minimum.at(closest, a, shapely.distance(lines[a], world.blocks[b]))
    w = np.minimum(w, np.floor((closest - 0.39) * 20).astype(int))
    # Retain a narrow through path at pinch points while keeping façades dry.
    k[(w < 25) & (k == ROAD)] = PATH
    ok = (w >= 11) & (shapely.distance(lines, portals()) >= w * 0.05 + 8.0)
    # Former freight yards often have several coincident tracings.
    rail = np.flatnonzero((k == GREENWAY) & ok)
    others = np.flatnonzero((k != GREENWAY) & ok)
    tree = shapely.STRtree(lines[others])
    near = shapely.points(points[rail].mean(axis=1))
    ai, _bi = tree.query(near, predicate="dwithin", distance=5.0)
    ok[rail[ai]] = False
    train = shapely.STRtree(lines[rail])
    a, b = train.query(near, predicate="dwithin", distance=3.65)
    ok[rail[a[a > b]]] = False
    p, w, k = p[ok], w[ok], k[ok]
    chunks = [
        terrain_check(world, metre(p[i : i + 5500]), w[i : i + 5500], 0.65)
        for i in range(0, len(p), 5500)
    ]
    wet, grade = (np.concatenate(v) for v in zip(*chunks))
    steep = (grade > 0.169) & ((k == ROAD) | (k == GREENWAY))
    k[steep] = PATH
    w[steep] = np.minimum(w[steep], 24)
    keep = (wet >= -0.29) & (grade <= 0.36)
    g = nx.Graph()
    for edge, width, kind in zip(p[keep].tolist(), w[keep].tolist(), k[keep].tolist()):
        a, b = map(tuple, edge)
        if g.get_edge_data(a, b, default={"w": 0})["w"] < width:
            g.add_edge(a, b, w=width, k=kind)
    progress("Base", len(g), "points", g.size(), "edges", "converted", np.sum(steep))
    return g


def reports(g):
    return sorted(map(len, nx.connected_components(g)), reverse=True)[:8]


def stitch(world, g):
    """Restore short connectors lost where tiny survey lines were omitted."""
    edges = list(g.edges())
    lines = shapely.linestrings(metre(edges))
    leaves = [p for p, d in g.degree() if d == 1]
    tips = shapely.points(metre(leaves))
    tree = shapely.STRtree(lines)
    a, b = tree.query(tips, predicate="dwithin", distance=8.0)
    loc = shapely.line_locate_point(lines[b], tips[a])
    near = quantize(shapely.get_coordinates(shapely.line_interpolate_point(lines[b], loc)))
    dist = np.linalg.norm(near - np.array(leaves)[a], axis=1) / SCALE
    count = 0
    for idx in np.argsort(dist):
        i, j = a[idx], b[idx]
        s, t = leaves[i], tuple(map(int, near[idx]))
        u, v = edges[j]
        if s in (u, v) or g.degree(s) != 1 or t == s or not g.has_edge(u, v):
            continue
        prev = next(iter(g[s]))
        if prev in (u, v) or t == prev:
            continue
        # Do not connect two parallel alignments where they merely graze.
        dp = np.subtract(s, prev)
        dq = np.subtract(t, s)
        if np.dot(dp, dq) < -0.10 * np.linalg.norm(dp) * np.linalg.norm(dq):
            continue
        w = min(31, g[s][prev]["w"], g[u][v]["w"])
        segment = shapely.LineString(metre([s, t]))
        if len(world.query(segment, w * 0.05 + 0.35)) or segment.distance(portals()) < w * 0.05 + 8.0:
            continue
        wet, grade = terrain_check(world, metre([[s, t]]), np.array([w]))
        if wet[0] < -0.21 or grade[0] > 0.24:
            continue
        tags = g[u][v]
        if t not in (u, v):
            g.remove_edge(u, v)
            g.add_edge(u, t, **tags)
            g.add_edge(t, v, **tags)
        g.add_edge(s, t, w=w, k=ACCESS)
        count += 1
    progress("Short links", count, "components", reports(g))


def focus(g):
    # The canal divides the two halves. Keep the two largest inland networks.
    parts = sorted(nx.connected_components(g), key=len, reverse=True)
    keep = parts[0] | parts[1]
    g.remove_nodes_from(set(g) - keep)


def prune(g, locked=()):
    """Keep paths between two junctions or an explicitly authored destination."""
    pending = deque(p for p, d in g.degree() if d <= 1)
    while pending:
        p = pending.pop()
        if p in locked or p not in g or g.degree(p) > 1:
            continue
        pending.extend(g[p])
        g.remove_node(p)


def sockets():
    # Hand-authored streets end at the following three public walkways.
    items = [
        ("west", [-224.0, -48.0], [-252.0, -48.0], 40),
        ("south", [4.0, 152.0], [4.0, 180.0], 40),
        ("north", [82.6666667, -350.0], [82.6666667, -365.0], 40),
    ]
    for bridge in read(ASSETS / "bridges.json"):
        name = bridge["id"]
        if name == "east":
            items.append(("east-ramp", bridge["ramp"][-1][:2], None, 30))
            continue
        for j in (0, -1):
            p = bridge["points"][j][:2]
            items.append((name + ("A" if j == 0 else "B"), p, None, 30))
    for line in ["express", "rim"]:
        file = ASSETS / (line + ".json")
        if not file.exists():
            continue
        for st in read(file)["stations"]:
            if st["id"] in ("east", "tamarind"):
                continue
            p = np.asarray(st["point"][:2]) - 16.07 * normal(np.asarray(st["tangent"]))
            p[0] = (p[0] + 8042.47719319) % 16084.95438638 - 8042.47719319
            items.append((line + "-" + st["id"], p, None, 30))
    return items


def gate_curve(name, a, b):
    """Quarter streets meet the authored grid on true cardinal tangents."""
    tangents = {
        "north": ([0.0, -1.0], [-0.69, -0.724], 12.0),
        "south": ([0.0, 1.0], [0.086, 0.996], 34.0),
        "west": ([-1.0, 0.0], [-0.987, -0.156], 76.0),
    }
    if name not in tangents:
        return [a, b]
    fwd, exit_axis, length = tangents[name]
    start, end = metre(a), metre(b)
    pa = start + np.asarray(fwd) * length
    pb = end - np.asarray(exit_axis) * length
    n = int(np.ceil(np.linalg.norm(end - start) / 4.5))
    t = np.linspace(0.0, 1.0, n + 1)[:, None]
    xy = (
        start * (1.0 - t) ** 3
        + pa * 3.0 * (1.0 - t) ** 2 * t
        + pb * 3.0 * (1.0 - t) * t * t
        + end * t**3
    )
    return [node(p) for p in xy]


def east_switchback(first, g):
    # The entrance court is inside a sharp road cutting. Turn up the side of
    # the old ramp, cross the crest on foot and rejoin the upland farm path.
    path = [first] + [
        node(p)
        for p in (
            (492, -44),
            (496, -47),
            (499, -50),
            (500, -54),
            (501, -57),
            (503, -60),
            (508, -62),
            (514, -61),
            (520, -61),
            (523, -65),
            (521, -76),
            (519, -86),
            (518, -94),
            (520, -99),
            (524, -101),
            (529, -100),
            (533, -97),
            (535, -92),
            (536, -84),
            (536, -72),
            (536, -63),
        )
    ]
    assert path[-1] in g
    for a, b in itertools.pairwise(path):
        g.add_edge(a, b, w=30, k=ACCESS)


def attach(world, g):
    edges = list(g.edges())
    lines = shapely.linestrings(metre(edges))
    tree = shapely.STRtree(lines)
    locked = {}
    for name, p, lead, width in sockets():
        first = node(p)
        if name == "east-ramp":
            east_switchback(first, g)
            locked[first] = name
            continue
        a = node(p if lead is None else lead)
        point = shapely.Point(metre(a))
        candidate = tree.query(point, predicate="dwithin", distance=370.0)
        endpoints = shapely.get_coordinates(
            shapely.line_interpolate_point(
                lines[candidate], shapely.line_locate_point(lines[candidate], point)
            )
        )
        best = None
        for k in np.argsort(np.linalg.norm(metre(a) - endpoints, axis=1)):
            j = candidate[k]
            u, v = edges[j]
            if not g.has_edge(u, v):
                continue
            b = node(endpoints[k])
            if a == b:
                best = (0.0, u, v, b, width)
                break
            if lead is not None and np.dot(np.subtract(a, first), np.subtract(b, a)) < 0:
                continue
            line = shapely.LineString(metre([a, b]))
            if best and line.length > best[0]:
                break
            dist = min(
                line.distance(portals()) - 7.64,
                shapely.distance(line, world.blocks[world.tree.nearest(line)]),
            )
            fit = min(width, int((dist - 0.36) * 20))
            if fit < min(18, width):
                continue
            wet, grade = terrain_check(world, metre([[a, b]]), np.array([fit]), 1.0)
            if wet[0] < -0.29 or grade[0] > 0.31:
                continue
            score = line.length + max(0.0, float(grade[0]) - 0.09) * 100.0 + (width - fit) * 2.0
            if best is None or score < best[0]:
                best = score, u, v, b, fit
        if best is None:
            progress("No direct connector", name, p)
            continue
        score, u, v, b, w = best
        tags = g[u][v]
        if b not in (u, v):
            g.remove_edge(u, v)
            g.add_edge(u, b, **tags)
            g.add_edge(b, v, **tags)
        if first != a:
            g.add_edge(first, a, w=width, k=ACCESS)
        if a != b:
            path = gate_curve(name, a, b)
            for u, v in itertools.pairwise(path):
                g.add_edge(u, v, w=w, k=ACCESS)
        locked[first] = name
        progress(name, metre(first).round(2), "=>", metre(b).round(2), "width", w / 10)
    prune(g, locked)
    return locked


def paths(g):
    """Merge chains of the same section. Preserve branches and width changes."""
    seen = set()

    def split(p):
        return g.degree(p) != 2 or len({(tag["k"], tag["w"]) for tag in g[p].values()}) != 1

    branches = {p for p in g if split(p)}
    for start in sorted(branches) + list(g):
        for end, tags in g[start].items():
            if (start, end) in seen:
                continue
            p, q = start, end
            chain = [start]
            while (p, q) not in seen:
                chain.append(q)
                seen.add((p, q))
                seen.add((q, p))
                if q in branches:
                    break
                p, q = q, next(r for r in g[q] if r != p)
            yield tags["w"], tags["k"], chain


def write(world, g, locked):
    chains = list(paths(g))
    # Broad roads lead the file to allow progressive drawing.
    chains.sort(key=lambda t: (t[1] != ROAD, -t[0], t[2][0]))
    points = np.vstack([p for _, _, p in chains])
    levels = np.rint(world.height(metre(points)) * 10)
    packed = np.column_stack([points, levels])
    assert packed.max() <= 32767 and packed.min() >= -32768
    data = np.asarray(packed, dtype="<i2")
    length = np.linalg.norm(np.diff(data[:, :2].astype(float), axis=0), axis=1)
    rows = 0
    size = Counter()
    with (ASSETS / "streets.bin").open("wb") as f:
        for width, kind, path in chains:
            count = len(path)
            f.write(struct.pack("<HBB", count, width, kind))
            f.write(data[rows : rows + count].tobytes())
            size[kind] += float(length[rows : rows + count - 1].sum() / SCALE)
            rows += count
    progress(
        "Network",
        len(g),
        g.size(),
        len(chains),
        len(points),
        "bytes",
        (ASSETS / "streets.bin").stat().st_size,
        "metres",
        size,
    )
    progress("Components", reports(g), "tips", sum(d == 1 for p, d in g.degree()))
    save(CACHE / "gates.json", {name: metre(p).tolist() for p, name in locked.items()})


def build(world):
    g = make_base(world)
    stitch(world, g)
    focus(g)
    locked = attach(world, g)
    write(world, g, locked)


if __name__ == "__main__":
    build(World())

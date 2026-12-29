"""Audit new tree positions against published trajectories and plot codes."""

import json
import sys
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
import shapely as sh
from field import ROOT, C, L, locations
from passages import gaps
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from terrain import elevations, read


def minimum(values):
    return round(float(np.min(values)), 5)


def openings(stems, paths, widths, radius, destination, passage):
    # Connected plantings at the scale of the widest mature canopy.
    # Measure a two-metre high pedestrian envelope, even at the inner edge
    # of a curved farm terrace. Use a shared conservative trunk radius.
    s, z, h = stems
    xy = np.stack([s, z], axis=1)
    pairs = cKDTree(xy).query_pairs(16.0, output_type="ndarray")
    links = coo_matrix((np.ones(len(pairs)), pairs.T), shape=(len(xy), len(xy)))
    _, rows = connected_components(links, directed=False)
    count = np.bincount(rows)
    crops = np.flatnonzero(count > 1)
    left, right = pairs.T
    over = 2560.0 - np.maximum(h[left], h[right]) - 2.0
    width = np.hypot(2.0 * over * np.sin((s[left] - s[right]) / 5120.0), z[left] - z[right])
    gap = width - 2.0 * radius
    assert np.all(gap > 1.0)
    ranked = np.argsort(gap)
    closest = ranked[np.unique(rows[left[ranked]], return_index=True)[1]]
    assert np.array_equal(crops, rows[left[closest]])

    gapKeys = passage["groups"]
    assert np.array_equal(gapKeys, crops)
    assert np.all(passage["width"] >= 1.14)

    if destination:
        # Include every local road next to the nearest centreline. A wider
        # lane may have the nearer edge. A 16 m search margin is more than
        # double the widest surveyed road half-width.
        points = sh.points(xy)
        near = paths.nearest(points)
        d = sh.distance(points, paths.geometries[near])
        i, j = paths.query(points, predicate="dwithin", distance=d + 16.0)
        margin = (sh.distance(points[i], paths.geometries[j]) - widths[j]) * (1.0 - h[i] / 2560.0)
        ranked = np.argsort(margin)
        road = ranked[np.unique(rows[i[ranked]], return_index=True)[1]][crops]

        def point(x):
            return np.round(x, 4).tolist()

        ledger = []
        for index, (row, pair, hit) in enumerate(zip(crops, closest, road)):
            segment = j[hit]
            ledger.append(
                {
                    "count": int(count[row]),
                    "rootNear": point(xy[left[pair]]),
                    "rootFacing": point(xy[right[pair]]),
                    "minimumGap": round(float(gap[pair]), 5),
                    "roadDistance": round(float(margin[hit]), 5),
                    "roadLine": point(sh.get_coordinates(paths.geometries[segment])),
                    "passage": point(passage["trace"][index]),
                    "widthLowerBound": round(float(passage["width"][index]), 5),
                    "fullWidth": round(float(2 * widths[segment]), 2),
                }
            )
        destination.write_text(json.dumps(ledger))
    return {
        "groups": len(crops),
        "members": int(count[crops].sum()),
        "minGap": minimum(gap),
        "medianTightestGap": round(float(np.median(gap[closest])), 5),
        "minPassageWidth": minimum(passage["width"]),
        "closestPair": np.round(xy[[left[gap.argmin()], right[gap.argmin()]]], 5).tolist(),
    }


def check(base, target, output):
    # The full survey is tested independently by terrain.py. This differential
    # check treats every pre-existing root and its metadata as immutable.
    plan = read(target)
    assert np.array_equal(base[base != 0], plan[base != 0])
    added = plan != base
    assert np.all((plan[added] >> 4) == 7)
    key, s, z = locations()
    s = s[added]
    z = z[added]
    h = elevations(s, z)
    point = sh.points(np.stack((s, z), axis=1))
    arc = 1.0 - h / 2560.0
    metric = np.stack(
        ((2560.0 - h) * np.sin(s / 2560.0), (2560.0 - h) * np.cos(s / 2560.0), z), axis=1
    )
    separation = cKDTree(metric).query(metric, k=[2])[0][:, 0]
    assert np.all(separation > 1.14)

    sys.path.insert(0, str(ROOT / "scripts/estate"))
    from layout import (
        ASSET,
        CROWD,
        FORMAT,
        STEP,
        decode,
        public_items,
        reserve,
        streets,
    )

    marks, radii = public_items()
    garden = decode("trees", FORMAT)
    visible = sh.STRtree(sh.points(np.stack((garden["s"], garden["z"]), axis=1) / 3.0))
    walks = np.fromfile(ASSET / "steps.bin", dtype=STEP)
    runs = list(streets())
    paths = sh.STRtree(
        sh.linestrings(
            np.concatenate([np.stack((p[:-1, :2], p[1:, :2]), axis=1) for _, _, p in runs])
        )
    )
    limitsRoads = np.concatenate([np.full(len(p) - 1, w * 0.5) for _, w, p in runs])

    def nearest(tree, radii):
        i, j = tree.query(point, predicate="dwithin", distance=44.0)
        gap = (sh.distance(point[i], tree.geometries[j]) - radii[j]) * arc[i]
        return minimum(gap)

    fixed = reserve()
    clearance = {
        "estatePaths": nearest(
            sh.STRtree(sh.linestrings(walks["xy"] / 3.0)), walks["width"] * 0.05
        ),
        "publicRoads": nearest(paths, limitsRoads),
        "furnishings": nearest(marks, radii),
        "gardenCanopy": nearest(visible, CROWD[garden["tree"]] * garden["scale"] / 159.0),
        "transport": nearest(fixed, np.zeros(len(fixed.geometries))),
    }
    assert min(clearance.values()) > 1.14

    # Exact nearest-cell selection shared by trackWear and the crop shader.
    codes = np.asarray(Image.open(ROOT / "public/geography/land.webp"))[:, :, 3]
    sx = (s / C + 0.5) * 2048.0
    sy = (z / L + 0.5) * 2048.0
    ix = sx.astype(int)
    iy = sy.astype(int)
    assert np.all(codes[iy, ix] == 255)
    limits = np.full(len(s), np.inf)
    for dz in [-1, 0, 1]:
        for dx in [-1, 0, 1]:
            nearby = codes[iy + dz, ix + dx]
            crop = (nearby >= 128) & (nearby < 255) & (nearby != 191)
            offset = np.maximum(np.abs(ix + dx + 0.5 - sx) - 0.5, 0.0) * (C / 2048) * arc
            axial = np.maximum(np.abs(iy + dz + 0.5 - sy) - 0.5, 0.0) * (L / 2048)
            gap = np.hypot(offset, axial)
            limits[crop] = np.minimum(limits[crop], gap[crop])
    assert np.all(limits > 1.56)
    passage = gaps(base, key[added], plan[added], h)
    return {
        "changed": int(added.sum()),
        "minimumRootSpacing": minimum(separation),
        "openings": openings((s, z, h), paths, limitsRoads, 0.57, output, passage),
        "minimumAccessSpacing": clearance,
        "nearestPlotMetres": minimum(limits),
        "marginalTrunks": int(np.count_nonzero(limits < 0.57)),
    }


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True, type=Path)
    parser.add_argument("--target", type=Path, default=ROOT / "public/forest")
    parser.add_argument("--ledger", type=Path, help="Write per-hedge road and trunk clearances")
    args = parser.parse_args()
    print(json.dumps(check(read(args.base), args.target, args.ledger), indent=2))

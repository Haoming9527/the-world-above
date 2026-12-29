"""Plant field shoulders in the unoccupied cells of the surveyed forest.

Read measured orchard margins, flow channels and reserved walk/road edges
in the same native chart as the canopy plan. Source data ©swisstopo.
"""

import gzip
import json
import os
import sys
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
import shapely as sh
from field import (
    CELL_X,
    CELL_Z,
    ID,
    NX,
    NZ,
    RES,
    ROOT,
    C,
    L,
    curve,
    footprints,
    hash32,
    locations,
    morphology,
    noise,
    zoning,
)
from passages import clear
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree
from terrain import bilinear, elevations, read


def channels(aligned):
    # Alignment follows the imagery through the unrolled survey seam.
    os.environ["OWA_GEO"] = str(aligned.resolve().parent)
    sys.path.append(str(ROOT / "scripts/geography"))
    from project import raster, read_layer
    from wrap import close

    lines, kinds = read_layer("FLIESSGEWAESSER")
    creeks = raster(lines[np.isin(kinds, ["Fliessgewaesser", "Trockenrinne"])])
    return close(creeks) > 95, close


def guards():
    # All inputs are already quantised as in the runtime. Keep the established
    # footpaths, verges, surveyed courtyards and household gardens unchanged.
    sys.path.insert(0, str(ROOT / "scripts/estate"))
    from layout import (
        ASSET,
        CROWD,
        FORMAT,
        STEP,
        decode,
        points,
        public_items,
        read_plots,
        reserve,
    )

    post, radii = public_items()
    yield post, radii + 1.0
    garden = decode("trees", FORMAT)
    xy = np.stack([garden["s"], garden["z"]], axis=1) / 3.0
    yield sh.STRtree(points(xy)), CROWD[garden["tree"]] * garden["scale"] / 159.0 + 1.0
    steps = np.fromfile(ASSET / "steps.bin", dtype=STEP)
    yield sh.STRtree(sh.linestrings(steps["xy"] / 3.0)), steps["width"] * 0.05 + 1.0
    edge, pads, equip = read_plots(ASSET / "plots.bin")
    yield sh.STRtree(sh.linestrings(edge["xy"] / 3.0)), np.full(len(edge), 1.0)
    yield sh.STRtree(points(pads["xy"] / 3.0)), np.hypot(pads["width"], pads["depth"]) * 0.05 + 1.0
    yield sh.STRtree(points(equip["xy"] / 3.0)), np.full(len(equip), 2.6)
    fixed = reserve()
    yield fixed, np.zeros(len(fixed.geometries))


def eligibility(plan, aligned, network):
    def layer(name):
        return np.load(aligned / (name + ".npy"), mmap_mode="r")

    key, ss, zz = locations()
    codes = np.asarray(Image.open(ROOT / "public/geography/land.webp"))[:, :, 3]
    crops = (codes >= 128) & (codes < 255) & (codes != 191)
    field = ndimage.distance_transform_edt(~crops, sampling=(L / 2048, C / 2048))
    u = np.floor((ss / C + 0.5) * 2048).astype("int32")
    v = np.floor((zz / L + 0.5) * 2048).astype("int32")
    # Leave the fields and all machinery tracks open. A single row of
    # unused planting cells around the compact city belongs to its gardener.
    a = (plan == 0) & (codes[v, u] == 255) & (field[v, u] < 65.0)
    a &= (np.abs(ss) < C * 0.5 - 81) & (np.abs(zz) < L * 0.5 - 80)
    a &= np.maximum(np.abs(ss), np.abs(zz)) > 832
    k = key[a]
    s = ss[a]
    z = zz[a]
    field = field[v[a], u[a]]
    used = plan != 0
    existing = cKDTree(np.stack([ss[used], zz[used]], axis=1))
    del key, ss, zz, u, v, a
    x = np.floor(s / CELL_X + RES * 0.5).astype("int32")
    y = np.floor(z / CELL_Z + RES * 0.5).astype("int32")

    def sample(name):
        return layer(name)[y, x].astype(float)

    creek, close = channels(aligned)

    def distance(area):
        return morphology(area)[y, x]

    flow = distance(creek)
    trees = sample("canopy") / 255.0
    city = sample("density") / 255.0
    water = sample("channel")
    rock = sample("rock") / 255.0
    ground = layer("ground")
    h = bilinear(ground, (s / C + 0.5) * 2048, (z / L + 0.5) * 2048)
    arc = 1.0 - h / 2560.0
    dz, dx = np.gradient(ground, L / 2048, C / 2048)
    slope = np.hypot(
        bilinear(dx, (s / C + 0.5) * 2048, (z / L + 0.5) * 2048) / arc,
        bilinear(dz, (s / C + 0.5) * 2048, (z / L + 0.5) * 2048),
    )
    public = np.load(network / "clearance.npy", mmap_mode="r")
    walk = (
        distance((layer("asphalt") > 119) | (close(layer("asphalt")) > 119) | (public > 0)) * arc
    )
    lots = footprints() | np.load(network / "clearance-structures.npy", mmap_mode="r")
    walls = distance(lots) * arc
    sideClear = np.abs(z[:, None] - np.array([[-7920.0, -3824.0, 3390.0, 7760.0]])).min(axis=1)
    # Keep sparse woodlots off the transfer rings, steep rock, floodplain,
    # building pads and all access easements. Crown overlap is allowed
    # inside each copse. The planted ground remains walkable between trunks.
    clear = (walk > 5.38) & (walls > 21.0) & (water > 41.0) & (sideClear > 67.0)
    clear &= (slope < 0.292) & (h > -0.1) & (h < 163.0) & (city < 0.098) & (rock < 0.22)
    clear &= trees < 0.686
    roots = existing.query(np.stack([s, z], axis=1), distance_upper_bound=47.0)[0] * arc
    clear &= roots > 6.27
    # A root just outside the last coded cell can still obstruct a turn
    # made by the mower. Reserve a full trunk and a narrow strip of turf
    # between every new tree and the nearest row of standing crop.
    u = (s / C + 0.5) * 2048.0
    v = (z / L + 0.5) * 2048.0
    ix = u.astype(int)
    iz = v.astype(int)
    for dz in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if not dx and not dz:
                continue
            across = np.maximum(0.0, np.abs(u - ix - 0.5 - dx) - 0.5) * (C / 2048) * arc
            along = np.maximum(0.0, np.abs(v - iz - 0.5 - dz) - 0.5) * (L / 2048)
            clear &= ~crops[iz + dz, ix + dx] | (across**2 + along**2 > 1.57**2)
    for guard, radius in guards():
        ix = np.flatnonzero(clear)
        ps = sh.points(np.stack([s[ix], z[ix]], axis=1))
        i, j = guard.query(ps, predicate="dwithin", distance=radius.max() + 12.0)
        gap = sh.distance(ps[i], guard.geometries[j]) * arc[ix[i]] - radius[j]
        clear[ix[i[gap < 9.81]]] = False
    # Vary coppice, exposed trees and open pasture at settlement, field
    # and crown scales. Each noise field is periodic across the survey seam.
    count = int(clear.sum())
    px, py = (np.pad(v[clear], (0, (-count) % 512)).reshape(-1, 512) for v in (x, y))

    def tone(scale, seed):
        return noise(scale, seed, px, py).reshape(-1)[:count]

    valley = tone(503, 2967)
    compartment = tone(162, 82931)
    grove = tone(65, 91277)
    plants = tone(24, 803841)

    result = {
        "k": k,
        "s": s,
        "z": z,
        "h": h,
        "flow": flow,
        "field": field,
        "walk": walk,
        "walls": walls,
        "trees": trees,
        "roots": roots,
    }
    return dict(
        **{name: arr[clear] for name, arr in result.items()},
        valley=valley,
        compartment=compartment,
        grove=grove,
        plants=plants,
    )


def choose(m):
    k = m["k"]
    # A narrow shelterbelt follows a source watercourse or an old lane in the
    # fields. Retain gaps at the headlands, especially in the arable valley.
    photo = curve(0.055, 0.44, m["trees"])
    herd = 0.48 * m["valley"] + 0.88 * m["compartment"] + 0.56 * m["grove"]
    damp = curve(16, 4, m["flow"])
    shade = curve(18.0, 9.0, m["field"])
    edge = curve(18.0, 8.0, m["walk"])
    side = curve(41.0, 13.0, m["field"])
    dense = curve(1.0, 1.86, herd + 0.46 * m["plants"] + 0.64 * photo)
    # Widths reflect adjacent uses. Old stream channels carry continuous
    # belts, while the outermost furrow at productive plots stays open.
    stream = (
        0.866 * damp * curve(63.0, 28.0, m["field"]) * curve(-1.65, -0.33, herd + photo * 0.88)
    )
    tree = 0.54 * photo * (0.25 + 0.75 * side)
    road = (
        edge
        * (0.024 + 0.586 * curve(0.06, 0.83, herd + photo * 0.88))
        * curve(37.0, 20.0, m["field"])
    )
    meadow = shade * (0.037 + 0.494 * curve(0.31, 1.07, herd + photo * 0.88))
    copse = 0.74 * dense * curve(63.0, 24.0, m["field"])
    probability = np.maximum.reduce([stream, tree, road, meadow, copse])
    chance = np.clip(probability, 0.0, 0.998)
    count = (hash32(k + ID(779027)) >> 8) < chance * 16777216
    age = (hash32(k + ID(35743)) >> 12) / 1048576
    grade = np.clip(
        np.rint(7.0 + 3.0 * age + 1.84 * m["plants"] + 2.18 * damp + 1.97 * photo - 1.08 * edge),
        3,
        13,
    )
    return (
        count,
        (112 + grade).astype("uint8"),
        np.argmax([stream, tree, road, meadow, copse], axis=0),
    )


def finish(base, m, out):
    selected, codes, reason = choose(m)
    proposed = np.flatnonzero(selected)
    height = elevations(m["s"][selected], m["z"][selected])
    selected[proposed] = clear(base, m["k"][selected], codes[selected], height)
    keys = m["k"][selected]
    assert not base.ravel()[keys].any()
    result = base.copy()
    result.ravel()[keys] = codes[selected]
    # Rebuild TWA1 occupancy masks, retaining each existing age class.
    first = result.reshape(NZ // 4, 4, NX // 4, 4).transpose(0, 2, 1, 3).reshape(-1)
    data = (
        b"TWA1"
        + np.packbits(first != 0, bitorder="little").tobytes()
        + first[first != 0].tobytes()
    )
    payload = gzip.compress(data, compresslevel=9, mtime=0)
    assert gzip.decompress(payload) == data
    out.mkdir(exist_ok=True, parents=True)
    (out / "plots.bin").write_bytes(payload)
    stored = read(out)
    assert np.array_equal(stored, result)
    assert np.array_equal(stored[base != 0], base[base != 0])
    names = ["watercourse", "woodland edge", "farm lane", "headland", "copse"]
    reasons = np.bincount(reason[selected], minlength=len(names))
    minimum = lambda name: round(float(m[name][selected].min()), 4)
    print(
        json.dumps(
            {
                "source": int(np.count_nonzero(base)),
                "added": len(keys),
                "roots": int(np.count_nonzero(result)),
                "plotBytes": len(payload),
                "drivers": dict(zip(names, map(int, reasons))),
                "minimumWalkMetres": minimum("walk"),
                "minimumBuildingMetres": minimum("walls"),
                "minimumOldRootMetres": minimum("roots"),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--aligned", required=True, type=Path)
    parser.add_argument("--network", required=True, type=Path)
    parser.add_argument(
        "--base",
        type=Path,
        help="Clean field.py directory, before adding any field margins. Rebuild if omitted.",
    )
    parser.add_argument("--out", type=Path, default=ROOT / "public/forest")
    args = parser.parse_args()
    base = read(args.base) if args.base else zoning(args.aligned, args.network)
    if args.base and np.count_nonzero(base) != 1_047_487:
        parser.error("This survey needs the original unaugmented agricultural plan.")
    finish(base, eligibility(base, args.aligned, args.network), args.out)

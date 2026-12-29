"""Find a pedestrian gap in each new field planting.

A low shrub can block a sight line even where the trunk collision test
is clear. Reconstruct the crown envelopes from the planted chart at the
largest brush tier. No extra runtime controls or handoffs are required.
"""

import numpy as np
import shapely as sh
from field import ID, NX, NZ, C, L, hash32
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree


def locations(keys):
    code = hash32(keys + ID(104729))
    fx = 0.13 + 0.74 * (code & 1023) / 1023
    fz = 0.13 + 0.74 * ((code >> 10) & 1023) / 1023
    return np.stack(
        ((keys % NX + fx - 0.5 * NX) * (C / NX), (keys // NX + fz - 0.5 * NZ) * (L / NZ)), axis=1
    )


def obstacles(keys, codes):
    xy = locations(keys)
    centres = [xy]
    sizes = [np.full(len(keys), 0.57)]
    s, z = xy.T
    choice = (hash32(keys + ID(533113)) & 1023) / 1024
    group = (codes >> 4) & 7
    tall = (group == 1) & (choice < 0.19)
    tall |= (group == 2) & (choice < 0.65)
    tall |= (group == 3) & (choice >= 0.13) & (choice < 0.36)
    tall |= (group == 5) & (choice >= 0.62) & (choice < 0.69)
    tall |= (group == 6) & (choice < 0.83)
    tall |= (group == 7) & (choice >= 0.13) & (choice < 0.29)
    first = hash32(keys + ID(104729))
    seed = hash32(first + ID(54263))
    yaw = (first >> 20) / 4096
    angle = np.where(tall, 0.9 + yaw * 1.49, yaw * 2 * np.pi)
    opening = angle + ((seed >> 8) & 1023) / 1023 * 3.6
    wet = 0.5 + 0.5 * np.sin(s * 0.088 + z * 0.036) * np.sin(z * 0.103 - s * 0.034)
    patch = (seed & 255) / 255
    deep = codes > 127
    lush = np.where((group == 5) | (group == 7), 0.96, np.where(deep, 0.73, 0.52))
    cover = (patch <= lush + 0.34 * (wet - 0.5)) & (group != 4)
    # Mirror src/forest/nursery.js. Include candidates the slope and water
    # tests may later remove. All shorter quality tiers are subsets.
    for k in range(3):
        live = cover & (k < 1 + np.floor(wet * 3))
        word = hash32(seed[live] + ID(k * 3947))
        u = (word & 1023) / 1023
        r = ((word >> 10) & 1023) / 1023
        t = ((word >> 20) & 1023) / 1023
        theta = opening[live] + k * 0.88 + u * 1.55
        distance = 1.15 + np.where(deep[live], 4.68, 1.13) * r
        centre = xy[live] + np.stack([np.cos(theta), np.sin(theta)], axis=1) * distance[:, None]
        centres.append(centre)
        sizes.append(0.12 + 1.2 * (0.48 + 0.96 * t) * np.maximum(1.0, 0.73 + 0.49 * u))
    return np.vstack(centres), np.concatenate(sizes)


def bounds(keys, base):
    # A candidate is more than 81 m from the seam. These 5 by 5
    # neighbourhoods include all existing trees whose shrubs could reach
    # a crossing. Keep this window bounded even at the two cylinder ends.
    offsets = np.array([(dz * NX + dx) for dz in range(-2, 3) for dx in range(-2, 3)])
    local = np.unique((keys[:, None].astype("int64") + offsets[None, :]).ravel())
    local = local[(local >= 0) & (local < NX * NZ)]
    local = local[base.ravel()[local] > 0]
    return local.astype(ID)


def gaps(base, keys, codes, h):
    xy = locations(keys)
    count = len(keys)
    link = cKDTree(xy).query_pairs(16.0, output_type="ndarray")
    graph = coo_matrix((np.ones(len(link)), link.T), shape=(count, count))
    _, rows = connected_components(graph, directed=False)
    total = np.bincount(rows)
    labels = np.flatnonzero(total > 1)
    old = bounds(keys, base)
    points, radii = obstacles(np.r_[keys, old], np.r_[codes, base.ravel()[old]])
    tree = sh.STRtree(sh.points(points))
    a, b = link.T
    # Work in the metric tangent plane with a conservative 2 m allowance
    # above ground. Exclude a small vertical margin for the microrelief.
    scale = 1.0 - (np.maximum(h[a], h[b]) + 2.1) / 2560.0
    along = xy[b] - xy[a]
    along[:, 0] *= scale
    width = np.linalg.norm(along, axis=1)
    across = along[:, ::-1] * [1.0, -1.0] / width[:, None]
    across[:, 0] /= scale
    reach = across * 4.5
    passable = np.full(len(link), -100.0)
    trace = np.zeros((len(link), 2, 2))
    # A straight nine-metre crossing right through the hedge is sufficient.
    # Try the middle first. The same pedestrian may move off centre to
    # pass an asymmetric shrub or a close pair of trunks.
    for fraction in [0.5, 0.407, 0.593, 0.306, 0.694, 0.234, 0.766]:
        remaining = passable < 0.57
        indices = np.flatnonzero(remaining)
        if not len(indices):
            break
        centre = xy[a[remaining]] * (1.0 - fraction) + xy[b[remaining]] * fraction
        extensions = reach[remaining]
        test = np.stack([centre - extensions, centre + extensions], axis=1)
        segments = sh.linestrings(test)
        i, j = tree.query(segments, predicate="dwithin", distance=3.45)
        distances = sh.distance(segments[i], tree.geometries[j]) * scale[indices[i]] - radii[j]
        gap = np.full(len(indices), 0.87)
        np.minimum.at(gap, i, distances)
        improved = gap > passable[indices]
        trace[indices[improved]] = test[improved]
        passable[indices[improved]] = gap[improved]
    ranked = np.argsort(-passable)
    choice = ranked[np.unique(rows[a[ranked]], return_index=True)[1]]
    assert np.array_equal(labels, rows[a[choice]])
    records = {
        "edge": link[choice],
        "trace": trace[choice],
        "width": 2.0 * passable[choice],
        "count": total[labels],
        "groups": labels,
        "rows": rows,
    }
    return records


def clear(base, keys, codes, h):
    retain = np.ones(len(keys), bool)
    for attempt in range(16):
        ids = np.flatnonzero(retain)
        ledger = gaps(base, keys[ids], codes[ids], h[ids])
        blocked = ledger["width"] < 1.14
        if not np.any(blocked):
            print("Hedge gaps", len(blocked), "excluded sites", int(np.sum(~retain)), flush=True)
            return retain
        # Retain the entire understorey wherever at least one gap exists.
        # In crowded pairs, leave the stronger or older planting. Blocked
        # groups may split, so rebuild and re-test after each pass.
        pair = ids[ledger["edge"][blocked]]
        remove = pair[np.arange(len(pair)), np.argmin(codes[pair], axis=1)]
        retain[remove] = False
        print("Reserved crossing", attempt + 1, "crowded groups", len(remove), flush=True)
    raise AssertionError("Incomplete clearing pass")

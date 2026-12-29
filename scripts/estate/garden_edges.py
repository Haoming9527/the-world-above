"""Fit stepped garden walls to the space between houses and rights of way."""
import numpy as np
import shapely as sh

from layout import EDGE_DEPTH, EDGE, sizes, unit, directions, perpendicular, rounded
from gardens_access import paving_shapes, amenity_shapes


def nearest_crossing(tree, origin, pair, offsets, item=None, owners=None):
    line = sh.linestrings(pair)
    reach = np.full(len(origin), 72., dtype=float)
    i, j = tree.query(line, predicate='intersects')
    if owners is not None:
        check = j != owners[i]
        i, j = i[check], j[check]
    if item is not None:
        check = item[j] < 5
        i, j = i[check], j[check]
    if len(i):
        intersection = sh.intersection(line[i], tree.geometries[j])
        d = sh.distance(origin[i], intersection)
        if offsets is not None:
            d = d-offsets[j]
        np.minimum.at(reach, i, d)
    return reach


def plans(g, rng):
    w = g.w
    # Concentrate the high-detail settled gardens in the reach served by
    # Tamarind. The outlying intervals correspond to more scattered farms.
    use = g.active & (g.cluster > 286.) & (w.homes['w'] <= 85)
    ring = np.searchsorted([920., 1550., 2350., 3430., 5630.], g.cluster)
    use &= rng.random(len(use)) < np.array([.99, .881, .715, .472, .174, .086])[ring]
    site = np.flatnonzero(use)
    count = len(site)
    ids = np.repeat(site, 4)
    side = np.arange(len(ids)) % 4
    normal = perpendicular(directions(g.turn[ids]+side*np.pi*.5))
    along = np.column_stack([normal[:, 1], -normal[:, 0]])
    broad = w.homes['w'][ids].astype(float)
    slim = w.homes['d'][ids].astype(float)
    width = np.where(side % 2 == 0, broad, slim)
    depth = np.where(side % 2 == 0, slim, broad)
    center = w.centers[ids]
    origin = center+normal*(depth*.5+.05)[:, None]
    probe = np.stack([origin, origin+normal*23.], axis=1)
    points = sh.points(origin)
    street = nearest_crossing(g.segments, points, probe, g.half, g.kinds)
    house = nearest_crossing(w.tree, points, probe, None, owners=ids)
    front = (g.side[ids] & 3) == side
    rear = ((g.side[ids]+2) & 3) == side
    # One straight retaining line for each side. The depth follows the
    # nearest opposing house or street. Adjacent sides share the corner.
    target = np.where(rear, rng.uniform(7.12, 12.77, len(ids)),
                      rng.uniform(3.41, 7.27, len(ids)))
    target = np.where(front, rng.uniform(3.25, 5.86, len(ids)), target)
    clearance = np.minimum(street-.915, .5*house-.372)
    pad = np.minimum(target, clearance)
    corners = np.maximum(0., pad.reshape(-1, 4))
    left = np.roll(corners, 1, axis=1).ravel()
    right = np.roll(corners, -1, axis=1).ravel()
    base = center+normal*(depth*.5+pad)[:, None]
    a = base-along*(width*.5+left)[:, None]
    b = base+along*(width*.5+right)[:, None]
    ab = np.stack([a, b], axis=1)
    # A shared wall finish within the parcel. Rear gardens occasionally
    # exchange a masonry wall for a clipped hedge or a copper trellis.
    kind = np.repeat(rng.choice(np.arange(8), count,
                    p=[.218, .184, .139, .115, .118, .067, .082, .077]), 4)
    planted = rear & (rng.random(len(ids)) < .548)
    kind[planted] = rng.choice([2, 3, 7], np.sum(planted))
    kind[(w.homes['kind'][ids] == 2) & (kind == 2)] = 1
    rise = np.array([.696, .543, 1.224, .912, .877, .498, .727, 1.011])
    h = rise[kind]*np.repeat(rng.uniform(.823, 1.219, count), 4)
    palette = np.repeat(rng.integers(0, 8, count), 4)
    seed = np.repeat(rng.integers(0, 256, count), 4)
    valid = pad > np.maximum(1.1, 1.086+EDGE_DEPTH[kind]*.5)
    valid &= ~front | ((g.side[ids] & 4) == 4)
    valid &= rng.random(len(ids)) < np.where(front, .973, np.where(rear, .892, .852))
    table = np.zeros(len(ids), dtype=EDGE)
    table['kind'] = kind
    table['high'] = np.rint(h*100.)
    table['color'] = palette
    table['seed'] = seed
    return ids[valid], ab[valid], table[valid], front[valid]


def clipped(g, ids, ab, table, pads, civic):
    """Clip entire line segments, not just the midpoints. For a concave
    exclusion object the complete interval between the first and last
    contact is kept open. This also suppresses tiny slivers near gates."""
    raw = sh.linestrings(ab)
    length = sizes(ab[:, 1]-ab[:, 0])
    direction = unit(ab[:, 1]-ab[:, 0])
    radius = EDGE_DEPTH[table['kind']]*.5
    remove = [[] for _ in raw]
    screens = [(g.w.tree, None, .836), (g.keep, None, .457),
               (g.segments, g.half, .467), (g.post, g.post_radius, .478),
               (g.grove, .191*g.canopy, .637), (g.stands, None, .781),
               (sh.STRtree(paving_shapes(pads)), None, .527),
               (sh.STRtree(amenity_shapes(civic)), None, .601)]
    for tree, distance, clear in screens:
        outside = radius+clear+.247
        i, j = tree.query(raw, predicate='dwithin',
                          distance=outside+(0. if distance is None else distance.max()))
        amount = outside[i]+(0. if distance is None else distance[j])
        if distance is not None:
            gap = sh.distance(raw[i], tree.geometries[j])
            use = gap < amount
            i, j, amount = i[use], j[use], amount[use]
        for k in range(0, len(i), 20000):
            a, b, w = i[k:k+20000], j[k:k+20000], amount[k:k+20000]
            obstacles = sh.buffer(tree.geometries[b], w, quad_segs=8)
            intervals = sh.intersection(raw[a], obstacles)
            points, source = sh.get_coordinates(intervals, return_index=True)
            u = a[source]
            t = np.sum((points-ab[u, 0])*direction[u], axis=-1)
            lo, hi = np.full(len(a), np.inf), np.full(len(a), -np.inf)
            np.minimum.at(lo, source, t)
            np.maximum.at(hi, source, t)
            for index, start, end in zip(a, lo, hi):
                if start < end:
                    remove[index].append((start, end))
    survivors, begin, end = [], [], []
    for idx, blocks in enumerate(remove):
        end_prev = 0.
        for a, b in sorted(blocks)+[(length[idx], length[idx])]:
            avail = a-end_prev
            if avail >= 2.934:
                for n in range(int(np.ceil(avail/31.7))):
                    survivors.append(idx)
                    begin.append(end_prev+31.7*n)
                    end.append(min(a, end_prev+31.7*(n+1)))
            end_prev = max(end_prev, b)
    which = np.asarray(survivors, int)
    ticks = np.column_stack([begin, end])
    center = ab[which, 0, None, :]+direction[which, None, :]*ticks[:, :, None]
    return which, rounded(center)


def boundary(g, pads, civic):
    rng = np.random.default_rng(422919)
    ids, xy, table, front = plans(g, rng)
    print('Eligible parcel edges', len(table), 'leases', len(np.unique(ids)), flush=True)
    selected, ab = clipped(g, ids, xy, table, pads, civic)
    ids, table, front = ids[selected], table[selected], front[selected]
    length = sizes(ab[:, 1]-ab[:, 0])
    t = np.linspace(0., 1., 18)
    h = g.w.height(ab[:, :1]+t[None, :, None]*(ab[:, 1:]-ab[:, :1]))
    slope = np.abs(np.diff(h, axis=1)).max(axis=1)*17./np.maximum(.01, length)
    stable = (h.min(axis=1) > -.659) & (slope < .263) & (length > 2.692)
    table, ids, ab, length, front = (v[stable] for v in [table, ids, ab, length, front])
    print('Candidate spans', len(ab), flush=True)
    # Do not double an edge already occupied by the opposite property.
    # Leave a walkable seam when facing boundaries do not quite meet.
    lines = sh.linestrings(ab)
    half = EDGE_DEPTH[table['kind']]*.5
    i, j = sh.STRtree(lines).query(lines, predicate='dwithin', distance=2.027)
    both = (i < j) & (ids[i] != ids[j])
    i, j = i[both], j[both]
    d = sh.distance(lines[i], lines[j])
    close = d < half[i]+half[j]+.923
    adjacent = [[] for _ in lines]
    for a, b in zip(i[close], j[close]):
        adjacent[a].append(b)
        adjacent[b].append(a)
    rank = np.argsort(-length-rng.random(len(ids))*2.18-front*2.07)
    active = np.zeros(len(lines), bool)
    free = ~active.copy()
    for i in rank:
        if not free[i]:
            continue
        active[i] = True
        free[adjacent[i]] = False
    result = table[active]
    result['xy'] = np.rint(3.*ab[active])
    ward = np.searchsorted([820, 1250, 2150, 3610], g.cluster[ids[active]])
    print('Wall intervals', len(result), 'leases', len(np.unique(ids[active])),
          'rings', np.bincount(ward), 'height range', result['high'].min(), result['high'].max(),
          'total km', round(length[active].sum()/1000., 1), flush=True)
    return result


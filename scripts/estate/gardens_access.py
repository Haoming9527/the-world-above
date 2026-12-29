"""Make small links between adjacent streets, often at the back of a court.

This module accepts only developments derived from the deployed survey
and keeps a clear line to every existing gate. No building moves to fit.
"""
import numpy as np
import shapely as sh
from scipy.spatial import cKDTree

from layout import (STEP, PAD, CIVIC, CIVIL_DIMS, rounded, angle, sizes,
                    perpendicular, unit, bearing, directions, squares)


def stations(g, spacing, reach=2850., seed=17183, approaches=False):
    """Sample public linear features with a small per-segment phase."""
    rng = np.random.default_rng(seed)
    mid = g.routes.mean(axis=1)
    offsets = np.abs(g.routes[:, 1]-g.routes[:, 0])
    mask = np.hypot(*np.maximum(0., np.abs(mid)-offsets*.5).T) < reach
    if not approaches:
        mask &= g.kinds < 5
    idx = np.flatnonzero(mask)
    geo = g.routes[idx]
    u = geo[:, 1]-geo[:, 0]
    steps = np.maximum(np.ceil(sizes(u)/spacing).astype(int), 1)
    row = np.repeat(np.arange(len(idx)), steps)
    spans = np.arange(len(row))-np.repeat(steps.cumsum()-steps, steps)
    factors = (spans+rng.uniform(.19, .81, len(spans)))/steps[row]
    p = geo[row, 0]+u[row]*factors[:, None]
    return p, unit(u[row]), idx[row]


def planar_error(w, p, yaw, width, depth):
    """Exact bilinear height at corners, edge midpoints and the centre."""
    e = directions(yaw)
    X = e*width[:, None]*.5
    Z = perpendicular(e)*depth[:, None]*.5
    selector = np.array([[1, 1], [1, -1], [-1, 1], [-1, -1],
                         [1, 0], [-1, 0], [0, 1], [0, -1]])
    dx = X[:, None, :]*selector[:, 0, None]+Z[:, None, :]*selector[:, 1, None]
    h0 = w.height(p)
    target = w.height(p[:, None, :]+dx)
    rx = np.array([[.234, 0.], [-.234, 0.], [0., .234], [0., -.234]])
    h = w.height(p[:, None, :]+rx)
    gradients = (h[:, ::2]-h[:, 1::2])/.468
    predicted = h0[:, None]+np.einsum('ijk,ik->ij', dx, gradients)
    return gradients, np.max(abs(predicted-target), axis=1), h0


def self_conflicts(areas, margin):
    """Build a list of candidate pairs in advance, before the greedy pass."""
    tree = sh.STRtree(areas)
    i, j = tree.query(areas, predicate='dwithin', distance=margin)
    links = [[] for _ in areas]
    for a, b in zip(i, j):
        if a < b:
            links[a].append(b)
            links[b].append(a)
    return links


def independent(areas, rank, margin, regions, quotas):
    available = np.ones(len(areas), bool)
    result = []
    links = self_conflicts(areas, margin)
    buckets = np.zeros(len(quotas), int)
    for i in rank:
        if not available[i] or buckets[regions[i]] >= quotas[regions[i]]:
            continue
        result.append(i)
        buckets[regions[i]] += 1
        available[links[i]] = False
    print('Accepted', buckets, 'from', len(rank), flush=True)
    return np.asarray(result, int)


def routes(g):
    # Two closely spaced service streets can share one cross-passage. Each
    # axis is chosen from the local street bearings. Reject a link running
    # along an existing edge or through the middle of the same right-of-way.
    rng = np.random.default_rng(821456)
    p, u, item = stations(g, 8.2, 6050., 77417, approaches=True)
    p = rounded(p)
    dist, j = cKDTree(p).query(p, k=18, distance_upper_bound=52.)
    source, col = np.where((dist > 7.35) & (dist < 51.6))
    dst = j[source, col]
    first = item[source]
    last = item[dst]
    keep = (source < dst) & (first != last)
    source, dst = source[keep], dst[keep]
    first, last = first[keep], last[keep]
    x, z = p[source], p[dst]
    run = z-x
    a, b = u[source], u[dst]
    direction = unit(run)
    dx = abs(np.sum(direction*a, axis=1))
    dz = abs(np.sum(direction*b, axis=1))
    access = (g.kinds[first] > 4) | (g.kinds[last] > 4)
    length = sizes(run)
    good = (np.maximum(dx, dz) < .67) & (dx+dz < .85)
    good &= length > g.half[first]+g.half[last]+6.8
    good &= (~access | (length < 25.))
    mid = .5*(x+z)
    homes = cKDTree(g.w.centers[g.active]).query(mid, k=3, distance_upper_bound=74.)[0]
    good &= np.isfinite(homes[:, 2])
    # Near-parallel manufactured service lanes carry small electric carts.
    utility = (~access) & (dx+dz < .495) & (g.kinds[first] != 0) & (g.kinds[last] != 0)
    width_cm = np.where(utility, rng.choice([22, 24, 28, 31], len(x)),
                        rng.choice([10, 11, 12, 14, 16], len(x)))
    kind = np.where(utility | (rng.random(len(x)) < .279), 5, 6)
    k = np.flatnonzero(good)
    candidate = np.stack([x[k], z[k]], axis=1)
    line = sh.linestrings(candidate)
    width = width_cm[k]*.05
    viable = g.viable(line, width, front=1.11, road=None, tree=.821, crown=.077)
    # A natural crossing is acceptable. A third road parallel and close
    # enough to pinch an entrance is not. Keep turning room at both ends.
    i, j = g.segments.query(line, predicate='dwithin', distance=width+g.half.max()+1.)
    other = (first[k[i]] != j) & (last[k[i]] != j)
    i, j = i[other], j[other]
    if len(i):
        parallel = np.abs(np.sum(unit(g.routes[j, 1]-g.routes[j, 0])*direction[k[i]], axis=1))
        actual = sh.distance(line[i], g.segments.geometries[j])
        threshold = width[i]+g.half[j]+.812
        viable[i[(actual < threshold) & ((parallel > .583) | (actual > .06))]] = False
    k = k[viable]
    line = line[viable]
    length = length[k]
    # The gate is attached at both ends and cannot terminate in the river.
    t = np.linspace(0, 1, 37)
    h = g.w.height(x[k, None, :]+t[None, :, None]*run[k, None, :])
    slope = np.max(abs(np.diff(h, axis=1)), axis=1)*36./length
    good = (np.min(h, axis=1) > -.518) & (slope < np.where(utility[k], .102, .154))
    k, line, slope = k[good], line[good], slope[good]
    # Favour regular service streets, but leave a breathing interval between
    # any pair of passages. The orchard footpaths are intentionally sparser.
    rank = np.argsort(dx[k]+dz[k]+.472*rng.random(len(k))+2.*slope+.231*access[k])
    ward = np.searchsorted([845., 1350., 2410., 4100.], sizes(mid[k]))
    picks = independent(line, rank, 26., ward, [166, 251, 418, 512, 527])
    selected = k[picks]
    links = np.zeros(len(selected), dtype=STEP)
    links['kind'] = kind[selected]
    links['width'] = width_cm[selected]
    links['xy'][:, 0] = np.rint(3*x[selected])
    links['xy'][:, 1] = np.rint(3*z[selected])
    print('New alleys', len(links), 'stone', np.sum(links['kind'] == 5), flush=True)
    return links


def station_wards(p):
    return np.searchsorted([810., 1270., 2070., 3340.], sizes(p))


def paving(g):
    """Accessible pockets share a flush kerb with the lane that serves them."""
    rng = np.random.default_rng(332102)
    p, direction, item = stations(g, 7.4, 4300., 5157, approaches=False)
    use = sizes(p) > 320.
    p, direction, item = p[use], direction[use], item[use]
    direction *= rng.choice([-1., 1.], len(p))[:, None]
    yaw = angle(bearing(direction))
    a = yaw*np.pi/32768.
    direction = directions(a)
    street = perpendicular(direction)
    # Shade house, service alcove, planted court, allotment and shared patio.
    kind = rng.choice([0, 1, 2, 3, 4], len(p), p=[.209, .162, .237, .184, .208])
    size = np.array([[4.8, 3.7], [4.2, 2.6], [6.5, 3.6], [5.8, 3.1], [4.5, 2.8]])[kind]
    width = size[:, 0]
    depth = size[:, 1]
    center = rounded(p-street*(g.half[item]+depth*.5+.397)[:, None])
    shape = squares(center, a, width, depth)
    valid = g.viable(shape, 0., front=1.2, road=None, tree=1.15, crown=.436)
    # Keep the first post and downspout behind the kerb. Only the
    # mineral apron extends to the edge of the adjacent right-of-way.
    i, j = g.segments.query(shape, predicate='dwithin', distance=g.half.max()+.406)
    gap = sh.distance(shape[i], g.segments.geometries[j])-g.half[j]
    valid[i[(item[i] != j) & (gap < .475)]] = False
    gradient, err, h = planar_error(g.w, center, a, width, depth)
    valid &= (sizes(gradient) < np.where(kind == 3, .079, .044))
    valid &= (err < np.where(kind == 3, .097, .057)) & (h > -.226)
    nearest = sh.distance(shape, g.w.blocks[g.w.tree.nearest(shape)])
    valid &= nearest < 24.
    k = np.flatnonzero(valid)
    rank = np.argsort(err[k]+.076*rng.random(len(k))+.103*sizes(gradient[k]))
    ward = station_wards(center[k])
    idx = independent(shape[k], rank, 19.86, ward, [147, 204, 275, 278, 154])
    sel = k[idx]
    data = np.zeros(len(sel), dtype=PAD)
    data['xy'] = np.rint(center[sel]*3.)
    data['yaw'] = yaw[sel]
    data['kind'] = kind[sel]
    data['width'] = np.rint(width[sel]*10.)
    data['depth'] = np.rint(depth[sel]*10.)
    data['color'] = rng.integers(0, 8, size=len(sel))
    data['seed'] = rng.integers(0, 256, size=len(sel))
    print('Street pockets', np.bincount(data['kind']), flush=True)
    return data


def amenity_shapes(q, pad=0.):
    dims = CIVIL_DIMS[q['kind']]
    return squares(q['xy']/3., q['yaw']*np.pi/32768., dims[:, 0]+pad, dims[:, 1]+pad)


def paving_shapes(q, pad=0.):
    return squares(q['xy']/3., q['yaw']*np.pi/32768., q['width']*.1+pad, q['depth']*.1+pad)


def utilities(g, pads):
    """Small public services go at a block edge, close to a door or lane."""
    rng = np.random.default_rng(266837)
    # Program the easy-to-reach end of a paved court first.
    pid = np.flatnonzero((pads['kind'] == 2) | (pads['kind'] == 4) | (pads['kind'] == 1))
    shop = np.array([6, 8, 3, 5, 1])
    civil = rng.choice(shop, len(pid), p=[.352, .194, .093, .163, .198])
    civil = np.where(pads['kind'][pid] == 1, 1, civil)
    center = pads['xy'][pid]/3.
    side = pads['yaw'][pid]
    # Candidate sites aligned to a public or shared right of way.
    x, u, item = stations(g, 4.63, 3220., 9657, approaches=True)
    u *= rng.choice([-1., 1.], len(u))[:, None]
    yaw = angle(bearing(u))
    u = directions(yaw*np.pi/32768.)
    kind = rng.choice(np.arange(len(CIVIL_DIMS)), len(x),
                      p=[.212, .049, .067, .051, .106, .075, .182, .176, .082])
    half = CIVIL_DIMS[kind, 1]*.5
    p = rounded(x-perpendicular(u)*(g.half[item]+half+.462)[:, None])
    c = np.vstack([center, p])
    yaw = np.concatenate([side, yaw])
    kind = np.concatenate([civil, kind])
    n = len(c)
    dims = CIVIL_DIMS[kind]
    a = yaw*np.pi/32768.
    areas = squares(c, a, dims[:, 0], dims[:, 1])
    valid = g.viable(areas, .0, front=.582, road=.168, tree=.61, crown=.143)
    near = sh.distance(areas, g.w.blocks[g.w.tree.nearest(areas)])
    valid &= (near < 18.54) & (sizes(c) > 321.)
    pad = sh.STRtree(paving_shapes(pads))
    i, j = pad.query(areas, predicate='dwithin', distance=.51)
    valid[i[i >= len(center)]] = False
    gradients, err, h = planar_error(g.w, c, a, dims[:, 0], dims[:, 1])
    physical = gradients.copy()
    physical[:, 0] /= 1.-h/2560.
    valid &= (sizes(physical) <= .0398) & (h > -.51)
    valid &= err <= np.where(kind < 2, .0093, .0143)
    k = np.flatnonzero(valid)
    preference = rng.random(n)+.43*err+1.3*sizes(gradients)
    preference[:len(center)] -= 1.46
    preference += .72*(kind == 1)
    rank = np.argsort(preference[k])
    ward = station_wards(c[k])
    sel = k[independent(areas[k], rank, 7.36, ward, [723, 831, 1093, 762, 65])]
    q = np.zeros(len(sel), dtype=CIVIC)
    q['xy'] = np.rint(c[sel]*3.)
    q['yaw'] = yaw[sel]
    q['kind'] = kind[sel]
    q['seed'] = rng.integers(0, 256, len(q))
    for i, source in enumerate(sel):
        if source < len(center):
            pads['code'][pid[source]] = 1 + q['kind'][i]
    print('Civic places', len(q), np.bincount(q['kind']), flush=True)
    return q


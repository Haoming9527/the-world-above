"""Independent setbacks for the final compressed curtilage assets.

Use exact final endpoints. Project rigid equipment from tangent metres back
into the cylinder chart. Test whole outlines, including corners and the ends
of door access paths, against every consulted source.
"""
from argparse import ArgumentParser
from pathlib import Path
import json
import numpy as np
import shapely as sh

from gardens_access import planar_error
from layout import (ASSET, APPROACHES, STEP, Conditions, read_plots, EDGE_DEPTH, CIVIL_DIMS,
                    perpendicular, directions, sizes, unit, original_steps)


def joined(edges):
    """Butt joints share a corner keyed by seed and unmodified tip."""
    points = edges['xy']/3.
    dx = points[:, 1]-points[:, 0]
    u = unit(dx)
    depth = EDGE_DEPTH[edges['kind']]
    held = {}
    cuts = np.zeros((len(edges), 2))
    for i, pair in enumerate(edges['xy']):
        for a, end in enumerate(pair):
            key = tuple(end)
            if key in held:
                j, b = held[key]
                if (edges['color'][i] == edges['color'][j] and
                        edges['seed'][i] == edges['seed'][j] and
                        abs(u[i]@u[j]) <= .192):
                    cuts[j, b] = depth[i]*.5
                    cuts[i, a] = -depth[j]*.5
                    del held[key]
            else:
                held[key] = (i, a)
    points[:, 0] -= cuts[:, :1]*u
    points[:, 1] += cuts[:, 1:]*u
    extra = np.array([.046, .013, .119, .064, .017, .019, .011, .119])[edges['kind']]
    end = np.array([.039, .014, .119, .071, .014, .028, .013, .119])[edges['kind']]
    across = perpendicular(u)*(.5*depth+extra)[:, None]
    a, b = points[:, 0]-end[:, None]*u, points[:, 1]+end[:, None]*u
    return sh.polygons(np.stack([a+across, b+across, b-across, a-across], axis=1))


def rigid(w, p, yaw, dims, rise, sloped=False):
    """Include the maximum horizontal shift from tilting a rigid mast."""
    center = p['xy']/3.
    X, Z = directions(yaw), perpendicular(directions(yaw))
    h = w.height(center)
    corners = np.array([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]])
    span = dims.copy()
    if sloped:
        gradients, _, _ = planar_error(w, center, yaw, dims[:, 0], dims[:, 1])
        shift = sizes(gradients)*rise
        span += (2.072*shift)[:, None]
    local = corners[:, 0, None]*(X*span[:, :1])[:, None, :]+corners[:, 1, None]*(Z*span[:, 1:2])[:, None, :]
    local[:, :, 0] = 2560.*np.arctan2(local[:, :, 0], (2560.-h-rise)[:, None])
    return sh.polygons(center[:, None, :]+local)


def measure(tree, shapes, radius=0., other=None, reach=6.):
    other = .0 if other is None else np.asarray(other)
    i, j = tree.query(shapes, predicate='dwithin',
                      distance=np.asarray(radius)+reach+np.max(other))
    if len(i) == 0:
        return reach, -1, -1
    minimum = sh.distance(tree.geometries[j], shapes[i])
    minimum -= np.broadcast_to(radius, shapes.shape)[i]
    if np.ndim(other):
        minimum -= other[j]
    k = int(np.argmin(minimum))
    return float(min(reach, minimum[k])), int(i[k]), int(j[k])


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--plan', type=Path, default=ASSET)
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    edges, pads, civic = read_plots(args.plan/'plots.bin')
    rows = np.fromfile(args.plan/'steps.bin', dtype=STEP)
    assert np.array_equal(rows[:APPROACHES], original_steps())
    more = rows[APPROACHES:]
    g = Conditions()
    g.set_routes(more)
    points = pads['xy']/3.
    yaw = pads['yaw']*np.pi/32768.
    size = np.column_stack([pads['width'], pads['depth']])*.1
    high = np.choose(pads['kind'], [3.24, 3.08, .97, .85, .97])
    outline = rigid(g.w, pads, yaw, size, high)
    show = CIVIL_DIMS[civic['kind']]
    street = rigid(g.w, civic, civic['yaw']*np.pi/32768., show[:, :2], show[:, 2], True)
    walls = joined(edges)
    links = sh.linestrings(more['xy']/3.)
    half = more['width']*.05
    # Maximum valid setbacks in w/h are measured after structural footprint
    # projection. Only the supplementary lanes are themselves a right of way.
    report = {}
    for name, candidates, r in [('edges', walls, 0.), ('pads', outline, 0.),
                                ('streetItems', street, 0.), ('links', links, half)]:
        samples = {}
        tests = [
            ('buildings', g.w.tree, None, .36), ('transport', g.keep, None, .23),
            ('lampsAndVergeTrees', g.post, g.post_radius, .337),
            ('gardenStems', g.grove, None, .526), ('forest', g.stands, None, .523),
        ]
        if name != 'links':
            tests.append(('rightsOfWay', g.segments, g.half, .076))
        if name == 'edges':
            tests.extend([('courts', sh.STRtree(outline), None, .246),
                          ('equipment', sh.STRtree(street), None, .328)])
        for label, tree, extra, target in tests:
            gap, i, j = measure(tree, candidates, r, extra)
            samples[label] = round(gap, 6)
            if gap < target:
                print('Check', name, i, label, j, 'gap', gap, 'target', target, flush=True)
                samples[label+'Failure'] = [i, j, target]
        report[name] = samples
        print(name, len(candidates), samples, flush=True)
    terrain = g.w.height(points)
    access = measure(g.segments, outline, other=g.half)
    assert np.min(terrain) > -.5 and access[0] > 0.
    if args.report:
        args.report.write_text(json.dumps(report, indent=2))
    assert not any('Failure' in q for r in report.values() for q in r), report


if __name__ == '__main__':
    main()


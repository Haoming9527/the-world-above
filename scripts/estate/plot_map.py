"""Diagnostic plan in unrolled metres. Colours show occupancy, not lighting."""
from pathlib import Path
import argparse

import numpy as np
import shapely as sh
from PIL import Image, ImageDraw
from layout import Conditions, read_plots, STEP, APPROACHES, EDGE_DEPTH, CIVIL_DIMS, squares


def draw(g, output, center, width, height, scale, file=None):
    x0, z0 = center[0]-width*.5, center[1]-height*.5
    rect = sh.box(x0, z0, x0+width, z0+height)
    canvas = Image.new('RGB', (round(width*scale), round(height*scale)), '#d8dfbf')
    d = ImageDraw.Draw(canvas)

    def project(pt):
        return tuple(int(round(x)) for x in (np.asarray(pt)-[x0, z0])*scale)

    def circle(pt, r, shade):
        u, v = project(pt)
        v0 = max(1, round(r*scale))
        d.ellipse((u-v0, v-v0, u+v0, v+v0), fill=shade)

    def polygon(geo, shade):
        d.polygon([project(c) for c in sh.get_coordinates(geo)], fill=shade)

    def line(a, b, w, color):
        d.line((project(a), project(b)), fill=color, width=max(1, int(w*scale)))

    for i in g.segments.query(rect):
        p, q = g.routes[i]
        line(p, q, 2.*g.half[i], '#a49b87' if g.kinds[i] < 5 else '#bfa777')
    for i in g.stands.query(rect):
        circle(sh.get_coordinates(g.stands.geometries[i])[0], 2.32, '#9eae71')
    for i in g.grove.query(rect):
        circle(g.extra[i], g.canopy[i], '#7b955a')
    for i in g.post.query(rect):
        circle(sh.get_coordinates(g.post.geometries[i])[0], g.post_radius[i], '#624c41')
    for i in g.w.tree.query(rect):
        if not g.active[i]:
            continue
        polygon(g.w.blocks[i], '#765747')
        if scale > 3.31:
            d.text(project(g.w.centers[i]), str(i), fill='#efe3ce', anchor='mm', font_size=10)
    if file:
        extra = np.fromfile(Path(file)/'steps.bin', STEP)[APPROACHES:]
        for row in extra:
            line(row['xy'][0]/3., row['xy'][1]/3., row['width']*.1,
                 '#ab8063' if row['kind'] == 5 else '#d0aa77')
        if (Path(file)/'plots.bin').exists():
            edges, pads, furniture = read_plots(Path(file)/'plots.bin')
            for row in edges:
                color = '#456930' if row['kind'] in (2, 3, 7) else '#554838'
                line(row['xy'][0]/3., row['xy'][1]/3., EDGE_DEPTH[row['kind']], color)
            for items, dimensions, color in [(pads, (pads['width']/10., pads['depth']/10.), '#b79875'),
                                             (furniture, CIVIL_DIMS[furniture['kind'], :2].T, '#aa403b')]:
                areas = squares(items['xy']/3., items['yaw']*np.pi/32768., *dimensions)
                for k in np.flatnonzero(sh.intersects(areas, rect)):
                    polygon(areas[k], color)
    canvas.save(output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--site', type=Path)
    parser.add_argument('--center', type=float, nargs=2, default=(65., -494.))
    parser.add_argument('--size', type=float, nargs=2, default=(304., 275.))
    parser.add_argument('--scale', type=float, default=4.)
    args = parser.parse_args()
    draw(Conditions(), args.output, args.center, *args.size, args.scale, args.site)


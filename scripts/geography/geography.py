"""Physical survey parameters. All distances in metres, x right, z down, h up.
Derived geographic inputs ©swisstopo, see README for terms and exact versions.
"""

import math
import os
from pathlib import Path

from affine import Affine
from shapely.geometry import Polygon, box

HOME = Path(os.getenv("OWA_GEO", Path(__file__).resolve().parents[2] / ".cache" / "geography")).resolve()
CACHE = HOME / "source"
RASTERS = CACHE / "tiles"
VECTORS = CACHE / "features"
PROJECTED = HOME / "aligned"
PRODUCT = HOME / "output"
RADIUS = 2560.0
WIDTH = 2 * math.pi * RADIUS
LENGTH = 20480.0
EAST = 2606840.0
NORTH = 1227900.0
ANGLE = 21.0
A = math.radians(ANGLE)
# EPSG 2056 LV95 metres. The Swiss Aare valley runs along the cylinder axis.
WORLD = Affine(math.sin(A), -math.cos(A), EAST, -math.cos(A), -math.sin(A), NORTH)
UNWRAP = ~WORLD
WEST = -WIDTH / 2
NORTH_Z = -LENGTH / 2


def xz_grid(cols, rows):
    """Top-left pixel corner. Pixel centre is (i+.5, j+.5)."""
    return Affine(WIDTH / cols, 0.0, WEST, 0.0, LENGTH / rows, NORTH_Z)


def survey_area(margin=12.0):
    hw = WIDTH / 2 + margin
    hl = LENGTH / 2 + margin
    return Polygon([WORLD * (x, z) for x, z in [(-hw, -hl), (hw, -hl), (hw, hl), (-hw, hl)]])


def tile_grid(margin=12.0):
    area = survey_area(margin)
    e0, n0, e1, n1 = area.bounds
    for e in range(int(e0 // 1000), int(e1 // 1000) + 1):
        for n in range(int(n0 // 1000), int(n1 // 1000) + 1):
            tile = box(e * 1000, n * 1000, e * 1000 + 1000, n * 1000 + 1000)
            if area.intersects(tile):
                yield e, n

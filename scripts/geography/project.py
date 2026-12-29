"""Reproject Swiss raster and vector evidence into a single metric model.
©swisstopo. No map tiles are fetched from the client at runtime.
"""

import argparse
import itertools
import json
from pathlib import Path

import cv2 as cv
import numpy as np
import rasterio
import rasterio.features
import shapely
from affine import Affine

from geography import PROJECTED, RASTERS, VECTORS, WORLD, xz_grid
from retrieve import MANIFEST, SET
from vectors import LAYERS

N = 8192
DX = xz_grid(N, N).a
DZ = xz_grid(N, N).e
GRID = WORLD * xz_grid(N, N)
PREVIEW = PROJECTED / "overview"


def show(name, pixels):
    """Small plates for registration checks. Keep them outside the publish tree."""
    PREVIEW.mkdir(parents=True, exist_ok=True)
    overview = cv.resize(pixels, (1120, 1426), interpolation=cv.INTER_AREA)
    if pixels.ndim == 3:
        overview = cv.cvtColor(overview, cv.COLOR_RGB2BGR)
    cv.imwrite(str(PREVIEW / (name + ".png")), overview)


def write(name, arr):
    print(name, arr.shape, arr.dtype, np.nanmin(arr), np.nanmax(arr), flush=True)
    PROJECTED.mkdir(exist_ok=True, parents=True)
    np.save(PROJECTED / (name + ".npy"), arr)


def align(key):
    """Assemble the rectified LV95 mosaic, then rotate around the chosen site."""
    names = [RASTERS / Path(path).name for path, _ in json.loads(MANIFEST.read_text())[key]]
    pairs = [tuple(map(int, n.name.split("_")[2].split("-"))) for n in names]
    e0, n0 = np.min(pairs, axis=0)
    e1, n1 = np.max(pairs, axis=0) + 1
    to_src = Affine(2, 0, 1000 * e0, 0, -2, 1000 * n1)
    grid = ~to_src * GRID
    cols, rows = int(e1 - e0) * 500, int(n1 - n0) * 500
    is_rgb = key == SET[0]
    channels = (3,) if is_rgb else ()
    point_data = np.zeros((rows, cols) + channels, np.uint8 if is_rgb else np.float32)
    valid = np.zeros((rows, cols), np.uint8)
    for path, (e, n) in zip(names, pairs):
        j = int(n1 - n - 1) * 500
        i = int(e - e0) * 500
        with rasterio.open(path) as src:
            if src.shape != (500, 500) or not src.transform.almost_equals(
                to_src * Affine.translation(i, j)
            ):
                raise ValueError("Unexpected GIS orientation " + str(path))
            valid[j : j + 500, i : i + 500] = src.dataset_mask()
            point_data[j : j + 500, i : i + 500] = (
                src.read([1, 2, 3]).transpose(1, 2, 0) if is_rgb else src.read(1)
            )
    # A tiny prefilter attenuates the least stable frequencies before rotating.
    if is_rgb:
        cv.GaussianBlur(point_data, (3, 3), 0.38, point_data)
    result = np.empty((N, N) + channels, point_data.dtype)
    step = 512
    i = np.arange(N, dtype=np.float32)[None, :] + 0.5
    for row in range(0, N, step):
        j = np.arange(row, row + step, dtype=np.float32)[:, None] + 0.5
        x = i * grid.a + j * grid.b + (grid.c - 0.5)
        y = i * grid.d + j * grid.e + (grid.f - 0.5)
        if not np.all(cv.remap(valid, x, y, cv.INTER_NEAREST)):
            raise ValueError(f"No survey data near raster row {row}")
        cv.remap(point_data, x, y, cv.INTER_CUBIC, result[row : row + step])
    if is_rgb:
        write("ortho", result)
        show("ortho", result)
        crop = result[N // 2 - 512 : N // 2 + 512, N // 2 - 652 : N // 2 + 652]
        cv.imwrite(str(PREVIEW / "local.png"), cv.cvtColor(crop, cv.COLOR_RGB2BGR))
    else:
        if np.nanmin(result) < 200 or not np.all(np.isfinite(result)):
            raise ValueError("No-data terrain samples")
        write("dtm", result)
        show("dtm", np.clip((result - 420) * 0.26, 0, 255).astype(np.uint8))


def read_layer(layer):
    """Read vector subsets. Defer GDAL imports for raster-only regen."""
    p = VECTORS / (layer + ".npz")
    with np.load(p, allow_pickle=False) as data:
        shape, point, code = data["wkb"], data["offset"], data["code"]
        geo = shapely.from_wkb([bytes(shape[i:j]) for i, j in itertools.pairwise(point)])
    return geo, code


def raster(geo, value=255, oversample=1):
    dim = N * oversample
    source = ((g, value) for g in geo)
    mask = rasterio.features.rasterize(
        source, out_shape=(dim, dim), transform=WORLD * xz_grid(dim, dim), fill=0, dtype="uint8"
    )
    return cv.resize(mask, (N, N), interpolation=cv.INTER_AREA) if oversample > 1 else mask


def layers():
    land, code = read_layer(LAYERS[0])
    print("Land classes", np.unique(code, return_counts=True), flush=True)
    for name, categories in [
        ("wood", ("Wald", "Wald offen", "Gehoelzflaeche", "Gebueschwald")),
        ("wet", ("Fliessgewaesser", "Stehende Gewaesser")),
        ("rock", ("Fels", "Fels locker", "Lockergestein", "Lockergestein locker")),
    ]:
        ids = np.isin(code, categories)
        if not np.any(ids):
            raise ValueError("No polygons for " + name)
        mask = raster(land[ids])
        write(name, mask)
        show(name, mask)
    buildings, code = read_layer(LAYERS[1])
    roofs = raster(buildings, oversample=2)
    write("roofs", roofs)
    show("roofs", roofs)


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--only", choices=["rgb", "dtm", "vectors"])
    inp = args.parse_args().only
    cv.setNumThreads(3)
    if inp in (None, "rgb"):
        align(SET[0])
    if inp in (None, "dtm"):
        align(SET[1])
    if inp in (None, "vectors"):
        layers()

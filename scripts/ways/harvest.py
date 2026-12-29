"""Bring the measured plots to a common season. Ground survey ©swisstopo."""

import cv2 as cv
import numpy as np


def rise(a, b, x):
    t = np.clip((x - a) / (b - a), 0., 1.)
    return t * t * (3. - 2. * t)


def temper(rgb, visible):
    """Derive a crop response from pigment averaged over each clear interior.

    The orthophoto mosaic includes acquisitions at different stages of the
    season. The civil year here is one week before the late grain harvest.
    Retain the dark forage, bring the paler ripening grain toward straw and
    leave the warmer, redder fallow in newly turned earth.
    """
    r, g, b = rgb.T
    leaves = g - r
    grain = (1. - rise(7., 22., leaves)) * rise(-5., 3., leaves) * rise(87., 129., g)
    grain *= rise(11., 23., g - b) * (0.63 + .37 * visible)
    bare = (1. - rise(-5., 1., leaves)) * rise(9., 21., r - b)
    green = rise(14., 24., leaves)
    # Blue absorption in mature heads. Exposure follows
    # the surveyed brightness and carries locally wet and pale bands.
    shift = grain[:, None] * [48., 13., -14.] + bare[:, None] * [-10., -31., -37.]
    # Differentiate a recent cut from the deeper green of standing forage.
    cut = rise(89., 125., g)
    shift += green[:, None] * (cut[:, None] * [13., 13., 6.] - [9., 8., 7.])
    return shift.astype(np.float32), grain.astype(np.float32), bare.astype(np.float32)


def harvest(image, reserve, grid, stable, boxes, accept, visible):
    """Grow seed to within one metre of each boundary at full map scale.

    grid and stable share the 4k survey. One output texel is 1.96 × 2.50 m.
    Small local distance transforms keep the peak memory below a new map.
    """
    small = cv.resize(image, (4096, 4096), interpolation=cv.INTER_AREA)
    ids = grid[stable]
    count = np.bincount(ids, minlength=len(accept))
    mean = np.array([
        np.bincount(ids, weights=c, minlength=len(accept)) / np.maximum(count, 1)
        for c in small[stable].T
    ]).T.astype(np.float32)
    shift, grain, bare = temper(mean, visible)
    mature = bare > .5
    amber = grain > .5
    stats = {
        "plots": int(accept.sum()),
        "cereal": int(np.count_nonzero(accept & amber)),
        "fallow": int(np.count_nonzero(accept & mature)),
        "coreAreaHa": round(len(ids) * 5. * np.pi * 5120. / 4096. / 10000, 2),
    }
    edge_cells = turns = changed = 0
    out = image.copy()
    for j in np.flatnonzero(accept):
        x, y, w, h = (int(v) for v in boxes[j, :4])
        xs = slice(max(0, x - 5), min(4096, x + w + 5))
        ys = slice(max(0, y - 5), min(4096, y + h + 5))
        base = (grid[ys, xs] == j).astype(np.uint8)
        field = cv.resize(base, None, fx=2, fy=2, interpolation=cv.INTER_NEAREST)
        patch = np.s_[ys.start * 2:ys.stop * 2, xs.start * 2:xs.stop * 2]
        # Use a signed distance to soften the 4k classification cells and
        # keep a narrow headland along fences, ditches and other crops.
        a = cv.distanceTransform(field, cv.DIST_L2, cv.DIST_MASK_5)
        b = cv.distanceTransform(1 - field, cv.DIST_L2, cv.DIST_MASK_5)
        dy, dx = np.nonzero((field == 1) & (reserve[patch] == 0))
        if not len(dx):
            continue
        distance = cv.GaussianBlur(a - b, (11, 11), 1.93, sigmaY=1.51)[dy, dx] * 2.2
        edge = rise(0.65, 4.25, distance)
        src = image[patch][dy, dx].astype(np.float32)
        diff = src - mean[j]
        # Where a corner of a differently sown plot shares a map sample,
        # the original field division governs the width of the change.
        same = 1. - rise(17., 45., np.max(np.abs(diff), axis=1))
        mix = edge * same
        planted = src + mix[:, None] * (shift[j] + np.clip(.31 * diff, -8., 9.))
        # Earlier staking and a damp grass strip darken the outer few
        # metres. On larger fields a pair of tracks turns at the headland.
        rim = rise(.04, 2.5, distance) * (1. - rise(2.5, 6., distance))
        rut = 0.
        if visible[j] and np.max(a) > 11.:
            half = 12.
            rut = np.exp(-.5 * ((distance - half) / 1.65) ** 2) * (.09 + .045 * grain[j])
            turns += 1
        af = (1. - (.145 * rim + rut) * same)
        planted *= af[:, None]
        out[patch][dy, dx] = np.rint(np.clip(planted, 6., 228.)).astype(np.uint8)
        changed += int(np.sum(mix > .5))
        edge_cells += int(np.sum(rim * same > .5))
    stats.update({"treatedCells": changed, "margins": edge_cells, "headlands": turns})
    return out, stats


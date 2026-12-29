"""Classify cultivation and exposed rock on measured soil. Inputs ©swisstopo."""

import sys
from pathlib import Path
import cv2 as cv
import numpy as np


sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts/geography"))
from land import data
from wrap import close
from project import DX, DZ

D = 4096
dx, dz = DX * 2, DZ * 2


def small(a):
    return cv.resize(a, (D, D), interpolation=cv.INTER_AREA)


def mineral_codes(plots):
    """Carry rock and loose mineral deposits in the spare non-bearing code."""

    def fraction(name):
        layer = data(name)
        if name != "channel":
            layer = close(layer)
        return cv.resize(layer, (2048, 2048), interpolation=cv.INTER_AREA)

    # A third or more of an overview cell lies on mapped bedrock, scree or
    # gravel. Keep the riverside, leased ground and lane surfaces separate.
    exposed = (
        (plots == 255)
        & (fraction("rock") > 85)
        & (fraction("roofs") < 24)
        & (fraction("asphalt") < 64)
        & (fraction("wet") < 49)
        & (fraction("channel") > 22)
    )
    exposed[:, :3] = False
    exposed[:, -3:] = False
    codes = plots.copy()
    codes[exposed] = 191
    return codes


def grad(a):
    return (
        cv.Sobel(a, cv.CV_32F, 1, 0, scale=1.0 / (8 * dx)),
        cv.Sobel(a, cv.CV_32F, 0, 1, scale=1.0 / (8 * dz)),
    )


def fields(season=None):
    img = small(data("albedo"))
    channel = small(data("channel"))
    town = small(data("density"))
    woods = small(data("canopy"))
    # The arterial reserve includes footways and streets below canopy.
    lanes = small(close(data("asphalt")))
    wet = small(close(data("wet")))
    houses = small(close(data("roofs")))
    ground = cv.resize(data("ground"), (D, D), interpolation=cv.INTER_LINEAR).astype(np.float32)
    gx, gy = grad(cv.GaussianBlur(ground, (9, 9), 1.8))
    slope = np.hypot(gx, gy)
    openland = (
        (town < 33)
        & (woods < 49)
        & (lanes < 31)
        & (houses < 15)
        & (wet < 45)
        & (ground < 142)
        & (slope < 0.171)
        & (channel > 24)
    )
    x = (np.arange(D, dtype=np.float32) + 0.5 - D * 0.5) * dx
    z = (np.arange(D, dtype=np.float32) + 0.5 - D * 0.5) * dz
    openland[((x > -259) & (x < 209))[None, :] & ((z > -176) & (z < 198))[:, None]] = False
    # Obtain conservative interiors and separate adjacent crops where their
    # pigment changes across the short edge of a narrow field.
    a = cv.GaussianBlur(img[:, :, 0], (3, 3), 0.59)
    b = cv.GaussianBlur(img[:, :, 1], (3, 3), 0.59)
    r1, r2 = grad(a)
    g1, g2 = grad(b)
    flat = (r1 * r1 + r2 * r2 + g1 * g1 + g2 * g2) < 5.1
    inside = cv.morphologyEx(
        (openland & flat).astype(np.uint8),
        cv.MORPH_OPEN,
        cv.getStructuringElement(cv.MORPH_ELLIPSE, (5, 5)),
    )
    mask = cv.erode(inside, np.ones((3, 3), np.uint8))
    _, labels, boxes, centers = cv.connectedComponentsWithStats(mask, connectivity=4)
    count = boxes[:, 4]
    valid = (count > 81) & (count < 51000) & (count > boxes[:, 2] * boxes[:, 3] * 0.16)
    valid[0] = False
    ix, iy = np.nonzero(valid[labels].T)
    ids = labels[iy, ix]
    nmax = len(count)

    def total(values):
        return np.bincount(ids, weights=values, minlength=nmax)

    # In irregular plots, the observed unbroken crop rows supply the stronger
    # signal. A recognisable elongated shape supplies the secondary estimate.
    lum = cv.cvtColor(img, cv.COLOR_RGB2GRAY).astype(np.float32)
    smooth = cv.GaussianBlur(lum, (5, 5), 1.02)
    high = lum - smooth
    ixp, iyp = grad(lum)
    hix, hiy = grad(high)
    a = ixp[iy, ix]
    b = iyp[iy, ix]
    a += hix[iy, ix] * 0.6
    b += hiy[iy, ix] * 0.6
    mag = a * a + b * b
    w = 1.0 / (1.0 + mag * 0.85)
    xx = total((a * a - b * b) * w)
    yy = total((2.0 * a * b) * w)
    coherence = np.hypot(xx, yy) / np.maximum(0.001, total(mag * w))
    # The vector points ACROSS the crop rows.
    direction = 0.5 * np.arctan2(yy, xx)
    sx = (ix - centers[ids, 0]) * dx
    sz = (iy - centers[ids, 1]) * dz
    cx = total(sx * sx - sz * sz)
    cz = total(2 * sx * sz)
    elong = np.hypot(cx, cz) / np.maximum(1.0, total(sx * sx + sz * sz))
    shape = 0.5 * np.arctan2(cz, cx) + np.pi * 0.5
    visible = coherence > 0.26
    accept = valid & (visible | ((elong > 0.58) & (count >= 126)))
    across = np.where(visible, direction, shape)
    direction = (across / np.pi) % 1.0
    # The 63 discrete bearings span half a turn. The upper bit keeps
    # unpremultiplication accurate to one code in the browser. Codes
    # 192..254 identify strong measured rows. Code 255 is natural soil.
    encoded = np.rint(direction * 63) % 63
    codes = np.where(accept, 128 + encoded + np.where(visible, 64, 0), 255).astype(np.uint8)
    # Grow eroded interiors only into neighbouring clear land, stopping
    # at roads, woods, riparian margins, urban ground and leased homes.
    old = codes[labels]
    stable = old != 255
    dist, nearest = cv.distanceTransformWithLabels(
        (~stable).astype(np.uint8), cv.DIST_L2, cv.DIST_MASK_5, labelType=cv.DIST_LABEL_PIXEL
    )
    by = np.zeros(nearest.max() + 1, dtype=np.uint8)
    by[nearest[stable]] = old[stable]
    oriented = np.where(
        (dist < 3.6) & (channel > 20) & (woods < 75) & (town < 57) & (houses < 41) & (lanes < 89),
        by[nearest],
        255,
    ).astype(np.uint8)
    if season is not None:
        # Keep every lease separate for the season pass even when two
        # neighbouring growers have aligned their drills to the same row.
        owners = np.zeros(len(by), np.int32)
        owners[nearest[stable]] = labels[stable]
        full = owners[nearest]
        full[oriented == 255] = 0
        full[:, :6] = full[:, -6:] = 0
        season.update(grid=full, stable=stable, boxes=boxes, accept=accept, visible=visible)
    coarse = oriented[::2, ::2].copy()
    # Retain interior confidence in the 8 by 10 m overview texture.
    for xx, yy in [(1, 0), (0, 1), (1, 1)]:
        variant = oriented[yy::2, xx::2]
        use = (coarse == 255) & (variant != 255)
        coarse[use] = variant[use]
    coarse[:, :3] = 255
    coarse[:, -3:] = 255
    report = {
        "acceptedInteriors": int(accept.sum()),
        "visibleRowInteriors": int(np.sum(visible & accept)),
        "estimatedInteriors": int(np.sum(~visible & accept)),
        "cultivationFraction": round(float(np.mean(coarse != 255)), 6),
        "meanMeasuredCoherence": round(float(coherence[visible & accept].mean()), 5),
    }
    return coarse, report

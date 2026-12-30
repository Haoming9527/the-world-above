"""Fit the broad cloth and a pressed, rounded edge to the sewn duvet."""

import numpy as np
from cloth import noise, quads, ramp, unit
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree


def stations(axis, extra):
    d = axis[-1]
    return np.r_[0, extra, axis[1:-1], d - np.asarray(extra[::-1]), d]


def weight(upper, lower, idx, duvet):
    # The original solver uses contact balls large enough to span a sewing
    # grid cell. Resolve the last few mm of settling on both visible skins
    # together. Gravity increases the drop and bending couples neighbours.
    # Test points on the chords, too. A convex fold can touch the supporting
    # surface before any of the three corners reaches it.
    margin = 0.00095
    gravity = np.array([0.0, -1.0, 0.0])
    allowance = 0.010
    points = np.vstack([upper.reshape(-1, 3), lower.reshape(-1, 3)])
    faces = np.r_[quads(idx), quads(idx) + idx.size]
    gap = duvet.near(points)[0]
    faces = faces[gap[faces].min(axis=1) < 0.018]
    drop = np.full(idx.size, allowance)
    # At a returning fold it can be the upper side which is supported.
    # A pair on opposite sides of the fold can descend together. Limit
    # relative displacement as the gap tends to zero.
    i, j = cKDTree(points).query_pairs(0.032, output_type="ndarray").T
    slack = 0.16 * np.linalg.norm(points[i] - points[j], axis=1)
    i %= idx.size
    j %= idx.size

    def limit(moved, sample_ids):
        depth, normal = duvet.near(moved)
        rise = np.maximum(0, (margin - depth) / np.maximum(0.28, normal[:, 1]))
        np.maximum.at(correction, sample_ids % idx.size, rise[:, None])

    for step in range(8):
        if step < 6:
            drop = gaussian_filter(drop.reshape(idx.shape), 0.75, mode="nearest").ravel()
            drop += 0.13 * (allowance - drop)
        correction = np.zeros_like(drop)
        moved = points + np.tile(drop, 2)[:, None] * gravity
        limit(moved, np.arange(len(points))[:, None])
        if step >= 5:
            a, b, c = np.moveaxis(moved[faces], 1, 0)
            # Quadrature over each candidate face, including its open edges.
            parts = [3, 6, 4][step - 5]
            for s in range(parts):
                for t in range(parts + 1 - s):
                    if s == 0 and t in (0, parts):
                        continue
                    limit(a + (b - a) * (s / parts) + (c - a) * (t / parts), faces)
        drop -= correction
        for _ in range(2):
            np.minimum.at(drop, i, drop[j] + slack)
            np.minimum.at(drop, j, drop[i] + slack)
    drop = drop.reshape(idx.shape)
    fall = drop[:, :, None] * gravity
    return upper + fall, lower + fall


def press(g, p, n, limits, textile, duvet):
    # Keep the original cut and all solved stations. Insert a tight return,
    # the crown of the folded allowance and the throat at the stitch line.
    us, vs = g["u"][0], g["v"][:, 0]
    x = stations(us, [0.0019, 0.0057, 0.011, 0.0142])
    y = stations(vs, [0.0019, 0.0057, 0.011])

    def interpolate(a):
        return CubicSpline(vs, CubicSpline(us, a, axis=1)(x), axis=0)(y)

    u, v = np.meshgrid(x, y)
    uv = np.stack([u, v], axis=-1)
    edge = np.minimum.reduce([u, x[-1] - u, v, y[-1] - v])
    fraction = ramp((edge - 0.009) / 0.020)
    axis = unit(interpolate(n))
    center = interpolate(p)
    disp = textile.displacement(uv)[:, :, 0]
    # Gathers move both skins at the return. Farther in, creases compress the
    # loft instead. The unpressed field keeps the simulated thickness.
    center += (disp * (1 - fraction))[:, :, None] * axis
    profile = np.interp(
        edge * 1000, [0, 1.9, 5.7, 11, 14.2, 18, 26], [1.35, 3.59, 5.17, 4.63, 3.01, 4.85, 5.89]
    )
    # The two returns pick up ripples where the binding draws the long
    # edge inwards. Keep the seam compressed at the needle.
    pinch = noise(375, u.shape, (2.2, 1.05)).clip(-2, 2)
    puff = noise(377, u.shape, (2.25, 1.85)).clip(-2, 2)
    center += (0.00068 * pinch * (1 - fraction))[:, :, None] * axis
    profile *= 1.0 + 0.085 * puff
    radius = (1 - fraction) * profile / 1000 + fraction * (interpolate(g["r"]) * 0.64 + disp)
    idx = np.arange(u.size).reshape(u.shape)
    up = center + axis * np.minimum(radius, interpolate(limits[0]))[:, :, None]
    lo = center - axis * np.minimum(radius, interpolate(limits[1]))[:, :, None]
    up, lo = weight(up, lo, idx, duvet)
    return up, lo, idx, uv


def rollover(grid):
    # Give the turning cloth its own length of warp. Integrate the nominal
    # folded section into the first few rows, taking up the excess length
    # gradually on the underside. The dyed stripes follow U uninterrupted.
    front = grid.copy()
    back = grid.copy()
    depth = grid[-1, 0, 1]
    for face, v in [(front, [-1.5, 1.6, 5.7]), (back, [-4.2, -0.85, 3.85, 10.3])]:
        offsets = np.array(v)[:, None] * 0.001
        face[: len(v), :, 1] = offsets
        face[-len(v) :, :, 1] = depth - offsets[::-1]
    return np.r_[front.reshape(-1, 2), back.reshape(-1, 2)]

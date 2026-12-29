"""Horizon integration on the inward-facing surface.

The two optical tracks sample the radial geometry. Ambient sky visibility
is a shorter-range hemispherical integral of local terrain relief only.
"""

import math

import cv2 as cv
import numpy as np
from PIL import Image

from geography import LENGTH, PRODUCT, PROJECTED, RADIUS, WIDTH
from project import show

AZIMUTH = math.radians(9.426)
SIZE = 1024


def offset(img, i, j):
    # Seamless X, open axial ends. A sample beyond the end cap cannot introduce a hill.
    mat = np.array([[1.0, 0.0, i], [0.0, 1.0, j]], np.float32)
    result = cv.warpAffine(
        img,
        mat,
        (img.shape[1], img.shape[0]),
        flags=cv.INTER_LINEAR | cv.WARP_INVERSE_MAP,
        borderMode=cv.BORDER_WRAP,
    )
    if j > 0:
        result[math.floor(img.shape[0] - j) :] = -5000.0
    if j < 0:
        result[: math.ceil(-j)] = -5000.0
    return result


def terrain_horizon(h, azimuth, physical):
    c, s = math.cos(azimuth), math.sin(azimuth)
    gradient = np.zeros_like(h)
    distances = np.geomspace(16.0, 10900.0, 53) if physical else np.geomspace(16.0, 1700.0, 26)
    for meters in distances:
        dx, dz = meters * s, -meters * c
        heights = offset(h, dx * SIZE / WIDTH, dz * SIZE / LENGTH)
        if physical:
            theta = dx / RADIUS
            ct, st = math.cos(theta), math.sin(theta)
            rise = (RADIUS * (1.0 - ct) + ct * heights) - h
            run = np.sqrt(dz * dz + np.square((RADIUS - heights) * st))
            np.maximum(gradient, rise / run, out=gradient)
        else:
            # Fade to the local air volume. The opposite face is an extended
            # source of scattered light and is not an occluder of local skylight.
            weight = math.exp(-meters / 1800.0) / meters
            np.maximum(gradient, (heights - h) * weight, out=gradient)
    return gradient


def detailed_solar(ground, azimuth):
    """Explicitly test the native terrain between the lower-resolution probes."""
    h = ground[::2, :-1:2]
    gradient = np.zeros_like(h)
    c, s = math.cos(azimuth), math.sin(azimuth)
    padding = math.ceil(abs(s) * 10900.0 / WIDTH * SIZE * 2) + 4
    src = np.pad(ground[:, :-1], ((0, 0), (padding, padding)), mode="wrap")
    for d in np.r_[np.arange(16.0, 450.0, 2.0), np.geomspace(450.0, 10900.0, 260)]:
        dx, dz = d * s, -d * c
        matrix = np.array(
            [[2.0, 0.0, padding + dx * SIZE * 2 / WIDTH], [0.0, 2.0, dz * SIZE * 2 / LENGTH]], np.float32
        )
        samples = cv.warpAffine(
            src,
            matrix,
            (h.shape[1], h.shape[0]),
            flags=cv.INTER_LINEAR | cv.WARP_INVERSE_MAP,
            borderMode=cv.BORDER_CONSTANT,
            borderValue=-5000.0,
        )
        theta = dx / RADIUS
        ct, st = math.cos(theta), math.sin(theta)
        projected = (RADIUS * (1.0 - ct) + ct * samples) - h
        projected /= np.sqrt(dz * dz + np.square((RADIUS - samples) * st))
        np.maximum(gradient, projected, out=gradient)
    return gradient


def visibility(dense=True):
    cv.setNumThreads(3)
    ground = np.load(PROJECTED / "ground.npy")
    h = ground[::2, :-1:2]
    directions = [AZIMUTH, AZIMUTH + math.pi, 0.0, math.pi]
    gradients = [detailed_solar(ground, a) if dense else terrain_horizon(h, a, True) for a in directions]
    slope = np.stack([gradients[0], gradients[1], np.maximum(*gradients[2:])], axis=-1)
    horizon = np.rint(np.arctan(slope) * (510 / math.pi)).astype(np.uint8)
    horizon = np.concatenate([horizon, horizon[:, :1]], axis=1)
    # Avoid chroma subsampling on uncorrelated numeric channels.
    path = PRODUCT / "horizon.webp"
    Image.fromarray(horizon).save(path, lossless=True, method=4)
    print("Horizon bytes", path.stat().st_size, flush=True)
    show("horizon", horizon)
    visibility = np.zeros_like(h)
    count = 16
    for i in range(count):
        g = terrain_horizon(h, i * math.tau / count, False)
        # Cosine-weighted solid angle above each directional horizon.
        visibility += 1.0 / (1.0 + g * g)
    visibility /= count
    visibility = np.concatenate([visibility, visibility[:, :1]], axis=1)
    matrix = np.array([[0.5, 0.0, 0.0], [0.0, 0.5, 0.0]], np.float32)
    ambient = cv.warpAffine(
        visibility,
        matrix,
        (ground.shape[1], ground.shape[0]),
        flags=cv.INTER_LINEAR | cv.WARP_INVERSE_MAP,
        borderMode=cv.BORDER_REPLICATE,
    )
    ambient[:, -1] = ambient[:, 0]
    np.save(PROJECTED / "ambient.npy", ambient)
    print("Sky visibility", float(ambient.min()), float(ambient.mean()), float(ambient.max()), flush=True)


if __name__ == "__main__":
    visibility()
    from terrain import write_data

    write_data()

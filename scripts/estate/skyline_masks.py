"""Summarize the isolated housing draw beside its original display frame."""
import gzip
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion, gaussian_filter, map_coordinates


def read_motion(path):
    source = path / "trace.json"
    if not source.exists():
        return None
    trace = json.loads(source.read_text())
    view = json.loads((path / "view.json").read_text())
    for field in ("camera", "projection", "hour", "ev", "elapsed", "age", "w", "h"):
        if trace["start"][field] != view[field]:
            raise ValueError(f"Motion and original differ in {field} at {path}")
    size = len(trace["frames"]), trace["h"], trace["w"]
    luma = np.fromfile(path / "trace.bin", dtype="u1").reshape(size)[:, ::-1].astype("f4")
    # Reshape Three’s column-major arrays into row-vector transforms.
    camera = np.asarray(view["camera"]).reshape(4, 4)
    projection = np.asarray(view["projection"]).reshape(4, 4)
    first = np.linalg.inv(camera) @ projection
    frames = np.asarray([f["m"] for f in trace["frames"]]).reshape(-1, 4, 4)
    return trace, luma, first, frames


def follow(xyz, cols, rows, motion):
    trace, luma, first, frames = motion
    points = xyz.copy()
    points[:, 3] = 1

    def screen(transform):
        p = points @ transform
        xy = p[..., :2] / p[..., 3:]
        return (.5 + xy * [.5, -.5]) * [trace["width"], trace["height"]] - .5

    # Reject a mismatched depth or pose before tracking a different surface.
    error = np.linalg.norm(screen(first) - np.column_stack((cols, rows)), axis=1)
    if np.max(error) > .01:
        raise ValueError("World points did not reproject onto the measured walls")
    local = screen(frames) - [trace["x"], trace["y"]]
    if np.any(local < 0) or np.any(local > [trace["w"] - 1, trace["h"] - 1]):
        raise ValueError("A wall left the motion crop")
    samples = np.stack([map_coordinates(im, xy[:, ::-1].T, order=1)
                        for im, xy in zip(luma, local)])
    steps = np.abs(np.diff(samples, axis=0))
    travel = np.mean(local[-1, :, 0] - local[0, :, 0])
    return f"travel {travel:.2f} px, step p95 {np.percentile(steps, 95):.2f}"


def inspect(path):
    meta = json.loads((path / "diagnostic.json").read_text())
    x, y, width, height = (meta[k] for k in ("x", "y", "w", "h"))
    data = gzip.decompress((path / "diagnostic.f32.gz").read_bytes())
    planes = np.frombuffer(data, dtype="f4").reshape(7, height, width, 4)[:, ::-1]
    with Image.open(path / "view.png") as photo:
        rgb = np.asarray(photo)[y:y + height, x:x + width, :3]
    luma = rgb @ np.array([.2126, .7152, .0722])
    motion = read_motion(path)
    print(path, "lease, pixels, extent, average coarse weight, footprint, local luma std")
    for site in (257, 153, 644, 66, 48, 2054, 5527, 14031, 879, 120):
        mask = planes[0, :, :, 0] == site
        rows, cols = np.where(mask)
        if not len(rows):
            continue
        bounds = (cols.min() + x, rows.min() + y, cols.max() + x, rows.max() + y)
        inner = binary_erosion(mask, iterations=2)
        if inner.sum() < 10:
            inner = binary_erosion(mask)
        if inner.sum() < 3:
            inner = mask
        # A normalized blur excludes the sky or another building in holes.
        mean = gaussian_filter(luma * mask, 3) / np.maximum(.001, gaussian_filter(1. * mask, 3))
        residual = np.std((luma - mean)[inner])
        walls = planes[1, mask & (planes[1, :, :, 0] >= 0)]
        if len(walls):
            footprint = np.median(walls[:, :2], axis=0).round(2)
            movement = ""
            if motion:
                v, u = np.where(inner)
                movement = follow(planes[5, inner], u + x, v + y, motion)
            print(site, len(rows), tuple(map(int, bounds)), f"{walls[:, 2].mean():.1%}",
                  footprint, f"{residual:.2f}", movement)


for directory in sys.argv[1:]:
    inspect(Path(directory))

"""Close the cylinder around a purposefully narrow overlap along the crest.

Both sides are still samples from real contiguous terrain, up to their meeting.
A least-cost join follows forest margins; it avoids buildings and the river.
The height pass instead uses a broad, smooth merge with matching derivatives.
"""

import cv2 as cv
import numpy as np
from scipy.ndimage import gaussian_filter1d

from channel import ease
from geography import PROJECTED, WIDTH
from project import DX, DZ, N

HW = WIDTH / 2
MARGIN = 1060.0
START = HW - 2810.0
SHIFT = 1080.0


def source_x(x):
    """Continuous unrolled geodata coordinate, allowing overlap past ±pi."""
    amount = SHIFT * ease(START, HW + MARGIN, np.abs(x))
    return x - np.sign(x) * amount


def grid_x():
    return (np.arange(N, dtype=np.float32) + 0.5 - N / 2) * DX


def grid_z():
    return (np.arange(N, dtype=np.float32) + 0.5 - N / 2) * DZ


def strip_pixels(q):
    """Source-image columns for right then left half, in shared coordinates."""
    return [(source_x(q + side * HW) / DX + N / 2 - 0.5).astype(np.float32) for side in [1, -1]]


def sample_columns(src, pos, interp=cv.INTER_LINEAR):
    return cv.remap(
        src,
        np.tile(pos, (src.shape[0], 1)),
        np.broadcast_to(np.arange(src.shape[0], dtype=np.float32)[:, None], (src.shape[0], len(pos))),
        interp,
        borderMode=cv.BORDER_REPLICATE,
    )


def cutline():
    """Dynamic programming finds a connected, low-contrast seam."""
    path = PROJECTED / "seam.npy"
    rgb = np.load(PROJECTED / "ortho.npy", mmap_mode="r")
    roofs = np.load(PROJECTED / "roofs.npy", mmap_mode="r")
    wet = np.load(PROJECTED / "wet.npy", mmap_mode="r")
    wood = np.load(PROJECTED / "wood.npy", mmap_mode="r")
    q = np.arange(-670.0, 671.0, 4.0, dtype=np.float32)

    def channel(img, positions):
        return sample_columns(img, positions).astype(np.float32) / 255.0

    traces = strip_pixels(q)
    colors = [cv.GaussianBlur(channel(rgb, t), (7, 9), 2.0) for t in traces]
    cost = np.linalg.norm(colors[0] - colors[1], axis=-1) * 4
    buildings = np.maximum.reduce([channel(roofs, t) for t in traces])
    hydro = np.maximum.reduce([channel(wet, t) for t in traces])
    forest = [cv.GaussianBlur(channel(wood, t), (7, 9), 2.0) for t in traces]
    cost += np.abs(forest[0] - forest[1]) * 0.35
    cost += 0.30 * (q[None, :] / 670.0) ** 4
    cost += 6 * cv.dilate(buildings, np.ones((9, 7), np.uint8))
    cost += 3 * cv.dilate(hydro, np.ones((9, 7), np.uint8))
    origin = np.zeros(cost.shape, dtype=np.int8)
    parent = cost[0].copy()
    for j in range(1, N):
        last = np.pad(parent, 1, constant_values=1e7)
        step = np.stack([last[:-2] + 0.035, parent, last[2:] + 0.035])
        origin[j] = np.argmin(step, axis=0) - 1
        parent = cost[j] + np.min(step, axis=0)
    i = int(np.argmin(parent))
    line = np.zeros(N, np.float32)
    for j in range(N - 1, -1, -1):
        line[j] = q[i]
        i += int(origin[j, i])
    line = gaussian_filter1d(line, 2.5, mode="nearest")
    np.save(path, line)
    return line


def close(src, terrain=False):
    """Warp the equirectangular image while leaving the axial city unchanged."""
    x = grid_x()
    line = np.load(PROJECTED / "seam.npy")
    output = src.copy()
    end = int(np.searchsorted(x, -START, side="right"))
    # Continuous increasing x through the wrap, with right side preceding left.
    columns = np.r_[N - end : N, :end]
    q = (np.arange(end * 2, dtype=np.float32) + 0.5 - end) * DX
    a, b = strip_pixels(q)
    block = 512
    for j in range(0, N, block):
        patch = src[j : j + block]
        right = sample_columns(patch, a)
        left = sample_columns(patch, b)
        if terrain:
            frac = ease(-MARGIN, MARGIN, q[None, :])
        else:
            frac = ease(-17.0, 17.0, q[None, :] - line[j : j + block, None])
        if src.ndim == 3:
            frac = frac[:, :, None]
        value = (1 - frac) * right + frac * left
        if src.dtype == np.uint8:
            value = np.rint(value)
        output[j : j + block, columns] = value
    return output


def convert_x(x, z):
    """Inverse source warp for point assets. A cropped donor returns valid=False."""
    axis = np.linspace(-HW - MARGIN, HW + MARGIN, 8193)
    target = np.interp(x, source_x(axis), axis)
    row = np.clip((z / DZ + N / 2).astype(np.int32), 0, N - 1)
    seam = np.load(PROJECTED / "seam.npy")[row]
    # The branch cut lies on the same curve which divided the RGB surface.
    keep = (target > seam - HW) & (target <= seam + HW)
    return (target + HW) % WIDTH - HW, keep


if __name__ == "__main__":
    cv.setNumThreads(3)
    line = cutline()
    print("Join displacement, m", np.round([line.min(), line.max()], 2))
    dtm = np.load(PROJECTED / "dtm.npy", mmap_mode="r")
    terrain = close(dtm, True)
    np.save(PROJECTED / "periodic.npy", terrain)
    abc = np.load(PROJECTED / "ortho.npy", mmap_mode="r")
    colors = close(abc)
    np.save(PROJECTED / "periodic_rgb.npy", colors)
    cv.imwrite(
        str(PROJECTED / "overview" / "join.jpg"),
        cv.cvtColor(
            cv.resize(
                np.concatenate([colors[:, -1024:], colors[:, :1024]], axis=1),
                (840, 1560),
                interpolation=cv.INTER_AREA,
            ),
            cv.COLOR_RGB2BGR,
        ),
    )

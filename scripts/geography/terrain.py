"""Author the rotating water table and the nested local and distant terrain grids.
All functions are in metres except the final decimetre packing operation.
"""

import cv2 as cv
import numpy as np
from PIL import Image

from channel import channel_at_vertices, ease, main_channel
from geography import LENGTH, PRODUCT, PROJECTED, WIDTH
from project import DX, DZ, N, show

SAMPLES = 2048
LOCAL = 768
BED = -5.5
WATER = -2.5
HOME = (-350.0, 350.0, -132.0, 220.0)


def sample_pixels(image, x, z):
    """Pixels are cell-centred, in contrast to the vertex textures."""
    xi, zi = np.broadcast_arrays(x / DX + N / 2 - 0.5, z / DZ + N / 2 - 0.5)
    return cv.remap(
        image,
        xi.astype(np.float32),
        np.clip(zi, 0, N - 1).astype(np.float32),
        cv.INTER_LINEAR,
        borderMode=cv.BORDER_WRAP,
    )


def sample_mesh(image, x, z):
    """Bilinear interpolation at continuous unwrapped coordinates (x,z)."""
    rows, cols = image.shape[:2]
    tx, tz = np.broadcast_arrays((x / WIDTH + 0.5) * (cols - 1), (z / LENGTH + 0.5) * (rows - 1))
    i = np.minimum(np.floor(tx).astype(int), cols - 2)
    j = np.minimum(np.floor(tz).astype(int), rows - 2)
    tx = (tx - i).astype("float32")
    tz = (tz - j).astype("float32")
    a = image[j, i] * (1 - tx) + tx * image[j, i + 1]
    b = image[j + 1, i] * (1 - tx) + tx * image[j + 1, i + 1]
    return a * (1 - tz) + b * tz


def home_distance(x, z):
    x0, x1, z0, z1 = HOME
    return np.maximum(np.maximum(x0 - x, x - x1), np.maximum(z0 - z, z - z1))


def height(x, z, dtm, d):
    # The surveyed river drops over a hydroelectric dam. The new spillways
    # recirculate at one cylindrical radius, so remove this step from the floor.
    datum = 428.2 - 8.45 * (1.0 - ease(-5800.0, -4980.0, z))
    bare = np.maximum(dtm - datum, 0.0)
    h = bare * 0.81 / (1.0 + 0.00049 * bare)
    # Suppress isolated LiDAR mounds between the straight bank and promenade.
    h *= ease(0.0, 220.0, home_distance(x, z))
    h *= ease(1.0, 74.0, d)
    # Wet edge is graded in the countryside, near-vertical at the formed quay.
    civil = ease(500.0, 210.0, np.abs(x + 25)) * ease(450.0, 200.0, np.abs(z + 235))
    foreshore = BED * (1.0 - ease(-9.0, 4.0, d))
    wall = BED * (1.0 - ease(-0.9, 0.0, d))
    return h + foreshore * (1 - civil) + wall * civil


def make_grids():
    raw = np.load(PROJECTED / "periodic.npy", mmap_mode="r")
    field = np.load(PROJECTED / "channel.npy", mmap_mode="r")
    x = np.linspace(-WIDTH / 2, WIDTH / 2, SAMPLES + 1, dtype=np.float32)[None, :]
    z = np.linspace(-LENGTH / 2, LENGTH / 2, SAMPLES + 1, dtype=np.float32)[:, None]
    # Low-pass the original terrain, then recut the canal at the actual vertices.
    low = cv.GaussianBlur(raw, (9, 9), 1.38)
    dtm = sample_pixels(low, x, z)
    dtm[:, [0, -1]] = np.mean(dtm[:, [0, -1]], axis=1, keepdims=True)
    d = sample_pixels(field, x, z)
    ground = height(x, z, dtm, d)
    ground[:, -1] = ground[:, 0]
    ground = np.rint(ground * 10) / 10
    np.save(PROJECTED / "ground.npy", ground)
    np.save(PROJECTED / "distance.npy", d)
    print("Regional range", ground.min(), ground.max(), flush=True)
    coord = np.arange(-LOCAL, LOCAL + 1, dtype=np.float32)
    x = coord[None, :]
    z = coord[:, None]
    # The more detailed patch resolves the edge of the engineered quay to 1 m.
    local_d = channel_at_vertices(x, z, main_channel())
    detail = height(x, z, sample_pixels(raw, x, z), local_d)
    nested = sample_mesh(ground, x, z)
    edge = ease(LOCAL - 74, LOCAL - 7, np.maximum(np.abs(x), np.abs(z)))
    local = detail * (1 - edge) + nested * edge
    local = np.rint(local * 10) / 10
    np.save(PROJECTED / "quay.npy", local)
    print("Quay range", local.min(), local.max(), "home", local[LOCAL, LOCAL], flush=True)
    print("Nested edge mismatch", np.max(np.abs(nested[edge == 1] - local[edge == 1])), flush=True)
    show("relief", np.clip(ground * 0.42 + 5, 0, 255).astype(np.uint8))


def pack(ground, ambient, name):
    q = np.rint(ground * 10 + 128).astype("uint16")
    rgb = np.empty(q.shape + (3,), np.uint8)
    rgb[:, :, 0] = q >> 8
    rgb[:, :, 1] = q & 255
    rgb[:, :, 2] = np.rint(np.clip(ambient, 0.0, 1.0) * 255).astype(np.uint8)
    path = PRODUCT / (name + ".png")
    Image.fromarray(rgb).save(path, compress_level=6)
    print(path.name, path.stat().st_size, flush=True)


def write_data():
    ground = np.load(PROJECTED / "ground.npy")
    quay = np.load(PROJECTED / "quay.npy")
    ambient = np.load(PROJECTED / "ambient.npy")
    axis = np.arange(-LOCAL, LOCAL + 1, dtype=np.float32)
    local_ambient = sample_mesh(ambient, axis[None, :], axis[:, None])
    pack(ground, ambient, "ground")
    pack(quay, local_ambient, "quay")


if __name__ == "__main__":
    cv.setNumThreads(3)
    PRODUCT.mkdir(parents=True, exist_ok=True)
    make_grids()
    from lighting import visibility

    visibility()
    write_data()

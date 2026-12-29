"""Produce map albedo and district/canopy coverage from aligned measurements.

The source aerial survey is a surface measurement, not an environment image.
The baked terrain irradiance trend is divided out before the live sun is applied.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor

import cv2 as cv
import numpy as np
from PIL import Image

from channel import ease
from geography import LENGTH, PRODUCT, PROJECTED, WIDTH
from project import DX, DZ, N, show
from terrain import SAMPLES, home_distance, sample_pixels
from wrap import close, grid_x, grid_z


def data(key):
    return np.load(PROJECTED / (key + ".npy"), mmap_mode="r")


def smooth(arr, radius):
    return cv.GaussianBlur(arr, (0, 0), radius / DX, sigmaY=radius / DZ)


def smooth_sparse(arr, radius):
    """Large kernels for the neighbourhood-scale settlement mask."""
    small = cv.resize(arr, (N // 8, N // 8), interpolation=cv.INTER_AREA)
    return cv.resize(smooth(small, radius / 8), (N, N), interpolation=cv.INTER_LINEAR)


def noise(interval, rng):
    cols, rows = round(WIDTH / interval), round(LENGTH / interval)
    small = rng.normal(size=(rows, cols)).astype(np.float32)
    small[:, -1] = small[:, 0]
    return cv.resize(small, (N, N), interpolation=cv.INTER_CUBIC)


def regrade():
    dtm = smooth(data("dtm"), 12.0)
    gz, gx = np.gradient(dtm, DZ, DX)
    # Fit log-luminance versus surveyed gradient, in woodlots and cultivated parcels.
    # Partial compensation prevents overshoot in north-facing woodland.
    slope = np.hypot(gx, gz)
    gain = np.exp(np.clip((0.307 + 0.122 * ease(0.25, 0.75, slope)) * gx - 0.074 * gz, -0.28, 0.47))
    return close(gain)


def cover_maps(enhanced=True):
    rgb = data("periodic_rgb")
    wet = close(data("wet"))
    wood = close(data("wood"))
    roofs = close(data("roofs"))
    field = data("channel")
    x, z = grid_x()[None, :], grid_z()[:, None]
    home = home_distance(x, z)
    # The inset uses its own streets and trees, so leave room for their crowns.
    free = ease(8.0, 46.0, home)
    d = field
    lum = cv.cvtColor(rgb, cv.COLOR_RGB2GRAY).astype(np.float32)
    local = cv.blur(lum, (9, 9))
    variation = np.sqrt(np.maximum(0.0, cv.blur(lum * lum, (9, 9)) - local * local))
    green = rgb[:, :, 1].astype(np.float32) - rgb[:, :, 0].astype(np.float32)
    clusters = ease(9.0, 25.0, variation) * ease(0.0, 21.0, green) * ease(115.0, 75.0, lum)
    clusters *= 1.0 - roofs.astype(np.float32) / 255.0
    trees = np.maximum(smooth(wood.astype(np.float32) / 255.0, 3.6), smooth(clusters, 3.5) * 0.83)
    nearest = smooth(roofs.astype(np.float32) / 255.0, 17.0)
    town = smooth_sparse(roofs.astype(np.float32) / 255.0, 75.0)
    city = ease(0.008, 0.32, 0.59 * nearest + 0.41 * town)
    displaced = (
        wet.astype(np.float32)
        / 255.0
        * ease(1.0, 14.0, d)
        * ease(1350.0, 1100.0, np.abs(z))
        * ease(650.0, 450.0, np.abs(x))
    )
    park = ease(9.0, 18.0, d) * ease(48.0, 20.0, d)
    trees = np.maximum(trees, np.maximum(displaced, park * 0.54) * (1.0 - city * 0.7))
    if enhanced:
        # Clear wheelways under canopies while retaining linear woodland edges.
        asphalt = close(data("asphalt")).astype(np.float32) / 255.0
        trees *= 1.0 - smooth(asphalt, 1.8)
    trees *= free * ease(5.0, 15.0, d)
    city *= free * ease(9.0, 32.0, d)
    np.save(PROJECTED / "density.npy", np.round(np.clip(city, 0.0, 1.0) * 255).astype(np.uint8))
    np.save(PROJECTED / "canopy.npy", np.round(np.clip(trees, 0.0, 1.0) * 255).astype(np.uint8))
    np.save(PROJECTED / "displaced.npy", np.round(np.clip(displaced, 0.0, 1.0) * 255).astype(np.uint8))
    print("Canopy", trees.mean(), "Districts", city.mean(), flush=True)


def grade(enhanced=True):
    gain = regrade()
    image = data("periodic_rgb")
    field = data("channel")
    wood = data("canopy")
    town = data("density")
    displaced = data("displaced")
    if enhanced:
        # Old channel became a belt park. Feather the old surveyed waterline
        # into its banks and preserve a footway along one side of the wetland.
        contour = cv.distanceTransform((displaced > 100).astype(np.uint8), cv.DIST_L2, 3)
        belt = smooth(cv.dilate(np.asarray(displaced), np.ones((5, 5), np.uint8)), 4.5)
    x = grid_x()[None, :]
    z = grid_z()[:, None]
    lum = cv.cvtColor(image, cv.COLOR_RGB2GRAY).astype(np.float32)
    local = cv.blur(lum, (13, 13))
    rng = np.random.default_rng(227301)
    seed = noise(37.0, rng) * 4.7 + noise(9.0, rng) * 3.6 + noise(2.9, rng) * 3.8
    graded = np.empty_like(image)
    # Process in strips to bound peak memory in the floating-point transforms.
    for j in range(0, N, 384):
        sl = slice(j, j + 384)
        d = field[sl]
        src = image[sl].astype(np.float32)
        veg = wood[sl].astype(np.float32) / 255.0
        urban = town[sl].astype(np.float32) / 255.0
        old = displaced[sl].astype(np.float32) / 255.0
        shift = seed[sl]
        # Shadow compression preserves contact and vegetation microstructure
        # without carrying very dark directional shadows across a 24-hour cycle.
        occluded = np.clip((local[sl] - lum[sl] - 3.0) * 0.32, 0.0, 24.0)
        crushed = ease(67.0, 14.0, lum[sl]) * 12.0
        light = src * gain[sl, :, None] * 0.89 + (occluded + crushed)[:, :, None]
        light += np.array([13, 16, 14], dtype=np.float32)
        light += veg[:, :, None] * np.array([-8, 1, -1], dtype=np.float32)
        light += urban[:, :, None] * np.array([5, 3, 2], dtype=np.float32)

        def paint(base, weight, contrast=1.0, shift=shift, light=light):
            tone = np.asarray(base, dtype=np.float32) + shift[:, :, None] * contrast
            light[:] += (tone - light) * weight[:, :, None]

        # A displaced part of the old channel is reclaimed as a linear park.
        if enhanced:
            paint([70, 96, 67], belt[sl].astype(np.float32) / 255.0, 1.23)
            line = ease(1.55, 0.55, np.abs(contour[sl] - 5.6 - 0.045 * shift))
            paint([136, 130, 116], line * 0.77, 0.66)
        else:
            paint([71, 93, 66], old, 1.3)
        home = home_distance(x, z[sl])
        paint([84, 104, 70], ease(45.0, 1.0, home + shift * 0.65), 0.93)
        # Gradual riparian belt and the continuous towpath on both banks.
        riparian = ease(21.0, 6.0, d + shift * 0.7)
        paint([89, 108, 73], riparian, 1.24)
        path = ease(3.6, 1.3, np.abs(d - 7.8))
        paint([155, 146, 126], path, 0.7)
        # Hard urban shore near the inlet, then a narrow sediment transition.
        quay = ease(690.0, 340.0, np.abs(x + 20)) * ease(830.0, 400.0, np.abs(z[sl] + 222))
        paint([136, 136, 122], quay * ease(12.0, 7.0, d), 0.77)
        paint([92, 89, 78], ease(2.6, 1.0, d), 0.68)
        paint([41, 70, 68], ease(1.0, -3.0, d), 0.4)
        paint([34, 57, 57], ease(-3.0, -24.0, d), 0.19)
        graded[sl] = np.rint(np.clip(light, 4.0, 238.0)).astype(np.uint8)
    np.save(PROJECTED / "albedo.npy", graded)
    show("albedo", graded)
    cv.imwrite(
        str(PROJECTED / "overview" / "district.png"),
        cv.cvtColor(
            cv.resize(graded[N // 2 - 456 : N // 2 + 456, N // 2 - 580 : N // 2 + 580], (1160, 1160)),
            cv.COLOR_RGB2BGR,
        ),
    )


def save_masks():
    x = np.linspace(-WIDTH / 2, WIDTH / 2, SAMPLES + 1, dtype=np.float32)[None, :]
    z = np.linspace(-LENGTH / 2, LENGTH / 2, SAMPLES + 1, dtype=np.float32)[:, None]
    fields = []
    for k in ["density", "canopy"]:
        blurred = smooth(data(k), 4.0)
        field = sample_pixels(blurred, x, z)
        # 6-bit quantisation before lossless compression preserves separate channels.
        field = np.round(field.astype(np.float32) * 63.0 / 255.0)
        fields.append(np.round(field * 255.0 / 63.0).astype(np.uint8))
    fields.append(np.rint(ease(4.0, -4.0, data("distance")) * 255.0).astype(np.uint8))
    cover = np.stack(fields, axis=-1)
    cover[:, -1] = cover[:, 0]
    path = PRODUCT / "cover.webp"
    Image.fromarray(cover).save(path, lossless=True, method=4)
    show("cover", cover)
    print(path.name, path.stat().st_size, flush=True)


def save_albedo(quality):
    img = data("albedo")
    m = N // 2
    thumb = cv.resize(img, (2048, 2048), interpolation=cv.INTER_AREA)

    def encode(item):
        name, src, q = item
        path = PRODUCT / (name + ".webp")
        Image.fromarray(src).save(path, quality=q, method=4)
        print(path.name, path.stat().st_size, flush=True)

    queue = [("land", thumb, 79)]
    for z in range(2):
        for x in range(2):
            tile = img[z * m : z * m + m, x * m : x * m + m]
            queue.append((f"land-{x}{z}", tile, quality))
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(encode, queue))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--quality", type=int)
    parser.add_argument(
        "--first-edition",
        action="store_true",
        help="Rebuild the initial draft with the plain riparian margin.",
    )
    parser.add_argument("--encode-only", action="store_true")
    args = parser.parse_args()
    cv.setNumThreads(3)
    PRODUCT.mkdir(exist_ok=True, parents=True)
    if not args.encode_only:
        cover_maps(not args.first_edition)
        save_masks()
        grade(not args.first_edition)
    save_albedo(args.quality or (77 if args.first_edition else 83))

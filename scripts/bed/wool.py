"""Periodic height field of two-ply, weft-faced wool. Internal units are mm."""

import numpy as np
from cloth import CACHE, ramp
from fringe import INTERVALS
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

# One repeat closes both the over-under sequence and the lay of the yarn.
PICKS, ENDS = 72, 72
ENDS_PER_KNOT = 8
WIDTH, DEPTH = 1.92 * PICKS, 558 / (INTERVALS * ENDS_PER_KNOT) * ENDS


def spin(n):
    rng = np.random.default_rng(1538)
    x, y = np.meshgrid(*[(np.arange(n, dtype=np.float32) + 0.5) / n] * 2)

    def variation(columns, rows):
        samples = rng.standard_normal((rows, columns), dtype=np.float32)
        return map_coordinates(samples, [y * rows, x * columns], mode="grid-wrap", order=3)

    # Yarn axes shift as the shuttle packs the rows. Each yarn has its own
    # twist phase, thickness and wool colour, interrupted by local slubs.
    u = x * PICKS + 0.16 * variation(6, 4) + 0.078 * variation(30, 10) + 0.035 * variation(99, 31)
    v = y * ENDS + 0.15 * variation(4, 6) + 0.065 * variation(15, 31) + 0.043 * variation(31, 108)

    def yarn(along, across, count, warp):
        idx = np.rint(across)
        lane = idx.astype(int) % count
        q = across - idx
        offset, bulk, fibre = rng.standard_normal((3, count), dtype=np.float32)[:, lane]
        p = along + idx
        turn = np.cos((2 * np.pi / 3) * p) * (1 if warp else -1)
        slub = variation(47, 116) if warp else variation(121, 43)
        width = np.clip(0.54 + 0.019 * bulk + 0.034 * slub, 0.40, 0.655)
        arc = np.sqrt(np.maximum(0, 1 - np.square(q / width)))
        # A cord lifted over two neighbours is proud at its crown. Its
        # nearly elliptical section flattens where the other set binds it.
        ply = np.cos(np.pi * (2.5 * along + 1.72 * q + offset))
        lift = 0.409 * turn + arc * (0.885 + 0.058 * bulk + 0.092 * slub + 0.074 * ply)
        shade = 0.084 * fibre + 0.093 * slub + 0.089 * ply + (0.105 if warp else -0.082)
        if warp:
            # A pale tracer runs through each group. Let the alternating
            # overs and unders and hairiness break up its edges.
            tracer = (lane % ENDS_PER_KNOT == ENDS_PER_KNOT // 2) * np.exp(-5.2 * q * q)
            shade += tracer * (0.68 + 0.084 * bulk) * (0.54 + 0.46 * abs(turn))
        return lift, shade

    warp, end = yarn(u, v, ENDS, True)
    weft, pick = yarn(v, u, PICKS, False)
    exposed = ramp(0.5 + (warp - weft) / 0.27)
    lint = variation(260, 190)
    height = gaussian_filter(np.maximum(warp, weft) + 0.062 * lint, 0.93, mode="wrap")
    pigment = 1 + (1 - exposed) * pick + exposed * end + 0.085 * lint

    # Estimate the unblocked part of a cosine hemisphere from eight azimuths.
    # Only the textile's own tiny cavities are included here. All cast light,
    # shadows and large-scale contact stay with the room solver.
    openness = np.zeros_like(x)
    for i, j in [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]:
        horizon = np.zeros_like(x)
        for step in (1, 2, 3, 5, 8, 12):
            dz = np.roll(height, (step * j, step * i), (0, 1)) - height
            horizon = np.maximum(horizon, dz * np.float32(n / (step * np.hypot(WIDTH * i, DEPTH * j))))
        openness += 0.125 / (1 + horizon * horizon)

    # glTF UVs increase from the first stored row down. Average signed slopes
    # and linear fibre response before quantization or building the mobile tier.
    dx = (np.roll(height, 1, 1) - np.roll(height, -1, 1)) * (0.5 * n / WIDTH)
    dy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * (0.5 * n / DEPTH)
    inverse = 1 / np.sqrt(1 + dx * dx + dy * dy)
    roughness = np.clip(0.94 - 0.083 * height + 0.036 * lint, 0.735, 0.985)
    response = np.maximum(0.1, pigment) * (0.44 + 0.56 * openness)
    return np.stack(
        [0.5 + 0.5 * dx * inverse, roughness, 0.5 + 0.5 * dy * inverse, 0.47 * response / response.mean()],
        axis=-1,
    )


def weave():
    n = 384
    swatch = spin(n * 2)
    name = "throw-yarn.webp"
    for factor, prefix in [(2, ""), (4, "compact-")]:
        side = n * 2 // factor
        sample = swatch.reshape(side, factor, side, factor, 4).mean(axis=(1, 3)) * 255
        steps = np.float32([6, 5, 6, 5])
        stored = np.rint((sample - 128) / steps) * steps + 128
        stored = np.uint8(stored.clip(1, 255))
        file = CACHE / (prefix + name)
        Image.fromarray(stored).save(file, lossless=True, method=6, quality=90)
        decoded = np.asarray(Image.open(file))
        assert np.array_equal(stored, decoded)
        gain = decoded[:, :, 3].mean() / (0.47 * 255)
        assert abs(gain - 1.0) < 0.001
        print(f"    {file.name:<29} {file.stat().st_size} bytes, mean fibre gain {gain:.3f}")
    return {"yarnmap": name, "repeat": [WIDTH / 1000, DEPTH / 1000]}

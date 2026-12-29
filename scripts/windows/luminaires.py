"""Physical luminous surfaces shared by offline diffuse transport and the live ray caster."""

import numpy as np

# Kind, top radius fraction, radiance multipliers at side, bottom, top.
# Kind 0 is opal, 1 a tapered shade, 2 a linear suspension, 3 a standard lamp.
STYLES = {
    "Basin tea counter": (2.0, 0.0, 0.003, 1.447, 0.436),
    "Bindery": (1.0, 0.37, 0.029, 1.703, 1.586),
    "Clay archive": (2.0, 0.0, 0.027, 0.96, 0.402),
    "Evening shift": (2.0, 0.0, 0.0, 1.48, 0.242),
    "Unlet": (1.0, 1.0, 0.015, 1.27, 0.15),
    "Sleeping alcove": (1.0, 0.845, 0.131, 2.38, 1.29),
    "The long table": (1.0, 0.315, 0.0, 1.77, 0.111),
    "Drawing studio": (2.0, 0.0, 0.014, 0.827, 0.28),
    "Cove": (3.0, 0.658, 0.071, 1.51, 1.791),
    "Correspondence": (1.0, 0.482, 0.013, 1.93, 0.793),
}


def style(room):
    return STYLES.get(room.name, (0.0, 1.0, 1.0, 1.0, 1.0))


def emit(room, tri):
    kind, taper, side, down, up = style(room)
    center = np.asarray(room.light[:3])
    radii = np.asarray(room.light[3:6])
    power = np.full(3, room.light[-1])
    base = np.array([0.54, 0.5, 0.414]) if side > 0 else np.array([0.156, 0.098, 0.056])

    def quad(a, b, c, d, factor):
        tri(a, b, c, base, power * factor)
        tri(a, c, d, base, power * factor)

    if kind == 0:
        n = 18
        angle, arc = np.meshgrid(
            np.arange(n + 1) * 2 * np.pi / n, np.linspace(-np.pi * 0.5, np.pi * 0.5, 10)
        )
        pts = center + radii * np.stack(
            [np.cos(angle) * np.cos(arc), np.sin(arc), np.sin(angle) * np.cos(arc)], axis=2
        )
        for i in range(9):
            for j in range(n):
                quad(pts[i, j], pts[i + 1, j], pts[i + 1, j + 1], pts[i, j + 1], 1)
        return
    a = center - [0, radii[1], 0]
    b = center + [0, radii[1], 0]
    if kind == 2:
        ring = np.array([[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [-1, 0, -1]])
        taper = 1.0
    else:
        theta = np.arange(23) * 2 * np.pi / 22
        ring = np.stack([np.cos(theta), theta * 0, np.sin(theta)], axis=1)
    low = a + ring * radii
    high = b + ring * radii * taper
    for j in range(len(low) - 1):
        quad(low[j], low[j + 1], high[j + 1], high[j], side)
        tri(a, low[j + 1], low[j], base, power * down)
        tri(b, high[j], high[j + 1], base, power * up)

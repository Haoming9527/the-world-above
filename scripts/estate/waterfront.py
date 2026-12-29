"""Add the two garden walks beside Spindle Bridge.

The chainage follows the surveyed retaining wall. Stations increase east.
The second ordinate is positive into the park. Do not re-sample the public
street or the private rights underneath. Those exact joints are shared.
"""

import math

import numpy as np
import shapely as sh
from shapely import LineString
from scipy.interpolate import PchipInterpolator

from layout import CIVIC, PAD, STEP


def point(u, b):
    if u < -298.252:
        t = u + 298.252
        return [-268 + 0.00199 * t * t + b, -385 + t]
    if u < -215:
        a = (u + 215) / 53
        return [-215 + (53 - b) * math.sin(a), -385 + (53 - b) * math.cos(a)]
    if u > 108:
        a = (u - 108) / 290
        return [108 + (290 + b) * math.sin(a), -42 - (290 + b) * math.cos(a)]
    return [u, -332 - b]


def local(x, z):
    if x < -215:
        if z < -385:
            return [-298.252 + z + 385, x + 268 - 0.00199 * (z + 385) ** 2]
        return [-215 + 53 * math.atan2(x + 215, z + 385), 53 - math.hypot(x + 215, z + 385)]
    if x > 108:
        return [108 + 290 * math.atan2(x - 108, -z - 42), math.hypot(x - 108, z + 42) - 290]
    return [x, -332 - z]


def tow():
    # paths are annotated by chainage along the retaining wall, then metres
    # inland. Shared nodes are authored explicitly to join the same survey.
    paths = []

    def span(width, pts, kind=6, name=""):
        root = np.array([point(u, b) for u, b in pts])
        p = [root[0]]
        u = np.cumsum(np.r_[0, np.linalg.norm(np.diff(root, axis=0), axis=1)])
        if len(pts) > 2:
            f = PchipInterpolator(u, root)
            for lo, hi in zip(u, u[1:]):
                knots = np.linspace(lo, hi, 1 + max(1, int(math.ceil((hi - lo) / 2.4))))
                fit = sh.simplify(LineString(f(knots)), 0.186)
                p.extend(sh.get_coordinates(fit)[1:])
        else:
            p.append(root[-1])
        points = np.rint(np.array(p) * 3).astype(np.int16)
        for a, b in zip(points, points[1:]):
            if np.any(a != b):
                paths.append((name, [a, b], width, kind))

    # West loop around a service court and the old mixing mill, becoming a
    # longer uninterrupted path under the wood on the way to the landing.
    span(
        23,
        [
            (-325, 8.7),
            (-310, 8.88),
            (-296, 9.22),
            (-281, 9.49),
            (-267, 9.3),
            (-247, 8.47),
            (-223, 8.57),
            (-203, 9.41),
            (-181, 9.7),
            (-166, 10.8),
            (-151, 11.4),
            (-123, 9.7),
            (-91, 9.0),
            (-63, 9.67),
            (-49, 8.83),
            (-32, 7.6),
            (-6, 9.3),
            (9, 8.52),
            (29, 7.3),
            (37, 7.25),
            (42, 8.51),
            (56, 11.6),
        ],
        name="west",
    )
    span(21, [(-247, 8.47), (-241, 14), (-235, 21), (-229, 26)], name="mill")
    span(18, [(-166, 10.8), (-164, 15), (-166.4, 22), (-169, 32), (-171, 43), (-172, 56)], name="cut")
    span(
        19,
        [
            (-151, 11.4),
            (-136, 15.6),
            (-113, 26.7),
            (-105, 28.9),
            (-99, 27.5),
            (-89, 19),
            (-79, 12),
            (-63, 9.67),
        ],
        name="bypass",
    )
    span(
        18,
        [
            (-325, 8.7),
            (-324.7, 14.1),
            (-316.9, 19.28),
            (-305, 22.4),
            (-295, 23.4),
            (-282, 17),
            (-267, 9.3),
        ],
        name="garden",
    )
    # Join the two rounded corners of the walking street behind the apron.
    span(21, [(56, 11.6), (60.1, 16.6), (61.3, 24.6), (60.34, 31.1), (63, 37.66)], 5, "bridgeWest")
    span(
        21,
        [
            (81.667, 36.333),
            (84.7, 35),
            (87, 33.32),
            (91, 31.6),
            (94, 21.5),
            (99, 13),
            (110, 10),
            (126, 9.4),
            (144, 10.8),
            (164, 10),
            (177.2, 9.66),
        ],
        5,
        "bridgeEast",
    )
    span(
        22,
        [
            (144, 10.8),
            (142, 25),
            (139, 38),
            (137, 48),
            (137, 58),
            (138.5, 69),
            (139.6, 77),
            tuple(local(147, -419.333)),
        ],
        name="avenue",
    )
    span(16, [(177.2, 9.66), (175, 16), (170, 21), (163, 23.6), (153, 30), (139, 38)], name="eastYard")
    # The next garden meets the riparian strip. The public right of way
    # now turns inland and reaches the next break in the wall by the lane.
    span(15, [(170, 21), (182, 29.21), (186, 32.03), (191, 35.21), (194.8, 36.6)], name="riverGate")
    span(
        16,
        [(205.9, 35.8), (206.56, 32.84), (211.1, 25.4), (214.6, 21.5), (216.2, 16), (218, 10.33)],
        name="second",
    )
    span(
        21,
        [
            (202.3, 7.8),
            (210, 8.3),
            (218, 10.33),
            (228, 9.4),
            (244, 8.9),
            (254.0, 7.8),
            (260, 6.9),
            (266, 9.2),
            (271, 8.35),
            (277, 6.77),
            (280.8, 5.83),
            (283, 5.1),
            (286.2, 5.52),
            (291, 6.8),
            (302, 9.7),
            (320, 10.3),
            (342, 8.7),
            (363, 10.1),
            (384, 9.8),
            (397, 8.61),
            (406, 9.6),
            (419, 12.4),
        ],
        name="east",
    )
    span(
        12,
        [
            (244, 8.9),
            (242, 12.11),
            (240, 15),
            (239.82, 19.12),
            (240.03, 23.53),
            (240.59, 25.18),
            (242.34, 27.73),
            (245.02, 30.08),
        ],
        name="walk",
    )
    span(
        19,
        [(302, 9.7), (300, 15), (301.1, 21), (304, 27), (310, 35), (317, 40.1), (320.4, 44)],
        name="school",
    )
    span(16, [(342, 8.7), (336, 15), (329, 22), (323, 28), (319, 35), (317, 40.1)], name="ramp")
    return paths


def levels(paths):
    rows = np.zeros(len(paths), dtype=STEP)
    for i, (_, xy, width, kind) in enumerate(paths):
        rows["width"][i] = width
        rows["kind"][i] = kind
        rows["xy"][i] = xy
    return rows


# Seats are tangent to their serving lane. Fixed point layout preserves
# the exact 1/3 m sites and yaw in 1/32768 half turns at path intersections.
# See layout.PAD and layout.CIVIC for the two record definitions.
shelters = [
    ([-726, -1167], -15138, 3, 58, 31, 6, 0, 209),
    ([-481, -1038], 463, 4, 45, 28, 7, 9, 165),
    ([-344, -1084], 3830, 0, 48, 37, 0, 0, 12),
    ([-21, -1033], 668, 4, 45, 28, 4, 0, 246),
    ([182, -1032], -25124, 1, 42, 26, 3, 2, 1),
    ([287, -1030], 26056, 2, 65, 36, 4, 9, 221),
    ([377, -1032], -833, 0, 48, 37, 4, 0, 242),
    ([478, -1023], -2495, 3, 58, 31, 1, 0, 222),
    ([495, -1018], -2495, 4, 45, 28, 4, 9, 8),
    ([511, -1015], -2366, 4, 45, 28, 0, 0, 215),
    ([632, -976], -3082, 4, 45, 28, 6, 9, 125),
    ([895, -836], -5990, 0, 48, 37, 6, 0, 107),
    ([922, -811], -7554, 4, 45, 28, 7, 0, 136),
    ([962, -793], 17056, 3, 58, 31, 4, 0, 49),
    ([1128, -553], -25106, 0, 48, 37, 3, 0, 101),
]

streetware = [
    ([-771, -1181], -16130, 0, 31),
    ([-679, -1074], 6946, 3, 245),
    ([-630, -1029], 186, 6, 199),
    ([-481, -1038], 463, 8, 165),
    ([-319, -1087], 2555, 0, 144),
    ([-267, -1029], 248, 6, 38),
    ([-144, -1028], -613, 3, 170),
    ([63, -1025], -694, 0, 238),
    ([182, -1032], -25124, 1, 1),
    ([178, -1064], 15583, 6, 116),
    ([287, -1030], 26056, 8, 221),
    ([408, -1027], -186, 0, 123),
    ([495, -1018], -2495, 8, 8),
    ([541, -999], -18750, 6, 101),
    ([497, -1047], 25557, 3, 168),
    ([487, -1056], 25557, 2, 107),
    ([604, -975], 13302, 6, 214),
    ([632, -976], -3082, 8, 125),
    ([666, -965], -4450, 6, 219),
    ([707, -943], -4836, 0, 44),
    ([745, -922], -6040, 3, 227),
    ([775, -902], -1633, 6, 236),
    ([965, -762], -8969, 0, 144),
    ([1033, -689], -9346, 6, 203),
]


def promenade(extra, pads, civic):
    assert (len(extra), len(pads), len(civic)) == (1742, 999, 3400)
    walks = levels(tow())
    assert len(walks) == 180
    return (
        np.concatenate([extra, walks]),
        np.concatenate([pads, np.array(shelters, dtype=PAD)]),
        np.concatenate([civic, np.array(streetware, dtype=CIVIC)]),
    )

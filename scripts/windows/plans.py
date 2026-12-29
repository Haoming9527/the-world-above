"""Corner-to-corner measurements of twelve rooms. X right, Y up, Z away from glass."""

from dataclasses import dataclass, field

import numpy as np

# Reference apertures match the two construction systems on Tamarind Court.
# Each upper bay has a pair of living rooms sharing an internal partition.
BALCONY = (4.21, 2.848, 0.027)
ARCADE = (3.058, 3.31, 0.933)
CLEAR_WIDTH = 4.349
CLEAR_HEIGHT = 3.022
PANELS = 16
LIMIT = 7


@dataclass
class Fit:
    name: str
    low: tuple
    high: tuple
    facing: str = "front"
    soft: float = 0.0


@dataclass
class Room:
    name: str
    extent: tuple
    plaster: str
    timber: str
    light: tuple
    plant: tuple | None
    art: tuple = ()
    door: tuple | None = None
    rug: tuple | None = None
    boards: str = "floor"
    fittings: list = field(default_factory=list)

    @property
    def commercial(self):
        return self.extent[1] > 4.0

    @property
    def opening(self):
        x = self.extent[0] / 2
        width, height, sill = ARCADE if self.commercial else BALCONY
        if not self.commercial:
            width *= self.extent[0] / CLEAR_WIDTH
            height *= self.extent[1] / CLEAR_HEIGHT
            sill *= self.extent[1] / CLEAR_HEIGHT
        return x - width / 2, sill, x + width / 2, sill + height, 0.0

    def add(self, name, x0, y0, z0, x1, y1, z1, facing="front", soft=0):
        self.fittings.append(Fit(name, (x0, y0, z0), (x1, y1, z1), facing, soft))

    def verify(self):
        assert len(self.fittings) <= LIMIT
        x0, y0, x1, y1, _ = self.opening
        assert 0 <= x0 < x1 <= self.extent[0] and 0 <= y0 < y1 <= self.extent[1]
        for i, a in enumerate(self.fittings):
            lo, hi = np.array(a.low), np.array(a.high)
            assert np.all(hi > lo) and np.all(lo >= 0) and np.all(hi <= self.extent), (self.name, a)
            assert 2 * a.soft <= np.min(hi - lo), (self.name, "corner radius", a)
            held = (
                lo[1] == 0
                or hi[2] == self.extent[2]
                or hi[0] == self.extent[0]
                or lo[0] == 0
                or hi[1] == self.extent[1]
            )
            for j, b in enumerate(self.fittings):
                if i == j:
                    continue
                overlap = np.minimum(hi, b.high) - np.maximum(lo, b.low)
                assert overlap.min() <= 0.0001, (self.name, a, b)
                held |= bool(overlap[0] > 0.001 and overlap[2] > 0.001 and abs(lo[1] - b.high[1]) < 0.001)
            assert held, (self.name, "unsupported", a)
        x, y, z, rx, ry, rz, power = self.light
        p = np.array([x, y, z])
        r = np.array([rx, ry, rz])
        assert np.all(p - r > 0) and np.all(p + r <= self.extent) and power > 0
        for a in self.fittings:
            assert np.minimum(p + r, a.high).min() >= 0
            assert np.min(np.minimum(p + r, a.high) - np.maximum(p - r, a.low)) <= 0, (
                self.name,
                "pendant",
                a,
            )
        if self.plant:
            x, y, z, r = self.plant
            supported = y == 0
            for b in self.fittings:
                if b.low[0] <= x <= b.high[0] and b.low[2] <= z <= b.high[2] and y == b.high[1]:
                    supported = True
            assert supported, (self.name, "plant")


def rooms():
    # Lamp: centre, radii and emitted radiance. Plant: pot base and scale.
    # Art: wall, centre along wall, hanging height, width, height, study.
    room = []
    p = Room(
        "Reader",
        (4.22, 2.94, 4.76),
        "lime",
        "walnut",
        (2.14, 2.19, 1.94, 0.231, 0.163, 0.231, 14.3),
        (0.58, 0.0, 1.26, 0.94),
        (("back", 2.36, 1.74, 1.13, 0.78, 1), ("left", 2.36, 1.64, 0.59, 0.78, 3)),
        (3.63, 0.87, "glazed"),
        (1.01, 0.95, 3.54, 3.4, "sand"),
    )
    p.add("books", 0, 0, 4.37, 1.45, 2.44, 4.76)
    p.add("sage", 1.12, 0, 2.66, 3.19, 0.464, 3.42, soft=0.044)
    p.add("backrest", 1.12, 0, 3.42, 3.19, 0.927, 3.62, soft=0.047)
    p.add("chest", 1.41, 0, 1.63, 2.74, 0.346, 2.18)
    p.add("drawers", 3.80, 0, 1.41, 4.22, 0.71, 2.91, "left")
    p.add("sage", 0.934, 0, 2.66, 1.12, 0.628, 3.62, soft=0.041)
    p.add("sage", 3.19, 0, 2.66, 3.376, 0.628, 3.62, soft=0.041)
    room.append(p)

    p = Room(
        "Evening shift",
        (4.64, 2.97, 5.56),
        "porcelain",
        "ash",
        (2.23, 2.17, 2.61, 0.423, 0.078, 0.137, 15.8),
        (3.95, 0.0, 1.04, 0.72),
        (("left", 2.03, 1.72, 1.3, 0.92, 2),),
        None,
        None,
        "stone",
    )
    p.add("kitchen", 0, 0, 4.92, 3.75, 0.906, 5.56)
    p.add("pantry", 3.75, 0, 4.86, 4.64, 2.354, 5.56)
    p.add("upper", 0.03, 1.49, 5.21, 3.72, 2.354, 5.56)
    p.add("island", 1.12, 0, 2.38, 3.19, 0.902, 3.13)
    p.add("stone", 1.07, 0.902, 2.34, 3.25, 0.958, 3.17)
    p.add("crates", 0, 0, 1.15, 0.49, 0.636, 2.7, "right")
    room.append(p)

    p = Room(
        "Unlet",
        (3.63, 2.86, 3.13),
        "linen",
        "ash",
        (1.85, 2.74, 1.56, 0.191, 0.072, 0.191, 8.36),
        None,
        (),
        (0.744, 0.91, "white"),
    )
    p.add("closet", 2.28, 0, 2.48, 3.63, 2.86, 3.13)
    room.append(p)

    p = Room(
        "Sleeping alcove",
        (4.12, 2.94, 4.52),
        "almond",
        "oak",
        (3.04, 1.675, 3.89, 0.152, 0.237, 0.152, 12.8),
        None,
        (("back", 1.90, 1.801, 1.02, 0.66, 4), ("left", 1.31, 1.71, 0.62, 0.88, 2)),
        None,
        (0.61, 1.55, 3.33, 4.36, "wool"),
    )
    p.add("headboard", 0.74, 0, 4.42, 3.55, 1.001, 4.52)
    p.add("platform", 0.886, 0, 2.211, 2.89, 0.216, 4.42)
    p.add("bedding", 0.962, 0.216, 2.284, 2.816, 0.571, 4.413, soft=0.043)
    p.add("pillow", 1.071, 0.571, 3.826, 1.818, 0.727, 4.292, soft=0.074)
    p.add("pillow", 1.921, 0.571, 3.864, 2.653, 0.746, 4.366, soft=0.081)
    p.add("chest", 2.924, 0, 3.71, 3.53, 0.54, 4.42)
    p.add("closet", 3.54, 0, 1.26, 4.12, 2.94, 3.14, "left")
    room.append(p)

    p = Room(
        "The long table",
        (5.17, 3.02, 5.73),
        "clay",
        "walnut",
        (2.58, 1.981, 2.44, 0.315, 0.139, 0.315, 17.5),
        (1.13, 0.0, 1.09, 1.16),
        (("back", 1.65, 1.647, 0.988, 1.27, 3), ("back", 2.67, 1.647, 0.891, 1.27, 2)),
        (4.16, 0.95, "walnut"),
        (1.27, 1.57, 3.84, 3.48, "rust"),
    )
    p.add("table", 1.50, 0.688, 2.06, 3.64, 0.75, 2.94)
    p.add("oak", 1.703, 0, 2.17, 1.783, 0.688, 2.83)
    p.add("oak", 3.34, 0, 2.17, 3.42, 0.688, 2.83)
    p.add("piano", 0, 0, 2.73, 0.593, 1.244, 4.21, "right")
    p.add("drawers", 1.06, 0, 5.29, 3.01, 0.73, 5.73)
    p.add("books", 4.8, 0, 1.13, 5.17, 2.31, 3.18, "left")
    room.append(p)

    p = Room(
        "Propagation",
        (4.28, 2.97, 3.56),
        "sage",
        "ash",
        (1.431, 2.32, 2.07, 0.127, 0.194, 0.127, 12.6),
        (2.973, 0.666, 1.058, 0.894),
        (("back", 2.88, 1.71, 0.74, 1.094, 4), ("left", 1.69, 1.403, 0.84, 0.51, 1)),
        (0.587, 0.88, "glazed"),
        (1.18, 1.43, 3.22, 3.07, "straw"),
    )
    p.add("chest", 2.37, 0, 0.738, 3.64, 0.666, 1.32)
    p.add("bench", 1.79, 0, 2.877, 3.88, 0.431, 3.56)
    p.add("books", 3.96, 0, 1.25, 4.28, 2.08, 3.56, "left")
    p.add("pots", 1.62, 1.014, 3.30, 3.52, 1.051, 3.56)
    room.append(p)

    p = Room(
        "Screens",
        (4.85, 3.005, 6.39),
        "earth",
        "oak",
        (2.08, 2.207, 1.941, 0.249, 0.29, 0.249, 11.2),
        (0.937, 0.0, 3.08, 0.835),
        (("left", 2.342, 1.85, 0.71, 0.837, 4),),
        (3.92, 1.03, "glazed"),
        (0.88, 0.703, 3.69, 3.44, "straw"),
    )
    p.add("screen", 0, 0, 3.766, 2.89, 2.603, 3.843)
    p.add("header", 0, 2.603, 3.766, 4.85, 3.005, 3.843)
    p.add("bedding", 0.664, 0, 4.16, 2.43, 0.421, 6.22, soft=0.036)
    p.add("table", 1.476, 0.241, 1.805, 2.742, 0.299, 2.479)
    p.add("oak", 1.671, 0, 1.899, 2.511, 0.241, 2.387)
    p.add("bench", 4.164, 0, 1.193, 4.85, 0.481, 2.882, "left")
    room.append(p)

    p = Room(
        "Drawing studio",
        (4.47, 3.05, 5.67),
        "cool",
        "ash",
        (2.278, 2.391, 2.779, 0.656, 0.055, 0.147, 12.8),
        (3.62, 0.781, 4.633, 0.71),
        (("back", 2.071, 1.952, 1.77, 1.33, 5), ("left", 2.53, 1.697, 1.256, 1.012, 1)),
        (0.685, 0.886, "white"),
    )
    p.add("paper", 3.23, 0, 4.321, 4.312, 0.781, 5.532)
    p.add("bookcase", 4.104, 0, 0.91, 4.47, 2.53, 3.671, "left")
    p.add("table", 1.033, 0.692, 2.341, 3.118, 0.767, 3.508)
    p.add("paper", 1.181, 0, 2.478, 1.806, 0.692, 3.322)
    p.add("oak", 2.793, 0, 2.469, 2.877, 0.692, 3.277)
    p.add("notebooks", 1.33, 0.767, 2.609, 2.034, 0.871, 3.091)
    room.append(p)

    p = Room(
        "Vestibule",
        (3.69, 2.92, 6.741),
        "cool",
        "oak",
        (1.95, 2.728, 4.19, 0.261, 0.112, 0.261, 14.6),
        None,
        (("right", 1.652, 1.565, 0.74, 0.964, 4),),
        (2.42, 0.91, "walnut"),
        (1.24, 0.317, 2.456, 5.37, "rust"),
        "stone",
    )
    p.add("wall", 0, 0, 2.743, 1.266, 2.92, 2.894)
    p.add("wall", 3.009, 0, 2.743, 3.69, 2.92, 2.894)
    p.add("header", 1.266, 2.284, 2.743, 3.009, 2.92, 2.894)
    p.add("lockers", 0, 0, 3.247, 0.676, 2.493, 6.118, "right")
    p.add("bench", 0, 0, 1.674, 1.097, 0.557, 2.571)
    room.append(p)

    p = Room(
        "Cove",
        (4.667, 2.92, 4.538),
        "lime",
        "walnut",
        (1.054, 1.876, 3.42, 0.243, 0.31, 0.243, 8.17),
        (0.621, 0.0, 1.42, 1.21),
        (("back", 2.085, 1.678, 1.89, 0.909, 5),),
        (4.02, 0.89, "walnut"),
        (0.697, 0.71, 3.77, 3.874, "blue"),
    )
    p.add("cinnamon", 1.225, 0, 3.377, 3.477, 0.486, 4.234, soft=0.061)
    p.add("cinnamon", 1.225, 0, 4.234, 3.477, 1.025, 4.51, soft=0.055)
    p.add("cinnamon", 3.899, 0, 1.137, 4.435, 0.468, 2.926, "left", 0.038)
    p.add("cinnamon", 4.435, 0, 1.137, 4.667, 0.931, 2.926, "left", 0.039)
    p.add("table", 1.745, 0.369, 1.883, 2.831, 0.424, 2.526)
    p.add("chest", 1.985, 0, 1.993, 2.584, 0.369, 2.44)
    room.append(p)

    p = Room(
        "Play room",
        (4.164, 2.91, 4.572),
        "linen",
        "oak",
        (2.314, 2.365, 2.09, 0.227, 0.17, 0.227, 10.27),
        None,
        (("back", 2.296, 1.688, 0.668, 0.918, 3), ("left", 2.54, 1.54, 0.624, 0.89, 1)),
        (3.546, 0.879, "white"),
        (0.641, 0.934, 3.48, 3.64, "sand"),
    )
    p.add("bookcase", 0, 0, 4.147, 1.468, 1.512, 4.572)
    p.add("bench", 1.589, 0, 3.934, 2.967, 0.43, 4.572)
    p.add("pillow", 1.882, 0.43, 4.019, 2.515, 0.59, 4.436, soft=0.047)
    p.add("crates", 0.632, 0, 1.199, 1.199, 0.538, 1.643)
    p.add("crates", 2.789, 0, 2.307, 3.295, 0.331, 2.751)
    room.append(p)

    p = Room(
        "Correspondence",
        (4.216, 2.963, 4.143),
        "sage",
        "walnut",
        (2.241, 1.927, 1.953, 0.259, 0.157, 0.259, 12.17),
        (3.553, 0.743, 1.967, 0.817),
        (("back", 2.159, 1.916, 1.312, 1.094, 2),),
        None,
    )
    p.add("books", 0, 0, 3.708, 1.25, 2.444, 4.143)
    p.add("books", 3.037, 0, 3.708, 4.216, 2.444, 4.143)
    p.add("table", 1.34, 0.694, 3.24, 2.934, 0.753, 4.128)
    p.add("paper", 1.409, 0, 3.34, 1.95, 0.694, 4.04)
    p.add("oak", 2.714, 0, 3.37, 2.796, 0.694, 4.012)
    p.add("drawers", 3.127, 0, 1.293, 3.976, 0.743, 2.54)
    p.add("notebooks", 1.527, 0.753, 3.42, 2.09, 0.846, 3.779)
    room.append(p)
    # Arcade units are back-to-back in the former condenser house.
    # Keep each one clear of the spine wall beneath the first residential slab.
    p = Room(
        "Basin tea counter",
        (3.641, 4.526, 4.038),
        "almond",
        "walnut",
        (1.852, 2.627, 1.986, 0.814, 0.060, 0.181, 15.82),
        None,
        (),
        None,
        None,
        "stone",
    )
    p.add("drawers", 0, 0, 3.471, 3.641, 0.934, 4.038)
    p.add("stone", 0, 0.934, 3.416, 3.641, 0.985, 4.038)
    p.add("pots", 0, 1.471, 3.701, 3.641, 1.504, 4.038)
    p.add("pots", 0, 1.948, 3.731, 3.641, 1.985, 4.038)
    p.add("cypress", 0, 2.491, 3.468, 3.641, 3.613, 4.038)
    p.add("cypress", 0.179, 0, 1.276, 2.592, 1.031, 2.041)
    p.add("stone", 0.111, 1.031, 1.206, 2.663, 1.094, 2.106)
    room.append(p)

    p = Room(
        "Seed exchange",
        (3.593, 4.424, 3.811),
        "sage",
        "oak",
        (2.161, 2.839, 1.732, 0.342, 0.341, 0.342, 12.14),
        (0.829, 1.013, 1.17, 1.214),
        (("back", 2.351, 2.019, 0.77, 0.991, 4), ("left", 2.023, 2.017, 1.18, 0.897, 1)),
        (0.773, 0.904, "ash"),
        None,
        "stone",
    )
    p.add("crates", 0.283, 0, 0.766, 1.366, 0.954, 1.517)
    p.add("oak", 0.236, 0.954, 0.732, 1.439, 1.013, 1.58)
    p.add("drawers", 1.677, 0, 1.443, 3.593, 1.149, 2.081)
    p.add("seedcases", 3.199, 0, 2.223, 3.593, 2.642, 3.664, "left")
    p.add("paper", 1.333, 0, 3.264, 3.132, 1.071, 3.811)
    p.add("oak", 0, 3.731, 1.162, 3.593, 3.886, 1.27)
    p.add("oak", 0, 3.731, 2.681, 3.593, 3.886, 2.789)
    room.append(p)

    p = Room(
        "Bindery",
        (3.637, 4.489, 4.044),
        "clay",
        "walnut",
        (1.82, 2.312, 2.247, 0.318, 0.223, 0.318, 17.3),
        None,
        (("back", 2.704, 1.887, 1.09, 1.523, 5), ("right", 2.197, 1.974, 0.866, 1.385, 3)),
        None,
        (1.042, 1.412, 3.034, 3.535, "sand"),
    )
    p.add("books", 0, 0, 3.644, 1.887, 3.11, 4.044)
    p.add("bookcase", 0, 0, 1.099, 0.37, 3.094, 3.627, "right")
    p.add("books", 1.901, 0, 3.671, 3.637, 1.037, 4.044)
    p.add("paper", 1.223, 0, 0.877, 2.886, 1.032, 1.676)
    p.add("notebooks", 1.359, 1.032, 1.053, 1.932, 1.214, 1.429)
    p.add("notebooks", 2.286, 1.032, 1.03, 2.722, 1.116, 1.519)
    p.add("oak", 0, 3.61, 3.597, 3.637, 3.727, 4.044)
    room.append(p)

    p = Room(
        "Clay archive",
        (3.593, 4.559, 4.108),
        "linen",
        "ash",
        (1.752, 3.19, 2.394, 0.563, 0.072, 0.296, 14.18),
        None,
        (("back", 2.121, 2.198, 1.566, 1.153, 2),),
        (0.666, 0.816, "walnut"),
        None,
        "stone",
    )
    p.add("plaster", 0.435, 0, 1.02, 1.114, 1.114, 1.645)
    p.add("plaster", 1.198, 0, 1.238, 1.797, 1.344, 1.867)
    p.add("plaster", 2.055, 0, 1.874, 2.839, 1.036, 2.721)
    p.add("pots", 3.163, 1.758, 1.222, 3.593, 1.816, 3.68)
    p.add("pots", 3.163, 2.407, 1.07, 3.593, 2.465, 3.68)
    p.add("cypress", 0, 3.771, 0.031, 3.593, 4.011, 0.31)
    room.append(p)
    assert len(room) == PANELS
    for p in room:
        p.verify()
    return room


if __name__ == "__main__":
    for p in rooms():
        print(p.name, len(p.fittings))

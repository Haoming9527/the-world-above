"""Fit an open axial train line over the survey and reserve six level stops."""

import numpy as np
from scipy.ndimage import maximum_filter1d

from solver import Fit, cubic, samples
from world import (
    ALONG,
    ASSETS,
    EAST,
    EAST_RAIL,
    LENGTH,
    World,
    normal,
    plan_lengths,
    save,
    survey_plan,
    unit,
)

STEP = 10.0
HALF = 57.5
SITES = [
    ("north", -9510.0),
    ("mills", -4250.0),
    ("east", EAST[1]),
    ("orchard", 2670.0),
    ("terrace", 6800.0),
    ("south", 8975.0),
]


def build(world):
    raw = np.asarray(survey_plan("express"))
    axis = np.arange(-LENGTH * 0.5, LENGTH * 0.5 + STEP, STEP)
    target = np.interp(axis, raw[:, 1], raw[:, 0])
    positions = Fit(target)
    positions.smooth(2, 13.0)
    positions.smooth(3, 410.0)
    # A conservative bound in (s,z), accounting for oblique surveyed runs.

    positions.bound(2, STEP**2 / 315.0)
    positions.bound(3, STEP**3 / 15500.0)
    stations = []
    anchors = []
    for name, z in SITES:
        local = np.abs(axis - z) <= 60.0
        slope, s = np.polyfit(axis[local] - z, target[local], 1)
        if name == "east":
            s = EAST[0]
            slope = ALONG[0] / ALONG[1]
        tangent = unit(np.array([slope, 1.0]))
        # Cubic basis support extends two controls beyond either platform end.
        interval = HALF * tangent[1]
        straight = np.abs(axis - z) <= interval + 2 * STEP + 0.5
        positions.fixed[straight] = s + slope * (axis[straight] - z)
        anchors.extend([z - interval, z, z + interval])
        stations.append({"id": name, "point": [s, z], "tangent": tangent.tolist(), "length": 2 * HALF})

    x = positions.solve()

    def v(z):
        return cubic(x, (z + LENGTH * 0.5) / STEP)

    def route(z):
        return np.stack([v(z), z], axis=-1)

    dense = np.linspace(axis[0], axis[-1], int(LENGTH) + 1)
    center = route(dense)
    axis_side = normal(unit(np.gradient(center, axis=0)))
    high = world.height(
        center[:, None, :] + axis_side[:, None, :] * np.arange(-5, 5.1, 1.0)[None, :, None]
    )
    edge = np.maximum(high.max(axis=1), -2.5)
    floor = maximum_filter1d(edge, 31)[::10]
    # Softly prefer a constant viaduct height. A hard, rolling maximum limit
    # leaves space for parapets at road crossings and local terrain undulations.
    target = maximum_filter1d(np.maximum(high[:, 5], -2.5), 39)[::10] + 15.0
    heights = Fit(target)
    heights.smooth(2, 145.0)
    heights.smooth(3, 1340.0)
    heights.bound(1, STEP * 0.032)
    heights.bound(2, STEP**2 / 1450.0)
    heights.lower(0, floor + 12.3)
    for site in stations:
        s, z = site["point"]
        straight = np.abs(axis - z) <= HALF * site["tangent"][1] + 2 * STEP + 0.5
        h = EAST_RAIL if site["id"] == "east" else np.ceil(np.max(target[straight]) * 2) / 2.0
        heights.fixed[straight] = h
        if np.max(floor[straight]) + 12.3 > h:
            print(site["id"], "clearance conflict", np.max(floor[straight]), h)
    h = heights.solve()

    def profile(z):
        return cubic(h, (z + LENGTH * 0.5) / STEP)

    z = samples(axis[0], axis[-1], anchors, 8.0)
    path = np.column_stack([v(z), z, profile(z)]).round(5)
    for site in stations:
        center = site["point"][1]
        index = int(np.argmin(np.abs(z - center)))
        site["point"] = path[index].tolist()
        site["tangent"] = np.asarray(site["tangent"]).round(10).tolist()
        site["index"] = index
    exclude = world.exclude(path, stations)
    report = {"points": path.tolist(), "stations": stations, "exclude": exclude}
    clearance = profile(dense) - edge
    print("clearance", np.percentile(clearance, [0, 1, 10, 50, 90, 99, 100]))
    flat, real = plan_lengths(path)
    print("length", real.sum(), "grade", np.max(abs(np.diff(path[:, 2]) / flat)))
    print("excluded", len(exclude), exclude)
    print(stations)
    save(ASSETS / "express.json", report)
    return report


if __name__ == "__main__":
    build(World())

"""Waterway crossings. The top of each ribbon is a traversable finished surface."""

import numpy as np
import shapely

from solver import samples
from world import (
    ACROSS,
    ALONG,
    ASSETS,
    BRIDGE,
    World,
    normal,
    save,
    survey_plan,
    unit,
)

# Crossing IDs correspond to the earlier planning table in order along z.
# The old gorge crossing (index 3) ended on a blind cliff after regrading.
# Service now uses the neighbouring works and wetlands crossings.
CONFIG = {
    0: ("weir", 12.0, 207, 245),
    1: ("locks", 8.6, 159, 143),
    2: ("works", 7.2, 136, 161),
    4: ("wetlands", 4.8, 163, 152),
    5: ("gardens", 10.0, 140, 143),
    6: ("library", 5.6, 145, 161),
    7: ("east", 8.6, 160, 200),
    8: ("nursery", 12.0, 165, 166),
    9: ("island", 8.6, 145, 149),
}
HEIGHT = 5.4
DEPTH = 1.65
MAX_SLOPE = 0.0485
EASE = 9.0


def ramp(t, length):
    """Unit run with nine-metre parabolic vertical curves at both landings."""
    k = EASE
    return np.where(
        t < k,
        0.5 * t * t / k,
        np.where(t > length - k, length - k - 0.5 * (length - t) ** 2 / k, t - 0.5 * k),
    ) / (length - k)


def solve_bank(world, mid, axis, target, crest, width):
    # Put the end of the approach on dry land. Search within one span of
    # the planned abutment for a point requiring the least transverse filling.
    t = np.arange(0.0, target + 46.0)
    cross = np.linspace(-width * 0.5, width * 0.5, 13)
    pos = mid + t[:, None, None] * axis + cross[None, :, None] * normal(axis)
    ground = world.height(pos)
    edge = np.max(ground, axis=1)
    score = np.inf
    result = None
    for end in range(target - 29, target + 46):
        if np.min(ground[end]) < -0.08:
            continue
        h = np.round(ground[end, len(cross) // 2] + 0.08, 4)
        if abs(h - HEIGHT) > MAX_SLOPE * (end - crest - EASE) or h > 6.2:
            continue
        top = HEIGHT + (h - HEIGHT) * ramp(np.maximum(t[: end + 1] - crest, 0.0), end - crest)
        if (
            np.min(top[:-12] - edge[: end - 11]) < 0.04
            or np.min(top - ground[: end + 1, len(cross) // 2]) < 0.04
        ):
            continue
        candidate = abs(end - target) * 0.019 + np.ptp(ground[end]) * 1.1 + abs(h - 0.4) * 0.08
        if candidate < score:
            score = candidate
            result = end, h
    if result is None:
        raise ValueError("No suitable landing at " + str(mid))
    return result


def crossing(world, i, source):
    name, width, a, b = CONFIG[i]
    mid = np.asarray(source["center"])
    axis = unit(np.diff(np.asarray(source["ends"])[:, :2], axis=0)[0])
    if name == "east":
        mid, axis = BRIDGE, ACROSS
    if name == "wetlands":
        # Keep the wet bank road on the west side of an older packing house.
        mid = np.array([-74.023536, -1764.971634])
        axis = unit(np.array([-0.76040597, 0.64944805]))
    # The fairway is measured normal to the shipping channel, so skew spans
    # require a wider structural opening than a perpendicular one.
    offsets = np.arange(-110, 111)
    test = mid + axis * offsets[:, None]
    delta = shapely.distance(shapely.points(test), world.canal)
    dry = offsets[delta <= 31]
    crest0 = max(int(-dry.min()) + 4, 35)
    crest1 = max(int(dry.max()) + 4, 35)
    if name == "east":
        h0, h1 = 0.08, 3.75
        w0, w1 = 156.0, 184.0
    else:
        a, h0 = solve_bank(world, mid, -axis, a, crest0, width)
        b, h1 = solve_bank(world, mid, axis, b, crest1, width)
        w0, w1 = float(a), float(b)
    s = samples(-float(a), float(b), [-w0, -crest0, 0, crest1, w1], 4.0)
    z0 = np.clip(-s - crest0, 0, w0 - crest0)
    z1 = np.clip(s - crest1, 0, w1 - crest1)
    h = HEIGHT + (h0 - HEIGHT) * ramp(z0, w0 - crest0) + (h1 - HEIGHT) * ramp(z1, w1 - crest1)
    xy = mid + s[:, None] * axis
    line = shapely.LineString(xy)
    exclude = sorted(map(int, world.query(line, width * 0.5 + 1.25)))
    span = np.searchsorted(s, [-crest0, crest1]).tolist()
    result = {
        "id": name,
        "width": width,
        "points": np.column_stack([xy, h]).round(5).tolist(),
        "span": span,
        "depth": DEPTH,
        "exclude": exclude,
    }
    if name == "east":
        # The step-free exit from the transfer court turns toward the inland
        # side, under the local station. Start tangent to its north edge.
        along = np.arange(4.0, 29.0)
        center = mid + 193.0 * axis
        path = center - along[:, None] * ALONG
        end = world.height(path[-1]) + 0.08
        finish = h1 + (end - h1) * ramp(np.clip(along - 5.0, 0.0, 23.0), 23.0)
        result["ramp"] = np.column_stack([path, finish]).round(5).tolist()
    print(
        name,
        "span",
        crest0 + crest1,
        "endpoints",
        result["points"][0],
        result["points"][-1],
        "grade",
        round(np.max(abs(np.diff(h) / np.diff(s))), 4),
        "exclude",
        exclude,
    )
    return result


def build(world):
    source = survey_plan("bridges")
    bridges = [crossing(world, i, source[i]) for i in CONFIG]
    save(ASSETS / "bridges.json", bridges)
    return bridges


if __name__ == "__main__":
    build(World())

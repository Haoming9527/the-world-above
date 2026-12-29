"""Check the delivered network against the shipped height and occupancy surveys."""

import json

import networkx as nx
import numpy as np
import shapely

from clearance import streets
from streets import node, portals, sockets, terrain_check
from world import (
    ASSETS,
    PERIOD,
    RADIUS,
    RIVER,
    World,
    normal,
    plan_lengths,
    read,
    unit,
    wrap,
    xyz,
)


def densify(p, step=0.5):
    """Samples on every segment, keeping the exact vertex identities."""
    length = np.linalg.norm(np.diff(p, axis=0), axis=1)
    assert np.min(length) > 0
    n = np.ceil(length / step).astype(int)
    start = np.r_[0, n.cumsum()]
    i = np.repeat(np.arange(len(n)), n)
    t = (np.arange(start[-1]) - start[i]) / n[i]
    return np.vstack([p[i] + (p[i + 1] - p[i]) * t[:, None], p[-1]]), start


def survey_section(world, p, half):
    side = normal(unit(np.gradient(p[:, :2], axis=0)))
    points = p[:, None, :2] + side[:, None, :] * np.linspace(-half, half, 29)[None, :, None]
    return world.height(points)


def rail(world, name):
    data = read(ASSETS / (name + ".json"))
    points = np.asarray(data["points"])
    closed = name == "rim"
    axis = 0 if closed else 1
    assert np.all(np.diff(points[:, axis]) > 0)
    if closed:
        assert np.linalg.norm(xyz(points[0]) - xyz(points[-1])) < 0.0001
        assert np.allclose(points[0], [4.0, -48.0, 9.0])
        assert abs(points[-1, 0] - points[0, 0] - PERIOD) < 0.00001
    else:
        assert points[0, 1] == -10240.0 and points[-1, 1] == 10240.0
    flat, length = plan_lengths(points)
    ds, dz, dh = np.diff(points, axis=0).T
    heading = np.unwrap(np.arctan2(ds * (1.0 - 0.5 * (points[1:, 2] + points[:-1, 2]) / RADIUS), dz))
    yaw = np.diff(heading)
    run = 0.5 * (flat[1:] + flat[:-1])
    grade = dh / flat
    radius = 1.0 / np.max(np.abs(yaw / run))
    vert = 1.0 / np.max(np.abs(np.diff(grade) / run))
    assert np.max(np.abs(grade)) < (0.046 if closed else 0.033)
    assert radius > (175 if closed else 300)
    assert vert > (1000 if closed else 1400)
    if closed:
        assert length.max() <= 7.01
    else:
        assert dz.max() <= 8.001
    physical = []
    platform_error = 0.0
    for st in data["stations"]:
        index = st["index"]
        center = points[index]
        assert np.array_equal(st["point"], center)
        tangent = np.asarray(st["tangent"])
        assert abs(np.linalg.norm(tangent) - 1) < 1.0e-8
        assert st["length"] == 115.0
        local = points - center
        if closed:
            local[:, 0] = wrap(local[:, 0])
        q = local[np.abs(local[:, axis]) <= 57.5 * tangent[axis] + 0.0001]
        lateral = np.abs(q[:, :2] @ normal(tangent))
        along = q[:, :2] @ tangent
        platform_error = max(platform_error, float(lateral.max()))
        assert len(q) >= 14 and lateral.max() < 0.00003
        assert np.all(q[:, 2] == 0)
        assert abs(along.min() + 57.5) < 0.00003 and abs(along.max() - 57.5) < 0.00003
        true_len = 115.0 * np.hypot(tangent[0] * (1 - center[2] / RADIUS), tangent[1])
        physical.append(true_len)
        assert not any(t["start"] <= index <= t["end"] for t in data.get("tunnels", []))
    assert min(physical) >= 109.0
    assert world.exclude(points, data["stations"]) == data["exclude"]

    dense, idx = densify(points)
    section = survey_section(world, dense, 7.0 if closed else 5.0)
    daylight = np.ones(len(dense), bool)
    tunnels = []
    for tunnel in data.get("tunnels", []):
        a, b = tunnel["start"], tunnel["end"]
        i, j = tunnel["inside"]
        assert a < i < j < b
        daylight[idx[a] : idx[b] + 1] = False
        core = slice(idx[i], idx[j] + 1)
        cover = section[core] - dense[core, 2, None] - 7.5
        assert cover.min() > 0.05, (tunnel["id"], cover.min())
        tunnels.append(
            {
                "name": tunnel["id"],
                "lengthM": round(float(length[a:b].sum()), 3),
                "minimumCoverAboveCrownM": round(float(cover.min()), 3),
            }
        )
    dry = dense[daylight, 2] - np.maximum(section[daylight].max(axis=1), RIVER)
    assert dry.min() > (3.5 if closed else 12.0), dry.min()
    result = {
        "anchors": len(points),
        "stations": len(physical),
        "lengthM": round(float(length.sum()), 3),
        "maxGrade": round(float(np.max(np.abs(grade))), 6),
        "minimumPlanRadiusM": round(float(radius), 2),
        "minimumVerticalRadiusM": round(float(vert), 2),
        "shortestPhysicalPlatformM": round(float(min(physical)), 3),
        "maxHorizontalPlatformErrorM": round(platform_error, 7),
        "openRailClearanceM": np.round([dry.min(), dry.max()], 3).tolist(),
        "homeExclusions": len(data["exclude"]),
        "tunnels": tunnels,
    }
    return result


def spans(world):
    items = read(ASSETS / "bridges.json")
    counts = []
    worst = 0.0
    gaps = []
    stem = []
    for item in items:
        pts = np.asarray(item["points"])
        route = shapely.LineString(pts[:, :2])
        assert len(world.query(route, item["width"] * 0.5 + 1.25)) == 0
        assert route.crosses(world.canal)
        i, j = item["span"]
        assert 0 < i < j < len(pts)
        lane = shapely.LineString(pts[i : j + 1, :2])
        assert lane.crosses(world.canal)
        counts.append(lane.length)
        # The central clearance is measured in the local vertical, toward the axle.
        assert np.ptp(pts[i : j + 1, 2]) < 0.00001
        gap = pts[i, 2] - item["depth"] - RIVER
        gaps.append(gap)
        assert gap >= 6.0
        pp, idx = densify(pts, 0.4)
        lane_offset = shapely.distance(shapely.points(pp[:, :2]), world.canal)
        assert lane_offset[: idx[i]].min() > 28 and lane_offset[idx[j] + 1 :].min() > 28
        flat, _ = plan_lengths(pts)
        grade = np.max(np.abs(np.diff(pts[:, 2])) / flat)
        assert grade < 0.05
        worst = max(worst, grade)
        center_gap = pp[:, 2] - world.height(pp[:, :2])
        assert center_gap.min() > 0.027, (item["id"], center_gap.min())
        assert abs(center_gap[0] - 0.08) < 0.001
        if item["id"] == "east":
            ramp = np.asarray(item["ramp"])
            length, _ = plan_lengths(ramp)
            ramp_grade = np.max(np.abs(np.diff(ramp[:, 2])) / length)
            assert ramp_grade < 0.05
            assert ramp[0, 2] == pts[-1, 2]
            assert route.distance(shapely.Point(ramp[0, :2])) < item["width"] / 2.0
            end_gap = ramp[-1, 2] - world.height(ramp[-1, :2])
            assert abs(end_gap - 0.08) < 0.001
            assert np.min(ramp[:, 2, None] - survey_section(world, ramp, 1.5)) > 0.03
        else:
            assert abs(center_gap[-1] - 0.08) < 0.001
        stem.extend([center_gap[0], center_gap[-1] if item["id"] != "east" else end_gap])
    return {
        "count": len(items),
        "openingRangeM": np.round([min(counts), max(counts)], 2).tolist(),
        "minUnderdeckAboveWaterM": round(min(gaps), 2),
        "maxDeckGrade": round(float(worst), 5),
        "exitRampGrade": round(float(ramp_grade), 5),
        "pavementTieInOffsetsM": np.round([min(stem), max(stem)], 4).tolist(),
    }


def exchange(world):
    """Sight the critical gaps at the canal and the two-level interchange."""
    express = read(ASSETS / "express.json")
    local = read(ASSETS / "rim.json")
    upper = np.asarray(express["points"])
    lower = np.asarray(local["points"])
    court = next(b for b in read(ASSETS / "bridges.json") if b["id"] == "east")
    rim = shapely.LineString(lower[: local["tunnels"][0]["start"], :2])
    axial = shapely.LineString(upper[:, :2])
    cross = rim.intersection(axial)
    assert cross.geom_type == "Point"
    h1 = np.interp(cross.y, upper[:, 1], upper[:, 2])
    h2 = np.interp(cross.x, lower[:, 0], lower[:, 2])
    # Allow two metres of structure below an upper track and a train aperture
    # extending 7.5 m above the lower track, with room between them for services.
    free = h1 - h2 - 2.0 - 7.5
    assert free >= 2.99
    long = next(s for s in express["stations"] if s["id"] == "east")
    short = next(s for s in local["stations"] if s["id"] == "east")
    assert abs(np.dot(long["tangent"], short["tangent"])) < 1.0e-8
    end = np.asarray(court["points"][-1])
    offset = end[:2] - long["point"][:2]
    assert abs(np.dot(offset, long["tangent"])) < 0.001
    assert 16.0 < np.linalg.norm(offset) < 16.1
    ramp = np.asarray(court["ramp"])
    head = np.min(np.interp(ramp[:, 0], lower[:, 0], lower[:, 2]) - 2.0 - ramp[:, 2])
    assert head > 3.0
    boat = rim.intersection(world.canal)
    assert boat.geom_type == "Point"
    assert 279.0 < boat.x < 321.0
    water = lower[(lower[:, 0] >= 266.0) & (lower[:, 0] <= 336.0), 2].min() - 2.0 - RIVER
    assert water >= 6.0
    return {
        "crossingSZ": np.round([cross.x, cross.y], 3).tolist(),
        "trackSeparationM": round(float(h1 - h2), 3),
        "spareAboveLowerApertureM": round(float(free), 3),
        "minimumRampHeadroomM": round(float(head), 3),
        "canalCrossingSZ": np.round([boat.x, boat.y], 3).tolist(),
        "minimumRailUnderdeckAboveWaterM": round(float(water), 3),
    }


def walking(world):
    graph = nx.Graph()
    positions = []
    rows = []
    widths = []
    kinds = []
    for kind, width, points in streets():
        assert kind in (0, 1, 2, 3) and width >= 1.1 and len(points) > 1
        assert np.max(np.abs(points[:, 0])) <= PERIOD * 0.5 + 1.0 / 6.0 + 0.05
        assert np.max(np.abs(points[:, 1])) <= 10240.0
        positions.extend(points)
        graph.add_edges_from(zip(map(node, points[:-1, :2]), map(node, points[1:, :2])))
        rows.append(np.stack([points[:-1, :2], points[1:, :2]], axis=1))
        widths.extend([width] * (len(points) - 1))
        kinds.extend([kind] * (len(points) - 1))
    p = np.array(positions)
    assert np.max(np.abs(p[:, 2] - world.height(p[:, :2]))) <= 0.050001
    n = len(rows)
    rows = np.concatenate(rows)
    assert graph.size() == len(rows), "Duplicate street"
    lines = shapely.linestrings(rows)
    widths = np.array(widths)
    kinds = np.array(kinds)
    a, b = world.tree.query(lines, predicate="dwithin", distance=7.0)
    offset = shapely.distance(lines[a], world.blocks[b]) - widths[a] * 0.5
    assert offset.min() > 0.26
    cut = shapely.distance(lines, portals()) - widths * 0.5
    assert cut.min() >= 7.5
    groups = [
        terrain_check(world, rows[i : i + 4500], widths[i : i + 4500] * 10.0, 0.83)
        for i in range(0, len(rows), 4500)
    ]
    wet, grade = (np.concatenate(t) for t in zip(*groups))
    assert wet.min() > RIVER + 2.0
    hard = (kinds == 1) | (kinds == 2)
    assert grade[hard].max() < 0.20, grade[hard].max()
    assert grade.max() < 0.40
    gates = {name: node(center) for name, center, _, _ in sockets()}
    assert all(x in graph for x in gates.values())
    tips = [x for x, d in graph.degree() if d == 1]
    assert set(tips) <= set(gates.values())
    assert nx.number_connected_components(graph) == 2
    for bridge in read(ASSETS / "bridges.json"):
        name = bridge["id"]
        if name == "east":
            continue
        graph.add_edge(gates[name + "A"], gates[name + "B"])
    assert nx.is_connected(graph)
    return {
        "strips": n,
        "vertices": len(p),
        "junctions": graph.number_of_nodes(),
        "segments": len(rows),
        "planLengthKm": round(float(shapely.length(lines).sum()) * 0.001, 3),
        "gateCount": len(gates),
        "unattachedEnds": 0,
        "minHouseSetbackM": round(float(offset.min()), 3),
        "minimumTunnelCutSetbackM": round(float(cut.min()), 3),
        "minimumBankFreeboardM": round(float(wet.min() - RIVER), 3),
        "steepestRoadGrade": round(float(grade[hard].max()), 4),
        "steepestPathGrade": round(float(grade.max()), 4),
    }


def validate(world):
    return {
        "express": rail(world, "express"),
        "rim": rail(world, "rim"),
        "bridges": spans(world),
        "east": exchange(world),
        "streets": walking(world),
        "totalBytes": sum(
            (ASSETS / name).stat().st_size
            for name in ("express.json", "rim.json", "bridges.json", "streets.bin")
        ),
    }


if __name__ == "__main__":
    print(json.dumps(validate(World()), indent=2))

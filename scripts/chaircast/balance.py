"""Measure the decoded pullover in the same chair coordinates as the solver."""

import gzip
import json
import struct

import numpy as np
from pattern import EXTENT, chair_shell, nearest, solver


def survey(path, work, source, data):
    raw = gzip.decompress(path.read_bytes())
    count, _ = struct.unpack_from("<II", raw)
    if source.min() < 0 or source.max() >= count:
        raise ValueError("Incomplete correspondence between knit and cooked surface")
    xyz = np.frombuffer(raw, "<i2", count * 3, offset=8).reshape(3, count).T
    p = xyz[source] / 50000 + [0, 0.5, 0]
    shade = (
        np.frombuffer(raw, "i1", count * 3, offset=8 + count * 6).reshape(3, count).T
    )
    n = shade[source].astype(float)
    n /= np.linalg.norm(n, axis=1, keepdims=True)

    chair, labels = chair_shell(work)
    d, face, normal = nearest(solver(work), p, chair)
    seen = np.array(labels)[face]
    # The outer fibres can carry load on an upward-facing support.
    # A close vertical wall, a reverse-facing lip or the facing panel alone
    # cannot account for the hang. Full triangle tests run separately.
    support = (d <= 0.003) & (normal[:, 1] > 0.4)
    palm = support & (seen == "Palm rest")
    back = support & np.isin(
        seen, ["Bow-backed lumbar pad", "Turned piping", "Bow support"]
    )
    if not back.any() or not palm.any():
        raise ValueError("Missing support on the chair back or arm")

    u, v, layer = data["uv"].T
    stop = int(u[palm].max())
    if stop >= EXTENT:
        raise ValueError("No free cuff below the arm")
    end = u == EXTENT
    vector = p[end].mean(0) - p[u == stop].mean(0)
    drop = -vector[1]
    if drop <= 0:
        raise ValueError("Unsupported cuff does not descend")
    # Measure a fixed length at the end for comparisons with other releases.
    tip = u > EXTENT - 10
    side = [p[end & (layer == k)] for k in (0, 1)]
    # The pattern emits each panel in increasing v at the opening.
    for k in (0, 1):
        if not np.all(np.diff(v[end & (layer == k)]) > 0):
            raise ValueError("Wrist point order changed")
    gap = np.linalg.norm(side[1] - side[0], axis=1)
    # Distinguish a narrow folded footprint from actual shortening. Compare
    # the projected width to the loaded course and that to its rest length.
    i, j, rest = data["edges"].T
    i, j = i.astype(int), j.astype(int)
    span = (u[i] == stop) & (u[j] == stop) & (layer[i] == 0) & (layer[j] == 0)
    along = span & (np.abs(v[i] - v[j]) == 1)
    length = np.linalg.norm(p[i[along]] - p[j[along]], axis=1).sum()
    width = np.ptp(p[(u == stop) & (layer == 0), 0])
    report = {
        "bearingVertices": {
            name: int((support & (seen == name)).sum())
            for name in np.unique(seen[support])
        },
        "lastPalmRow": stop,
        "dropMm": float(drop * 1000),
        "driftXZmm": (vector[::2] * 1000).tolist(),
        "tiltDegrees": float(np.degrees(np.arctan2(np.linalg.norm(vector[::2]), drop))),
        "tipAbsNormalYMedianP90": np.percentile(np.abs(n[tip, 1]), [50, 90]).tolist(),
        "rimSeparationMm": np.percentile(gap * 1000, [0, 50, 100]).tolist(),
        "loadedWidthMm": float(width * 1000),
        "loadedArcMm": float(length * 1000),
        "restArcMm": float(rest[along].sum() * 1000),
    }
    (work / "balance.json").write_text(json.dumps(report, indent=2) + "\n")
    print("Pullover balance", json.dumps(report))
    return report

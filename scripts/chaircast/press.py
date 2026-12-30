"""Smooth both wool layers while preserving support on the chair."""

from pathlib import Path

import numpy as np
from pack import smooth
from pattern import chair_shell, nearest, solver
from scipy import sparse
from scipy.optimize import minimize
from scipy.spatial import cKDTree


def influence(x, y, scale):
    """Compact Wendland C2 field shared by the face and folded lining."""
    radius = scale * 2.5
    weights = cKDTree(x).sparse_distance_matrix(
        cKDTree(y), radius, output_type="coo_matrix"
    )
    t = np.minimum(1, weights.data / radius)
    weights.data = (1 - t) ** 4 * (1 + 4 * t)
    return weights.tocsr()


def press(raw, p, faces, dist, kernel, tris):
    # Test vertices, edge midpoints and both diagonals. Packing chooses
    # the shorter diagonal after the final relaxation.
    a, b = faces.ravel(), np.roll(faces, -1, axis=1).ravel()
    edge = a < b
    a, b = a[edge], b[edge]
    keep = np.flatnonzero(dist < 0.023)
    a = np.r_[keep, a, faces[:, 0], faces[:, 1]]
    b = np.r_[keep, b, faces[:, 2], faces[:, 3]]
    close = np.minimum(dist[a], dist[b]) < 0.022
    a, b = a[close], b[close]
    probes = 0.5 * (raw[a] + raw[b])
    d, _, normal = nearest(kernel, probes, tris)
    gap = d + np.einsum("ij,ij->i", 0.5 * (p[a] + p[b]) - probes, normal)
    active = (gap < 0.009) & (d > 0.001)
    a, b, gap, normal = a[active], b[active], gap[active], normal[active]

    # Preserve a thin layer of pile and allow extra clearance around the
    # tight turn at the end of the palm rest. Dimensions are chair-local.
    target = 0.00086 - gap + 0.00115 * np.clip((probes[active, 2] - 0.29) / 0.04, 0, 1)
    count = len(a)
    sample = sparse.csr_matrix(
        (np.full(count * 2, 0.5), (np.tile(np.arange(count), 2), np.r_[a, b])),
        shape=(count, len(p)),
    )

    # In the dual problem each variable is a nonnegative normal pressure.
    # Spread its motion over the fabric, then sample at the contacts again.
    # The diagonal term models compliance of the compressed pile.
    spread = influence(p, p, 0.028) @ sample.T
    response = (sample @ spread).tocoo()
    response.data *= np.einsum("ij,ij->i", normal[response.row], normal[response.col])
    response = response.tocsr() + sparse.eye(count) * 0.015

    def potential(load):
        displacement = response @ load
        return 0.5 * load @ displacement - target @ load, displacement - target

    fit = minimize(
        potential,
        np.zeros(count),
        method="L-BFGS-B",
        jac=True,
        bounds=[(0, None)] * count,
        options={"gtol": 1e-5, "ftol": 1e-13, "maxiter": 300},
    )
    if not fit.success:
        raise ValueError(f"Unsettled contact pressure, {fit.message}")
    return p + spread @ (fit.x[:, None] * normal)


def crown(p, prior):
    # The sawn end is only a few samples wide. Its side and top normals
    # diverge sharply. Carry the layers together around that corner.
    # Centre, radius and elevation come from the post in furniture.js.
    x, y, z = prior.T
    radius = np.hypot(x - 0.304, z + 0.346)

    def cut(x):
        q = np.clip(x, 0.0, 1.0)
        return q * q * (3 - 2 * q)

    upper = cut((y - 0.762) / 0.038) * cut((0.076 - radius) / 0.039)
    cap = cut((0.049 - radius) / 0.028)
    top = 0.824 + 0.0039 + 0.48 * (y - 0.808)
    lift = (top - y).clip(0, 0.030) * cap
    widen = (
        0.0021
        * np.exp(-(((radius - 0.017) / 0.017) ** 2))
        * cut((0.827 - y) / 0.019)
        * cut((y - 0.754) / 0.032)
    )
    turn = prior.copy()
    turn[:, 0] += widen * (x - 0.304) / np.maximum(radius, 0.014)
    turn[:, 2] += widen * (z + 0.346) / np.maximum(radius, 0.014)
    turn[:, 1] += lift
    return p + (turn - p) * upper[:, None]


def support(raw, faces, rounds=8, *, out=Path("art")):
    kernel = solver(out)
    tris, _ = chair_shell(out)
    dist, _, normal = nearest(kernel, raw, tris)
    prior = smooth(raw, faces, rounds)
    # The dynamics use a generous margin for collision detection. Release
    # the excess only where the nearest chair surface carried the garment.
    touched = dist < 0.0096
    reach = influence(prior, prior[touched], 0.026)
    motion = -reach @ (normal[touched] * np.minimum(0.0079, dist[touched])[:, None])
    trial = prior + motion / np.maximum(2.9, np.asarray(reach.sum(1)))
    return crown(press(raw, trial, faces, dist, kernel, tris), prior)

"""Quadratic alignment fitting with finite-difference geometric constraints."""

import itertools

import clarabel
import numpy as np
from scipy import sparse


def difference(n, order, periodic=False):
    m = sparse.eye(n, format="csr")
    for _ in range(order):
        m = (m[np.r_[1:n, 0]] - m) if periodic else (m[1:] - m[:-1])
    return m


class Fit:
    """Fit ordinates at regular intervals, preserving exact station tangents."""

    def __init__(self, target, periodic=False, weight=1.0):
        self.target = np.asarray(target)
        n = len(target)
        self.d = [difference(n, i, periodic) for i in range(4)]
        self.penalty = sparse.diags(np.broadcast_to(weight, (n,)), format="csc")
        self.q = -self.penalty @ self.target
        self.ineq = []
        self.rhs = []
        self.fixed = np.full(n, np.nan)

    def smooth(self, order, weight):
        d = self.d[order]
        self.penalty = self.penalty + d.T @ (
            d.multiply(np.broadcast_to(weight, (d.shape[0],))[:, None])
        )

    def lower(self, order, values):
        b = np.broadcast_to(values, (self.d[order].shape[0],))
        use = np.isfinite(b)
        self.ineq.append(-self.d[order][use])
        self.rhs.append(-b[use])

    def upper(self, order, values):
        b = np.broadcast_to(values, (self.d[order].shape[0],))
        use = np.isfinite(b)
        self.ineq.append(self.d[order][use])
        self.rhs.append(b[use])

    def bound(self, order, magnitude):
        self.lower(order, -magnitude)
        self.upper(order, magnitude)

    def solve(self):
        fixed = np.isfinite(self.fixed)
        a = sparse.vstack([self.d[0][fixed], *self.ineq], format="csc")
        b = np.concatenate([self.fixed[fixed], *self.rhs])
        m = int(fixed.sum())
        cones = [clarabel.ZeroConeT(m), clarabel.NonnegativeConeT(len(b) - m)]
        settings = clarabel.DefaultSettings()
        settings.verbose = False
        settings.max_threads = 1
        settings.max_iter = 150
        # Solve for deviations, keeping squared travel in metres well conditioned.
        p = self.penalty.tocsc()
        residual = self.q + p @ self.target
        solver = clarabel.DefaultSolver(
            sparse.triu(p, format="csc"), residual, a, b - a @ self.target, cones, settings
        )
        r = solver.solve()
        if str(r.status) not in ("Solved", "AlmostSolved"):
            raise ValueError(str(r.status))
        result = np.asarray(r.x) + self.target
        result[fixed] = self.fixed[fixed]
        return result


def cubic(values, t, periodic=False):
    """Cardinal cubic B-spline. Linearly continue the end tangents on an open line."""
    t = np.asarray(t)
    i = np.floor(t).astype(int)
    x = t - i
    j = i[..., None] + np.arange(-1, 3)
    if periodic:
        coeff = values[j % len(values)]
    else:
        k = j.clip(0, len(values) - 1)
        coeff = values[k] + (j - k) * np.where(j < 0, values[1] - values[0], values[-1] - values[-2])
    a, b, c, d = np.moveaxis(coeff, -1, 0)
    return (
        (1.0 - x) ** 3 * a
        + (4.0 + x * x * (-6.0 + 3 * x)) * b
        + (1.0 + 3 * x * (1.0 + x - x * x)) * c
        + x * x * x * d
    ) / 6.0


def samples(start, stop, anchors, step):
    cut = np.unique(np.r_[start, anchors, stop])
    return np.concatenate(
        [np.linspace(a, b, int(np.ceil((b - a) / step)) + 1)[:-1] for a, b in itertools.pairwise(cut)]
        + [[stop]]
    )

"""Static finish for the suspended knit after the particle drape."""

import numpy as np
from pattern import ARM, EXTENT, H, chair_shell, nearest, solver
from scipy import sparse
from scipy.optimize import minimize
from scipy.spatial import cKDTree
from scipy.special import erf

WEIGHT = 9.807 * H**2 * 0.315


def smooth(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def links(data, free):
    i, j, rest = data["edges"].T
    i, j = i.astype(int), j.astype(int)
    keep = free[i] + free[j] > 0
    return i[keep], j[keep], rest[keep], data["K"][keep]


def assemble(i, j, gradient, count):
    """Scatter equal and opposite spring gradients to particles."""
    return np.array(
        [
            np.bincount(i, weights=g, minlength=count)
            - np.bincount(j, weights=g, minlength=count)
            for g in gradient.T
        ]
    ).T


def arrange(p, dist):
    # Feed the collar around the outside corner of the chair. Across the
    # top of this arc each horizontal path retains its material length.
    x, y, z = p.T
    front = (
        smooth((dist - 0.010) / 0.028)
        * smooth((y - 0.475) / 0.045)
        * smooth((0.843 - y) / 0.035)
    )
    front *= smooth((z + 0.336) / 0.074) * smooth((0.366 - z) / 0.128)
    wrist = (
        smooth((dist - 0.010) / 0.032)
        * smooth((z - 0.238) / 0.064)
        * smooth((0.643 - y) / 0.044)
    )
    free = np.maximum(front, 0.52 * wrist)
    turn = 0.051
    outer = (
        smooth((y - 0.571) / 0.211)
        * smooth((-0.11 - z) / 0.110)
        * smooth((dist - 0.006) / 0.031)
    )
    u = np.maximum(x - 0.318, 0)
    theta = np.minimum(u / turn, 1.23)
    dx = turn * np.sin(theta) + (u - turn * theta) * np.cos(theta) - u
    dy = turn * (np.cos(theta) - 1) - (u - turn * theta) * np.sin(theta)
    moved = p + outer[:, None] * np.array([dx, dy, 0 * z]).T
    free = np.maximum(free, outer * 0.94 * smooth((x - 0.335) / 0.068))

    # Set one loose diagonal tuck as an initial condition for the solve.
    # The in-plane draw-in approximates the arc length used by this fold.
    reach = (
        smooth((dist - 0.010) / 0.025)
        * smooth((y - 0.475) / 0.13)
        * smooth((0.84 - y) / 0.07)
    )
    reach *= (
        smooth((z + 0.313) / 0.071)
        * smooth((-0.012 - z) / 0.084)
        * smooth((0.378 - x) / 0.105)
    )
    radius, amount = 0.044, 0.029
    u = (x - 0.246 + 0.395 * (y - 0.680)) / radius
    height = amount * np.exp(-u * u)
    draw = amount**2 / radius * (0.31 * erf(1.414 * u) - 0.50 * u * np.exp(-2 * u * u))
    moved += reach[:, None] * np.array([0.006 - draw, 0.18 * height, height]).T
    return moved, free


def hang(raw, data, dist):
    p, free = arrange(raw, dist)
    # A shared field for all layers keeps the folds coherent. Use a longer
    # scale along the hang to suppress buckling at the particle pitch.
    q = p / (np.array([0.032, 0.061, 0.061]) * 0.99)
    centers = np.unique(np.rint(q[free > 0.4]), axis=0)
    basis = cKDTree(q).sparse_distance_matrix(
        cKDTree(centers), 2.1, output_type="coo_matrix"
    )
    basis.data = np.exp(-1.7 * basis.data**2) * free[basis.row]
    basis = basis.tocsr()
    i, j, rest, stiffness = links(data, free)
    edge = p[i] - p[j]
    force = np.zeros_like(p)
    force[:, 1] = WEIGHT
    tether = 2.0

    def potential(a):
        delta = basis @ a.reshape(-1, 3)
        vectors = edge + delta[i] - delta[j]
        length = np.linalg.norm(vectors, axis=1)
        stretch = length - rest
        elastic = 0.5 * (stiffness * stretch**2).sum()
        gravity = WEIGHT * delta[:, 1].sum()
        total = elastic + gravity + 0.5 * tether * a @ a
        grad = vectors * (stiffness * stretch / np.maximum(1e-8, length))[:, None]
        adjoint = assemble(i, j, grad, len(p))
        return total, (basis.T @ (adjoint + force)).flatten() + tether * a

    initial = np.random.default_rng(13).uniform(-0.006, 0.006, 3 * basis.shape[1])
    fit = minimize(
        potential,
        initial,
        method="L-BFGS-B",
        jac=True,
        bounds=[(-0.014, 0.014)] * len(initial),
        options={"gtol": 1.0e-5, "ftol": 1e-9, "maxiter": 300},
    )
    result = p + basis @ fit.x.reshape(-1, 3)

    def energy(pos):
        stretch = np.linalg.norm(pos[i] - pos[j], axis=1) - rest
        return (
            0.5 * (stiffness * stretch**2).sum()
            + WEIGHT * (pos[:, 1] - raw[:, 1]).sum()
        )

    before, after = energy(raw), energy(result)
    if not fit.success or not after < before:
        raise ValueError(f"Unsettled hanger fold, {fit.message}")
    print(
        "Free links",
        len(i),
        "elastic and relative gravitational energy",
        before,
        "to",
        after,
    )
    return result


def curvature(uv, ids, free, count):
    # Second differences follow the course and wale. The linked side seams
    # bend more easily than the body and round off the two cuff corners.
    rows = []
    for a in free:
        u, v, face = uv[a]
        for du, dv in [(1, 0), (0, 1)]:
            lo = ids.get((u - du, v - dv, face))
            hi = ids.get((u + du, v + dv, face))
            if lo is not None and hi is not None:
                rows.append([lo, a, hi])
    linked = len(rows)
    for a in free:
        u, v, face = uv[a]
        if v in (0, ARM):
            rows.append(
                [ids[u, 1 if v == 0 else ARM - 1, face], a, ids[u, v, 1 - face]]
            )
    n = len(rows)
    gain = np.ones(n)
    gain[linked:] = np.sqrt(0.27)
    operator = sparse.csr_matrix(
        (np.tile([1, -2, 1], n), (np.repeat(np.arange(n), 3), np.array(rows).ravel())),
        shape=(n, count),
    )
    return sparse.diags(gain) @ operator


def cuff(p, data, dist):
    # Solve the final ten rings independently of the support. The front
    # and back were folded together before the jumper was laid down.
    uv = data["uv"]
    u, v, face = uv.T
    start = EXTENT - 10
    use = (u > start) & (dist > 0.014)
    free = np.flatnonzero(use)
    i, j, rest, stiffness = links(data, use)
    ids = {tuple(key): a for a, key in enumerate(uv)}
    bend = curvature(uv, ids, free, len(p))
    paired = np.flatnonzero((u > start) & (face == 0))
    other = np.array([ids[u[a], v[a], 1] for a in paired])
    first, last = np.r_[i, paired], np.r_[j, other]

    # The minor principal axis of the open end gives the fold direction.
    # A weak crease memory permits sliding and preserves the hollow wrist.
    end = p[u == EXTENT][:, ::2]
    end -= end.mean(0)
    axis = np.linalg.eigh(end.T @ end)[1][:, 0]
    axis *= np.sign(axis[-1])
    normal = np.array([axis[0], 0, axis[1]])
    gap = 0.012 + (0.018 - 0.012) * np.sin(np.pi * v[paired] / ARM) ** 0.6
    memory = 2.3 * smooth((u[paired] - start) / 6)
    tether = 0.42
    rigidity = 3.0

    def potential(position):
        q = p.copy()
        q[free] = position.reshape(-1, 3)
        edge = q[i] - q[j]
        length = np.linalg.norm(edge, axis=1)
        stretch = length - rest
        tension = stiffness * stretch
        slip = (q[other] - q[paired]) - gap[:, None] * normal
        strain = 0.5 * tension @ stretch
        recover = 0.5 * np.sum(memory[:, None] * slip * slip)
        delta = q[free] - p[free]
        drift = 0.5 * tether * (delta**2).sum()
        curvature_vector = bend @ q
        bending = 0.5 * rigidity * (curvature_vector * curvature_vector).sum()
        gravity = WEIGHT * delta[:, 1].sum()
        terms = np.concatenate(
            [edge * (tension / length)[:, None], -memory[:, None] * slip]
        )
        jac = assemble(first, last, terms, len(p))
        grad = (jac + rigidity * bend.T @ curvature_vector)[free]
        grad[:, 1] += WEIGHT
        grad += tether * delta
        return strain + gravity + recover + bending + drift, grad.flatten()

    initial = p[free].flatten()
    fit = minimize(
        potential,
        initial,
        jac=True,
        method="L-BFGS-B",
        options={"ftol": 1e-12, "maxiter": 900, "gtol": 2e-5},
    )
    before = potential(initial)[0]
    if not fit.success or not fit.fun < before:
        raise ValueError(f"Unsettled cuff, {fit.message}")
    print("Wrist points", len(free), "total energy", before, "to", fit.fun)
    result = p.copy()
    result[free] = fit.x.reshape(-1, 3)
    return result


def release(p, data, work):
    tris, _ = chair_shell(work)
    kernel = solver(work)
    dist = nearest(kernel, p, tris)[0]
    moving = hang(p, data, dist)
    result = cuff(moving, data, nearest(kernel, moving, tris)[0])
    if not np.array_equal(p[dist < 0.006], result[dist < 0.006]):
        raise ValueError("Support moved after pressing")
    return result

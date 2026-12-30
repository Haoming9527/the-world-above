"""Recover spare knit length in the suspended fold after surface fairing."""
import numpy as np
from scipy.optimize import minimize
from pattern import nearest, solver, chair_shell


def smooth(t):
    t = np.clip(t, 0., 1.)
    return t*t*(3-2*t)


def release(p, data, work):
    # Use one displacement field in chair space. The turn-under and face
    # of the cloth move together. No vertical motion or change to gravity.
    x, y, z = p.T
    tris, _ = chair_shell(work)
    d, _, _ = nearest(solver(work), p, tris)
    # The front hangs over the sloping lumbar pad. Fix the linked shoulder,
    # sleeve, post and any vertex within a centimetre of the actual chair.
    q = z + .65*(y-.69) + .20
    free = smooth((d-.012)/.028)*smooth((q+.082)/.088)*smooth((.114-q)/.068)
    free *= smooth((.343-x)/.063)*smooth((y-.483)/.064)*smooth((.843-y)/.047)
    # A smooth basis prevents isolated points from buckling at mesh pitch.
    # The longer scale is down the hang. Both dimensions are in metres.
    width, height = .019, .045
    rows = np.arange(.539, .828, height*2)
    cols = np.arange(.07, .34, width*1.45)
    basis = np.array([np.exp(-((x-c)/width)**2-((y-r)/height)**2)*free
                      for r in rows for c in cols]).T
    # Use every spring with a movable endpoint, including shear, bend and
    # seam links. Rest lengths already include washing and sleeve growth.
    i, j, rest = data['edges'].T
    i, j = i.astype(int), j.astype(int)
    keep = free[i]+free[j] > 0
    i, j, rest, stiffness = i[keep], j[keep], rest[keep], data['K'][keep]
    change = basis[i]-basis[j]
    edge = p[i]-p[j]
    squared = (edge*edge).sum(1)
    axial = edge[:, 2]
    # Weak restoring force on each coefficient regularises the solution.
    tether = .48

    def potential(a):
        delta = change @ a
        length = np.sqrt(squared + (2*axial+delta)*delta)
        stretch = length-rest
        energy = .5*(stiffness*stretch**2).sum()
        grad = (stiffness*stretch*(axial+delta)/length) @ change
        return energy + .5*tether*(a @ a), grad + tether*a

    # A small initial perturbation breaks the symmetry of compressed links.
    initial = np.random.default_rng(14).uniform(-.005, .005, basis.shape[1])
    result = minimize(potential, initial, method='L-BFGS-B', jac=True,
                      bounds=[(-.014, .014)]*len(initial),
                      options={'maxiter': 150, 'ftol': 1e-13})
    a = result.x
    before = potential(0*initial)[0]
    after = result.fun - .5*tether*(a @ a)
    if not result.success or not 0 <= after < before:
        raise ValueError(f'Unsettled knit, {result.message}')
    print('Suspended links', len(i), 'spring energy', before, 'to', after)
    # clearance.mjs verifies both chair and self-contact after quantisation.
    positions = p.copy()
    positions[:, 2] += basis @ a
    return positions

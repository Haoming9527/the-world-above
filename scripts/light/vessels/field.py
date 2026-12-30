"""Trace and encode angular irradiance for the moving plants in 17D and Gallery 17."""
import itertools
import subprocess

import numpy as np


def chambers(gallery):
    # Fit the volumes inside their apertures. Keep the herbs and the
    # lower tomato in separate volumes to avoid crossing the solid shelf.
    # The full sweeps are checked separately against the shipped vertices.
    if gallery:
        return [6, 8, 7], [[[-5.303, .398, 4.397], [-4.385, 1.371, 5.811]],
                           [[4.335, .398, 4.432], [5.312, 2.277, 6.028]],
                           [[-4.991, .151, 6.512], [-3.357, 2.303, 8.016]]]
    return [6, 6, 6], [[[-3.994, .147, -3.234], [-2.089, 2.02, -2.175]],
                       [[2.852, .215, -3.287], [3.523, .876, -2.532]],
                       [[-4.153, 1.039, -6.089], [-3.591, 1.634, -4.45]],
                       [[3.564, 1.046, -6.012], [4.153, 1.694, -4.513]],
                       [[3.95, 1.646, -2.026], [4.135, 1.841, -1.828]],
                       [[-3.675, .175, -6.311], [-2.893, 1.452, -5.392]]]


def rule():
    directions = np.r_[np.eye(3), -np.eye(3),
                       np.array(list(itertools.product([-1., 1.], repeat=3)))/np.sqrt(3.)]
    weights = np.repeat([1./15., 3./40.], [6, 8])
    # The even part comprises n_i^2 and n_i*n_j. The odd part is linear.
    basis = np.c_[directions**2, directions, directions*np.roll(directions, -1, axis=1)]
    projection = np.linalg.solve((basis.T*weights) @ basis, basis.T*weights)
    np.testing.assert_allclose(projection @ basis, np.eye(9), atol=2.e-15)
    return directions, projection


def solve(root, cmd, meta):
    gallery = meta.get('section') == 'gallery'
    dims, boxes = chambers(gallery)
    directions, _ = rule()
    knots = []
    for lower, upper in boxes:
        axes = [np.linspace(a, b, n) for a, b, n in zip(lower, upper, dims)]
        knots.append(np.stack(np.meshgrid(*axes, indexing='ij'), axis=-1))
    p = np.array(knots).reshape(-1, 3)
    pts = np.empty((len(p), len(directions), 6), dtype='<f4')
    pts[:, :, :3] = p[:, None, :]
    pts[:, :, 3:] = directions
    pts.tofile(root/'field.pts')
    # The plant meshes already carry local occlusion. Removing the solids
    # also keeps the moving field out of the inside of the earthenware.
    if gallery:
        triangles = np.memmap(root/'tri.bin', '<f4', 'r').reshape(-1, 15)
        first = meta['fixtures'][0]['start']
        assert len(meta['fixtures']) == 6
        assert first + sum(x['count'] for x in meta['fixtures']) == len(triangles)
        triangles[:first].tofile(root/'shell.bin')
    command = [cmd[0], str(root/'shell.bin'), str(root/'field.pts'), str(root/'field.lit'), *cmd[4:]]
    subprocess.run(command, check=True)


def project(root, gallery, samples):
    dims, boxes = chambers(gallery)
    directions, projection = rule()
    angles = np.fromfile(root/'field.lit', '<f4').reshape(len(boxes), -1, len(directions), 18)
    assert angles.shape[1] == np.prod(dims)
    assert np.isfinite(angles).all() and angles.min() >= 0.
    coeff = projection @ angles
    # One scale per chamber and lighting term, common to RGB. Square-root
    # packing preserves weak sky, warm lamps, and signed off-axis components.
    coeff = coeff.reshape(len(boxes), -1, 9, 6, 3)
    peak = np.max(np.abs(coeff), axis=(1, 2, 4))
    scale = np.maximum(peak, 1.e-15)/(127**2)
    factor = scale[:, None, None, :, None]
    codes = np.rint(np.sign(coeff)*np.sqrt(np.abs(coeff)/factor)).astype(int)
    assert np.max(np.abs(codes)) <= 127
    approx = codes*np.abs(codes)*factor
    delta = np.sqrt(np.mean((approx-coeff)**2, axis=(1,2,4)))
    print('Angular coefficients, absolute RMS per chamber and basis', delta.round(7))
    assert delta.max() < .004
    data = (codes+128).astype(np.uint8).tobytes()
    spec = dict(kind='quadratic', boxes=boxes, dims=dims, scales=scale.tolist(),
                bytes=len(data), samples=samples, roomGrid=not gallery)
    return spec, data

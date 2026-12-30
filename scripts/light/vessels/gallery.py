"""Local sky, beam and lamp probes for the three pairs of gallery planters."""
from pathlib import Path
import subprocess

import numpy as np

from pack import compress, encode


def volume(root: Path, meta, args, spp):
    # Inset from the wall battens, glazing, deck and post room. Leave
    # daylight below the leaves. Save the dimensions with the coefficients.
    boxes = [[[-5.286, .398, 4.445], [-4.385, 1.371, 5.811]],
             [[4.335, .398, 4.445], [5.286, 2.277, 6.028]],
             [[-4.991, .151, 6.512], [-3.357, 2.303, 8.016]]]
    dims = [6, 8, 7]
    knots = []
    for lower, upper in boxes:
        axes = [np.linspace(a, b, n) for a, b, n in zip(lower, upper, dims)]
        knots.append(np.stack(np.meshgrid(*axes, indexing='ij'), axis=-1))
    p = np.array(knots).reshape(-1, 3)
    directions = np.r_[np.eye(3), -np.eye(3)]
    pts = np.empty((len(p), 6, 6), dtype='<f4')
    pts[:, :, :3] = p[:, None, :]
    pts[:, :, 3:] = directions
    pts.tofile(root/'canopy.bin')
    # The botany asset supplies the moving leaves' local occlusion. Remove
    # the rigid vessels from this one pass to avoid counting them twice
    # and to keep interpolation knots out of opaque porcelain.
    triangles = np.memmap(root/'tri.bin', '<f4', 'r').reshape(-1, 15)
    first = meta['fixtures'][0]['start']
    assert len(meta['fixtures']) == 6
    assert first + sum(x['count'] for x in meta['fixtures']) == len(triangles)
    triangles[:first].tofile(root/'shell.bin')
    command = [args[0], str(root/'shell.bin'), str(root/'canopy.bin'), str(root/'canopy.lit'), *args[4:]]
    subprocess.run(command, check=True)
    data = np.fromfile(root/'canopy.lit', '<f4').reshape(-1, 18)
    assert len(data) == len(p)*6 and np.isfinite(data).all() and data.min() >= 0.
    raw = compress(data)
    result = encode(raw)
    delta = (result.astype('f')/255.)**2-raw
    err = float(np.sqrt(np.mean(delta*delta)))
    print(f'{len(p)} gallery knots, {len(data)} receivers, RMS encoding error {err:.6g}')
    assert err < .005
    return dict(boxes=boxes, dims=dims, count=len(data), samples=spp), result.tobytes()

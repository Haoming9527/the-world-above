"""Reproduce the fitted crown and flare parameters from the shipped trees."""
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
APP = HERE.parents[2]
NAMES = ("pear", "pine", "plane", "shrub", "willow")
# Peak fraction, shape, then the shared radial falloff of the trunk flare.
PARAMETERS = np.array([
    .269120, .132185, .232425, .861579, .316394,
    .386848, .247635, .360784, .863120, .426505,
    .396, .721, 1.477, 4.702,
])


def smooth(a, b, p):
    t = np.clip((p-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def measure():
    with TemporaryDirectory() as temp:
        directory = Path(temp)
        alpha = Image.open(APP/'public/grove/sprigs.webp').getchannel('A')
        assert alpha.size == (2048, 2048)
        (directory/'alpha.bin').write_bytes(alpha.tobytes())
        subprocess.run(['node', HERE/'trees.mjs', directory], check=True)
        binary = directory/'canopy'
        command = [os.getenv('CXX', 'c++'), '-std=c++17', '-O3',
                   '-ffp-contract=off', '-I'+str(APP/'scripts/transport'),
                   HERE/'canopy.cpp', '-o', binary]
        if os.getenv('OPENMP', 'yes') == 'yes':
            command.append('-fopenmp')
        subprocess.run(command, check=True)
        names = [f'{species}{variant}-0.bin' for species in NAMES for variant in (0, 1)]
        text = subprocess.check_output([binary, 'alpha.bin', *names], cwd=directory,
                                       env={**os.environ, 'OMP_NUM_THREADS': os.getenv('OMP_NUM_THREADS', '4')})
        data = np.loadtxt(text.splitlines(), usecols=(1, 2, 3))
    return data.reshape(len(NAMES), 2, 18, 3).mean(axis=1)


def main():
    data = measure()
    x = data[:, :, 0]**2
    root = data[:, :, 1]**2
    blocked = data[:, :, 2]

    def residual(p):
        peak, shape = p[:5, None], p[5:10, None]
        a, b, start, finish = p[10:]
        canopy = peak/(1+shape*x)**2
        trunk = np.clip(a/np.sqrt(root) + b*(1-smooth(start, finish, root)), 0, 1)
        return 1-(1-trunk)*(1-canopy)-blocked

    p = PARAMETERS
    if '--fit' in sys.argv:
        from scipy.optimize import least_squares
        p = least_squares(lambda v: residual(v).ravel(), p).x
    err = residual(p)
    rms, worst = np.sqrt((err**2).mean()), np.abs(err).max()
    print(json.dumps(dict(profiles={name: [p[i], p[5+i]] for i, name in enumerate(NAMES)},
                          flare=p[10:].tolist(), rms=rms, maxError=worst), indent=2))
    if '--fit' not in sys.argv:
        assert rms < .018 and worst < .066


if __name__ == '__main__':
    main()

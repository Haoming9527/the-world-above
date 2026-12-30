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
        def sample(radii, *args):
            text = subprocess.check_output([binary, 'alpha.bin', *args, *names], cwd=directory,
                                           env={**os.environ, 'OMP_NUM_THREADS': os.getenv('OMP_NUM_THREADS', '4')})
            data = np.loadtxt(text.splitlines(), usecols=(1, 2, 3))
            return data.reshape(len(NAMES), 2, radii, 3).mean(axis=1)

        shipped = json.loads((directory/'profiles.json').read_text())
        parameters = np.array([shipped['profiles'][k] for k in NAMES]).T.ravel()
        return sample(18), sample(78, '--fit-grid'), np.append(parameters, shipped['trunk'])


def residual(data, p):
    peak, shape, start, finish = p[:-1].reshape(4, 5, 1)
    x = shape*data[:, :, 0]**2
    root = data[:, :, 1]**2
    canopy = peak/(1+x)**2
    wood = np.clip(p[-1]/np.sqrt(root) + 1-smooth(start, finish, root), 0, 1)
    taper = 1-smooth(2.89, 4.41, x)
    return 1-(1-wood*taper)*(1-canopy*taper)-data[:, :, 2]


def statistics(data, p):
    err = residual(data, p)
    return dict(rms=float(np.sqrt((err**2).mean())), maxError=float(np.abs(err).max()))


def main():
    check, observations, p = measure()
    if '--fit' in sys.argv:
        from scipy.optimize import least_squares
        seed = [.2]*5+[.4]*5+[.6]*5+[4.8]*5+[.4]
        fit = least_squares(lambda v: residual(observations, v).ravel(), seed,
                            bounds=(np.zeros(21), [1]*5+[1.6]*5+[2]*5+[8]*5+[.65]))
        assert fit.success
        p = fit.x.round(6)
    assert np.all(p[10:15] < p[15:20])
    training, audit = statistics(observations, p), statistics(check, p)
    print(json.dumps(dict(profiles={name: p[i:20:5].tolist() for i, name in enumerate(NAMES)},
                          trunk=float(p[-1]), observations=training, check=audit), indent=2))
    assert audit['rms'] < .018 and audit['maxError'] < .066
    assert training['rms'] < .012 and training['maxError'] < .052


if __name__ == '__main__':
    main()

"""Solve the free bronze bar at Pine Prospect, using the renderer's dimensions.

Run with --write after changing the mechanism. Without it this checks the
installed browser coefficients and the frequency error under mesh refinement.
"""
from argparse import ArgumentParser
import json
import os
from pathlib import Path
import subprocess

os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import numpy as np
from scipy.linalg import eigh
from scipy.special import beta


ROOT = Path(__file__).resolve().parents[2]
TARGET = ROOT / 'src/audio/bronze.js'
# C90700 cast tin bronze. Poisson ratio and transverse maple stiffness are
# modelling assumptions. The cap is struck across the maple grain.
E, DENSITY, NU = 103.4e9, 8770, .34
MAPLE = 1.55e9
SOUND = np.sqrt(1.4 * 287.05 * 295.15)


def measure():
    code = """
import {BAR} from './src/plummet/measure.js'
import {flight,arrest} from './src/plummet/dynamics.js'
console.log(JSON.stringify({bar:BAR,seconds:flight.stop,arc:flight.hit.s,arrest}))
"""
    return json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', code], cwd=ROOT))


def bending(bar, n):
    """Two-node Timoshenko elements, reduced shear integration, consistent mass."""
    length, b, h = (bar[k] for k in ('length', 'width', 'thickness'))
    dx = length/n
    area = b*h
    inertia = area*h*h/12
    mass = DENSITY*area*length
    shear_modulus = .5*E/(1+NU)
    k = 10*(1+NU)/(12+11*NU)
    # At each node, transverse displacement and section rotation.
    bend = np.array([0, -1, 0, 1])/dx
    shear = np.array([-1/dx, -.5, 1/dx, -.5])
    ke = dx*(E*inertia*np.outer(bend, bend) +
             k*shear_modulus*area*np.outer(shear, shear))
    me = DENSITY*dx/6*np.kron([[2, 1], [1, 2]], np.diag([area, inertia]))
    stiffness = np.zeros((2*n+2, 2*n+2))
    metric = np.zeros_like(stiffness)
    for j in range(0, 2*n, 2):
        stiffness[j:j+4, j:j+4] += ke
        metric[j:j+4, j:j+4] += me
    # A beam on soft cords can translate and rotate as a whole. Drop the
    # two rigid modes instead of clamping a node and retuning the bar.
    vals, shapes = eigh(stiffness, metric, subset_by_index=[2, 11])
    frequencies = np.sqrt(vals)/(2*np.pi)
    return frequencies, np.linspace(0, 1, n+1), shapes[::2].T*np.sqrt(mass), mass


def solve():
    model = measure()
    bar = model['bar']
    coarse = bending(bar, 256)[0]
    frequencies, x, shapes, mass = bending(bar, 512)
    relative = np.max(np.abs(frequencies/coarse-1))
    assert relative < .0013
    # Compare with the slender Euler-Bernoulli limit for the lowest mode.
    slender = (4.730040745/bar['length'])**2*np.sqrt(E/(12*DENSITY))*bar['thickness']/(2*np.pi)
    assert 0 < 1-frequencies[0]/slender < .009
    contact = bar['impact']
    supports = [bar['node'], 1-bar['node']]
    drive = np.array([np.interp(contact, x, y) for y in shapes])
    assert abs(np.interp(supports[0], x, shapes[0])) < .008
    # Effective mass of the first bending mode as seen by the pad.
    m = 1/(1/bar['mallet']+drive[0]**2/mass)
    compliance = (1-NU**2)*(1/E+1/MAPLE)
    stiffness = 4/3*np.sqrt(bar['capRadius'])/compliance
    compression = (5*m*bar['speed']**2/(4*stiffness))**.4
    duration = .8*beta(.4, .5)*compression/bar['speed']
    assert .0002 < duration < .001
    print(f'Mass {mass:.5f} kg, refinement {relative:.3%}, thin-beam limit {slender:.2f} Hz')
    print(f'Cap displacement {1000*compression:.3f} mm, contact {1000*duration:.3f} ms')
    print('Frequency (Hz)   time constant (s)   relative drive')
    modes = []
    theta = np.linspace(0, 1, 65)
    # The curved maple face can impart a small tangential impulse. Include
    # the first three weak modes about the other bending axis. Assume a
    # 3 degree skew of the effective force, including surface friction.
    across = {**bar, 'thickness':bar['width'], 'width':bar['thickness']}
    lateral, _, broad, _ = bending(across, 512)
    spectrum = list(zip(frequencies, shapes, drive))
    for f, y in zip(lateral[:3], broad):
        spectrum.append((f, y, np.interp(contact, x, y)*np.tan(np.deg2rad(3))))
    for f, y, force in sorted(spectrum, key=lambda row: row[0]):
        # Fit a dry sound. Loss at the cord supports varies with the mode
        # displacement there. Material and radiation loss are estimates.
        support = np.mean(np.interp(supports, x, y)**2)
        loss = .00074+.00031*support+.00016*np.sqrt(f/2000)+.00038*frequencies[0]/f
        decay = 1/(np.pi*f*loss)
        # Oblique radiation from opposing lobes of the bar partly cancels.
        # Include a local contribution through the mount and roll off the
        # upper partials for the wood-faced striker and open frame.
        phases = np.exp(2j*np.pi*f/SOUND*bar['length']*(x-.5)*theta[:, None])
        field = np.trapezoid(phases*y, x, axis=1)
        diffuse = np.sqrt(np.mean(np.abs(field)**2*(1-theta**2)))
        scale = np.sqrt((.17+diffuse)*f/frequencies[0])/(1+(f/1930)**1.6)
        gain = abs(force)*scale
        modes.append([round(float(f), 3), round(float(decay), 6), round(float(gain), 6)])
        print(f'   {f:9.3f}          {decay:.5f}           {gain:.5f}')
    cue = dict(contact=round(float(duration), 9), arrest=round(model['arrest'], 7),
               fall=round(model['seconds'], 7), arc=round(model['arc'], 7))
    return ('// Generated by scripts/audio/bronze.py. Dimensions and motion come from src/plummet.\n'
            'export const minute = '+json.dumps(cue)+'\n'
            '// Bending frequency in Hz, amplitude time constant in seconds, excitation.\n'
            'export const modes = [\n  '+',\n  '.join(map(json.dumps, modes))+'\n]\n')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    data = solve()
    if parser.parse_args().write:
        TARGET.write_text(data)
    elif TARGET.read_text() != data:
        raise ValueError('The bronze bar has changed. Regenerate with --write.')

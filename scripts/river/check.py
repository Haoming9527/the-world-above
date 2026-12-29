"""Check the generated fields against the channel survey and wave equations.

Run with NumPy and Pillow. All inputs are runtime assets. There is no need to
regenerate the spectra or change the files served to visitors.
"""
import gzip
import json
from pathlib import Path

import numpy as np
from PIL import Image

PUBLIC = Path(__file__).resolve().parents[2] / 'public'
R, L, WATER = 2560., 20480., -2.5
G, DEPTH = 9.80665, 3.


def verify_wind():
    payload = gzip.decompress((PUBLIC/'river/waves.bin').read_bytes())
    field = np.frombuffer(payload, np.uint8).reshape(3, 48, 128, 128)
    # Delta coding resets at the start of each scanline.
    signed = np.cumsum(field, axis=-1, dtype=np.int32) % 256 - 128
    physical = signed * np.array([.24, .24, .08])[:, None, None, None] / 256
    rms = physical.std(axis=(1, 2, 3))
    assert abs(np.hypot(*rms[:2]) - .04) < .0001
    assert .008 < rms[2] < .011
    print('Slope RMS %.5f, height RMS %.2f mm' % (np.hypot(*rms[:2]), 1000*rms[2]))

    # The finite temporal tile rounds the dispersion frequency to the nearest
    # whole cycle. The two signs are the Fourier symmetry of a real field.
    axis = 2*np.pi*np.fft.fftfreq(128, d=14/128)
    kx, kz = np.meshgrid(axis, axis)
    k = np.hypot(kx, kz)
    omega = np.sqrt((G*k + .072/998*k**3)*np.tanh(k*DEPTH))
    target = np.rint(omega*6.25/(2*np.pi))
    bins = np.abs(np.rint(np.fft.fftfreq(48)*48))[:, None, None]
    on_curve = bins == target
    spectra = np.fft.fftn(physical, axes=(1, 2, 3))
    fractions = [np.sum(abs(f[on_curve])**2)/np.sum(abs(f)**2) for f in spectra]
    assert min(fractions) > .999
    for i, component in enumerate((kx, kz)):
        derivative = np.fft.ifftn(1j*component*spectra[2]).real
        correlation = np.corrcoef(derivative.ravel(), physical[i].ravel())[0, 1]
        assert correlation > .99
    for direction in (1, 2, 3):
        steps = physical - np.roll(physical, 1, axis=direction)
        edge = np.take(steps, 0, axis=direction)
        assert .9 < edge.std()/steps.std() < 1.1
    print('Minimum power on the dispersion harmonics %.4f%%' % (100*min(fractions)))


def verify_wake():
    payload = gzip.decompress((PUBLIC/'river/wakes.bin').read_bytes())
    table = np.frombuffer(payload, '<f2').astype(float).reshape(224, 193, 4)
    speed = np.linspace(1.2, 13., 224)[:, None]
    critical = np.sqrt(G*DEPTH)
    supercritical = speed[:, 0] > critical
    assert np.all(np.isfinite(table)) and np.all(table >= 0)
    assert np.all(table[supercritical, 1:, :2] == 0)
    assert np.all(table[~supercritical, 1:, 0] > 0)
    assert np.max(abs(table[:, 0, 1] - speed[:, 0]/critical)) < .001
    assert abs(table[0, 0, 0] - np.arcsin(1/3)) < .001
    assert np.max(abs(table[supercritical, 0, 0] -
                      np.arcsin(critical/speed[supercritical, 0]))) < .001
    angles = table[:, 0, 0, None]*np.linspace(0., 1., 192)
    for start in (0, 2):
        x, y = np.moveaxis(table[:, 1:, start:start+2], -1, 0)
        k = np.hypot(x, y)
        # Exclude the infinite-k trailing limit and the zero-k cusp.
        use = (k > 1e-4) & (k < 6)
        k[~use] = 1.
        phase = np.sqrt(G*np.tanh(DEPTH*k)/k)
        group = .5*phase*(1 + 2*DEPTH*k/np.sinh(2*DEPTH*k))
        velocity_error = abs(phase - speed*x/k)/phase
        angle_error = abs(np.arctan2(group*y/k, speed-group*x/k) - angles)
        assert velocity_error[use].max() < .001
        assert angle_error[use].max() < .0011
        print('Wake branch %d, %d samples, maximum angle error %.4f degrees' %
              (start//2 + 1, use.sum(), np.degrees(angle_error[use].max())))
    print('Critical channel speed %.3f m/s' % critical)


def read_height(name):
    pixels = np.asarray(Image.open(PUBLIC/('geography/'+name+'.png')), dtype='i4')
    return (pixels[:, :, 0]*256 + pixels[:, :, 1] - 128)*.1


def verify_survey():
    route = np.array(json.loads((PUBLIC/'geography/river.json').read_text()))
    s, z, width = route.T
    assert max(abs(s) + width) < 1536
    ground, quay = read_height('ground'), read_height('quay')
    row = np.rint((z/L+.5)*2048).astype(int)
    col = np.rint((s/(2*np.pi*R)+.5)*2048).astype(int)
    assert np.max(abs(ground[row, col] - (WATER-DEPTH))) < .01
    near = np.maximum(abs(s), abs(z)) < 768
    ix = np.rint(s[near]+768).astype(int)
    iz = np.rint(z[near]+768).astype(int)
    assert np.max(abs(quay[iz, ix] - (WATER-DEPTH))) < .01
    wet = (np.nonzero(ground < WATER)[1]/2048 - .5)*2*np.pi*R
    assert max(abs(wet)) < 1536 - 8
    length = np.linalg.norm(np.diff(route[:, :2], axis=0), axis=1).sum()
    print('Surveyed route %.3f km, %d points with nominal depth %.2f m' %
          (length/1000, len(s), DEPTH))
    return quay


def verify_optics(quay):
    # Solve Fermat's stationary-path condition on the cylinder independently
    # of the renderer. Axial progress is proportional to transverse path length.
    eye = np.array([0., 55.62, -6.13])
    sun = np.array([1700., 1940., -10240.])
    lo, hi = -256., 256.
    for _ in range(60):
        s = .5*(lo + hi)
        a = s/R
        up = np.array([-np.sin(a), np.cos(a), 0.])
        tangent = np.array([np.cos(a), np.sin(a), 0.])
        p = np.array([0., R, 0.]) - (R-WATER)*up
        e = np.linalg.norm((eye-p)[:2])
        l = np.linalg.norm((sun-p)[:2])
        p[2] = eye[2] + (sun[2]-eye[2])*e/(e+l)
        if tangent @ ((eye-p)/e + (sun-p)/l) > 0:
            lo = s
        else:
            hi = s
    view = (eye-p)/np.linalg.norm(eye-p)
    light = (sun-p)/np.linalg.norm(sun-p)
    assert np.linalg.norm(2*(light @ up)*up - light - view) < 1e-10
    assert quay[round(p[2]+768), round(s+768)] < WATER
    print('Dawn flat-facet glint s %.3f m, z %.3f m' % (s, p[2]))

    c = np.linspace(0., 1., 512)
    ior = 1.333
    transmitted = np.sqrt(1-(1-c*c)/ior**2)
    rs = (c-ior*transmitted)/(c+ior*transmitted)
    rp = (ior*c-transmitted)/(ior*c+transmitted)
    fresnel = .5*(rs**2 + rp**2)
    assert np.all(np.diff(fresnel) <= 0) and fresnel[0] == 1.
    assert abs(fresnel[-1] - ((ior-1)/(ior+1))**2) < 1e-8
    path = np.linspace(0., DEPTH, 30)[:, None]
    light = np.exp(-path*np.array([1.36, .66, .59]))
    assert np.all(np.diff(light, axis=0) < 0)
    assert np.all(np.diff(light[1:], axis=1) > 0)
    print('Normal-incidence Fresnel reflectance %.3f%%' % (100*fresnel[-1]))


if __name__ == '__main__':
    verify_wind()
    verify_wake()
    verify_optics(verify_survey())

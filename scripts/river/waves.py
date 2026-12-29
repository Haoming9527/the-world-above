"""Make the periodic wave field used for live canal displacement and slopes.

NumPy is the only package needed to rebuild the field. X and Z are distances
along the unwrapped cylinder, the third sampling coordinate is elapsed time.
"""
import argparse
import gzip
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parents[2] / "public/river"
N, FRAMES = 128, 48
LENGTH, PERIOD = 14., 6.25
DEPTH, GRAVITY = 3., 9.80665
TENSION, DENSITY = .072, 998.
RMS_SLOPE = .04


def spectrum():
    # Directional wind input and a smaller reflected cross-channel field.
    rng = np.random.default_rng(520174)
    bins = np.fft.fftfreq(N) * (2 * np.pi * N / LENGTH)
    kx, kz = np.meshgrid(bins, bins)
    k = np.maximum(np.hypot(kx, kz), 1e-6)
    along = np.maximum(0., (.37*kx + .929*kz) / k)
    across = np.maximum(0., (-.98*kx + .198*kz) / k)
    spread = .018 + along**4 + .105*across**5
    power = spread * np.exp(-(2.18/k)**2 - (k/17.8)**4) / k**4
    power[k > 21.] = 0.
    amplitudes = (rng.standard_normal(k.shape) + 1j*rng.standard_normal(k.shape)) * np.sqrt(power)
    # Gravity-capillary waves on a shallow channel. Round temporal frequencies
    # to whole cycles so both value and time derivative close at the wrap.
    omega = np.sqrt((GRAVITY*k + TENSION/DENSITY*k**3)*np.tanh(k*DEPTH))
    harmonic = np.rint(omega * PERIOD / (2*np.pi)).astype("i4")
    assert harmonic.max() < FRAMES//2
    zi, xi = np.indices(k.shape)
    data = np.zeros((FRAMES,N,N),dtype=np.complex128)
    results = []
    for factor in [1j*kx, 1j*kz, 1]:
        data[-harmonic,zi,xi] = amplitudes * factor
        results.append(np.fft.ifftn(data).real)
    out = np.stack(results,axis=-1)
    out *= RMS_SLOPE / np.sqrt(np.mean(np.sum(out[...,:2]**2,axis=-1)))
    return out


def encode(waves):
    # Store two metres-per-metre slopes and signed displacement in metres.
    scale = np.array([.24,.24,.08])
    q = np.rint(waves / scale * 128)
    return np.clip(128+q*2,0,255).astype("u1")


def wake_table():
    # Each row fixes the hull speed relative to the current. Stationarity of
    # the wave crests gives cos(theta)=phaseSpeed/U. Propagation of the group
    # velocity from the moving source sets the direction of the observation.
    # Below critical speed there are two branches, above it only divergent.
    g, h = GRAVITY, DEPTH
    rows, cols = 224, 192
    result = np.zeros((rows, cols+1, 4), dtype="<f2")
    for j, speed in enumerate(np.linspace(1.2, 13., rows)):
        froude = speed / np.sqrt(g*h)
        if froude < 1.:
            lo, hi = 0., g / speed**2
            for _ in range(54):
                mid = (lo+hi)*.5
                if g*np.tanh(mid*h) > speed**2*mid:
                    lo = mid
                else:
                    hi = mid
            start = hi
        else:
            start = 1.e-6
        # Dense sampling near the long-wave end of the dispersion curve.
        wavenumber = start + np.geomspace(1.e-11, 80., 3200)
        kh = wavenumber*h
        phase = np.sqrt(g*np.tanh(kh)/wavenumber)
        group = .5 * phase * (1. + (2*kh)/np.sinh(2*kh))
        c = np.minimum(1.,phase/speed)
        s = np.sqrt(1.-c*c)
        beta = np.arctan2(group*s,speed-group*c)
        peak = int(np.argmax(beta))
        angle = np.linspace(0.,beta[peak],cols)
        result[j,0] = [beta[peak],froude,speed,0]
        for component,vector in enumerate((wavenumber*c,wavenumber*s)):
            if froude < 1.:
                result[j,1:,component] = np.interp(angle,beta[:peak+1],vector[:peak+1])
            result[j,1:,component+2] = np.interp(angle,beta[peak:][::-1],vector[peak:][::-1])
    return result


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out",type=Path,default=OUT)
    args = ap.parse_args()
    waves = spectrum()
    data = encode(waves)
    restored = (data.astype("f4")-128)*np.array([.24,.24,.08])/256
    # First-difference each row, storing channels independently.
    planar = np.moveaxis(data,-1,0)
    delta = np.diff(planar,axis=-1,prepend=np.zeros_like(planar[...,:1]))
    packed = gzip.compress(delta.tobytes(),compresslevel=9,mtime=0)
    print("RMS slopes and height", np.std(waves,axis=(0,1,2)))
    print("RMS quantization error", np.std(restored-waves,axis=(0,1,2)))
    print("Packed bytes",len(packed))
    args.out.mkdir(exist_ok=True,parents=True)
    (args.out/"waves.bin").write_bytes(packed)
    wake = gzip.compress(wake_table().tobytes(),compresslevel=9,mtime=0)
    (args.out/"wakes.bin").write_bytes(wake)
    print("Wake table bytes",len(wake))


if __name__ == "__main__":
    main()

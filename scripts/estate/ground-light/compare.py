"""Compare the angular model against rays through the actual building profiles.

Isolate the municipal layer by omitting vegetation, eave contact, clouds,
rail shade, primary solar illumination and the camera response on both sides.
The grid and bilinear filter are tested separately in the WebGL programme.
"""
import json
from pathlib import Path
import sys

import numpy as np

R = 2560.
LUMA = np.array([.2126, .7152, .0722])


def smooth(lo, hi, x):
    u = ((x-lo)/(hi-lo)).clip(0, 1)
    return u*u*(3-2*u)


def fraction(d, u, w, h):
    r = np.hypot(d, h)
    gap = u*u-w*w
    near = np.arctan2(d*2*w, d*d+gap)
    far = np.arctan2(r*2*w, r*r+gap)
    return np.where(d > 0, np.maximum(0, near-d/r*far)/(2*np.pi), 0)


def encode(x):
    return np.round(255*np.clip(x, 0, 1))/255


def errors(a, b):
    err = a-b
    return dict(reference=np.mean(b).item(), prediction=np.mean(a).item(),
                meanAbsolute=np.abs(err).mean().item(),
                rms=np.sqrt((err**2).mean()).item(),
                p95=np.quantile(abs(err), .95).item(), maximum=abs(err).max().item())


def compare(root, name, table):
    obj = json.loads((root/(name+'.json')).read_text())
    samples = np.array([(p['s'], p['z'], p['y']) for p in obj['field']])
    s, z, y = samples.T[:, :, None]
    rows = table[obj['group']]
    x, a, w, h, c, b, level, rise = rows[:, :8].T
    colour = rows[:, 8:11]
    arc = (s-x)/R
    dx = (R-y)*np.sin(arc)
    dz = z-a
    X, Z = dx*c-dz*b, dx*b+dz*c
    gap_x = np.abs(X)-w
    gap_z = np.abs(Z)-h
    gap = np.maximum(gap_x, gap_z)
    height = np.maximum(.05, level+rise-y+.5*(R-level-rise)*arc**2)
    dist = np.maximum(0, gap_x)**2+np.maximum(0, gap_z)**2
    radius = np.clip(3.1*rise, 18, 188)
    taper = 1-smooth(.48, 1., dist/radius**2)
    p = fraction(gap_x, Z, h, height)*taper
    q = fraction(gap_z, X, w, height)*taper
    m = p+q
    total = m.sum(axis=1)
    area = m/np.sqrt(np.maximum(.01, dx**2+dz**2))
    centre = np.sum(area*dx, axis=1)**2+np.sum(area*dz, axis=1)**2
    projection = np.maximum(0, total**2+centre-2*np.sum(m*m, axis=1))
    union = np.clip(np.maximum(m.max(axis=1), total-.66*projection/(1.+.82*projection)), 0, .96)
    block = 1-np.fromfile(root/(name+'-plain.bin'), '<f').reshape(-1, 9)[:, 0]
    glob = np.fromfile(root/(name+'-global.bin'), '<f').reshape(-1, 15)
    assert len(block) == len(samples) == len(glob)
    old_gap = np.min(gap, 1)
    old_top = np.clip(.376*rise[np.argmin(gap, 1)], .714, 4.239)
    old = .321*(1-old_gap/np.hypot(old_gap, old_top))*(1-smooth(3.427, 4.786, old_gap))
    weight = (union/np.maximum(.0001, total))[:, None]
    return_rgb = (m@colour)*weight
    sky = 1-union[:, None]+return_rgb*(.387-.08*union[:, None])
    report = dict(count=len(samples), previous=errors(old, block), current=errors(union, block),
                  sky=errors(encode(sky), glob[:, :3]))
    # Evaluate the same two moments with full local sun access. The
    # reflection reference still includes every geometric occluder.
    rho = colour@LUMA
    amount = np.maximum(.0001, m@rho)

    def moment(value):
        return 2*encode(.5+.5*(value@rho)/amount)-1

    fx, fz = p*np.sign(X), q*np.sign(Z)
    mx = moment(fx*c+fz*b)
    mz = moment(fz*c-fx*b)
    xx = moment((p-q)*(c*c-b*b))
    xz = moment((p-q)*(-2*c*b))
    angle = (s[:, 0]-obj['s0'])/R
    for direction, index in [([.1, .29, -1], 3), ([-.1, .43, 1], 9), ([0, 1, 0], 12)]:
        sx, sy, sz = np.array(direction)/np.linalg.norm(direction)
        lx = sx*np.cos(angle)+sy*np.sin(angle)
        along = mx*lx+mz*sz
        variance = .5*(lx**2+sz**2 + xx*(lx**2-sz**2)+xz*(2*lx*sz))
        amplitude = .5*np.maximum(0, along+np.sqrt(np.maximum(variance, 0)))
        prediction = encode(return_rgb)*amplitude[:, None]*(.53/np.pi)
        report['sun'+str(index)] = errors(prediction, glob[:, index:index+3])
    return report


def main():
    root = Path(sys.argv[1])
    table = np.fromfile(root/'table.bin', '<f').reshape(-1, 12).astype(np.float64)
    reports = {}
    print('Region   count   previous sky cut   new sky cut   sky return   sun A   sun B   sun C')
    for name in ['shore', 'ridge', 'heights', 'town']:
        r = reports[name] = compare(root, name, table)
        loss = [r[k]['meanAbsolute'] for k in ('previous', 'current', 'sky', 'sun3', 'sun9', 'sun12')]
        print(f"{name:<8} {r['count']:>5}   " + ' '.join(f'{x:10.5f}' for x in loss))
        assert loss[1] < loss[0] and loss[1] < .04
        assert loss[2] < .04 and max(loss[3:]) < .01
    (root/'response.json').write_text(json.dumps(reports, indent=2)+'\n')


if __name__ == '__main__':
    main()

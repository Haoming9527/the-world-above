"""Tileable cut privet leaf relief.

Every texel comes from a ray through a small, metrically dimensioned stand
of paired leaves. Store the two tangent normal components, surface tone
and displacement in RGBA. The runtime model adds the actual growing tips
as wind-driven geometry. No photograph is stored or sampled here.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

SIZE = 1024
PITCH = .001
BASE = Path(__file__).resolve().parents[2] / 'public' / 'estate'


def raster(size=SIZE):
    # Orthographic probe, at one millimetre per texel.
    r = np.random.default_rng(28261)
    rand = r.uniform
    n = size
    z = np.full((n, n), -.037, dtype=np.float32)
    nx, ny = np.zeros((2, n, n), dtype=np.float32)
    alb = np.full_like(z, .127)
    for branch in range(int(684 * (n/SIZE)**2)):
        x, y = rand(0, n, 2)
        top = rand(-.031, .012)
        age = rand(.64, 1.04)
        thrust = rand(.0, 2.*np.pi)
        steps = int(r.integers(3, 6))
        for k in range(steps):
            point = k/(steps-1.)
            # Ligustrum makes opposite pairs on successively turned stems.
            direction = thrust + k*np.pi*.5 + rand(-.34, .34)
            x += np.cos(thrust)*rand(1., 16.)
            y += np.sin(thrust)*rand(1., 16.)
            for sign in [0., 1.]:
                theta = direction+sign*np.pi+rand(-.2, .2)
                c, s = np.cos(theta), np.sin(theta)
                reach = rand(.031, .079)*(1.-.159*point)
                radius = reach*rand(.172, .306)
                lift = rand(-.007, .029)
                breadth = rand(-.78, .78)
                bend = rand(-.004, .012)
                channel = rand(-.003, .0025)
                turn = rand(-.182, .182)
                phase = rand(.0, 2.)
                hue = age*rand(.617, .993)+.043*point
                ax, ay = c*reach/PITCH, s*reach/PITCH
                dx, dy = abs(s*radius/PITCH), abs(c*radius/PITCH)
                X = np.arange(int(x+min(0., ax)-dx)-2, int(x+max(0., ax)+dx)+3)
                Y = np.arange(int(y+min(0., ay)-dy)-2, int(y+max(0., ay)+dy)+3)
                A = (X-x)*PITCH
                B = (Y-y)[:, None]*PITCH
                t = (A*c+B*s)/reach
                v = (B*c-A*s)/radius
                t0 = np.clip(t, 0., 1.)
                arc = np.sin(t0*np.pi)
                margin = arc**.692*(.913+.154*t0)
                u = t0-.5
                v -= turn*arc
                edge = margin-np.abs(v)
                present = (t >= 0.) & (t <= 1.) & (edge > 0.)
                if rand() < .183:
                    notch = rand(.137, .912)
                    rim = 1. if rand() < .5 else -1.
                    present &= ((t-notch)/.046)**2+((v-rim*margin)/.229)**2 > 1.
                ij = np.ix_(Y % n, X % n)
                H = top+.021*point+t*lift+v*radius*breadth+arc*bend+channel*v*v
                H -= .00063*np.exp(-v*v/.004)
                mask = (H > z[ij]) & present
                if not np.any(mask):
                    continue
                # Resolve the tips and rolled midrib with the actual
                # derivatives of the folded leaf, not image-space edges.
                dh = (lift+np.pi*np.cos(t*np.pi)*bend)/reach
                dv = breadth+(2.*v*channel+.315*v*np.exp(-v*v/.004))/radius
                fine = .039*np.sin(38.77*t-2.33*abs(v)+phase)
                dh += fine
                dv -= .57*np.sign(v)*fine
                scale = 1./np.sqrt(1.+dh*dh+dv*dv)
                vx = (-dh*c+dv*s)*scale
                vy = (-dh*s-dv*c)*scale
                value = hue*(.887+.169*t+.124*arc)
                value += .182*np.exp(-v*v/.002)+.049*np.exp(-edge*edge/.004)
                value += .053*np.cos(38.77*t-2.33*abs(v)+phase)
                height = np.where(mask, H, z[ij])
                z[ij] = height
                nx[ij] = np.where(mask, vx, nx[ij])
                ny[ij] = np.where(mask, vy, ny[ij])
                alb[ij] = np.where(mask, value, alb[ij])
    # A local horizon filter estimates sky availability under overlapping
    # leaves. It excludes a slope in the tangent plane of the hit itself.
    ao = np.zeros_like(z)
    for angle in np.arange(8)*np.pi*.25:
        elevation = np.zeros_like(z)
        for delta in [3, 8, 16, 31]:
            dx = int(round(delta*np.cos(angle)))
            dy = int(round(delta*np.sin(angle)))
            gap = np.roll(z, (-dy, -dx), axis=(0, 1))-z
            gap += (nx*dx+ny*dy)*PITCH
            elevation = np.maximum(elevation, (gap-.002)/(PITCH*delta))
        ao += 1./(1.+elevation**2)
    ao = gaussian_filter(ao*.125, .586, mode='wrap')
    height = np.clip((z+.037)/.102, 0., 1.)
    tone = alb*(.182+.758*ao)*(.619+.528*height)
    tone += r.normal(0., .019, tone.shape)
    rows = np.stack([.5+.5*nx, .5+.5*ny, tone], axis=-1)
    rgb = np.rint(255.*np.clip(rows, 0., 1.)).astype(np.uint8)
    alpha = np.maximum(1, np.rint(51.*height).astype(np.uint8))*5
    out = np.concatenate([rgb, alpha[..., None]], axis=-1)
    return out


def main():
    parser = ArgumentParser()
    parser.add_argument('--output', type=Path, default=BASE)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--preview', type=Path)
    opt = parser.parse_args()
    opt.output.mkdir(exist_ok=True, parents=True)
    p = opt.output / 'privet.webp'
    tile = raster()
    from io import BytesIO
    data = BytesIO()
    Image.fromarray(tile).save(data, 'WEBP', quality=91, method=6)
    if opt.check:
        assert p.read_bytes() == data.getvalue()
    else:
        p.write_bytes(data.getvalue())
    print('Privet', len(data.getvalue()), 'bytes, mean', tile.mean(axis=(0, 1)).round(3))
    if opt.preview:
        # Independent relighting check for the normal field.
        a = np.asarray(Image.open(p), float)/255.
        X, Y = np.moveaxis(2.*a[..., :2]-1., -1, 0)
        Z = np.sqrt(np.maximum(0., 1.-X*X-Y*Y))
        spec = np.maximum(0., .38*X-.24*Y+.891*Z)**58
        flux = np.maximum(0., .51*X-.61*Y+.607*Z)
        val = (.26+.942*flux)*a[..., 2]
        col = val[:, :, None]*np.array([.22, .36, .068])+.062*spec[:, :, None]
        Image.fromarray(np.uint8(255.*np.clip(col, 0., 1.)**.45455)).save(opt.preview)


if __name__ == '__main__':
    main()


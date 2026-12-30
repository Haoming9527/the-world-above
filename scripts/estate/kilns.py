"""Map roof material families to the leased footprints. Source ©swisstopo.

Only a two-bit material choice survives. The terrain and the building
materials keep their own albedo, normal maps, lighting and surface relief.
"""
import argparse
import base64
from pathlib import Path
import sys

import cv2 as cv
import numpy as np
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'scripts/geography'))
from land import data
from wrap import close
from project import DX, DZ, N


def survey():
    homes = np.fromfile(ROOT/'public/geography/homes.bin',
                        dtype=[('p', '<i2', 2), ('size', 'u1', 2), ('yaw', 'u1'), ('kind', 'u1')])
    center = homes['p']*.5
    theta = homes['yaw'] * (np.pi/256.)
    x = np.column_stack((np.cos(theta), np.sin(theta)))
    y = np.column_stack((-np.sin(theta), np.cos(theta)))
    w, d = homes['size'].T
    # Reject eaves, gardens, wall returns and unmeasurably dim samples.
    lattice = np.meshgrid(np.linspace(-.32, .32, 5), np.linspace(-.29, .29, 3))
    u, v = (axis.reshape(1, -1, 1) for axis in lattice)
    q = center[:, None, :] + x[:, None, :]*(w[:, None, None]*u) + y[:, None, :]*(d[:, None, None]*v)
    i, j = np.floor(q/[DX, DZ] + N*.5).astype(int).clip(0, N-1).transpose(2, 0, 1)
    mask = close(data('roofs'))[j, i] > 175
    r, g, b = data('periodic_rgb')[j, i].astype(np.float32).transpose(2, 0, 1)
    mask &= (g > 32.) & (g < 224.)
    # A dimensionless red excess distinguishes fired clay from the cooler
    # mineral and metal classes without passing on exposure or sun direction.
    red = (r-g+.5*(r-b))/(.5*r+g+.5*b+1.)
    samples = np.ma.median(np.ma.array(red, mask=~mask), axis=1).filled(.0)
    confidence = np.clip(mask.sum(axis=1)/11., .0, 1.)
    # Similar ridge bearings and dimensions suggest a shared building
    # phase. Include only local roofs, across about two ordinary plots.
    offset, index = cKDTree(center).query(center, k=12)
    align = np.cos(theta[index]-theta[:, None])**6
    size = np.abs(w[index].astype(float)-w[:, None])+np.abs(d[index].astype(float)-d[:, None])
    relevance = np.exp(-((offset/61.)**2+size/17.))*(.14+.86*align)*confidence[index]
    relevance[offset>100.] = .0
    local = (relevance*samples[index]).sum(axis=1)/np.maximum(.01, relevance.sum(axis=1))
    warm = local + .59*confidence*(samples-local)
    # Low-chroma roofs retain a slate or rolled metal finish. Keep the
    # river quarter and indeterminate observations on their original stocks.
    schedule = np.where(warm>.035, 1, np.where(warm<-.004, 3, 2)).astype(np.uint8)
    schedule[(np.hypot(*center.T)<812.) | (mask.sum(axis=1)<5)] = 0
    return schedule


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT/'src/land/estate/kilns.js')
    parser.add_argument('--check', action='store_true')
    opt = parser.parse_args()
    cv.setNumThreads(3)
    schedule = survey()
    print('Original, clay, slate and sheet', np.bincount(schedule))
    padded = np.pad(schedule, (0, (-len(schedule)) % 4)).reshape(-1, 4)
    packed = np.sum(padded << [0, 2, 4, 6], axis=1).astype(np.uint8)
    encoded = base64.b64encode(packed.tobytes()).decode('ascii')
    text = ('// Surveyed roof families from scripts/estate/kilns.py. ©swisstopo.\n'
            f"const stock=atob('{encoded}');\n"
            "export const materialAt=i=>(stock.charCodeAt(i>>2)>>(2*(i&3)))&3;\n")
    if opt.check:
        assert opt.output.read_text() == text
    else:
        opt.output.write_text(text)


if __name__ == '__main__':
    main()

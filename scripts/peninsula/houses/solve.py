"""Trace the residential charts against the complete district geometry."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import time

import numpy as np


def digest(path):
    with open(path, 'rb') as handle:
        return hashlib.file_digest(handle, 'sha256').hexdigest()


def solve(opts):
    root = opts.work
    meta = json.loads((root/'world.json').read_text())
    geometry = root/'tri.bin'
    assert geometry.stat().st_size == meta['count']*60
    geometry_hash = digest(geometry)
    for tier in opts.tiers:
        d = root/tier
        layout = json.loads((d/'layout.json').read_text())
        points = np.memmap(d/'points.bin', '<f4', mode='r').reshape(-1,6)
        assert len(points) == layout['samples'] and np.isfinite(points).all()
        assert np.max(np.abs(np.square(points[:,3:]).sum(axis=1)-1)) < 2e-5
        cmd = [str(opts.tracer.resolve()), str(geometry), str(d/'points.bin'), str(d/'field.bin'),
               '--cpu' if opts.cpu else '--gpu', '--lamp-tree',
               '--spp',str(opts.spp),'--bounces',str(opts.bounces),'--batch','4194304',
               '--sky','.38','.82','1.12','--epsilon','0.00023','--seed',str(opts.seed)]
        for sun in meta['suns']:
            cmd += ['--sun', *map(str,sun)]
        start = time.monotonic()
        subprocess.run(cmd,check=True)
        elapsed = time.monotonic()-start
        field = np.memmap(d/'field.bin','<f4',mode='r').reshape(-1,6,3)
        assert len(field) == len(points) and np.isfinite(field).all() and field.min() >= 0
        layout.update(samplesPerPoint=opts.spp,bounces=opts.bounces,seed=opts.seed,
                      scene=geometry_hash,points=digest(d/'points.bin'),seconds=elapsed)
        (d/'solve.json').write_text(json.dumps(layout,indent=2))
        print(tier, f'{elapsed:.2f}s', f'{len(points):,} samples',flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('work',type=Path)
    parser.add_argument('tracer',type=Path)
    parser.add_argument('--cpu',action='store_true')
    parser.add_argument('--tiers',choices=['full','compact'],nargs='+',default=['full','compact'])
    parser.add_argument('--spp',type=int,default=384)
    parser.add_argument('--bounces',type=int,default=5)
    parser.add_argument('--seed',type=int,default=11861)
    solve(parser.parse_args())

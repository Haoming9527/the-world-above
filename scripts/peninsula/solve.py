"""Trace the static district in world metres using the shared transport solver."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import time

import numpy as np
from local import correct


def sha256(path):
    with open(path, 'rb') as src:
        return hashlib.file_digest(src, 'sha256').hexdigest()


def compute(args):
    root = args.work
    meta = json.loads((root / 'world.json').read_text())
    points = np.memmap(root / 'receivers.bin', dtype='<f4', mode='r').reshape(meta['points'], 6)
    geometry = np.memmap(root / 'tri.bin', dtype='<f4', mode='r').reshape(meta['count'], 15)
    assert np.isfinite(points).all() and np.isfinite(geometry).all()
    assert np.max(np.abs(np.square(points[:,3:]).sum(axis=1)-1)) < 2e-5
    assert geometry[:,9:].min() >= 0 and geometry[:,9:12].max() <= .926
    assert len(meta['suns']) == 4
    tag = args.name
    plate = root / 'receivers.bin'
    total = len(points)
    if args.charts or args.stride > 1:
        plate = root / (tag + '.samples')
        layout = [chart.copy() for chart in meta['layout']
                  if not args.charts or chart['name'] in args.charts]
        if not layout:
            raise ValueError('Selected no fields')
        total = 0
        with open(plate, 'wb') as dst:
            for chart in layout:
                i, n = chart['first'], chart['count']
                data = points[i:i+n].reshape(-1,chart['h'],chart['w'],6)[:,::args.stride,::args.stride,:]
                data.tofile(dst)
                chart.update(first=total, count=data.size//6, w=data.shape[2], h=data.shape[1])
                total += chart['count']
        meta['layout'] = layout
        meta['points'] = total
    output = root / (tag + '.lit')
    cmd = [str(args.executable.resolve()),str(root / 'tri.bin'),str(plate),str(output),
           '--spp',str(args.spp),'--bounces',str(args.bounces),'--batch','4194304',
           '--sky','.38','.82','1.12','--epsilon','0.00023','--seed',str(args.seed)]
    for sun in meta['suns']:
        cmd += ['--sun', *map(str,sun)]
    if args.tree:
        cmd.append('--lamp-tree')
    if args.gpu:
        cmd.append('--gpu')
    if args.cpu:
        cmd.append('--cpu')
    start = time.monotonic()
    subprocess.run(cmd,check=True)
    seconds = time.monotonic()-start
    assert output.stat().st_size == total*72
    meta.update(sha=sha256(root / 'tri.bin'),sensorSha=sha256(plate),spp=args.spp,
                bounces=args.bounces,seed=args.seed,tree=args.tree,seconds=seconds,stride=args.stride)
    (root / (tag + '.json')).write_text(json.dumps(meta,indent=2))
    if not args.charts and not args.no_furniture_pass:
        correct(root,tag,args.executable,'cpu' if args.cpu else 'gpu' if args.gpu else None)
    values = np.memmap(output,dtype='<f4',mode='r').reshape(total,6,3)
    assert np.isfinite(values).all() and values.min() >= 0
    print('Chart      sky median   sky p98   lamp median    lamp p98    max lamp')
    for entry in meta['layout']:
        i, n = entry['first'], entry['count']
        sample = values[i:i+n] @ np.array([.28,.592,.128],dtype='f')
        sky, cls = np.quantile(sample[:,0],[.5,.98])
        night, peak = np.quantile(sample[:,2],[.5,.98])
        print(f"{entry['name']:9s} {sky:10.4f} {cls:10.4f} {night:13.5f} {peak:11.5f} {sample[:,2].max():11.5f}")


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('work',type=Path)
    p.add_argument('executable',type=Path)
    p.add_argument('--name',default='field')
    p.add_argument('--charts',nargs='+')
    p.add_argument('--stride',type=int,default=1)
    p.add_argument('--spp',type=int,default=512)
    p.add_argument('--seed',type=int,default=11861)
    p.add_argument('--bounces',type=int,default=5)
    choice=p.add_mutually_exclusive_group()
    choice.add_argument('--gpu',action='store_true')
    choice.add_argument('--cpu',action='store_true')
    p.add_argument('--tree',action='store_true')
    p.add_argument('--no-furniture-pass',action='store_true',
                   help='Skip removal of duplicate furniture occlusion in sparse air probes')
    compute(p.parse_args())

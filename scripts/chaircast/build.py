"""Cook the selected cloth into its runtime geometry and maps.

Run this file with --help for source and output options. The original particle
positions accompany the source because cloth friction accumulates very small
floating-point differences with different compiler, architecture and libm.
"""
import argparse
import subprocess
import sys
import tempfile
from pathlib import Path
from types import SimpleNamespace
import numpy as np

from pattern import pattern, chair_shell, HERE, SMOCK
from pack import make,write
from yarn import bake
from balance import survey

PARAMETERS=['--slouch','.174','--pliancy','.222','--twist','.093','--x','.342',
    '--offset','-.105','--z','-.336','--front','.38','--fold','.299','--wave','1.4',
    '--gather','.153','--compress','.384','--standoff','.0084','--thickness','.01133',
    '--steps','812','--over','1','--length','.54','--bias','.23','--skew','.24']

def build(args, work):
    chair_shell(work)
    cloth=dict(zip(PARAMETERS[::2],PARAMETERS[1::2]))
    data=pattern(*(float(cloth[key]) for key in ('--pliancy','--gather','--slouch','--length')))
    pose=np.ascontiguousarray(np.load(args.pose)['mesh'],dtype=np.float64)
    if pose.shape!=data['norm'].shape or not np.isfinite(pose).all():
        raise ValueError('Pose must contain one finite XYZ position for each garment point')
    data['mesh']=pose
    if args.simulate:
        subprocess.run([sys.executable,str(HERE/'pattern.py'),'--out',str(work),'--name','candidate',
                        *PARAMETERS],check=True)
        test=np.load(work/'candidate.npz')['mesh']
        delta=np.linalg.norm(test-data['mesh'],axis=1)
        print('Replayed release. RMS distance from stored pose in mm',float(np.mean(delta**2)**.5*1e3))
    shape=SimpleNamespace(smooth=8,support=True,slack=True,work=work)
    target=work/'boatneck.bin'
    particles=np.full(len(pose),-1,dtype=int)
    write(target,make(data,shape,particles=particles))
    survey(target,work,particles,data)
    subprocess.run(['node',str(HERE/'clearance.mjs'),str(work/'chair.json'),str(target)],check=True)
    bake(work)
    args.destination.mkdir(exist_ok=True,parents=True)
    for filename in ('boatneck.bin','marled.webp','stitch.webp'):
        (args.destination/filename).write_bytes((work/filename).read_bytes())
    print('Wrote validated files to',args.destination)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destination',type=Path,default=SMOCK/'public/chaircast',
                        help='Location for the three runtime files')
    parser.add_argument('--pose',type=Path,default=HERE/'settled.npz',
                        help='An NPZ with a mesh entry in pattern point order')
    parser.add_argument('--simulate',action='store_true',
                        help='Also replay the cloth solver and compare to the selected pose')
    parser.add_argument('--work',type=Path,
                        help='Keep the intermediate chair and solver output at this location')
    args=parser.parse_args()
    if args.work:
        args.work.mkdir(exist_ok=True,parents=True)
        build(args,args.work.resolve())
    else:
        with tempfile.TemporaryDirectory(prefix='boatneck-') as path:build(args,Path(path))

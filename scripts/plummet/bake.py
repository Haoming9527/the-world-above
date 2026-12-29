"""The Falling Minute transport with spatial emitter selection and shared packing."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'intake'))
from solve import solve


def bake(args):
    root = args.directory
    if not args.packonly:
        meta = json.loads((root/'intake.json').read_text())
        cmd = [str(args.tracer.resolve()),str(root/'tri.bin'),str(root/'points.bin'),
               str(root/'points.lit'),'--spp',str(args.spp),'--bounces',str(args.bounces),
               '--batch','8388608','--sky','.38','.82','1.12','--epsilon','0.00035',
               '--lamp-tree']
        for sun in meta['suns']:
            cmd += ['--sun',*map(str,sun)]
        subprocess.run(cmd,check=True)
    args.packonly = True
    solve(args)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('directory',type=Path)
    p.add_argument('tracer',type=Path)
    p.add_argument('--spp',type=int,default=1536)
    p.add_argument('--bounces',type=int,default=5)
    p.add_argument('--quality',type=int,default=80)
    p.add_argument('--out',type=Path,default=Path('public/plummet/indirect.webp'))
    p.add_argument('--packonly',action='store_true')
    bake(p.parse_args())

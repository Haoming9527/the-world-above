"""Rebuild all Amberfall geometry, edge-padded maps and sky visibility."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

HERE=Path(__file__).resolve().parent
GROVE=HERE.parent/'grove'
sys.path.insert(0,str(GROVE))

from skin import bake
from train import Pear,SPECS


def build(cache,out,preview):
    cache.mkdir(parents=True,exist_ok=True)
    out.mkdir(parents=True,exist_ok=True)
    bake(cache,cache)
    plants=[Pear(i).export(cache) for i in range(len(SPECS))]
    for entry in plants:
        for file in entry['files']:
            assert (cache/(file+'.v')).stat().st_size<65536*12*4,file
    (cache/'plants.json').write_text(json.dumps(plants,indent=2)+'\n')
    subprocess.run(['node',str(GROVE/'pack.mjs'),str(cache),str(cache),
                    'preview' if preview else 'production'],check=True)
    for source in ['orchard.webp','orchard-nr.jpg','spurs.webp','spurs-nr.webp','grove.bin']:
        name='amberfall.bin' if source=='grove.bin' else source
        temp=out/(name+'.part')
        shutil.copyfile(cache/source,temp)
        os.replace(temp,out/name)
    subprocess.run(['node',str(HERE/'verify.mjs'),str(out)],check=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,help='Keep verified inputs and intermediate meshes')
    parser.add_argument('--out',type=Path,default=HERE.parents[1]/'public/pear')
    parser.add_argument('--preview',action='store_true',help='Preview with only six sky samples')
    args=parser.parse_args()
    with TemporaryDirectory() as scratch:
        build(args.cache or Path(scratch),args.out,args.preview)

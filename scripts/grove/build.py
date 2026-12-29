"""Regenerate all instancing geometry, surface maps and matching LOD proxies."""
import argparse
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from source import Scans
from atlas import bake_bark, bake_foliage
from proxies import bake
from trees import DIMENSIONS,Tree
from understorey import SIZES,Border
from trained import STOCK,Trained


def produce(cache,out,preview=False):
    scans=Scans(cache)
    scans.fetch()
    out.mkdir(exist_ok=True,parents=True)
    bake_bark(scans,out)
    bake_foliage(scans,cache,out)
    manifest=[]
    for family,constructor in [(DIMENSIONS,Tree),(SIZES,Border)]:
        for name in family:
            for variant in (0,1):
                manifest.append(constructor(name,variant).export(cache))
    for key in STOCK:
        manifest.append(Trained(*key).export(cache))
    (cache/'plants.json').write_text(json.dumps(manifest,indent=2)+'\n')
    subprocess.run(['node',str(Path(__file__).with_name('pack.mjs')),
                    str(cache),str(out),'preview' if preview else 'production'],check=True)
    bake(cache,out)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--cache',type=Path)
    parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[2]/'public/grove')
    parser.add_argument('--preview',action='store_true',help='Six sky test directions for quick look development')
    args=parser.parse_args()
    with TemporaryDirectory() as scratch:
        produce(args.cache or Path(scratch),args.out,args.preview)


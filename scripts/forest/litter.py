"""Fit a 2.3 metre scan of leaf litter into the canopy texture's spare plane.
Forest Leaves 03 by Dimitrios Savva and Rob Tuytel, Poly Haven, CC0 1.0.
https://polyhaven.com/a/forest_leaves_03
"""
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
import subprocess
import argparse
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[2]
SOURCE='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forest_leaves_03/'
DIGEST={
    'diff':'9e6604b5958dfa46a6353a8358774e0d35dc0b8dd4c926570eef3134d7d9d92c',
    'ao':'ec00b75455ee57d3fda0f20b0b1ba75653a76c9f5849ddcf59e1bae9d4c3b00c',
    'nor_gl':'b3055048b1f1ef26cd2b42ce7abea1e17f875e8fd31e449fe132546ab102f9d9'
}


def fetch(cache,layer):
    name='forest_leaves_03_'+layer+'_1k.jpg'
    path=cache/name
    if not path.exists():
        subprocess.run(['curl','-fsSL','--retry','3','--output',str(path),SOURCE+name],check=True)
    if sha256(path.read_bytes()).hexdigest()!=DIGEST[layer]:
        raise ValueError('Unexpected bytes for '+name)
    return np.asarray(Image.open(path).convert('RGB'),np.float32)/255.


def produce(cache,out):
    cache.mkdir(parents=True,exist_ok=True)
    out.mkdir(parents=True,exist_ok=True)
    albedo=fetch(cache,'diff')
    sky=fetch(cache,'ao')[:,:,0:1]
    normal=fetch(cache,'nor_gl')
    # Partial AO darkens overlap. The parent terrain evaluates direct light.
    albedo*=(.49+.51*sky)**(1./2.2)
    for field,n,quality,key in [(albedo,768,80,'litter'),(normal,352,76,'litter-n')]:
        image=Image.fromarray(np.rint(field*255).clip(0,255).astype('uint8'))
        image=image.resize((n,n),Image.Resampling.LANCZOS)
        path=out/(key+'.webp')
        image.save(path,quality=quality,method=5)
        print(key,path.stat().st_size,'bytes')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--cache',type=Path)
    parser.add_argument('--out',type=Path,default=ROOT/'public/forest')
    args=parser.parse_args()
    with TemporaryDirectory() as tmp:
        produce(args.cache or Path(tmp),args.out)

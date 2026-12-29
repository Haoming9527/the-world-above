"""Dry-laid river stone. Rebuild the two small atlases and simplified meshes."""
from __future__ import annotations
from argparse import ArgumentParser
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
import json
import subprocess
import numpy as np
from PIL import Image

HERE=Path(__file__).resolve().parent
OUT=HERE.parents[1]/'public'/'riparian'
# Source set, glTF mesh index, column, row in the scan artist's 3×3 atlas.
STONES=[
    (1,0,0,0),(1,2,2,0),(1,4,1,1),(1,5,2,1),
    (2,0,1,0),(2,1,2,0),(2,3,0,2),(2,5,1,1)
]
TILE=512
PAD=12

def sources(folder):
    for spec in json.loads((HERE/'sources.json').read_text()):
        path=folder/spec['file']
        if not path.exists():
            path.parent.mkdir(parents=True,exist_ok=True)
            subprocess.run(['curl','-fsSL','--retry','3','-A','The World Above artwork compiler',spec['url'],'-o',str(path)],check=True)
        if sha256(path.read_bytes()).hexdigest()!=spec['sha256']:
            raise ValueError('Unexpected bytes in '+path.name)

def sheet(folder,index):
    name='rock_moss_set_0'+str(index)
    def read(channel,mode='RGB'):
        p=folder/'textures'/(name+'_'+channel+'_2k.jpg')
        if channel=='ao':p=folder/(name+'_ao.jpg')
        with Image.open(p) as src:
            return np.array(src.convert(mode))
    return read('diff'),read('nor_gl'),read('rough','L'),read('ao','L')

def cut(src,x,y):
    n=TILE-2*PAD
    box=tuple(f*src.shape[0]/3 for f in (x,y,x+1,y+1))
    img=Image.fromarray(src).resize((n,n),Image.Resampling.LANCZOS,box=box)
    tile=np.asarray(img).astype('float32')/255
    edge=((PAD,PAD),)*2+((0,0),)*(tile.ndim-2)
    return np.pad(tile,edge,mode='edge')

def atlases(folder,out):
    tables=[sheet(folder,i+1) for i in range(2)]
    pigment=Image.new('RGB',(TILE*4,TILE*2))
    grain=Image.new('RGB',pigment.size)
    for i,(source,mesh,x,y) in enumerate(STONES):
        albedo,normal,rough,access=(cut(src,x,y) for src in tables[source-1])
        # The darker stones came from a forest floor, with a thin skin of
        # warm grit. Repeated washing removes that cast below the bank.
        light=albedo**2.2
        luma=(light*np.array([.2126,.7152,.0722],dtype='float32')).sum(axis=2,keepdims=True)
        split=.72 if source==1 else .52
        base=split*luma+(1-split)*light
        base=base*np.array([.96,1.015,1.08],dtype='float32')
        base*=(.62+.38*access[:,:,None])
        rough=np.maximum(.34,rough)
        # Tangent-space X and Y remain signed around mid-grey. The shader
        # recovers Z, with the third channel storing grain roughness.
        grain_tile=np.concatenate((normal[:,:,:2],rough[:,:,None]),axis=2)
        for target,tile in ((pigment,base**(1/2.2)),(grain,grain_tile)):
            rgb=Image.fromarray(np.clip(np.rint(255*tile),0,255).astype('uint8'))
            target.paste(rgb,((i%4)*TILE,(i//4)*TILE))
    for target,file,quality in [(pigment,'stone',87),(grain,'mineral',91)]:
        target.save(out/(file+'.webp'),quality=quality,method=6)
        compact=target.resize((2*TILE,TILE),Image.Resampling.LANCZOS)
        compact.save(out/(file+'.small.webp'),quality=quality-3,method=6)
    shade=pigment.resize((192,96),Image.Resampling.BOX)
    (folder/'mineral.rgb').write_bytes(shade.tobytes())
    (folder/'specimens.json').write_text(json.dumps({'stones':STONES,'pad':PAD/TILE}))

def main():
    arg=ArgumentParser()
    arg.add_argument('--out',type=Path,default=OUT)
    arg.add_argument('--cache',type=Path)
    options=arg.parse_args()
    with TemporaryDirectory() as temporary:
        out=options.out.resolve()
        sources_dir=(options.cache or Path(temporary)).resolve()
        out.mkdir(exist_ok=True,parents=True)
        sources(sources_dir)
        atlases(sources_dir,out)
        subprocess.run(['node',str(HERE/'carve.mjs'),str(sources_dir),str(out)],check=True)
        print({p.name:p.stat().st_size for p in out.iterdir() if p.is_file()})

if __name__=='__main__':
    main()

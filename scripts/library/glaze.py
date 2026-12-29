"""Iron specks in the hand-thrown pieces. Height and texel pitch are millimetres."""
from pathlib import Path
import sys
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter

OUT=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[2]/'public/library'
OUT.mkdir(exist_ok=True,parents=True)
random=np.random.default_rng(14290)
def field(s):
    a=gaussian_filter(random.standard_normal((512,512)),s,mode='wrap')
    return a/a.std()

throw=field((2.1,42))
grit=field(.77)
drip=field((39,12))
orange_peel=field(3.0)
iron=np.clip((grit-2.54)*1.8,0,1)
body=244+4.1*throw+4.7*drip+2.2*orange_peel+.5*grit
rgb=body[...,None]+np.array([3,1,0])-iron[...,None]*np.array([117,142,151])
height=.022*throw + .02*orange_peel + .066*drip - .075*iron
gx=(np.roll(height,1,axis=1)-np.roll(height,-1,axis=1))/(.55*2)
gy=(np.roll(height,-1,axis=0)-np.roll(height,1,axis=0))/(.55*2)
normal=np.dstack([gx,gy,np.ones_like(gx)])
normal/=np.linalg.norm(normal,axis=-1)[...,None]

def webp(name,data):
    img=Image.fromarray(data.clip(0,255).astype(np.uint8))
    img.save(OUT/(name+'.webp'),method=6,quality=90)

webp('ash',rgb)
webp('relief',127.5*(normal+1))

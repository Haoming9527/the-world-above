"""Weave a saffron and indigo cushion face with an interrupted warp border."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
import sys

OUT=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[2]/'public/library'
OUT.mkdir(exist_ok=True,parents=True)
N=768
rng=np.random.default_rng(6148)
y,x=np.indices((N,N),dtype=np.float32)
def n(scale):
    m=gaussian_filter(rng.normal(size=(N,N)),scale)
    return m/m.std()
wavy=.34*n((12,56))+.13*n(2)
s=np.minimum(x,N-x)+wavy
woven=np.sin((x+wavy)*1.468) * np.cos((y+.3*n((28,8)))*1.64)
shade=3.5*n((77,1.4))+2.9*n((1.7,29))+1.6*n(59)+6*n(.55)+14*woven
ochre=np.array([176,104,74])
umber=np.array([120,66,44])
ivory=np.array([216,186,141])
blue=np.array([66,76,75])
dye=ochre+np.zeros((N,N,3))
stripes=[(45,51,umber),(61,64,ivory),(69,91,ivory),(89,103,umber),(104,119,blue),
         (120,126,ivory),(139,141,umber),(172,175,ivory),(180,183,ivory)]
for a,b,color in stripes:
    c=np.clip(np.minimum(s-a,b-s),0,1)
    dye=dye*(1-c[...,None])+color*c[...,None]
knot=(np.abs(np.mod(y+3*n((9,42)),38)-19)*.49+np.abs(s-79))
dye[knot<8]=umber
dye[knot<3]=ivory
# Ends of the weft wander slightly where the shuttle has turned.
dye+=shade[...,None]
Image.fromarray(dye.clip(0,255).astype(np.uint8)).save(OUT/'saffron.webp',quality=82,method=6)

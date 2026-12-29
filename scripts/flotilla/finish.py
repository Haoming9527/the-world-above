"""Small periodic, physically scaled marine finish fields.

Each channel is linear data. No photographs or external texture maps are
sampled. Keep the vessels' contact wear locations in the material shader.
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]/'public/flotilla'
ROOT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(412634)
n = 768
x = np.fft.fftfreq(n)*n
y = x[:, None]
iy, ix = np.indices((n,n))

def normalize(a):
    return (a-a.mean())/a.std()

def height(xscale,yscale,power=1.45,cut=210):
    r = np.hypot(x/xscale,y/yscale)
    phase = np.fft.fft2(rng.normal(size=(n,n)))
    filt = (1.+r*r)**(-power*.5)*np.exp(-((x*x+y*y)/cut**2)**2)
    return normalize(np.fft.ifft2(phase*filt).real)

def warp(field,u,v):
    return map_coordinates(field, [iy+v,ix+u], order=3, mode='grid-wrap')

# Slightly orange-peeled paint, with an independently moving fine grain.
paint = .46*height(6,6,1.28)+.53*height(43,43,1.17)
# Quarter-sawn grain. Fine pores run along the plank, across an irregular
# series of annual bands. The metric shader offsets and reverses boards.
warp_y=7.7*height(1,2.3,2.4,16)+2.6*height(2,4.5,1.96,27)
bands = .54*height(2,19,1.48)+.39*height(6,71,1.22)
wood = warp(bands,0,warp_y)+.30*height(19,158,1.22)
# Rubber fenders accumulate longitudinal abrasion at berth, with a few
# shorter transverse marks from the final lateral docking manoeuvre.
marks=np.zeros((n,n))
for _ in range(1075):
    a,b = rng.integers(0,n,size=2)
    l=int(min(n/3,2+rng.exponential(26)))
    tilt = rng.normal(0,.065)
    yy=np.arange(l)
    amp=rng.uniform(.35,1.0)*np.sin(np.pi*yy/l)**.46
    if rng.random()<.064:
        marks[(a+yy)%n, (b+np.rint(tilt*yy).astype(int))%n] += amp*.65
    else:
        marks[(a+np.rint(tilt*yy).astype(int))%n,(b+yy)%n] += amp
rubber = .59*height(4,14,1.46)+.21*height(22,69,1.33)+2.1*marks
pixels=np.stack([paint,wood,rubber],axis=-1)
pixels=np.clip(128+pixels*np.array([43,41,40]),0,255).astype('u1')
Image.fromarray(pixels).save(ROOT/'finish.webp',quality=89,method=6)

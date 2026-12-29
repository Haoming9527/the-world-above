"""Deterministic surface data for Lian's table. Python 3.11, NumPy, SciPy, Pillow."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image

TARGET = Path(__file__).resolve().parents[2] / "public/breakfast"
TARGET.mkdir(parents=True,exist_ok=True)
RNG = np.random.default_rng(63410422)
T = 512
# 8 px gutters stop mip bleed when looking along the plate.
M = T - 16
Y, X = np.mgrid[:M, :M] / M
A = np.pi * 2


def noise(width=0.0):
    data = RNG.standard_normal((M,M))
    if np.any(width):
        data = gaussian_filter(data, width, mode="wrap")
    return data / data.std()


def cells(n, x=X, y=Y):
    points = RNG.random((n,2))
    coords = np.stack([x % 1, y % 1], -1)
    dist, idx = cKDTree(points,boxsize=1).query(coords, k=2)
    return dist[...,0]*M, (dist[...,1]-dist[...,0])*M, RNG.random(n)[idx[...,0]]


def stack(r,g,b):
    return np.stack([r,g,b],-1)


def fired_clay():
    # Thin glaze freckled by iron coming through a pale feldspar slip.
    dust = noise()
    base = 3.1*noise(28)+2.5*noise(7)+1.4*noise(1.3)+dust*3
    wheel = np.sin(48*A*Y+.5*noise((4,55)))
    d,_,seed = cells(1720)
    centre = np.exp(-(d/(.22+1.35*seed**3))**2)
    bloom = np.exp(-(d/(.55+1.85*seed**3))**2)
    core = centre*110+bloom*39
    tint = 3*noise(36)+2.5*wheel
    color = stack(221+base+tint-.94*core,216+base-1.06*core,203+base-tint-1.09*core)
    relief = wheel*.078+noise(4)*.052+noise(1.1)*.008-.27*centre
    rough = .276+.038*noise(7)+.015*dust+.19*bloom
    return color,relief,rough


def oil_spot():
    # Two scales of crystalline bloom separated by darker iron-rich margins.
    glaze = .5*noise(12)+.45*noise(36)+.25*noise(4)+.13*noise(.5)
    x = X+.0047*noise(10)+.00131*noise(2)
    y = Y+.003*noise(12)+.0011*noise(2)
    d,margin,s = cells(4200,x,y)
    island = np.minimum(margin*4.0-3.21,3.1+s*1.9-d)
    edge = np.exp(-island**2)
    drop = .5+.5*np.tanh(.94*island+glaze*1.8)
    pearl = np.minimum(1, drop*(.47+.46*s+.24*glaze))
    speck = noise()
    detail = glaze*7+speck*3+pearl*31+edge*4
    warm = 4.5*noise(26)+4*noise(6)
    color=stack(47+detail+warm,50+detail+warm*.21,48+detail-warm*.42)
    rough=.235+.033*glaze+.043*pearl+.018*speck+.04*edge
    relief=.09*drop+.08*noise(9)+.07*noise(2)+.011*noise(.6)
    # Make three narrow periodic UV bands. Each piece keeps the same
    # millimetre-scale bloom despite having its own circumference.
    for data in [color,relief,rough]:
        for x0,w in [(30,128),(184,86),(306,64)]:
            for i in range(-8,9):
                t=(i+8)/16
                new=data[300:,x0+i]*t+data[300:,x0+w+i]*(1-t)
                data[300:,x0+w+i]=data[300:,x0+i]=new
    return color,relief,rough


def mandarin():
    # Peel glands. A light raised collar surrounds each small shallow depression.
    d,_,s=cells(12150)
    width=.57+.93*s
    dip=np.exp(-1.2*(d/width)**2)
    ridge=np.exp(-((d-1.1*width)/.51)**2)
    surface=noise(1.3)
    tint=5*noise(52)+3.2*noise(7.5)+1.4*noise(.61)+1.8*surface
    color=stack(235+.41*tint-19*dip+5*ridge,106+tint-30*dip+6*ridge,22+tint*.5-13*dip+2*ridge)
    relief=.078*surface-.37*dip+.075*ridge+.017*noise(.5)+.17*noise(6)
    rough=.362+.031*surface+.017*noise()+.128*dip
    return color,relief,rough


def pith():
    pore=noise(.56)
    n=noise(1.6)
    vein=np.exp(-3*noise((1.2,15))**2)
    tone=n*5+noise(23)*6+noise(6)*4+vein*7+pore*4
    col=stack(237+tone*.49,204+tone,144+tone*1.23)
    return col,.067*n+.112*pore+.151*vein+.261*noise(5),.71+.045*n


def segment():
    x=X+.003*noise(21)
    y=Y+.02*np.sin(X*13*A+Y*3+.24*noise((9,1.6)))+.087*noise(66)
    _,m,s=cells(1150,x,6*y)
    sep=np.exp(-.66*m**2)
    film=np.clip(.46+.16*noise(24)+.125*noise(6)+.051*noise(.95),.08,.87)
    c=3*noise(5)+4*noise(.63)+10*s+18*sep+12*film
    color=stack(224+c*.4,119+c+film*32,33+c+film*106)
    return color,-.22*sep+.12*noise((7,2.8))+.055*noise(1.3),.28+.06*film+.031*s


def leaf():
    y=2*Y-1
    x=X-abs(y)*(.26+.12*X)
    vein=np.exp(-61*np.sin(x*8*np.pi+.15*noise(30))**2)
    branch=np.exp(-45*np.sin((X*24+Y*6)*np.pi+noise(4)*.5)**2)
    mid=np.exp(-1325*y*y)
    n=noise(7)
    tone=4*n+5*noise(35)+1.8*noise()+30*vein+5*branch+65*mid
    color=stack(66+tone,89+.78*tone,36+.36*tone)
    return color,.078*n+.46*vein+.999*mid+.038*branch,.39+.013*noise()+.03*n


def pages():
    y=Y+.00088*noise((7,44))
    stripes=np.cos(A*85*y)
    ink=2.6*noise()+4.3*noise(5)+7*noise((.67,98))+8*stripes+6*noise((3,110))
    return stack(211+ink,199+ink,167+ink),stripes*.094+noise((.5,60))*.067,.79+.019*noise()


def straw():
    # Coiled mat, viewed from above. Bamboo splits and dark radial lacing.
    x=X-.5; y=Y-.5
    r=np.hypot(x,y)
    a=np.arctan2(y,x)
    val=np.cos(62*A*r-a+.11*noise(18))
    cross=np.cos(31*a)
    lace=np.exp(-np.minimum(665,3300*r**2)*(1-cross*cross))
    ribbon=(.5+.5*val)**.5
    grade=6*noise(42)+6*noise((1,8))+3*noise()+14*val
    color=stack(159+grade-42*lace,112+grade-43*lace,64+grade-25*lace)
    return color,.72*ribbon+.51*lace+.058*noise()+.176*noise((1.1,9)),.64+.023*noise()


def steel():
    patina=.24*noise(8)+.51*noise(28)+.135*noise(3)
    brushed=1.2*noise((11,.74))+2.1*noise()
    n=patina*13+brushed
    return stack(219+n,167+n,98+n),.021*brushed+.018*patina,.36+.092*patina+.018*brushed


def make_tile(source):
    color, relief, rough = source()
    dy=(np.roll(relief,-1,axis=0)-np.roll(relief,1,axis=0))*.5
    dx=(np.roll(relief,-1,axis=1)-np.roll(relief,1,axis=1))*.5
    # Three reads green as +V, opposite the image's row direction.
    n=np.sqrt(dx*dx+dy*dy+1)
    normal=stack(127.5-127.5*dx/n,127.5+127.5*dy/n,127.5+127.5/n)
    def padded(a):
        return np.pad(np.clip(a.round(),0,255).astype('uint8'),((8,8),(8,8))+((0,0),)*(a.ndim-2),mode="edge")
    print(f'{source.__name__:14s} mean sRGB {np.rint(color.mean(axis=(0,1)))}  roughness {rough.mean():.2f}')
    return padded(color),padded(normal),padded(255*rough)


def main():
    tiles=[make_tile(source) for source in (fired_clay,oil_spot,mandarin,pith,segment,leaf,pages,straw,steel)]
    for k,name,quality in [(0,"colour",92),(1,"relief",94),(2,"roughness",84)]:
        data=np.concatenate([np.concatenate([a[k] for a in tiles[j:j+3]],axis=1) for j in range(0,9,3)],axis=0)
        Image.fromarray(data).save(TARGET/(name+".webp"),method=6,quality=quality)
    # One 64 × 2.7 mm lockstitch repeat. Gaps between the loops are transparent.
    y,x=np.mgrid[:27,:640]
    v=y-13-.75*np.sin(.19*x)
    s=(x%40)-20
    mask=np.clip(1.35-(v/4.3)**2-(s/17)**6,0,1)
    p=np.clip(.82+.18*np.cos(x*1.64+v*.67)-v*.014,.5,1)
    stitch=np.stack([188*p,157*p,112*p,mask*255],-1).astype('uint8')
    Image.fromarray(stitch).save(TARGET/'thread.webp',lossless=True,method=6)


if __name__=='__main__':
    main()

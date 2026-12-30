"""Prepare the lining on the sloped faces of the Express cutting.

Rebuild from Poly Haven's Stone Wall. Photography Charlotte Baglioni,
processing Dario Barresi. CC0. No photograph of the bank is used.
"""
import argparse
import hashlib
from pathlib import Path
import urllib.request
import tempfile

import cv2 as cv
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[3]
SOURCE='https://dl.polyhaven.org/file/ph-assets/Textures/png/2k/stone_wall/'
DIGEST={
    'ao':'feeff2a09430ff97a86036379a6548c0c4a516a1989e141695d99a7f7719b168',
    'nor_gl':'60e18d40607138c181027f728f78d01e31959e837e778f05716a10076ebd46b1',
    'rough':'191d5eb91968b234560b8ccdfe50346b1a3d115890e7e7cf5dcf291e0a875799',
    'diff':'92a4fe145a02dbbf22c1a349a13900a42c851aed1e761fb478960bde71d7d07a',
    'disp':'d3349e1687d903b3b49679f67fe40192db07c591f0232c4a273f98c66e90d14b',
}


def source(folder,channel):
    name=f'stone_wall_{channel}_2k.png'
    file=folder/name
    if not file.is_file():
        request=urllib.request.Request(SOURCE+name,headers={'User-Agent':'TheWorldAbove/1.0 (local texture preparation)'})
        with urllib.request.urlopen(request,timeout=120) as f:
            payload=f.read()
    else:
        payload=file.read_bytes()
    if hashlib.sha256(payload).hexdigest()!=DIGEST[channel]:
        raise ValueError('Recheck Stone Wall '+channel+' release')
    if not file.is_file():
        file.write_bytes(payload)
    a=cv.imdecode(np.frombuffer(payload,dtype='u1'),cv.IMREAD_UNCHANGED)
    assert a.shape[:2]==(2048,2048) and a.dtype==np.uint16
    return (a[:,:,::-1] if a.ndim==3 else a).astype('f')/65535.


def measure(tangent,relief):
    # Compare gradients along the two axes of the calibrated 2 m patch.
    # Rock faces are more reliable than the walls of deep cracks.
    h=cv.GaussianBlur(relief,(0,0),2.)
    normal=cv.GaussianBlur(tangent,(0,0),2.)
    dv,du=np.gradient(h)
    ratios=[]
    for axis,rise in enumerate([du,-dv]):
        grad=2048*rise
        slope=-normal[:,:,axis]/np.maximum(normal[:,:,2],.11)
        keep=(h>.4)&(normal[:,:,2]>.48)&(abs(grad)>.4)
        ratios.append(float(np.median(slope[keep]/grad[keep])))
    print('relief per unit repeat along X and Y',ratios)
    assert .084<min(ratios)<=max(ratios)<.114 and max(ratios)-min(ratios)<.008


def surfaces(folder):
    folder.mkdir(exist_ok=True,parents=True)
    normal=2*source(folder,'nor_gl')-1
    relief=source(folder,'disp')
    measure(normal,relief)
    # Joint interiors have unreliable depth, so stop at a bed 68 mm
    # below the high point of a 2 m reading.
    visible=source(folder,'ao')
    pigment=source(folder,'diff')
    rough=source(folder,'rough')[:,:,0]
    print('perceptual roughness mean and deviation',float(rough.mean()),float(rough.std()))
    assert abs(rough.mean()-.826)<.006 and rough.std()<.023
    rgb=np.where(pigment<=.04045,pigment/12.92,((pigment+.055)/1.055)**2.4)
    mid=rgb.mean(axis=(0,1))
    rgb*=np.array([.196,.181,.154])/mid
    micro=.275+.725*np.minimum(1,visible/.934)**1.237
    rgb*=micro[:,:,None]
    print('linear reflectance after joint occlusion',rgb.mean(axis=(0,1)))
    return rgb,normal,relief


def render(path,rgb,n,h,side):
    def reduce(a):
        return cv.resize(a,(side,side),interpolation=cv.INTER_AREA)
    tangent=reduce(n)
    tangent/=np.maximum(.0001,np.linalg.norm(tangent,axis=2)[:,:,None])
    depth=np.clip((reduce(h)-.586)/.359,0,1)
    # Filter pigment in linear space and store with sqrt transfer.
    # Store X, Y and depth as separate grey panels. WebP's subsampled
    # chroma would otherwise combine opposing slopes at mortar seams.
    # Rows are ordered for WebGL. The lower stone course comes first.
    upper=np.sqrt(reduce(rgb))
    lower=np.dstack([tangent[:,:,:2]*.5+.5,depth])
    pages=[upper,*[np.repeat(a[:,:,None],3,axis=2) for a in lower.transpose(2,0,1)]]
    data=np.clip(np.rint(np.vstack([p[::-1] for p in pages])*255),0,255).astype('u1')
    Image.fromarray(data).save(path,quality=82,method=6)
    saved=np.array(Image.open(path)).astype('f')/255.
    planes=saved[side:,:,1].reshape(3,side,side).transpose(1,2,0)
    actual=2*planes[:,:,:2]-1
    up=np.sqrt(np.maximum(0,1-np.sum(actual*actual,axis=2)))
    normal=np.dstack([actual,up])
    cosine=np.sum(tangent[::-1]*normal,axis=2)/np.linalg.norm(normal,axis=2)
    angle=np.rad2deg(np.arccos(np.clip(cosine,-1,1)))
    delta=abs(saved[:side]**2-upper[::-1]**2)
    high=abs(planes[:,:,2]-depth[::-1])
    print(path,path.stat().st_size,'bytes','normal deg',np.quantile(angle,[.5,.95]),
          'base rms',float(np.sqrt(np.mean(delta**2))),'depth rms',float(np.sqrt(np.mean(high**2))))
    assert np.quantile(angle,.95)<13.0 and np.mean(delta**2)<.00112 and np.mean(high**2)<.0022


if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--cache',type=Path)
    args.add_argument('--out',type=Path,default=ROOT/'public'/'estate')
    opt=args.parse_args()
    opt.out.mkdir(parents=True,exist_ok=True)
    cv.setNumThreads(3)
    with tempfile.TemporaryDirectory() as folder:
        signals=surfaces(opt.cache or Path(folder))
        for name,side in [('pitching',896),('pitching-small',448)]:
            render(opt.out/(name+'.webp'),*signals,side)

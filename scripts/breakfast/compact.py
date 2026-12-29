"""Half-dimension mobile set. Generate after surfaces.py and fieldbook.py."""
from pathlib import Path
from PIL import Image
import numpy as np

SOURCE=Path(__file__).resolve().parents[2] / 'public/breakfast'
DEST=SOURCE/'compact'


def half(a):
    h,w,*channels=a.shape
    return a.reshape(h//2,2,w//2,2,*channels).mean(axis=(1,3))


def read(name):
    return np.asarray(Image.open(SOURCE/name).convert('RGB'),dtype=np.float32)/255


def save(data,name,**kwargs):
    pixels=np.clip(np.rint(data*255),0,255).astype('uint8')
    Image.fromarray(pixels).save(DEST/(name+'.webp'),method=6,**kwargs)


def colour(name):
    a=read(name)
    linear=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
    b=half(linear)
    return np.where(b<=.0031308,b*12.92,1.055*b**(1/2.4)-.055)


def main():
    DEST.mkdir(exist_ok=True)
    # Each tile and gutter is an exact multiple of 2 so none of the
    # neighbouring materials enter a filter footprint.
    save(colour('colour.webp'),'colour',quality=89)
    v=half(read('relief.webp')*2-1)
    amplitude=np.linalg.norm(v,axis=-1,keepdims=True)
    n=v/np.maximum(amplitude,1e-8)
    # Keep the normal components independent in WebP by quantising small
    # slopes before lossless coding, then carry subpixel spread to roughness.
    n[...,:2]=np.rint(n[...,:2]*31)/31
    n[...,2]=np.sqrt(np.maximum(0,1-(n[...,:2]**2).sum(axis=2)))
    save(.5*n+.5,'relief',lossless=True)
    r=read('roughness.webp')[...,1]
    variance=np.maximum(0,1-amplitude[...,0])
    save(np.sqrt(half(r*r)+variance*.46),'roughness',quality=82)
    save(colour('index.webp'),'index',quality=90)
    save(colour('snyder.jpg'),'snyder',quality=90)


if __name__=='__main__':
    main()

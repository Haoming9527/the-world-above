"""Rebuild the compact set from the published room materials."""
from pathlib import Path
import numpy as np
from PIL import Image

SOURCE=Path(__file__).resolve().parents[2]/'public/grafts'


def half_linear(a):
    h,w,c=a.shape
    assert not h%2 and not w%2
    # Separable downsampling keeps fine black lettering under magnification.
    return np.stack([np.asarray(Image.fromarray(a[...,i]).resize(
        (w//2,h//2), Image.Resampling.LANCZOS)) for i in range(c)],axis=-1)


def color(a):
    linear=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
    resampled=half_linear(linear).clip(0,1)
    return np.where(resampled<=.0031308,12.92*resampled,1.055*resampled**(1/2.4)-.055)


def normal(a):
    v=half_linear(a*2-1)
    n=v/np.maximum(1e-8,np.linalg.norm(v,axis=-1,keepdims=True))
    return .5+.5*n


def build(folder=SOURCE):
    dest=folder/'compact'
    dest.mkdir(exist_ok=True)
    total=0
    for path in sorted(folder.glob('*.webp')):
        a=np.asarray(Image.open(path).convert('RGB'),np.float32)/255
        if path.stem.endswith('-n'):
            b=normal(a)
            options={'quality':{'bark-n':95,'pot-n':92}.get(path.stem,96)}
        else:
            b=color(a)
            options={'quality':{'register':94,'boat':89,'bench':88}.get(path.stem,85)}
        out=dest/path.name
        image=Image.fromarray(np.clip(np.rint(b*255),0,255).astype('uint8'))
        image.save(out,method=6,**options)
        assert tuple(2*d for d in image.size)==a.shape[:2][::-1]
        if path.stem.endswith('-n'):
            v=np.asarray(Image.open(out),dtype=np.float32)/127.5-1
            dot=(v*(2*b-1)).sum(axis=-1)/np.maximum(1e-8,np.linalg.norm(v,axis=-1))
            avg=np.degrees(np.arccos(dot.clip(-1,1))).mean()
            print('Mean angular loss after compression',round(float(avg),3),'degrees')
        total+=path.stat().st_size+out.stat().st_size
        print(path.name,image.size,out.stat().st_size)
    print('All room maps',total)


if __name__=='__main__':
    build()

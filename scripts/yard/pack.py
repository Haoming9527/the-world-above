"""Denoise the public-light transport lobes without smoothing across occluders."""
from pathlib import Path
import numpy as np, json, argparse, cv2, hashlib, math
from PIL import Image
from scipy.ndimage import gaussian_filter,median_filter

def denoise(image,sigma):
    # Each channel is incident radiance rather than perceived lightness.
    # Preserve the heavy tail on bulbs and avoid introducing negative bounces.
    guide=np.sqrt(np.maximum(.000001,image[...,:3].mean(axis=-1)))
    g=cv2.GaussianBlur(guide,(3,3),.38)
    result=np.zeros_like(image)
    den=np.zeros((*image.shape[:2],1),'f')
    for j in range(11):
        k=j*.102
        weights=np.exp(-np.square((g-k)/(.092+.017*sigma)))
        part=cv2.GaussianBlur(weights,(0,0),sigma)
        accum=cv2.GaussianBlur(image*weights[:,:,None],(0,0),sigma)
        result+=accum*weights[...,None]
        den+=weights[...,None]*part[...,None]
    return result/np.maximum(1.e-12,den)

def pack(f):
    # Two trilinear reads per lobe. Keep the four solar values separate
    # from skylight and emission, plus a low-frequency chromatic return.
    s,d,l,k,n,e=np.split(np.clip(f,0.,3),6,axis=-1)
    grey=lambda x: .28*x[...,0]+.592*x[...,1]+.128*x[...,2]
    mix=.119*s+1.71*d+k+.44*n+e+.0225
    gr=grey(mix)
    scales=[1.08,.137,.22,.24,.21,.56]
    channels=[np.sqrt(grey(c)/a) for c,a in zip([s,d,k,n,e,l],scales)]
    channels.extend([.5+(mix[...,i]/gr-1.)*.76 for i in [0,2]])
    data=np.stack(channels,axis=-1)
    return np.uint8(np.clip(data,0,1)*255.+.5)

# Images are grayscale so the video chroma subsampling in a WebP file
# cannot leak illumination into a different sun position. Four independent
# channels land in the hardware RGBA interpolation unit at runtime.
def store(data,dest,quality):
    h,w,_=data.shape
    for i in range(2):
        a,b,c,d=[data[...,4*i+j] for j in range(4)]
        block=np.concatenate((np.hstack((a,b)),np.hstack((c,d))),axis=0)
        output=dest.parent/(dest.name+str(i)+'.webp')
        Image.fromarray(block).save(output,method=6,quality=quality)
        comp=np.array(Image.open(output).convert('L'),'f')
        print(output.name,output.stat().st_size,'bytes; RMS codes %.3f'%np.sqrt(np.square(comp-block).mean()),flush=True)
def convert(work,out,level):
    meta=json.loads((work/'grid.json').read_text())
    h,w=meta['walkLength'],meta['walkWidth']
    surface=np.fromfile(work/'walk.lit','f').reshape(h,w,18)
    cells=np.fromfile(work/'cells.lit','f').reshape(6,meta['height'],meta['length'],meta['width'],18)
    assert np.isfinite(cells).all() and np.isfinite(surface).all()
    sigma=max(.51,(384/meta['spp'])**.25)
    volume=cells.copy()
    for f in volume:
        for i,row in enumerate(f):
            f[i]=denoise(row,.614*sigma)
    paved=denoise(surface,1.02*sigma)
    # Explicit light connections have a small solid angle. Average only
    # these over a broader footprint relative to the nearest emitter.
    paved[...,6:9]=denoise(surface,1.57*sigma)[...,6:9]
    if level==0:
        volume=volume[:,:,::2,::2,:]
        paved=paved[::2,::2,:]
    meta['width']=volume.shape[3];meta['length']=volume.shape[2]
    meta['walkWidth']=paved.shape[1];meta['walkLength']=paved.shape[0]
    packVolume=pack(volume).reshape(6,volume.shape[1]*volume.shape[2],volume.shape[3],8)
    result=np.concatenate(list(packVolume),axis=1)
    out.mkdir(exist_ok=True,parents=True)
    store(result,out/'space',77 if level else 69)
    store(pack(paved),out/'stone',88 if level else 81)
    with (work/'tri.bin').open('rb') as scene:
        meta['sha']=hashlib.file_digest(scene,'sha256').hexdigest()
    (out/'probe.json').write_text(json.dumps(meta))
    print('Packed',sum(p.stat().st_size for p in out.glob('*') if p.is_file()))
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('work',type=Path)
    p.add_argument('out',type=Path)
    args=p.parse_args()
    convert(args.work,args.out,1)
    convert(args.work,args.out/'compact',0)


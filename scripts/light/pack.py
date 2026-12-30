"""Edge-aware smoothing of separate transport components and lightmap packing."""
from pathlib import Path
import numpy as np
import cv2
import zlib, gzip, math, argparse, json
from PIL import Image

def smooth(src,guide,radius):
    # Filter each light basis separately, but preserve real contact discontinuities
    # measured from diffuse visibility. This never includes primary sunlight.
    if radius<=0 or min(src.shape[:2])<2:return src
    weights = [1,4,6,4,1]
    rows,cols=src.shape[:2]
    for i in range(radius):
        for ax in [0,1]:
            acc=np.zeros_like(src)
            total=np.zeros((rows,cols,1),np.float32)
            for j,w in enumerate(weights):
                shift=(j-2)*(1 if i==0 else 2)
                if abs(shift)>=src.shape[ax]:continue
                left=[slice(None)]*2;right=[slice(None)]*2
                if shift!=0:
                    left[ax]=slice(max(0,-shift),src.shape[ax]-max(0,shift))
                    right[ax]=slice(max(0,shift),src.shape[ax]-max(0,-shift))
                l,r=tuple(left),tuple(right)
                edge=guide[l]-guide[r]
                factor=w*np.exp(-edge**2*32.)
                acc[l]+=factor*src[r];total[l]+=factor
            src=acc/total
    return src

def compress(data):
    # RGB sky, full-color dawn bounce, RGB practicals,
    # plus three extra sun positions stored as scalar bounces.
    result=np.empty((len(data),12),np.float32)
    result[:,0:3]=data[:,0:3]
    result[:,3:6]=data[:,3:6]*5
    result[:,6:9]=data[:,6:9]*2.5
    # Red is least noisy on warm wood donors. The RGB tint of these scaled
    # secondary positions is derived from local early sun and sky color.
    result[:,9:12]=data[:,9::3]*6
    return result

def encode(result):
    return np.clip(np.sqrt(np.clip(result,0,None))*255+.5,0,255).astype(np.uint8)

def compact_tile(destination,x,y,source,pad):
    """Average 2x2 samples in linear space on the *global* atlas grid.

    Atlas UVs are shared by both quality settings. The 3px border includes
    the full footprint of both neighbours in each bilinear lookup, even for
    a chart starting on an odd row or column. Two adjoining strips may
    share the outermost padding texel. No chart can address that texel.
    """
    h,w=source.shape[:2]
    assert pad>=3 and x>=pad and y>=pad
    left=(x-pad)&~1
    top=(y-pad)&~1
    right=(x+w+pad+1)&~1
    bottom=(y+h+pad+1)&~1
    region=np.pad(source,((y-top,bottom-h-y),(x-left,right-w-x),(0,0)),'edge')
    reduced=(region[0::2,0::2]+region[0::2,1::2]+region[1::2,0::2]+region[1::2,1::2])*.25
    destination[top//2:bottom//2,left//2:right//2]=encode(reduced)


def store(atlas,path,quality):
    path.mkdir(parents=True,exist_ok=True)
    for j,key in enumerate(['sky','sun','lamp','aux']):
        page=Image.fromarray(atlas[...,j*3:j*3+3])
        page.save(path/(key+'.webp'),quality=quality,method=5)


def pack(root,out,radius,quality,compact_only=False):
    # A curtain survey uses different solar coefficients, even when the
    # chart hash matches. Keep its two resolutions in step.
    existing=out/'index.json'
    if existing.exists() and 'linen' in json.loads(existing.read_text()):
        raise ValueError('Rebuild both curtain profiles with scripts/light/linen/transfer.py')
    d=json.loads((root/'meta.json').read_text());settings=json.loads((root/'settings.json').read_text())
    data=np.memmap(root/'response.bin',dtype='<f4',mode='r').reshape(-1,18)
    assert np.isfinite(data).all() and (data>=-.000001).all()
    result=compress(data)
    height,width=d['height'],d['width']
    assert height%2==0 and width%2==0
    compact=np.zeros((height//2,width//2,12),np.uint8)
    if compact_only:
        index=json.loads((out/'index.json').read_text())
        assert all(index[key]==d[key] for key in ['hash','density','width','height','vertexCount'])
    else:
        atlas=np.zeros((height,width,12),np.uint8)
    k=0;pad=d['pad']
    for chart in d['charts']:
        x,y,w,h=[chart[letter] for letter in ['x','y','w','h']]
        n=w*h
        tile=result[k:k+n].reshape(h,w,12)
        k+=n
        guide=np.log(.026+tile[:,:,:1]+tile[:,:,1:2]+tile[:,:,2:3])*.333
        tile=smooth(tile,guide,radius)
        if chart['swap']:tile=tile.transpose(1,0,2);w,h=h,w
        compact_tile(compact,x,y,tile,pad)
        if not compact_only:
            atlas[y-pad:y+h+pad,x-pad:x+w+pad]=np.pad(encode(tile),((pad,pad),(pad,pad),(0,0)),'edge')
    assert k==d['totalPixels']
    store(compact,out/'compact',quality)
    if compact_only:return
    store(atlas,out,quality)
    with (out/'details.bin').open('wb') as f:
        f.write(gzip.compress(encode(result[k:]).tobytes(),compresslevel=6,mtime=0))
    record={key:d[key] for key in ['width','height','density','hash','vertexCount','totalPixels','suns','total']}
    record.update(settings)
    (out/'index.json').write_text(json.dumps(record,separators=(',',':')))
    sizes={p.name:p.stat().st_size for p in out.iterdir() if p.is_file()}
    print(d['hash'],sizes,sum(sizes.values())/1e6,'MB')

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    p.add_argument('out',type=Path,nargs='?',default=Path('public/light'))
    p.add_argument('--denoise',type=int,default=1)
    p.add_argument('--quality',type=int,default=96)
    p.add_argument('--compact-only',action='store_true',help='regenerate half-resolution plates for an existing set')
    args=p.parse_args()
    pack(args.folder,args.out,args.denoise,args.quality,args.compact_only)

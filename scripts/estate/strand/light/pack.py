"""Pack the North Strand diffuse field. No daylight or direct occlusion is baked into pigment."""
import argparse
import gzip
import json
from pathlib import Path
import struct
import cv2
import numpy as np

GREY=np.array([.28,.592,.128],dtype='f')
SCALE=np.array([1.07,.125,.168,.134,.159],dtype='f')
cv2.setNumThreads(3)


def smooth(field):
    # Gather only from neighbours with compatible sky access. Do not
    # soften the edges of a stair, wall or enclosed footing into a path.
    shape=field.shape
    pixels=field.reshape(*shape[:2],-1)
    guide=field[:,:,0,:]@GREY
    num=np.zeros_like(pixels)
    den=np.zeros_like(guide)
    for key in np.linspace(0.,1.1,12):
        affinity=np.exp(-np.square((guide-key)/.117))
        den+=affinity*cv2.GaussianBlur(affinity,(5,5),.82)
        num+=affinity[:,:,None]*cv2.GaussianBlur(pixels*affinity[:,:,None],(5,5),.82)
    return (num/np.maximum(den[:,:,None],1.e-8)).reshape(shape)


def encode(field):
    # Sky and four *reflected* solar components, in two 24-bit words.
    # Finer codes towards black preserve indirect light in sheltered bays.
    levels=field@GREY
    codes=np.round(255*np.clip(np.sqrt(levels/SCALE),0,1)).astype('u1')
    tint=field[:,:,0]+6.44*field[:,:,1]+2.714*field[:,:,2]+1.21*field[:,:,3]+2.1*field[:,:,4]+.046
    rb=np.clip(np.round((tint[:,:,[0,2]]/(tint@GREY)[:,:,None]-1)*24)+8,0,15).astype('u1')
    return np.dstack([codes,rb[:,:,0]*16+rb[:,:,1]])


def decode(b):
    levels=(b[:,:,:5].astype('f')/255)**2*SCALE
    rb=np.stack([b[:,:,5]>>4,np.full_like(b[:,:,5],8),b[:,:,5]&15],axis=-1)
    tone=1.+(rb.astype('f')-8)/24.
    tone/=(tone@GREY)[:,:,None]
    chroma=np.broadcast_to(tone[:,:,None,:],(*levels.shape,3)).copy()
    chroma[:,:,0]=1.+.432*(chroma[:,:,0]-1.)
    return levels[:,:,:,None]*chroma


def pack(root):
    meta=json.loads((root/'field.json').read_text())
    entry,=meta['layout']
    w,h=entry['w'],entry['h']
    assert meta['divisor']==1 and w==1024 and h==704 and entry['name']=='strand'
    v=np.memmap(root/'field.lit',mode='r',dtype='<f4',shape=(h,w,6,3))
    values=smooth(v[:,:,[0,1,3,4,5]])
    code=encode(values)
    err=decode(code)-values
    stats=dict(spp=meta['spp'],bounces=meta['bounces'],sha=meta['sha'],receivers=meta['sensorSha'],
               clipped=np.mean(values@GREY>SCALE,axis=(0,1)).tolist(),
               rms=np.sqrt(np.mean(np.square(err@GREY),axis=(0,1))).tolist(),
               worst_abs=np.max(np.abs(err@GREY),axis=(0,1)).tolist())
    header=struct.pack('<4sHH',b'BRI1',w,h)
    # Separate byte planes and use signed horizontal differences.
    x=np.moveaxis(code,2,0)
    d=np.diff(x,axis=2,prepend=np.zeros((6,h,1),dtype='u1'))
    assert np.array_equal(np.cumsum(d,axis=2,dtype='u1'),x)
    assert not any(stats['clipped']), 'Update transfer scales if the physical range grows'
    hardware=root/'housing'/'full'
    meta=(hardware/'sun.json').read_bytes()
    field=gzip.decompress((hardware/'sun.bin').read_bytes())
    record=struct.pack('<I',len(meta))+meta+field
    stats['housing']=dict(manifest=json.loads(meta)['signature'],decoded_bytes=len(record))
    content=header+d.tobytes()+record
    path=root/'basin.bin'
    path.write_bytes(gzip.compress(content,9,mtime=0))
    stats['bytes']=path.stat().st_size
    assert gzip.decompress(path.read_bytes())==content
    print(json.dumps(stats,indent=2))
    (root/'summary.json').write_text(json.dumps(stats,indent=2)+'\n')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('work',type=Path)
    pack(p.parse_args().work)

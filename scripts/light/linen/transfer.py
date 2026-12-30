"""Build measured solar response plates. Other rooms use the standard packer."""
import argparse
import gzip
import json
import shutil
import sys
from pathlib import Path
import numpy as np
from PIL import Image

from crossing import digest,read
from modes import response,survey,factor,intensities,energy
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from pack import encode,smooth
from reduction import reduce_tile


def bin_codes(codes):
    # Store three-code bins using reversible RGB compression. These are
    # independent signals. Treating their differences as chroma would
    # mix light from different times at steps and shadow boundaries.
    return (np.rint(codes.astype('f')/3.)*3.).astype(np.uint8)


def maps(index,coefficients,base,dest):
    """Filter intensity coefficients with the same guide and footprints as sky."""
    width,height=index['width'],index['height']
    full=np.zeros((height,width,12),np.uint8)
    little=np.zeros((height//2,width//2,12),np.uint8)
    ptr,pad=0,index['pad']
    for chart in index['charts']:
        x,y,w,h=(chart[k] for k in ['x','y','w','h'])
        sl=slice(ptr,ptr+w*h)
        ptr+=w*h
        sky=base[sl,:3].reshape(h,w,3)
        guide=np.log(.026+sky[:,:,:1]+sky[:,:,1:2]+sky[:,:,2:3])*.333
        tile=smooth(coefficients[sl].reshape(h,w,12),guide,1)
        if chart['swap']:
            tile=tile.transpose(1,0,2)
            w,h=h,w
        reduce_tile(little,x,y,tile,pad)
        full[y-pad:y+h+pad,x-pad:x+w+pad]=np.pad(encode(tile),((pad,pad),(pad,pad),(0,0)),mode='edge')
    assert ptr==index['totalPixels']
    for img,where in [(full,dest),(little,dest/'compact')]:
        where.mkdir(parents=True,exist_ok=True)
        for j,key in enumerate(['sun','aux','fold']):
            a=img[:,:,3*j:3*j+3]
            if key=='fold':
                # Both pages share a sampler. Each has the full three-pixel
                # chart border before the compact prefilter.
                a=np.hstack((a,img[:,:,9:12]))
            page=Image.fromarray(bin_codes(a))
            page.save(where/(key+'.webp'),lossless=True,quality=78,method=4)


def append(base,code,plate,index):
    """The dynamic grid and both sides of the moving blades stay bit-identical."""
    n=index['vertexCount']
    p=index['totalPixels']
    t=index['anchors']
    data=np.frombuffer(base,dtype='u1').copy()
    table=encode(plate[p:])
    rows=data[:12*n].reshape(-1,12)
    pots=data[t['start']:].reshape(-1,12)
    assert len(pots)==t['count']
    assert len(table)==n+len(pots)
    for s,src in [(rows,table[:n]),(pots,table[n:])]:
        s[:,3:6]=src[:,0:3]
        s[:,9:12]=src[:,3:6]
    stream=data.tobytes()+table[:,6:].tobytes()
    assert len(stream)==len(data)+6*(n+len(pots))
    code.write_bytes(gzip.compress(stream,compresslevel=6,mtime=0))


def decompose(light,train,test):
    # Compensate partially for the lower signal from the opposite collector.
    # The same irradiance weights apply during optimization and encoding.
    mag=np.linalg.norm(train.reshape(-1,8,3),axis=(0,2))
    scale=np.repeat(mag**(-.45),3)
    scale/=scale.mean()
    modes=factor(train*scale,12,steps=500,seed=1389)
    # The opposite collector lights a different set of receivers. Isolate
    # it so empty sites cannot inherit light from a neighbouring daytime
    # component. The leading colour of a nonnegative RGB covariance is
    # nonnegative up to the arbitrary sign of its eigenvector.
    evening=train[:,21:].astype('f8')
    _,vectors=np.linalg.eigh(evening.T@evening)
    colour=np.abs(vectors[:,-1])
    modes[:,21:]=0
    modes[7]=0
    modes[7,21:]=colour/colour.max()
    basis=modes/scale
    values=intensities(light*scale,modes,steps=36)
    peak=values.max(axis=0)
    assert np.min(peak)>0
    independent=energy(test,intensities(test*scale,modes,steps=36)@basis)
    return values/peak,basis*peak[:,None],independent


def assemble(root,source,state,out):
    cfg=read(state/'plan.json')
    meta=read(root/'meta.json')
    index=read(source/'index.json')
    verify=read(state/'morning.json')
    assert all(digest(root/name)==key for name,key in cfg['files'].items())
    assert verify['sha256']==digest(state/'morning.bin')
    assert all(meta[key]==index[key] for key in ['hash','width','height','suns','vertexCount','totalPixels'])
    assert not index.get('linen')
    base=gzip.decompress((source/'details.bin').read_bytes())
    n=cfg['panels']
    raw=np.memmap(root/'corrected/response.bin','<f4','r').reshape(-1,18)[:n]
    first=np.memmap(state/'morning.bin','<f4','r').reshape(-1,18)
    fixtures=np.fromfile(root/'anchors.lit','<f4').reshape(-1,18)
    mask=np.fromfile(root/'foliage.bin','<f4').reshape(-1,1)
    light=response(first,np.r_[raw,fixtures])
    light[n:]*=mask
    assert (light>=0).all() and len(light)==cfg['count']
    samples=survey(state,root)
    train,test=np.split(samples,[len(samples)*3//4])
    weights,spectra,a=decompose(light,train,test)
    # Group coefficients that vary together in the same RGB blocks.
    order=[1,0,10,3,5,6,11,7,9,2,4,8]
    weights=weights[:,order].copy()
    spectra=spectra[order]
    b=energy(light,(encode(weights)/255.)**2@spectra)
    print('Independent',a,'all states after quantization',b,flush=True)
    out.mkdir(parents=True,exist_ok=True)
    maps(meta,weights,raw,out)
    for sub in ['', 'compact']:
        for key in ['sky','lamp']:
            name=key+'.webp'
            shutil.copy2(source/sub/name,out/sub/name)
    append(base,out/'details.bin',weights,index)
    index['linen']=dict(start=len(base),samples=cfg['paths'],bounces=cfg['depth'],spectra=spectra.round(10).tolist())
    (out/'index.json').write_text(json.dumps(index,separators=(',',':')))
    (out.parent/'accuracy.json').write_text(json.dumps(dict(independent=a,payload=b),indent=2))


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('room',type=Path)
    p.add_argument('base',type=Path)
    p.add_argument('survey',type=Path)
    p.add_argument('output',type=Path)
    opt=p.parse_args()
    assemble(opt.room,opt.base,opt.survey,opt.output)

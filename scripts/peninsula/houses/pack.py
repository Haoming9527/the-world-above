"""Compress the irradiance on each residential wall, reveal and fitting.

The two optional solar coordinates are midday transfer and the signed
difference of reflected morning and evening light. A non-negative fit
reconstructs four anchors for the live sun interpolation. The power in
direct sun and its shadow mask are evaluated by the scene as usual.
"""
import argparse
import gzip
import json
from pathlib import Path

import numpy as np
from scipy.optimize import nnls

GREY = np.array([.28,.592,.128],dtype='f')
SKY, LAMP, NOON, SLOPE = 1.04, .0012, .052, .083


def smooth(field,face,sigma):
    # A fitted window often covers the outermost receivers on a jamb.
    # Dilate only inside this face over buried samples. Two neighbours
    # in the packed array may be on opposite sides of different houses.
    valid = (np.sum(field,axis=2)>1e-6)
    result = field * valid[...,None]
    total = valid.astype('f')
    guide = np.sqrt(field[...,0])
    for j in (-1,0,1):
        for i in (-1,0,1):
            if not (i or j):
                continue
            d = (slice(max(0,j),min(len(field),len(field)+j)),
                 slice(max(0,i),min(field.shape[1],field.shape[1]+i)))
            s = (slice(max(0,-j),min(len(field),len(field)-j)),
                 slice(max(0,-i),min(field.shape[1],field.shape[1]-i)))
            distance = np.square((guide[d]-guide[s])*5.4)*valid[d]
            weight = np.exp(-distance-(i*i+j*j)/(2*sigma*sigma))
            weight *= (face[s]==face[d]) & valid[s]
            total[d] += weight
            result[d] += weight[...,None]*field[s]
    return result/np.maximum(1e-9,total[...,None])


def fit(x,y):
    # Use a deterministic stratified subset to fit the non-negative
    # coefficients without allocating another copy of every receiver.
    X=x[::11].astype('d')
    Y=y[::11].astype('d')
    return np.array([nnls(X,channel)[0] for channel in Y.T]).T.astype('f')


def source(d):
    meta = json.loads((d/'solve.json').read_text())
    points = np.memmap(d/'points.bin','<f4',mode='r').reshape(-1,6)
    values = np.memmap(d/'field.bin','<f4',mode='r').reshape(-1,6,3)
    locations = np.fromfile(d/'location.bin','<u4')
    faces = np.fromfile(d/'faces.bin','<u4')
    w,h = meta['width'],meta['height']
    assert len(points)==len(values)==len(locations)==len(faces)==meta['samples']
    field = np.zeros((h*w,6),dtype='f')
    field[locations] = values@GREY
    buried = np.fromfile(d/'buried.bin','<u4')
    assert len(buried)==meta['buried']
    field[locations[buried]]=0
    face = np.full(h*w,-1,dtype=np.int32)
    face[locations] = faces
    filtered = smooth(field.reshape(h,w,6),face.reshape(h,w),.73 if meta['samplesPerPoint']<160 else .59)
    data = filtered.reshape(-1,6)[locations]
    seams = np.fromfile(d/'seams.bin','<u4').reshape(-1,2)
    if len(seams):
        margin = data[seams].mean(axis=1)
        data[seams[:,0]] = margin
        data[seams[:,1]] = margin
    sky,dawn,lamp,morning,noon,dusk = data.T
    # The sheltered galleries face the opposite bank. At first light
    # the cliff hides the collector from most streets. Trace differences
    # there are about one fourth the size they reach by midmorning.
    # Give that anchor comparable weight in the signed coordinate.
    bank = any(p.get('sheet') for p in json.loads((d.parent/'world.json').read_text())['houses'])
    slope = .5*(4*dawn+morning-dusk) if bank else .36*dawn+.64*morning-dusk
    sun = data[:,[1,3,4,5]]
    basis = np.stack([noon,np.maximum(0,slope),np.maximum(0,-slope)],axis=1)
    # This coarser predictor is used only for the two-channel comparison.
    # It has no information about opposing sun angles or adjacent surfaces.
    up = points[:,4]
    incidence = np.stack([np.maximum(up,0),np.maximum(-up,0),1-np.abs(up)],axis=1)
    coarse = np.minimum(sky/.122,1)[:,None]*incidence
    bright = sky>.001
    solar = fit(basis,sun)
    analytic = fit(coarse,sun)
    area=np.fromfile(d/'area.bin','<f4').astype('d')
    assert len(area)==len(values) and (area[buried]==0).all()
    color = np.einsum('i,ijk->jk',area,values,dtype='d')
    dye = color/(color@GREY)[:,None]
    meta.update(format=1,bank=bank,sky=SKY,lamp=LAMP,noon=NOON,slope=SLOPE,dye=dye.round(5).tolist(),
                solar=solar.round(6).tolist(),analytic=analytic.round(6).tolist())
    out = np.zeros((h*w,4),'u1')
    code = np.stack([np.sqrt(sky/SKY),np.log2(1+lamp/LAMP)/12,
                     np.sqrt(noon/NOON),.5+.5*np.sign(slope)*np.sqrt(np.abs(slope)/SLOPE)],axis=1)
    out[:,3]=128
    out[locations] = (np.clip(code,0,1)*255+.5).astype('u1')
    full = np.column_stack([sky,lamp,sun])
    return meta,out.reshape(h,w,4),locations,bright,full,coarse


def decode(planes,locations,meta,coarse):
    raw = np.stack([im.reshape(-1)[locations] for im in planes],axis=1).astype('f')/255
    sky = meta['sky']*np.square(raw[:,0])
    lamp = meta['lamp']*(np.exp2(raw[:,1]*12)-1)
    if len(planes)==4:
        noon = meta['noon']*np.square(raw[:,2])
        sign = raw[:,3]*2-1
        slope = meta['slope']*sign*np.abs(sign)
        basis = np.column_stack([noon,np.maximum(0,slope),np.maximum(0,-slope)])
        sun = basis@np.asarray(meta['solar'],dtype='f')
    else:
        sun = coarse@np.asarray(meta['analytic'],dtype='f')
    return np.column_stack([sky,lamp,sun])


def stream(field,locations,levels):
    # Store coefficients in face order. A single occupancy bit suppresses
    # all four channels on buried faces inside walls and behind windows.
    linear=field.reshape(-1,4)[locations,:len(levels)]
    grids=np.asarray(levels,dtype='f')
    quantized=np.rint(linear*(grids/255)).astype('u1')
    occupied=(quantized[:,:3]>0).any(axis=1)
    if len(levels)==4:
        occupied |= quantized[:,3] != levels[3]//2
    mask=np.packbits(occupied,bitorder='little')
    packed=mask.tobytes()+quantized[occupied].T.tobytes()
    body=gzip.compress(packed,compresslevel=8,mtime=0)
    return body,int(occupied.sum())


def unpack(body,shape,locations,levels):
    raw=np.frombuffer(gzip.decompress(body),dtype='u1')
    skip=(len(locations)+7)//8
    occupied=np.unpackbits(raw[:skip],bitorder='little')[:len(locations)].astype(bool)
    active=raw[skip:].reshape(len(levels),-1)
    slots=locations[occupied]
    assert len(slots)==active.shape[1]
    planes=[]
    for k,n in enumerate(levels):
        layer=np.full(shape,128 if k==3 else 0,dtype='u1')
        table=np.floor(np.arange(n+1)*255/n+.5).astype('u1')
        layer.reshape(-1)[slots]=table[active[k]]
        planes.append(layer)
    return planes


def pack(root,out,channels):
    meta,field,locations,bright,reference,coarse=source(root)
    out.mkdir(exist_ok=True,parents=True)
    report={}
    for n in channels:
        prefix='sun' if n==4 else 'sky'
        meta=meta.copy()
        meta.update(channels=n,sky=SKY,lamp=LAMP)
        levels=([95,95,47,48] if meta['bank'] else [47,63,19,16])[:n]
        meta['levels']=levels
        body,active=stream(field,locations,levels)
        meta['active']=active
        (out/(prefix+'.bin')).write_bytes(body)
        layers=unpack(body,field.shape[:2],locations,levels)
        reconstructed=decode(layers,locations,meta,coarse)
        # Compression and low-rank solar fitting introduce a small bias.
        # Conserve the incident integral for each of the four anchor times,
        # the sky, and the emitters, using each texel's area in square metres.
        # The references include the same bilateral filter and seam merge.
        area=np.fromfile(root/'area.bin','<f4').astype('d')
        correction=(area@reference)/(area@reconstructed)
        meta['sky']=float(SKY*correction[0])
        meta['lamp']=float(LAMP*correction[1])
        key='solar' if n==4 else 'analytic'
        meta[key]=(np.array(meta[key])*correction[2:]).round(7).tolist()
        reconstructed=decode(layers,locations,meta,coarse)
        errors=np.abs(reconstructed[bright]-reference[bright])
        metrics=dict(correction=correction.tolist(),bytes=len(body),gpuBytes=meta['width']*meta['height']*n,open=int(bright.sum()),
                     rms=np.sqrt((np.square(errors)).mean(axis=0,dtype='d')).tolist(),
                     p99=np.quantile(errors,.99,axis=0).tolist())
        report[prefix]=metrics
        keys='format width height refine signature count samples active channels levels sky lamp noon slope dye solar analytic'.split()
        (out/(prefix+'.json')).write_text(json.dumps({k:meta[k] for k in keys},separators=(',',':')))
        print(root.name,prefix,len(body),np.round(metrics['rms'],6),np.round(metrics['p99'],5),flush=True)
    (out/'evaluation.json').write_text(json.dumps(report,indent=2))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('directory',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--channels',type=int,choices=[2,4],nargs='+',default=[2,4])
    parser.add_argument('--tiers',choices=['full','compact'],nargs='+',default=['full','compact'])
    options=parser.parse_args()
    for key in options.tiers:
        pack(options.directory/key,options.output/key,options.channels)

"""Pack the two measured panels in a portable device table and test a withheld sweep."""
import argparse
from pathlib import Path
import json
import numpy as np


def read(path):
    rows=json.loads(path.read_text())
    def column(key):return np.asarray([r[key] for r in rows])
    x=(column('yaw')+80)/10
    y=(column('pitch')+80)/10
    f=column('fold')
    face=(column('face')>0).astype(int)
    hour=(column('hour')>7).astype(int)
    wall=(column('curve')=='East').astype(int)
    data=np.c_[column('radiance'),column('transmission')]
    assert np.min(data)>=0 and np.max(data)<.16
    return (wall,hour,face,f,y,x),data


def table(path):
    pos,data=read(path)
    w,h,s,f,y,x=pos
    arr=np.full((2,2,2,3,17,17,4),np.nan)
    arr[w,h,s,(2*f).astype(int),y.astype(int),x.astype(int)]=data
    assert np.isfinite(arr).all() and arr.size==data.size
    code=np.rint(255*np.sqrt(arr/.16)).astype('u1')
    light=.16*(code/255)**2
    rms=np.sqrt(np.mean((arr-light)**2,axis=(0,1,2,3,4,5)))
    assert np.max(rms)<.00028
    print('Samples',len(data),'packing RMS',rms,'peak',np.max(data,axis=0))
    # Numerical order is independent of the backend byte order.
    words=code.copy().reshape(-1,4).view('<u4').ravel()
    output=['// Radiance per unit beam and transmitted fraction in square root codes.',
            '// Measured by scripts/light/linen/meter.mjs. Rebuild with table.py.',
            '#if defined(__CUDA_ARCH__)', '__device__ __constant__', '#endif',
            'static const U32 panelLight[6936] = {']
    n=8
    for i in range(0,len(words),n):
        output.append('    '+','.join('0x%08xu'%v for v in words[i:i+n])+',')
    output.append('};')
    return light,'\n'.join(output)+'\n'


def verify(light,other):
    pos,expected=read(other)
    w,h,s,f,y,x=pos
    j=y.astype(int)
    i=x.astype(int)
    out=np.zeros_like(expected)
    for k,r in enumerate([2*(f-.5)*(f-1),4*f*(1-f),2*f*(f-.5)]):
        for v in [0,1]:
            for u in [0,1]:
                q=r*(1-np.abs(x-i-u))*(1-np.abs(y-j-v))
                out+=q[:,None]*light[w,h,s,k,j+v,i+u]
    out=np.maximum(0,out)
    # Match solid angle and projected area. Pitch quadrature supplies the
    # second cosine. Equal counts at all angles would overweight the poles.
    weights=(np.cos(np.radians(10*y-80))**2*np.cos(np.radians(10*x-80)))[:,None]
    for side in range(2):
        for fold in [True,False]:
            mask=(s==side)&((f*2==np.round(f*2))==fold)
            diff=(out-expected)[mask]
            power=expected[mask]
            weight=weights[mask]
            bias=np.sum(weight*diff,axis=0)/np.sum(weight*power,axis=0)
            rel=np.sqrt(np.sum(weight*diff**2,axis=0)/np.sum(weight*power**2,axis=0))
            print('In' if not side else 'Out', 'measured folds' if fold else 'interpolated folds',
                  len(power),'RMS',rel.round(5),'bias',bias.round(5))
            # The interpolated clear fraction changes faster than the
            # diffuse colour as a new gap comes into view along a fold.
            assert np.max(rel[:3])<.06 and rel[3]<.105,rel
            assert np.max(np.abs(bias))<.025,bias
    return out


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('samples',type=Path)
    cli.add_argument('--out',type=Path)
    cli.add_argument('--check',type=Path)
    opts=cli.parse_args()
    grid,header=table(opts.samples)
    if opts.check:verify(grid,opts.check)
    if opts.out:opts.out.write_text(header)

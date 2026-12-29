"""Area filtering, chart-local denoising and illumination codec for the public waterfront."""
import argparse
import json
from io import BytesIO
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

cv2.setNumThreads(3)
SCALE = np.array([1.08,.137,.145,.208,.174],dtype='f')
GREY = np.array([.28,.592,.128],dtype='f')
LAMP_K = .18


def smooth(source,sigma):
    # Use visible diffuse sky as a guide. Mixing only within the same
    # slice, lobe and patch preserves contact across railings and walls.
    mid=np.sqrt(np.maximum(0,source[...,:3]@GREY))
    guide=cv2.GaussianBlur(mid,(3,3),.422)
    result=np.zeros_like(source)
    den=np.zeros((*guide.shape,1),dtype='f')
    for centre in np.arange(0.,1.21,.10):
        m=np.exp(-np.square((guide-centre)/.096))
        blur=cv2.GaussianBlur(m,(0,0),sigma)
        part=cv2.GaussianBlur(source*m[...,None],(0,0),sigma)
        result+=m[...,None]*part
        den+=(m*blur)[...,None]
    return result/np.maximum(den,1e-12)


def filter_patch(data,volume,name):
    # Area sampling of small emitters benefits from a slightly larger
    # footprint than the skylight lobe. A light tree already importance
    # samples the local lamps before this stage.
    sigma=.44 if volume else .69
    if name in ['deck','pear','walk','station']:
        sigma=.78
    result=smooth(data,sigma)
    if not volume:
        result[...,6:9]=smooth(np.concatenate([data[...,:3],data[...,6:9]],axis=-1),
                               1.19 if name=='deck' else .91)[...,3:]
    return result


def encode(values):
    sky,dawn,lamp,morning,noon,dusk=np.split(values,6,axis=-1)
    gains=np.stack([a@GREY for a in [sky,dawn,morning,noon,dusk]],axis=-1)
    # One low frequency chromaticity for indirect light. The live primary
    # beam keeps its own colour and shadows at every time of day.
    dye=.119*sky+1.71*dawn+morning+.44*noon+dusk+.0225
    palette=.5+.76*(dye[...,[0,2]]/(dye@GREY)[...,None]-1)
    # Bounded tone curve preserves both weak spill and bright diffusers.
    glow=lamp@GREY
    code=np.concatenate([np.sqrt(gains/SCALE),np.sqrt(glow/(LAMP_K+glow))[...,None],palette],axis=-1)
    return (np.clip(code,0,1)*255+.5).astype('u1')


def axis_query(loc,x0,x1,w):
    px=np.clip((loc-x0)*((w-1)/(x1-x0)),0,w-1)
    i=np.clip(np.floor(px).astype('i'),0,w-2)
    return i,(px-i).astype('f')[:,None]


def blend_edges(slices,chart,parents):
    """Blend linear fields toward the coarser patch on their common edges.

    The browser shades each fragment from one chart. Independent, signed
    cube directions remain separate throughout this offline interpolation.
    """
    if not parents:return
    s0,s1,z0,z1=chart['bounds']
    h,w=slices.shape[1:3]
    dx=(s1-s0)/(w-1)
    dz=(z1-z0)/(h-1)
    width=min(2.1,max(.24,2.44*max(dx,dz)))
    x=np.minimum(np.arange(w),np.arange(w)[::-1])*dx
    y=np.minimum(np.arange(h),np.arange(h)[::-1])*dz
    distance=np.minimum(x[None,:],y[:,None])
    ys,xs=np.where(distance<width)
    ramp=(distance[ys,xs]/width).astype('f')[:,None]
    ramp=ramp*ramp*(3.-2.*ramp)
    sx=s0+dx*xs
    sz=z0+dz*ys
    lifted=np.zeros((len(slices),len(ys),18),dtype='f')
    for parent,frames in parents:
        a,b,c,d=parent['bounds']
        indices=np.flatnonzero((sx>=a)&(sx<=b)&(sz>=c)&(sz<=d))
        if not len(indices):continue
        ix,tx=axis_query(sx[indices],a,b,parent['w'])
        iy,ty=axis_query(sz[indices],c,d,parent['h'])
        def sample(k):
            data=frames[k]
            low=data[iy,ix]*(1.-tx)+data[iy,ix+1]*tx
            high=data[iy+1,ix]*(1.-tx)+data[iy+1,ix+1]*tx
            return low*(1.-ty)+high*ty
        if not chart['levels']:
            lifted[0,indices]=sample(0)
        else:
            grid=parent['levels']
            for j,level in enumerate(chart['levels']):
                z=np.interp(level,grid,np.arange(len(grid)))
                lo=min(len(grid)-2,int(z))
                blend=np.float32(z-lo)
                for face in range(6):
                    k=6*lo+face
                    lifted[6*j+face,indices]=sample(k)*(1.-blend)+sample(k+6)*blend
    slices[:,ys,xs]=lifted*(1.-ramp)+slices[:,ys,xs]*ramp


def plates(meta,values):
    index={chart['name']:chart for chart in meta['layout']}
    for order in [meta['beds'],meta['air']]:
        parents=[]
        for key in order:
            chart=index[key]
            w,h=chart['w'],chart['h']
            i,n=chart['first'],chart['count']
            raw=values[i:i+n].reshape(-1,h,w,18)
            slices=np.stack([filter_patch(frame,bool(chart['levels']),key) for frame in raw])
            blend_edges(slices,chart,parents)
            parents.append((chart,slices))
            yield chart,slices


def plane(data):
    a,b,c,d=[data[...,i] for i in range(4)]
    return np.concatenate([np.hstack([a,b]),np.hstack([c,d])],axis=0)


def store(atlas,out,quality,budget):
    out.mkdir(exist_ok=True,parents=True)
    pixels=plane(atlas)
    path=out/'field.webp'
    plate=Image.fromarray(pixels)
    floor=min(quality,90)
    # WebP's encoder selects predictors and block quantizers locally.
    # A higher requested quality can concentrate more error in one lobe.
    # Compare the decoded data, including the inverse transfer of the sky.
    def trial(q,method):
        buf=BytesIO()
        plate.save(buf,format='WEBP',quality=q,method=method)
        return (q,method,buf.getvalue())

    def errors(sample):
        decoded=np.asarray(Image.open(BytesIO(sample[2])).convert('L'),dtype='f')
        diff=np.sqrt(np.mean(np.square(decoded-pixels),dtype='d'))
        n=len(decoded)
        def sky(a):
            return np.square(a[:n//4,:n//2].astype('f')/255)*SCALE[0]
        bias=np.abs(sky(decoded)-sky(pixels))
        return float(diff),float(np.sqrt(np.mean(bias*bias,dtype='d'))),float(bias.max())

    while True:
        best=trial(quality,6)
        if len(best[2])<=budget or quality<=floor:
            break
        quality-=1
    metric=errors(best)
    # Leave room for quantization before the independent linear-light
    # test against the unencoded source. Keep the same delivery budget.
    if (metric[0]>1.85 or metric[1]>.010 or metric[2]>.18) and quality>0:
        room=max(budget,len(best[2]))
        for method in (6,4):
            alternative=trial(quality-1,method)
            if len(alternative[2])>room:continue
            score=errors(alternative)
            if score[1]<metric[1] and score[2]<=metric[2] and score[0]<=metric[0]:
                best,metric=alternative,score
    q,method,payload=best
    path.write_bytes(payload)
    print(path,len(payload),'bytes at quality',q,'method',method,
          'code rms %.4f, sky rms %.5f, peak %.4f'%metric,flush=True)
    return len(payload)


def pack(work,name,out,quality,low):
    meta=json.loads((work/(name+'.json')).read_text())
    assert meta['stride']==1 and meta['divisor']==1
    values=np.memmap(work/(name+'.lit'),dtype='<f4',mode='r').reshape(-1,18)
    assert np.isfinite(values).all() and values.min()>=0
    atlas=np.zeros((2048,2048,4),'u1')
    compact=np.zeros((1024,1024,4),'u1')
    occupied=np.zeros((1024,2048),bool)
    # One normalised chromaticity per region captures warm pontoon
    # diffusers, cooler shop lighting and their actual mixed returns.
    palette={}
    for chart,slices in plates(meta,values):
        key=chart['name']
        x,y,w,h,cols=[chart[k] for k in ['x','y','w','h','cols']]
        assert not any(t%2 for t in [x,y,w,h])
        glow=slices[...,6:9].sum(axis=(0,1,2),dtype='d')
        if glow@GREY<1e-12: glow[:]=1.
        palette[key]=(glow/(glow@GREY)).round(5).tolist()
        for k,linear in enumerate(slices):
            v=y+(k//cols)*h
            u=x+(k%cols)*w
            assert v+h<=1024 and u+w<=2048
            assert not occupied[v:v+h,u:u+w].any()
            occupied[v:v+h,u:u+w]=True
            full=encode(linear)
            # Average incident *energy*, then encode on the compact grid.
            # Runtime clamps UVs to the first and last sensor pair
            # centers, preserving the physical spacing on both grids.
            small=linear.reshape(h//2,2,w//2,2,18).mean(axis=(1,3))
            for target,src,q in [(atlas,full,1),(compact,encode(small),2)]:
                a,b=u//q,v//q
                for channel in [0,1]:
                    start=b+channel*(1024//q)
                    target[start:start+h//q,a:a+w//q]=src[...,4*channel:4*channel+4]
    assert occupied.sum()==meta['points'] and len(palette)==len(meta['layout'])
    print('Active receivers',meta['points'],'%.2f%% occupancy'%(100*occupied.mean()))
    size=store(atlas,out,quality,1495000)
    small_size=store(compact,out/'compact',low,425000)
    record={'format':2,'width':2048,'lampK':LAMP_K,'palette':palette,
            'geometry':meta['sha'],'points':meta['points'],'spp':meta['spp'],'bounces':meta['bounces'],
            'tree':meta['tree'],'solar':meta['sunHours'],'bytes':[size,small_size]}
    record['scale']=[round(float(v),4) for v in SCALE]
    record['beds']=meta['beds']
    record['air']=meta['air']
    record['layout']=[{k:c[k] for k in ['name','w','h','x','y','bounds','cols','levels']}
                      for c in meta['layout']]
    (out/'field.json').write_text(json.dumps(record,separators=(',',':')))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('work',type=Path)
    p.add_argument('out',type=Path,nargs='?',default=Path('public/peninsula'))
    p.add_argument('--name',default='field')
    p.add_argument('--quality',type=int,default=97)
    p.add_argument('--compact-quality',type=int,default=93)
    opts=p.parse_args()
    pack(opts.work,opts.name,opts.out,opts.quality,opts.compact_quality)


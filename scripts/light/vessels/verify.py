"""Read the delivered plates and independently interpolate the support surveys."""
import gzip
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image

from install import install
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from pack import compress,encode


def read(p):
    return json.loads(p.read_text())


def addressing(charts,points):
    uv=np.full((len(points),2),np.nan)
    residual=np.full(len(points),np.inf)
    for chart in charts:
        p,u,v,n=np.reshape(chart['q'],(4,3))
        if n[1]<.999:
            continue
        idx=np.where(abs(points[:,1]-p[1])<.00001)[0]
        if not len(idx):
            continue
        q=points[idx]-p
        w,h=chart['w'],chart['h']
        a,b=q@u/(u@u),q@v/(v@v)
        cx,cy=np.clip(a,0,1),np.clip(b,0,1)
        dist=np.hypot((a-cx)*np.linalg.norm(u),(b-cy)*np.linalg.norm(v))
        fx,fy=.5+cx*(w-1),.5+cy*(h-1)
        if chart['swap']:
            fx,fy=fy,fx
        mask=dist<residual[idx]
        dest=idx[mask]
        residual[dest]=dist[mask]
        uv[dest,0]=chart['x']+fx[mask]
        uv[dest,1]=chart['y']+fy[mask]
    assert np.isfinite(uv).all()
    # A 0.58 mm open joint between oak boards has no top face.
    assert residual.max()<.0006,float(residual.max())
    return uv


def bilinear(path,coords):
    with Image.open(path) as image:
        grid=np.asarray(image.convert('RGB'))
    p=coords-.5
    i=np.floor(p).astype(int)
    f=p-i
    data=np.zeros((len(i),3))
    for u in range(2):
        for v in range(2):
            w=(f[:,0] if u else 1-f[:,0])*(f[:,1] if v else 1-f[:,1])
            data+=grid[i[:,1]+v,i[:,0]+u]*w[:,None]
    return (data/255)**2


def verify(root):
    packed=root/'finished'
    meta=read(root/'meta.json')
    index=read(packed/'index.json')
    contact=read(root/'contact.json')
    assert contact['peak']<.0035
    assert meta['hash']==index['hash'] and meta['total']==index['total']
    code=gzip.decompress((packed/'details.bin').read_bytes())
    ambient=np.memmap(root/'corrected/response.bin','<f4','r').reshape(-1,18)
    coefficients=encode(compress(ambient[meta['totalPixels']:]))
    size=index['anchors']['start']
    from field import project
    spec,light=project(root,False,index['anchors']['samples'])
    assert spec==index['anchors']['field']
    assert len(code)>size and code[:size]==coefficients.tobytes()+light
    raw=np.fromfile(root/'anchors.lit','<f4').reshape(-1,18)
    weight=np.fromfile(root/'foliage.bin','<f4').reshape(-1,1)
    exact=compress(raw)*weight
    assert code[size:]==encode(exact).tobytes()
    assert exact.max()<1 and exact.min()>=0
    linear=(np.frombuffer(code[size:],np.uint8).reshape(-1,12)/255)**2
    rms=np.sqrt(np.mean((linear-exact)**2,axis=0))
    assert max(rms)<.001
    print('Rigid vertex root mean square error',max(rms))

    samples=np.fromfile(root/'contact-tri.pts','<f4').reshape(-1,6)
    measured=np.fromfile(root/'contact-tri.lit','<f4').reshape(-1,18)
    ref=compress(measured)
    coords=addressing(meta['charts'],samples[:,:3])
    record=dict(anchors=len(exact),rms=rms.tolist(),support=len(samples))
    for name,scale in [('full',1),('compact',2)]:
        folder=packed if scale==1 else packed/'compact'
        lookup=np.hstack([bilinear(folder/(key+'.webp'),coords/scale)
                          for key in ['sky','sun','lamp','aux']])
        scales=[1.]*3+[.2]*3+[.4]*3+[1./6]*3
        error=(lookup-ref)*scales
        rms=np.sqrt(np.mean(error**2,axis=0))
        mean=np.mean(error,axis=0)
        # At this chart density the first 4 mm of the foot and the rim
        # are often bilinear mixtures of floor and shadow under a saucer.
        # Check the full profile and the mean change in power separately.
        assert np.max(rms)<.08 and max(abs(mean))<.035
        print(name,'support RMS',np.round(rms,5),'mean',np.round(mean,5))
        rings={}
        cursor=0
        for fixture,summary in contact['report'].items():
            profile={}
            for mm,info in summary['rings'].items():
                sl=slice(cursor,cursor+32)
                y=lookup[sl,:3].mean(0)@np.array([.2126,.7152,.0722])
                profile[mm]=y/info['shell'][0]
                cursor+=32
            rings[fixture]=profile
            print(name,fixture,'first and final sky fractions',round(profile['4'],3),round(list(profile.values())[-1],3))
            assert profile['4']<list(profile.values())[-1]
        assert cursor==len(samples)
        record[name]=dict(rms=rms.tolist(),mean=mean.tolist(),sky=rings)
    record['files']=install(packed,None)
    (root/'verified.json').write_text(json.dumps(record,indent=2))


if __name__=='__main__':
    verify(Path(sys.argv[1]))

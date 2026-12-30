"""Read back the delivered chart and vertex responses at the solved sites.

The reference is the full-resolution denoised reflected sun. The compact
comparison includes the loss of spatial detail in the chart reduction.
Sky, fixtures, the moving field and directional foliage have separate tests.
"""
from pathlib import Path
import argparse
import gzip
import json
import numpy as np
from PIL import Image

from transfer import smooth,read,digest


def pull(image,x,y,w,h,reduced):
    # The UV of each original sample is exactly at the centre of a texel.
    if not reduced:
        return image[y:y+h,x:x+w].astype('f')
    i=np.arange(x,x+w)
    j=np.arange(y,y+h)
    a=(i-1)//2
    b=(j-1)//2
    u=(.75-(i%2)*.5).astype('f')[None,:,None]
    v=(.75-(j%2)*.5).astype('f')[:,None,None]
    return ((1.-v)*((1.-u)*image[b[:,None],a]+u*image[b[:,None],a+1])+
               v*((1.-u)*image[b[:,None]+1,a]+u*image[b[:,None]+1,a+1]))


class Comparisons:
    def __init__(self):
        self.n=0
        self.stats=np.zeros((5,8))
        self.peak=0.

    def add(self,ref,readback):
        def bands(a):
            return a.reshape(-1,8,3).astype(np.float64)
        def total(a):
            return np.sum(a,axis=(0,2))
        r=bands(ref)
        a=bands(readback)
        assert a.shape==r.shape and np.min(a)>=0 and np.isfinite(a).all()
        self.n+=len(a)
        self.stats+=np.array([total(r),total(a),total(r*r),total((a-r)**2),total(abs(a-r))])
        self.peak=max(self.peak,float(np.max(abs(a-r))))

    def finish(self):
        expected,observed,power,error,absolute=self.stats
        return dict(count=self.n,peak=self.peak,rms=float(np.sqrt(error.sum()/(24*self.n))),
                    relative=float(np.sqrt(error.sum()/power.sum())),
                    anchors=np.sqrt(error/power).tolist(),transfer=(observed/expected).tolist(),
                    mae=(absolute/(3*self.n)).tolist())


def load(path):
    with Image.open(path) as im:
        return np.array(im.convert('RGB'))


def inspect(root,source,state,folder,checks_out=None):
    meta=read(root/'meta.json')
    index=read(folder/'index.json')
    base=read(source/'index.json')
    assert base=={k:v for k,v in index.items() if k!='linen'}
    assert index['hash']==meta['hash']
    linen=index['linen']
    spectra=np.array(linen['spectra'],dtype='f')
    assert spectra.shape==(12,24) and np.all((spectra>=0)&(spectra<1))
    n=meta['totalPixels']
    v=meta['vertexCount']
    start=index['anchors']['start']
    p=index['anchors']['count']
    x=linen['start']
    assert x==start+p*12 and start>v*12
    output=gzip.decompress((folder/'details.bin').read_bytes())
    original=gzip.decompress((source/'details.bin').read_bytes())
    assert len(output)==len(original)+6*(v+p)
    assert output[v*12:start]==original[v*12:start]
    old=np.frombuffer(original[:v*12]+original[start:],'u1').reshape(-1,12)
    new=np.frombuffer(output[:v*12]+output[start:x],'u1').reshape(-1,12)
    for i in [0,6]:
        np.testing.assert_array_equal(old[:,i:i+3],new[:,i:i+3])
    extra=np.frombuffer(output,'u1',offset=x).reshape(-1,6)
    assert len(new)==len(extra)==v+p
    fixed=np.hstack((new[:,3:6],new[:,9:12],extra))
    projected=np.memmap(state/'morning.bin','<f4','r').reshape(-1,18)
    fixed_sun=np.memmap(root/'corrected/response.bin','<f4','r').reshape(-1,18)
    plants=np.fromfile(root/'anchors.lit','<f4').reshape(-1,18)
    occlusion=np.fromfile(root/'foliage.bin','<f4').reshape(-1,1)
    vertices,pots=Comparisons(),Comparisons()
    for i in range(0,v,65536):
        q=slice(i,min(i+65536,v))
        vertices.add(np.hstack([projected[n:n+v][q],fixed_sun[n:n+v][q,12:18]]),
                     (fixed[:v][q].astype('f')/255.)**2@spectra)
    pots.add(np.hstack([projected[n+v:],plants[:,12:18]])*occlusion,
             (fixed[v:].astype('f')/255.)**2@spectra)
    results={'vertices':vertices.finish(),'anchors':pots.finish()}
    tables=[]
    for j,tier in enumerate(['','compact']):
        fold=load(folder/tier/'fold.webp')
        assert fold.shape==(meta['height']>>j,(2*meta['width'])>>j,3)
        for k in ['sky.webp','lamp.webp']:
            assert digest(source/tier/k)==digest(folder/tier/k)
        maps=[load(folder/tier/k) for k in ['sun.webp','aux.webp']]
        tables.append(np.concatenate(maps+np.split(fold,2,axis=1),axis=-1))
    i=0
    checks=[Comparisons(),Comparisons()]
    if checks_out:
        sites=np.sort(np.random.default_rng(802).choice(n,16384,replace=False))
        sensors=np.full((len(sites),76),np.nan,'<f4')
    for c in meta['charts']:
        x,y,w,h=(c[k] for k in ['x','y','w','h'])
        q=slice(i,i+w*h)
        i+=w*h
        uv=np.hstack([projected[q],fixed_sun[q,12:18]]).reshape(h,w,24)
        guide=np.log(.026+fixed_sun[q,:3].sum(axis=1)).reshape(h,w,1)/3
        ref=smooth(uv,guide,1)
        if c['swap']:
            ref=ref.transpose(1,0,2)
            w,h=h,w
        for j,table in enumerate(tables):
            sample=pull(table,x,y,w,h,j==1)
            decoded=(sample/255.)**2@spectra
            checks[j].add(ref,decoded)
            if checks_out:
                low,high=np.searchsorted(sites,[q.start,q.stop])
                local=sites[low:high]-q.start
                a,b=divmod(local,c['w'])
                if c['swap']:a,b=b,a
                records=sensors[low:high]
                records[:,0]=(x+b+.5)/meta['width']
                records[:,1]=(y+a+.5)/meta['height']
                records[:,2]=x+b
                records[:,3]=y+a
                records[:,4:28]=ref[a,b]
                records[:,28+24*j:52+24*j]=decoded[a,b]
    assert i==n
    if checks_out:
        assert np.isfinite(sensors).all()
        sensors.tofile(checks_out)
    for label,test in zip(('full','compact'),checks):
        results[label]=test.finish()
    return results


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for name in ['root','source','state','folder']:
        p.add_argument(name,type=Path)
    p.add_argument('--report',type=Path)
    p.add_argument('--sensors',type=Path)
    args=p.parse_args()
    results=inspect(args.root,args.source,args.state,args.folder,args.sensors)
    for label,r in results.items():
        print(label,r['count'],'RMS',round(r['rms'],6),'relative',round(r['relative'],5),
              'per anchor',np.round(r['anchors'],4),'ratios',np.round(r['transfer'],4))
    if args.report:args.report.write_text(json.dumps(results,indent=2))
    for k,limit in [('vertices',.055),('anchors',.06),('full',.045),('compact',.135)]:
        report=results[k]
        assert report['relative']<limit
        assert max(abs(np.array(report['transfer'])-1))<.03
        assert np.isfinite(report['anchors']).all()

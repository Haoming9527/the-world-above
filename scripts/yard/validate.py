"""Check the square transport release against its physical scene and lenses."""
from pathlib import Path
import argparse
import hashlib
import json
from math import atan,cos,hypot,pi,sin
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image

GREY=np.array([.28,.592,.128])


def digest(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source,'sha256').hexdigest()


def polygon(n,r,d):
    """Cosine-weighted projected area of a centred regular polygon.

    A ray at azimuth t reaches radius r*cos(pi/n)/cos(t) in one sector.
    Integrating the parallel Lambertian kernel over all sectors gives this
    fraction of the plane's radiance for a diffusely reflecting white card.
    """
    h=hypot(d,r*cos(pi/n))
    return n/pi*r*cos(pi/n)/h*atan(r*sin(pi/n)/h)


def lenses(tri,floor):
    # The opal tube and lens are separate materials. Locate bottom caps
    # from the actual emitter triangles, independent of the street lists.
    selected=[]
    for i in range(0,len(tri),262144):
        batch=tri[i:i+262144]
        disk=batch[np.abs(batch[:,12]-37.45)<.0001]
        if len(disk):
            selected.append(disk)
    group=np.concatenate(selected)
    vertices=group[:,:9].reshape(-1,3,3).astype('d')
    a,b,c=vertices.transpose(1,0,2)
    normals=np.cross(b-a,c-a)
    normals/=np.maximum(1e-12,np.linalg.norm(normals,axis=1,keepdims=True))
    down=normals[:,1]<-.98
    centres,counts=np.unique(vertices[down].reshape(-1,3),axis=0,return_counts=True)
    result=[]
    for pos in centres[counts>6]:
        x,y,z=pos
        if abs(x)>=34.8 or abs(z+24)>=39.8:
            continue
        ids=np.flatnonzero(down&np.any(np.all(vertices==pos,axis=2),axis=1))
        if not len(ids):
            continue
        # Measure the lens and axis from the geometry. Coalesced poles
        # would appear here as a repeated centre or doubled ring count.
        sides=len(ids)
        n=normals[ids].mean(axis=0)
        n/=np.linalg.norm(n)
        radii=np.linalg.norm(vertices[ids]-pos,axis=2)
        radii=radii[radii>1e-5]
        assert len(radii)==sides*2 and np.ptp(radii)<.00003
        assert np.min(normals[ids]@n)>.99998
        radius=float(radii.mean())
        assert .10<radius<.22
        height=y
        for _ in range(3):
            target=pos+n*height
            j=round((target[0]+35)/70*(floor.shape[1]-1))
            i=round((target[2]+64)/80*(floor.shape[0]-1))
            height=np.dot(floor[i,j,:3]-pos,n)
        assert 2<height<6
        face=group[ids]
        direct=float(GREY@face[0,12:])*polygon(sides,radius,height-.00023)
        result.append((face,np.r_[target,-n],dict(x=float(x),z=float(z),radius=radius,
                                                 sides=sides,distance=float(height),direct=direct)))
    return result


def check_lenses(tri,sites,exe,root):
    data=lenses(tri,sites)
    assert len(data)>0,'Missing physical downlights'
    with TemporaryDirectory(dir=root) as stage:
        directory=Path(stage)
        args=[str(exe.resolve()),str(directory/'lamp.bin'),str(directory/'sample.bin'),
              str(directory/'radiance.bin'),'--cpu','--lamp-tree','--spp','32768',
              '--bounces','0','--epsilon','.00023']
        report=[]
        for face,point,witness in data:
            face.tofile(directory/'lamp.bin')
            point.astype('<f4').tofile(directory/'sample.bin')
            subprocess.run(args,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            raw=np.fromfile(directory/'radiance.bin','<f4')
            measured=raw[6:9]@GREY
            witness['trace']=float(measured)
            witness['target']=point[:3].tolist()
            report.append(witness)
    error=max(abs(row['trace']-row['direct']) for row in report)
    assert error<.00022,error
    return report,error


def decode(path,key,w,h):
    plates=[]
    for i in range(2):
        with Image.open(path/(key+str(i)+'.webp')) as image:
            assert image.size==(2*w,2*h)
            block=np.asarray(image.convert('L'),dtype='f')/255
        # The app interleaves the four greyscale quadrants into RGBA8.
        plates.extend([block[:h,:w],block[:h,w:],block[h:,:w],block[h:,w:]])
    signal=np.stack(plates[:6],axis=-1)
    return (signal*signal)*np.asarray([1.08,.137,.22,.24,.21,.56],dtype='f')


def quantify(samples,field):
    truth=samples.reshape(*field.shape[:-1],6,3)@GREY
    truth=truth[...,[0,1,3,4,5,2]]
    assert np.isfinite(truth).all() and truth.min()>=0
    cap=np.array([1.08,.137,.22,.24,.21,.56])
    clipped=(truth>cap).reshape(-1,6).mean(axis=0)
    ref=np.minimum(truth,cap).reshape(-1,6)
    actual=field.reshape(-1,6).astype('d')
    delta=actual-ref
    rms=np.sqrt(np.mean(delta**2,axis=0))
    mean=actual.sum(axis=0)/np.maximum(1e-10,ref.sum(axis=0))
    return dict(rms=rms.tolist(),clipped=clipped.tolist(),transfer=mean.tolist())


def check(directory,packed,exe):
    meta=json.loads((directory/'world.json').read_text())
    grid=json.loads((directory/'grid.json').read_text())
    assert grid['bounds']==[-35,35,-64,16]
    sha=digest(directory/'tri.bin')
    geometry=np.memmap(directory/'tri.bin','<f4',mode='r').reshape(meta['count'],15)
    a,b,c=grid['width'],grid['length'],grid['height']
    w,h=grid['walkWidth'],grid['walkLength']
    sites=np.memmap(directory/'walk.bin','<f4',mode='r').reshape(h,w,6)
    assert np.max(abs(np.linalg.norm(sites[...,3:],axis=2)-1))<.00002
    if 'yard' in meta:
        assert digest(directory/'walk.bin')==digest(directory/'yard.bin')
    walk=np.memmap(directory/'walk.lit','<f4',mode='r').reshape(h,w,18)
    volume=np.memmap(directory/'cells.lit','<f4',mode='r').reshape(6,c,b,a,18)
    lamps,error=check_lenses(geometry,sites,exe,directory)
    report={'scene':sha,'lenses':lamps,'maxLensError':error}
    for key,path,stride in [('full',packed,1),('compact',packed/'compact',2)]:
        info=json.loads((path/'probe.json').read_text())
        assert info['sha']==sha and info['height']==c and info['bounds']==grid['bounds']
        ww,wh=info['walkWidth'],info['walkLength']
        width,length=info['width'],info['length']
        surface=decode(path,'stone',ww,wh)
        space=decode(path,'space',width*6,length*c)
        space=space.reshape(c,length,6,width,6).transpose(2,0,1,3,4)
        planar=quantify(walk[::stride,::stride],surface)
        heights=quantify(volume[:,:,::stride,::stride],space)
        ratios=[]
        for lamp in lamps:
            x,_,z=lamp['target']
            i,j=round((z+64)/80*(wh-1)),round((x+35)/70*(ww-1))
            r=round(.3*(ww-1)/70)
            patch=surface[i-r:i+r+1,j-r:j+r+1,5]
            assert patch.size==(2*r+1)**2
            lamp[key]=float(np.mean(patch))
            ratios.append(lamp[key]/lamp['direct'])
        names=('probe.json','space0.webp','space1.webp','stone0.webp','stone1.webp')
        total=sum((path/f).stat().st_size for f in names)
        report[key]=dict(bytes=total,ground=planar,volume=heights,
                         minLensRatio=min(ratios),maxLensRatio=max(ratios))
        print(key,report[key],flush=True)
        report[key]['files']={f:digest(path/f) for f in names}
        # The installed pools can exceed the isolated lens due to opal
        # sleeves, nearby shop windows and bounced illumination.
        assert .65<min(ratios) and max(ratios)<2.35
        assert min(planar['transfer'])>.925 and max(planar['transfer'])<1.075
        assert min(heights['transfer'])>.925 and max(heights['transfer'])<1.075
    print(len(lamps),'installed pools, maximum isolated error',error)
    (directory/'yard-validation.json').write_text(json.dumps(report,indent=2))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('directory',type=Path)
    p.add_argument('packed',type=Path)
    p.add_argument('exe',type=Path)
    args=p.parse_args()
    check(args.directory,args.packed,args.exe)

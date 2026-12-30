"""Select apartment receiver controls, trace the endpoint states and compare approximations."""
import argparse
from pathlib import Path
import json
import numpy as np
import subprocess

def rms(a):return np.sqrt(np.mean(a*a))

def field(root,dest,exe,spp,n):
    dest.mkdir(parents=True,exist_ok=True)
    pts=np.memmap(root/'samples.bin','<f4','r').reshape(-1,6)
    meta=json.loads((root/'meta.json').read_text())
    m=meta['totalPixels']
    # Stratify by location in addition to surveying the stored vertex and chart rows.
    rng=np.random.default_rng(418)
    cache=np.memmap(root/'response.bin','<f4','r').reshape(-1,18)
    x,y,z=pts[:,:3].T
    good=np.max(cache,axis=1)>.001
    subsets={
       'charts':np.arange(len(pts))<m,
       'vertices':np.arange(len(pts))>=m,
       'timber':(y>-.0005)&(y<.002)&(z>-3.42)&(np.abs(x)<4.1)&(pts[:,4]>.9),
       'leaf':(z>-3.32)&(z<-1.8)&(x< -2.1),
       'chair':(x>1)&(x<3.25)&(z>-3.2)&(z<-.3)&(y>.03)&(y<1.5),
       'bed':(x<-.7)&(z>0)&(z<3)&(y>.05)&(y<1.45),
       'outdoors':(z< -3.85),
       'walls':(y>.5)&(z>-3.3)&(np.abs(x)>3.9)&(np.abs(pts[:,3])>.88),
       'ceiling':(y>2.7)&(z>-3.3)&(pts[:,4]<-.9)
    }
    rows=[]
    for name,mask in subsets.items():
        ids=np.flatnonzero(mask&good)
        if not len(ids):raise ValueError(name)
        rows.append(rng.choice(ids,n))
    points=pts[np.concatenate(rows)]
    anchors=np.memmap(root/'anchors.bin','<f4','r').reshape(-1,6)
    points=np.r_[points,anchors[rng.choice(len(anchors),n)]]
    names=[*subsets,'pots']
    points.tofile(dest/'pilot.pts')
    (dest/'cohorts.json').write_text(json.dumps(names))
    flags=['--spp',str(spp),'--bounces','5','--batch','8388608',
           '--portal','-3.85','0.055','3.85','2.692','-3.786']
    for sun in meta['suns']:flags.extend(['--sun',*map(str,sun)])
    for f in ['free','0','1','.5']:
        command=[str(exe),str(root/'tri.bin'),str(dest/'pilot.pts'),str(dest/(f+'.lit')),*flags]
        if f!='free':command+=['--flax',f]
        subprocess.run(command,check=True)

def report(dest):
    names=json.loads((dest/'cohorts.json').read_text())
    allrows=[]
    for g in ['free','0','1','.5']:
        vals=np.fromfile(dest/(g+'.lit'),'<f4').reshape(len(names),-1,6,3)
        assert np.isfinite(vals).all() and np.min(vals)>=0
        allrows.append(vals)
    free,a,b,mid=allrows
    for s in (a,b,mid):
        assert np.array_equal(s[:,:,[0,2]],free[:,:,[0,2]])
    print('Mean red response × 1000  —  free, old closed, solved closed, half, gathered, old gathered, relative RMS (old closed, old half, lerp, old gathered)')
    for j in (1,3,4,5):
        print('Light',j)
        for i,name in enumerate(names):
            p,q,r,s=(v[i,:,j] for v in allrows)
            seq=p,.61*p,q,s,r,.83*p
            light=np.mean([t[:,0] for t in seq],axis=1)*1000
            if max(light)<.004:continue
            err=[100*rms(est-real)/max(1.e-8,rms(real)) for est,real in [
                (.61*p,q),(.72*p,s),(.5*(q+r),s),(.83*p,r)]]
            print(f'{name:>10}',*(f'{v:6.2f}' for v in light),*(f'{v:6.2f}' for v in err))
        orig,lo,hi,half=(s[:,:,j,:] for s in allrows)
        print('Extremes',np.max(lo),np.max(hi))
        print('combined error',*(round(100*rms(est-real)/rms(real),3) for est,real in [
            (.61*orig,lo),(.83*orig,hi),(.72*orig,half),(.5*(lo+hi),half)]))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('room',type=Path)
    p.add_argument('tmp',type=Path)
    p.add_argument('exe',type=Path,nargs='?')
    p.add_argument('--paths',type=int,default=4096)
    p.add_argument('--rows',type=int,default=2048)
    opt=p.parse_args()
    if opt.exe:field(opt.room,opt.tmp,opt.exe,opt.paths,opt.rows)
    report(opt.tmp)

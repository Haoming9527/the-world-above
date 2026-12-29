"""Check every installed display spill aperture against its analytic form factor."""
import argparse
import json
from math import atan,pi,sqrt
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np


def factor(a,b,d):
    u,v=sqrt(a*a+d*d),sqrt(b*b+d*d)
    return 2*(a/u*atan(b/u)+b/v*atan(a/v))/pi


def cases(scene,rows,bound):
    # A direct visibility ray lies inside the axis-aligned bounds of its
    # endpoints. Keep every triangle whose box intersects those bounds,
    # including large window reveals with centroids far from the opening.
    centres=np.asarray([r['centre'] for r in rows],'d')
    nearby=[[] for _ in rows]
    for first in range(0,len(scene),262144):
        batch=scene[first:first+262144]
        flat=batch[:,:9].reshape(-1,3,3)
        lo=np.minimum(np.minimum(flat[:,0],flat[:,1]),flat[:,2])
        hi=np.maximum(np.maximum(flat[:,0],flat[:,1]),flat[:,2])
        for i,(x,y,z) in enumerate(centres):
            mask=(lo[:,0]<x+bound)&(hi[:,0]>x-bound)&(lo[:,2]<z+bound)&(hi[:,2]>z-bound)
            mask&=(lo[:,1]<y+bound)&(hi[:,1]>y-bound)
            if mask.any():
                n=rows[i]['first']-first
                mask[max(0,n):max(0,n+4)]=False
                if mask.any():
                    occluders=batch[mask].copy()
                    occluders[:,12:]=0
                    nearby[i].append(occluders)
    return nearby


def validate(root,exe):
    meta=json.loads((root/'world.json').read_text())
    rows=meta.get('displays',[])
    if not rows:
        print('This snapshot has no display emitters.')
        return []
    scene=np.memmap(root/'tri.bin','<f4',mode='r').reshape(meta['count'],15)
    records=[]
    distances=[.12,.5,1.,1.5]
    bound=max([max(distances),*(sqrt(r['area']) for r in rows)])+.35
    regions=cases(scene,rows,bound)
    with TemporaryDirectory(dir=root) as tmp:
        p=Path(tmp)
        def trace(objects,samples):
            objects.tofile(p/'objects.bin')
            np.asarray(samples,'<f4').tofile(p/'rays.bin')
            subprocess.run([str(exe.resolve()),str(p/'objects.bin'),str(p/'rays.bin'),str(p/'check.bin'),
                '--cpu','--spp','32768','--bounces','0','--lamp-tree','--epsilon','.00023'],
                check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            return np.fromfile(p/'check.bin','<f4').reshape(2,len(distances),-1)[...,6:9]
        for row,occluders in zip(rows,regions):
            centre=np.asarray(row['centre'],'d')
            first=row['first']
            emitter=scene[first:first+4]
            a,b,c=emitter[0,:9].reshape(3,3).astype('d')
            n=np.cross(b-a,c-b);n/=np.linalg.norm(n)
            w,h=np.linalg.norm(b-a),np.linalg.norm(c-b)
            assert max(w,h)*.5<bound and abs(w*h-row['area'])<.00012
            assert np.linalg.norm((a+c)*.5-centre)<.00003
            assert np.max(abs(emitter[:2,12:]-np.asarray(row['radiance'])))<1e-6
            assert np.max(abs(emitter[2:,12:]))==0
            assert np.max(abs((emitter[:2,:9]-emitter[2:,:9]).reshape(-1,3)-.002*n))<.00003
            samples=[np.r_[centre+sign*d*n,-sign*n] for sign in (1,-1) for d in distances]
            expected=np.asarray([factor(w*.5,h*.5,d-.00023)*emitter[0,12:] for d in distances])
            panel=trace(emitter,samples)
            installed=trace(np.concatenate([emitter,*occluders]),samples)
            deviation=np.max(abs(panel[0]-expected))
            rear=float(max(panel[1].max(),installed[1].max()))
            ratio=installed[0,:,0]/expected[:,0]
            assert deviation<.0005 and rear<.00001
            assert .65<np.median(ratio)<1.016 and np.max(ratio)<1.02
            records.append(dict(centre=centre.tolist(),occluders=sum(len(r) for r in occluders),
                error=float(deviation),rear=rear,transmission=ratio.tolist()))
    print(len(records),'installed cases. Maximum error',max(r['error'] for r in records),
          'minimum forward transmission',min(min(r['transmission']) for r in records))
    return records


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('directory',type=Path)
    parser.add_argument('tracer',type=Path)
    args=parser.parse_args()
    report=validate(args.directory,args.tracer)
    (args.directory/'display-validation.json').write_text(json.dumps(report,indent=2))

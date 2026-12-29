"""Build the hanging sheers. Launch from the application root."""
import argparse
import json
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory

from pattern import ANCHOR,DU,V,TRACK,TOP,solve
from sweep import joint
from yarn import fibre
import numpy as np

HERE=Path(__file__).resolve().parent

def relax(side,lib):
    # First settle each key pose, then solve again while sampling constraints
    # along the blend. Three quadratic control points share one rest metric.
    pose=np.stack([solve(side,g,lib,1550)[0] for g in (0.,.5,1.)])
    pose,hooks,cut=joint(side,lib,2870,pose)
    return pose,hooks,cut

def horizon(p):
    # Elevation limits of the two folded half-spaces in horizontal sections.
    # The sun moves almost along -Z during the short period when it clears
    # the concrete hood. The 2D approximation omits vertical neighbours.
    result=[]
    for row in p:
        dx=row[None,:,0]-row[:,None,0]
        dz=row[None,:,2]-row[:,None,2]
        mask=np.abs(np.arange(len(row))[None,:]-np.arange(len(row))[:,None])>=2
        horizon=[]
        for inward in (-1,1):
            for sign in (-1,1):
                h=np.where((sign*dx>0)&(inward*dz>0)&mask,
                           np.abs(dx)/np.maximum(np.hypot(dx,dz),1e-9),1.)
                # A hanging return can reverse its screen-space direction.
                # A segment straddling this vertex's forward ray closes both
                # apertures on that side. Test the whole segment, avoiding a
                # false leak between discrete samples at nearly normal sight.
                q=dx[:,:-1]*dx[:,1:]<=0
                q&=mask[:,:-1]&mask[:,1:]
                q&=(inward*dz[:,:-1]>0)&(inward*dz[:,1:]>0)
                horizon.append(np.where(np.any(q,axis=1),0.,np.min(h,axis=1)))
        result.append(np.stack(horizon,axis=1))
    return np.stack(result)

def emit(solutions,path,tmp):
    meta={'anchor':ANCHOR,'top':TOP,'track':TRACK,'step':DU,'v':V.tolist(),'panels':[]}
    data=[]
    for side,(pose,hooks,cut) in zip((-1,1),solutions):
        n,m=pose.shape[1:3]
        meta['panels'].append(dict(m=m,side=side,hooks=hooks.tolist()))
        for p in pose:
            x,y,z=p.transpose(2,0,1)
            visibility=horizon(p)
            if side<0:
                # The western panel is cut in the +X direction.
                occ=visibility
            else:
                occ=visibility[:,:,[1,0,3,2]]
            codes=np.rint(np.sqrt(occ)*15).astype(np.uint16)
            packed=sum(codes[:,:,i]<<(4*i) for i in range(4))
            a=np.rint((x+.08)*24000)
            b=np.rint((y-(TOP-V[:,None]))*30000)
            c=np.rint(z*30000)
            assert 0<=a.min() and a.max()<65536
            assert max(np.abs(b).max(),np.abs(c).max())<32768
            q=np.stack([a,b,c,packed],axis=2).astype(np.int32).astype('<u2')
            data.append(q.transpose(1,0,2).copy())
    info=json.dumps(meta,separators=(',',':')).encode()
    (tmp/'header.json').write_bytes(info)
    (tmp/'raw.bin').write_bytes(b''.join(d.tobytes() for d in data))
    path.mkdir(exist_ok=True,parents=True)
    fibre(path)
    subprocess.run(['node',HERE/'pack.mjs',str(tmp),str(path/'flax.bin')],check=True)

def build(path,workers=2):
    with TemporaryDirectory() as folder:
        tmp=Path(folder)
        lib=tmp/'membrane.so'
        subprocess.run(['g++','-march=native','-Ofast','-std=c++17','-fPIC','-shared',HERE/'membrane.cpp',
                        '-o',lib],check=True)
        with ProcessPoolExecutor(max_workers=workers) as pool:
            solutions=list(pool.map(relax,[-1,1],[lib,lib]))
        emit(solutions,path,tmp)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--path',type=Path,default=Path('public/linen'))
    parser.add_argument('--workers',type=int,default=2)
    args=parser.parse_args()
    build(args.path,args.workers)

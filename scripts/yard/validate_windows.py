"""Trace a real arcade window in isolation and in its installed masonry."""
import argparse
import json
from math import atan, pi, sqrt
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np


def factor(a,b,h):
    """Cosine-weighted solid angle of a centred parallel rectangle over pi."""
    u,v=sqrt(a*a+h*h),sqrt(b*b+h*h)
    return 2*(a/u*atan(b/u)+b/v*atan(a/v))/pi


def check(root,exe):
    meta=json.loads((root/'world.json').read_text())
    g=np.memmap(root/'tri.bin','<f4',mode='r').reshape(meta['count'],15)
    # The arcade has ten metred front bays. Select the brightest for a
    # useful signal. The same bay must pass regardless of instance ordering.
    candidates=[]
    for i in np.flatnonzero(g[:,12]>.00001):
        if i+3>=len(g) or (g[i,12:]!=g[i+1,12:]).any() or g[i+2,12:].max()>0:continue
        a,b,c=g[i,:9].reshape(3,3).astype('d')
        width,height=np.linalg.norm(a-c),np.linalg.norm(a-b)
        if abs(width-3.058)>.001 or abs(height-3.31)>.001:continue
        centre=(b+c)*.5
        if centre[2]>0 or centre[1]>3:continue
        n=np.cross(b-a,c-a)
        n/=np.linalg.norm(n)
        diff=(g[i,:9]-g[i+2,:9]).reshape(3,3)
        assert np.max(abs(diff-.002*n))<.00002
        candidates.append((g[i,12],i,width,height,centre,n))
    if not candidates:raise RuntimeError('No lighted front windows')
    _,i,w,h,centre,n=max(candidates)
    distances=[.15,.5,1.,2.,3.]
    samples=[]
    for side in [1,-1]:
        for d in distances:samples.append(np.r_[centre+side*d*n,-side*n])
    # All direct segment endpoints lie in this box. Keep every overlapping
    # triangle, even if its centroid is outside. This avoids duplicating
    # the complete district for an eight-metre line-of-sight check.
    mask=[]
    radius=max(np.hypot(w,h)*.5,max(distances))+.02
    for first in range(0,len(g),131072):
        rows=g[first:first+131072]
        v=rows[:,:9].reshape(-1,3,3)
        lo=np.minimum(np.minimum(v[:,0],v[:,1]),v[:,2])
        hi=np.maximum(np.maximum(v[:,0],v[:,1]),v[:,2])
        live=np.all((lo<centre+radius)&(hi>centre-radius),axis=1)
        off=i-first
        live[max(0,off):max(0,off+4)]=False
        if np.any(live):
            solids=rows[live].copy()
            solids[:,12:]=0
            mask.append(solids)
    with TemporaryDirectory() as tmp:
        work=Path(tmp)
        np.asarray(samples,'<f4').tofile(work/'probes')
        def trace(data):
            data.tofile(work/'scene')
            subprocess.run([str(exe.resolve()),str(work/'scene'),str(work/'probes'),str(work/'result'),
                '--cpu','--spp','65536','--bounces','0','--lamp-tree','--epsilon','.00023'],check=True)
            return np.fromfile(work/'result','<f4').reshape(2,len(distances),-1)[...,6:9]
        panel=trace(g[i:i+4])
        installed=trace(np.concatenate([g[i:i+4],*mask]))
    expected=np.asarray([factor(w/2,h/2,d-.00023)*g[i,12:] for d in distances])
    error=abs(panel[0]-expected).max()
    ratio=installed[0,:,0]/expected[:,0]
    print('Pane',centre.round(3),'radiance',g[i,12:])
    print('Panel maximum error',error)
    print('Installed fraction facing across the arcade',ratio)
    print('Rearward leakage',max(panel[1].max(),installed[1].max()))
    assert error<.0008
    assert np.all(panel[1]==0) and np.all(installed[1]==0)
    assert np.all(ratio<=1.01) and np.median(ratio)>.35
    assert np.any(ratio<.965),'Missing glazing bars and reveals'


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('work',type=Path)
    parser.add_argument('executable',type=Path)
    opts=parser.parse_args()
    check(opts.work,opts.executable)

"""Numerical controls for the sloping light chart, in metres.

Pass a room bake directory to audit randomly selected production texels
against an independent vertical ray and adjacent face normal calculation.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json
import numpy as np
from drape import Drape


def tilted():
    # A two-face inclined plane. Include a point on the shared edge, a
    # negative grid coordinate, an upper edge and a point beyond a corner.
    p=np.array([[-.028,-.024],[-.028,.024],[.028,.024],[.028,-.024]])
    n=np.array([-.046,1.,.103])
    t=np.column_stack([p[:,0],.011-p@n[[0,2]],p[:,1]])[[[0,1,2],[2,3,0]]]
    with TemporaryDirectory() as tmp:
        root=Path(tmp)
        f=np.zeros((3,15),'<f4')
        f[1:,:9]=t.reshape(-1,9)
        f.tofile(root/'tri.bin')
        info={'drape':{'first':1,'count':2}}
        shape=Drape(root,info)
        xz=np.array([[0.,0.],[.018,-.019],[-.026,.018],[.036,-.004],
                     [-.028,.024],[.023,.031],[-.036,.032]])
        sites=np.zeros((len(xz),6),'<f4')
        sites[:,[0,2]]=xz
        edges=shape.place(sites)
        assert edges==3
        clipped=np.clip(xz,p.min(axis=0),p.max(axis=0))
        assert np.max(abs(sites[:,[0,2]]-clipped))<4.e-9
        assert np.max(abs(sites[:,:3]@n-.01107))<4.e-9
        assert np.max(abs(sites[:,3:]-n/np.linalg.norm(n)))<1.e-7
        too_far=np.zeros((1,6),'<f4');too_far[0,0]=.08
        try:shape.place(too_far)
        except AssertionError as err:assert '15 mm' in str(err)
        else:raise AssertionError('An out-of-bounds chart was accepted')
        f[1,:9]=t[0,::-1].ravel()
        f.tofile(root/'tri.bin')
        try:Drape(root,info)
        except AssertionError as err:assert 'Folded' in str(err)
        else:raise AssertionError('A flipped chart was accepted')


def independent(root,chart,samples):
    nx,nz=chart['w'],chart['h']
    o,u,v,n=np.array(chart['q']).reshape(4,3)
    row,column=np.indices((nz,nx)).reshape(2,-1)
    xz=(o+column[:,None]*u/(nx-1)+row[:,None]*v/(nz-1))[:,[0,2]]
    if samples is None:
        samples=np.zeros((len(xz),6),'<f4')
        samples[:,[0,2]]=xz
        Drape(root,chart).place(samples)
    assert np.isfinite(samples).all() and np.max(abs(np.linalg.norm(samples[:,3:],axis=1)-1))<1.e-6
    distance=np.linalg.norm(samples[:,[0,2]]-xz,axis=1)
    assert distance.max()<.015
    # The direct projection and ray must coincide except on the border.
    central=(column>1)&(column<nx-2)&(row>1)&(row<nz-2)
    assert distance[central].max()<3.e-7
    rng=np.random.default_rng(13471)
    selection=np.r_[rng.choice(np.flatnonzero(central),384,replace=False),np.flatnonzero(distance>3.e-7)[::5]]
    q=chart['drape']
    src=np.memmap(root/'tri.bin',dtype='<f4',mode='r').reshape(-1,15)
    tri=np.array(src[q['first']:q['first']+q['count'],:9],float).reshape(-1,3,3)
    normals=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    vertex={}
    for face,normal in zip(tri,normals):
        for p in face:
            tag=tuple(p)
            vertex[tag]=vertex.get(tag,0)+normal
    for vec in vertex.values():vec/=np.linalg.norm(vec)
    plane=tri[:,:,[0,2]]
    lo=plane.min(axis=1)-.0000005
    hi=plane.max(axis=1)+.0000005
    maxh=maxn=0.
    for i in selection:
        x,y,z=samples[i,:3].astype(float)
        candidates=np.flatnonzero((lo[:,0]<x)&(lo[:,1]<z)&(hi[:,0]>x)&(hi[:,1]>z))
        hit=False
        for k in candidates:
            if normals[k,1]<1.e-14:continue
            weights=np.linalg.solve(np.vstack([plane[k].T,np.ones(3)]),[x,z,1])
            # Projecting to Float32 xz can move the result about a
            # tenth of a micrometre beyond a very narrow selvage face.
            if weights.min()<0:
                start=plane[k]
                along=np.roll(start,-1,axis=0)-start
                delta=np.array([x,z])-start
                t=np.clip(np.sum(delta*along,axis=1)/np.sum(along**2,axis=1),0.,1.)
                if np.linalg.norm(delta-t[:,None]*along,axis=1).min()>.5e-6:continue
            hit=True
            h=float(weights@tri[k,:,1])
            n=weights@np.array([vertex[tuple(p)] for p in tri[k]])
            n/=np.linalg.norm(n)
            maxh=max(maxh,abs(h+.00007-y))
            maxn=max(maxn,np.linalg.norm(n-samples[i,3:]))
        assert hit,(i,x,z)
    print(chart['size'],len(samples),'UV checks,',len(selection),'direct rays, maximum height residual (μm)',
          round(1.e6*maxh,6),'normal error',f'{maxn:.3g}','edge travel (mm)',round(1.e3*distance.max(),4))
    assert maxh<2.e-6 and maxn<2.e-4


def audit(root,geometry=False):
    meta=json.loads((root/'meta.json').read_text())
    packed=None if geometry else np.memmap(root/'samples.bin','<f4','r').reshape(-1,6)
    cursor=count=0
    for chart in meta['charts']:
        size=chart['w']*chart['h']
        if chart.get('drape'):
            independent(root,chart,None if geometry else packed[cursor:cursor+size])
            count+=1
        cursor+=size
    assert cursor==meta['totalPixels'] and count==2


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('room',type=Path,nargs='?')
    parser.add_argument('--geometry',action='store_true',help='Test geometry ahead of the full bake')
    args=parser.parse_args()
    tilted()
    if args.room:audit(args.room,args.geometry)

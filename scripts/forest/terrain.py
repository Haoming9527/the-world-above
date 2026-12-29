"""Independent physical checks using the installed elevation grids.
Optional aligned rasters add track, structure and waterway clearance tests.
"""
import argparse
import gzip
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

from field import NX,NZ,C,L,ROOT,RES,CELL_X,CELL_Z,locations,footprints,morphology


def terrain(name):
    vu=np.asarray(Image.open(ROOT/'public/geography'/(name+'.png')).convert('RGB'))
    return ((vu[:,:,0].astype(float)*256.+vu[:,:,1]-128.)*.1)


def bilinear(grid,x,y):
    i=np.minimum(np.floor(x).astype(int),grid.shape[1]-2)
    j=np.minimum(np.floor(y).astype(int),grid.shape[0]-2)
    u=x-i
    v=y-j
    return ((1.-v)*((1.-u)*grid[j,i]+u*grid[j,i+1])+
            v*((1.-u)*grid[j+1,i]+u*grid[j+1,i+1]))


def elevations(s,z):
    world=terrain('ground')
    quay=terrain('quay')
    ds=np.maximum(np.abs(s),np.abs(z))
    h=bilinear(world,(s/C+.5)*2048,(z/L+.5)*2048)
    small=ds<768
    near=bilinear(quay,s[small]+768,z[small]+768)
    mix=np.clip((ds[small]-672)/96.,0.,1.)
    h[small]=near+(h[small]-near)*(mix*mix*(3-2*mix))
    return h


def read(path):
    raw=gzip.decompress((path/'plots.bin').read_bytes())
    assert raw[:4]==b'TWA1'
    data=np.frombuffer(raw,np.uint8,offset=4)
    n=NX*NZ//8
    mask=np.unpackbits(data[:n],bitorder='little')
    values=np.zeros_like(mask)
    values[mask!=0]=data[n:]
    assert not np.any(values[mask!=0]==0)
    return values.reshape(NZ//4,NX//4,4,4).transpose(0,2,1,3).reshape(NZ,NX)


def minimum(a):
    return round(float(np.min(a)),4)


def check(folder,aligned,network):
    roots=read(folder)
    _,s,z=locations()
    live=roots>0
    s=s[live];z=z[live]
    h=elevations(s,z)
    g=roots[live]
    zone=(g>>4)&7
    grade=g&15
    deep=g>127
    radius=np.where(zone==4,6.2,8.16)*(.53+.049*grade)*1.18
    # The actual spatial distance catches both sides of the arc seam
    # and root compression on the highest part of the rotating floor.
    angle=s/2560.
    xyz=np.stack(((2560.-h)*np.sin(angle),2560.-(2560.-h)*np.cos(angle),z),axis=1)
    distance=cKDTree(xyz).query(xyz,k=[2],workers=2)[0][:,0]
    clear=distance-2*.57
    assert clear.min()>0.
    assert h.min()>-2.4
    district=np.maximum.reduce([-224.-s,s-174.,-132.-z,z-152.])
    assert np.all(district>radius+.5)
    assert np.all(district[deep]>12.)
    side=np.abs((s+C/24)%(C/12)-C/24)*(1.-h/2560)
    safety=[]
    for ring in (-7920,-3824,3390,7760):
        axial=np.abs(z-ring)
        reserved=np.hypot(np.maximum(0,side-18),np.maximum(0,axial-45))
        safety.append(minimum(reserved-radius))
    assert min(safety)>-.08
    results=dict(
        stems=int(live.sum()),elevationMetres=[minimum(h),-minimum(-h)],
        closestRootsMetres=minimum(distance),minimumTrunkGapMetres=minimum(clear),
        ringBuffersMetres=safety
    )
    if aligned and network:
        def layer(path,key):return np.load(path/(key+'.npy'),mmap_mode='r')
        i=np.floor(s/CELL_X+RES*.5).astype(int)
        j=np.floor(z/CELL_Z+RES*.5).astype(int)
        track=(layer(aligned,'asphalt')>119)|(layer(network,'clearance')>0)
        walls=footprints()|layer(network,'clearance-structures')
        scale=1.-h/2560.
        metres=morphology(track)[j,i]*scale
        wall=morphology(walls)[j,i]*scale
        water=layer(aligned,'channel')[j,i]
        assert np.all(metres>3.3)
        assert np.all(wall>radius+1.1)
        assert np.all(water>5.49)
        assert np.all(metres[deep]>10.9)
        assert np.all(water[deep]>10.9)
        results.update(dict(
            trackClearanceMetres=minimum(metres),
            extraBuildingSetbackMetres=minimum(wall-radius),
            waterLineMetres=minimum(water),
            interiorTrackClearanceMetres=minimum(metres[deep])
        ))
    return results


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--folder',type=Path,default=ROOT/'public/forest')
    parser.add_argument('--aligned',type=Path)
    parser.add_argument('--network',type=Path)
    args=parser.parse_args()
    if bool(args.aligned)!=bool(args.network):parser.error('Pass --aligned and --network together')
    print(json.dumps(check(args.folder,args.aligned,args.network),indent=2))

"""Surveyed tree roots outside the authored neighbourhood.

Coordinates, material zoning and clearance masks derive from the same aligned
rasters as the terrain. Original geodata ©swisstopo. The 8-bit plot plan is
independent of camera and runtime quality. The browser expands exactly the
same positions and variation with its integer counterpart in src/forest.
"""
import argparse
import gzip
import json
from pathlib import Path
import numpy as np
import cv2

cv2.setNumThreads(1)
ROOT=Path(__file__).resolve().parents[2]
C=2*np.pi*2560
L=20480.
NX=1792
NZ=2048
RES=8192
CELL_X=C/RES
CELL_Z=L/RES
ID=np.uint32


def hash32(a):
    a=(a^(a>>16))*ID(0x7feb352d)
    a=(a^(a>>15))*ID(0x846ca68b)
    return a^(a>>16)


def locations():
    key=np.arange(NX*NZ,dtype=np.uint32).reshape(NZ,NX)
    seed=hash32(key+ID(104729))
    fx=.13+.74*(seed&1023).astype(float)/1023
    fz=.13+.74*((seed>>10)&1023).astype(float)/1023
    s=(np.arange(NX)[None,:]+fx-NX*.5)*(C/NX)
    z=(np.arange(NZ)[:,None]+fz-NZ*.5)*(L/NZ)
    return key,s,z


def morphology(mask):
    # Distance divided by the smallest metric dimension is conservative on
    # the non-square raster. Preserve crossing rights at the wrap seam.
    extended=np.pad(mask,((0,0),(10,10)),mode='wrap')
    return cv2.distanceTransform((extended==0).astype('uint8'),cv2.DIST_L2,5)[:,10:-10]*CELL_X


def noise(size,seed,x,y):
    rng=np.random.default_rng(seed)
    data=rng.normal(size=(int(L/size),int(C/size))).astype('float32')
    xx=(x*data.shape[1]/RES).astype('float32')
    yy=(y*data.shape[0]/RES).astype('float32')
    return cv2.remap(data,xx,yy,cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)


def curve(a,b,x):
    t=np.clip((x-a)/(b-a),0.,1.)
    return t*t*(3.-2.*t)


def footprints():
    b=np.fromfile(ROOT/'public/geography/homes.bin',dtype=[
        ('x','<i2'),('z','<i2'),('w','u1'),('d','u1'),('phi','u1'),('kind','u1')])
    plan=np.zeros((RES,RES),np.uint8)
    a=b['phi'].astype(float)*np.pi/256
    c,s=np.cos(a),np.sin(a)
    ux=(b['w'].astype(float)*.5+1.5)[:,None]*np.array([1,1,-1,-1])
    uz=(b['d'].astype(float)*.5+1.5)[:,None]*np.array([-1,1,1,-1])
    x=(b['x'][:,None]*.5+c[:,None]*ux-s[:,None]*uz)/CELL_X+RES*.5-.5
    z=(b['z'][:,None]*.5+s[:,None]*ux+c[:,None]*uz)/CELL_Z+RES*.5-.5
    polys=np.rint(np.stack((x,z),axis=-1)).astype('int32')
    for p in polys:
        cv2.fillConvexPoly(plan,p,255)
        if np.min(p[:,0])<0:cv2.fillConvexPoly(plan,p+np.int32([RES,0]),255)
        if np.max(p[:,0])>=RES:cv2.fillConvexPoly(plan,p-np.int32([RES,0]),255)
    return plan


def zoning(aligned,network,pilot=False):
    def layer(name):
        a=np.load(aligned/(name+'.npy'),mmap_mode='r')
        return a
    key,s,z=locations()
    x=np.floor(s/CELL_X+RES*.5).astype('int32')
    y=np.floor(z/CELL_Z+RES*.5).astype('int32')
    def sample(name):
        return layer(name)[y,x].astype('float32')
    # Vegetation class at measured radii from water, paths and tree cover.
    canopy=sample('canopy')/255
    water=sample('channel')
    rock=sample('rock')/255
    city=sample('density')/255
    belt=sample('displaced')/255
    forest=sample('wood')/255
    broad=noise(267,152771,x,y)
    gap=noise(41,57527,x,y)
    grove=noise(94,75329,x,y)
    terrain=layer('ground')
    xx=(x.astype('float32')+.5)*.25
    yy=(y.astype('float32')+.5)*.25
    def sample_grid(grid):
        return cv2.remap(grid,xx,yy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    altitude=sample_grid(terrain)
    dz,dx=np.gradient(terrain,L/2048,C/2048)
    arc=np.maximum(.76,1.-altitude/2560)
    slope=np.hypot(sample_grid(dx)/arc,sample_grid(dz))
    river=(water<48.)|(belt>.39)
    protected=layer('asphalt')>119
    lots=footprints()
    if not pilot:
        protected|=np.load(network/'clearance.npy',mmap_mode='r')>0
        lots|=np.load(network/'clearance-structures.npy',mmap_mode='r')
    track=morphology(protected)[y,x]*arc
    walls=morphology(lots)[y,x]*arc
    del protected,lots
    # Leave a few little orchards at the edge of cultivated strips, never
    # over a wheelway, lift platform, abutment or surveyed home.
    orchard=(forest<.25)&(canopy>.24)&(grove>.77)&(city<.24)&(slope<.19)
    highland=(broad+.53*grove+.004*(altitude-131))>.36
    zone=np.where(highland,2,1)
    zone[city>.32]=3
    zone[orchard]=4
    zone[river]=5
    zone[(altitude>310)&(forest>.6)]=6
    edge=(canopy<.58)&(forest<.43)&~river&~orchard
    zone[edge]=7
    # Root probability and minimum setbacks are evaluated for the exact
    # jittered point, so the distant proxy can retire into its own tree.
    chance=curve(.038,.98,canopy)**1.22
    chance*=.945+.052*np.tanh(broad)+.036*gap
    chance=np.maximum(chance,curve(.27,.65,canopy)*river*.77)
    chance*=curve(.96,.40,slope)*(1.-.86*rock)
    chance*=curve(536.,399.,altitude)
    chance*=curve(5.5,12.,water)
    chance*=curve(.0,.6,altitude+2.35)
    chance*=curve(2.,24.,L*.5-np.abs(z))
    # The exposed ridge is shorter. Sheltered terraces and stream banks
    # have a deeper crown. Quantisation keeps the large regions compressible.
    optimum=.94+.128*forest-.092*city+.063*broad+.074*gap+.024*grove
    optimum-=.00081*np.maximum(0.,altitude-174)+.116*slope
    optimum=np.where(edge,optimum*.88,optimum)
    optimum=np.where(orchard,1.-.053*gap,optimum)
    grade=np.rint((optimum-.53)/.049).clip(3,15).astype('uint8')
    # Bound the entire reach even for a jittered wide variant.
    scale=.53+.049*grade
    radius=np.where(zone==4,6.2,8.16)*scale*1.18
    neighbourhood=np.maximum.reduce([-224.-s,s-174.,-132.-z,z-152.])
    viable=(walls>radius+1.2)&(track>np.maximum(3.4,.59*radius))&(neighbourhood>radius+.5)
    # Paired support feet of the ring structures in src/sky/index.js.
    interval=C/12
    side=np.abs((s+interval*.5)%interval-interval*.5)*arc
    for ring,span in [(-7920,2010),(-3824,2080),(3390,2065),(7760,2040)]:
        axial=np.abs(z-ring)
        viable&=(side>18+radius)|(axial>45+radius)
        viable&=(axial>34+radius)|(altitude+radius*2.35<2560-span-24)
    sample0=hash32(key+ID(57326173))
    occupied=viable&((sample0>>8)<np.minimum(chance,1.)*16777216.)
    plan=np.where(occupied,zone*16+grade,0).astype('uint8')
    interior=(track>11.)&(walls>16.)&(water>11.)&(neighbourhood>12.)&(forest>.7)
    plan[interior&occupied]|=128
    # Ground level and authored district must remain clear in every LOD.
    assert np.all(altitude[occupied]>-2.35)
    assert np.all(neighbourhood[occupied]>radius[occupied])
    assert np.all(track[occupied]>3.4)
    assert np.all(walls[occupied]>radius[occupied]+1.2)
    print(json.dumps(dict(
      occupied=int(occupied.sum()),share=round(float(occupied.mean()),4),
      elevation=[round(float(n),2) for n in (altitude[occupied].min(),altitude[occupied].max())],
      zones=np.bincount(((plan>>4)&7)[occupied],minlength=8).tolist(),
      minTrack=round(float(track[occupied].min()),3),
      minWallBeyondCrown=round(float((walls[occupied]-radius[occupied]).min()),3),
      pilot=pilot
    )),flush=True)
    return plan


def produce(aligned,network,out,pilot=False):
    out.mkdir(exist_ok=True,parents=True)
    plan=zoning(aligned,network,pilot)
    # Put a 16-bit occupancy word beside every 4 × 4 patch. Group empty
    # bits and root properties into separate streams before compression.
    local=plan.reshape(NZ//4,4,NX//4,4).transpose(0,2,1,3).reshape(-1)
    mask=np.packbits(local!=0,bitorder='little')
    data=b'TWA1'+mask.tobytes()+local[local!=0].tobytes()
    packed=gzip.compress(data,compresslevel=9,mtime=0)
    dst=out/'plots.bin'
    dst.write_bytes(packed)
    print('Plot bytes',len(packed),flush=True)
    return plan


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--aligned',required=True,type=Path)
    parser.add_argument('--network',type=Path)
    parser.add_argument('--out',type=Path,default=ROOT/'public/forest')
    parser.add_argument('--pilot',action='store_true',help='Use only base survey easements for layout previews')
    args=parser.parse_args()
    if not args.pilot and not args.network:parser.error('--network is required for transport clearances')
    produce(args.aligned,args.network,args.out,args.pilot)

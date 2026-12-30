"""Piece, join, and settle a light boatneck against the actual chair surface.

All pattern coordinates are metric. Normals and colours are regenerated after sewing.
"""
import argparse, ctypes as ct, json, math, subprocess, time
from collections import defaultdict
from pathlib import Path
import numpy as np
from numpy.ctypeslib import ndpointer as nd
from math import sin,cos,pi

HERE=Path(__file__).resolve().parent
SMOCK=HERE.parents[1]
H=.012
BODY=21
ARM=16
EXTENT=60
TORSO=47
LIP=8
TY_d=nd(np.float64,flags='C_CONTIGUOUS')
TY_i=nd(np.int32,flags='C_CONTIGUOUS')
INT=ct.c_int
DBL=ct.c_double
def solver(out):
    binary=out/'solver.so'
    src=HERE/'drape.cpp'
    if not binary.is_file() or binary.stat().st_mtime<src.stat().st_mtime:
        subprocess.run(['c++','-std=c++17','-O3','-march=native','-ffast-math','-fPIC','-shared',str(src),'-o',str(binary)],check=True)
    solver=ct.CDLL(str(binary.resolve()))
    solver.gravity.argtypes=[INT,TY_d,INT,TY_d,INT,TY_d,TY_d,TY_i,TY_i,INT,INT]+[DBL]*7+[INT,TY_d,DBL]
    solver.gravity.restype=None
    solver.closest.argtypes=[INT,TY_d,INT,TY_d,TY_d,TY_i,TY_d]
    solver.closest.restype=None
    return solver

def chair_shell(out):
    target=out/'chair.json'
    if not target.is_file() or target.stat().st_mtime<(SMOCK/'src/breakfast/furniture.js').stat().st_mtime:
        subprocess.run(['node',str(HERE/'chair.mjs'),str(target)],check=True)
    obj=json.loads(target.read_text())
    return np.array(obj['tris'],np.float64),obj['labels']
def nearest(kernel,p,tris):
    d=np.empty(len(p)); n=np.zeros_like(p)
    ids=np.empty(len(p),np.int32)
    kernel.closest(len(p),np.ascontiguousarray(p,dtype=np.float64),len(tris),tris,d,ids,n)
    return d,ids,n

def cut(i,j,k,length=.468):
    # Sleeves taper over 39 courses to a narrow ribbed wrist. The straight
    # neckline is raised on the back side with denser short rows.
    diameter=max(0,(abs(i)-BODY)/(EXTENT-BODY))
    h=max(0,1-(i/LIP)**2)
    throat=(.014 if k==0 else .042)*h*max(0,1-j/11)
    cuff=max(0,min(1,(abs(i)-EXTENT+6)/2))
    width=1-.346*diameter**.92-.082*cuff
    v=H*(.5*ARM+(j-.5*ARM)*width)+throat+.024*diameter
    u=H*i*(1-.044*max(0,min(1,(j-TORSO+5)/2)))
    # Lengthen only the sleeves, keeping panel indices and the waist fixed.
    u+=math.copysign(diameter,i)*(length-H*(EXTENT-BODY))
    return np.array([u,v,H*(k-.5)])

def pattern(pliancy=1.,gather=0,slouch=0,length=.468):
    lookup={};norm=[];panels=[];where=[];surface=[]
    pairs={};skip=defaultdict(set)
    def tie(a,b,k):
        z=tuple(sorted((a,b)))
        length=np.linalg.norm(norm[a]-norm[b])
        if k>15:
            skip[max(a,b)].add(min(a,b))
        pairs[z]=length,k
    for k in (0,1):
        for j in range(TORSO+1):
            bound=EXTENT if j<=ARM else BODY
            for i in range(-bound,bound+1):
                a=lookup[i,j,k]=len(norm)
                norm.append(cut(i,j,k,length)); where.append((i,j,k))
    for k in (0,1):
        for j in range(TORSO):
            bound=EXTENT if j<ARM else BODY
            for i in range(-bound,bound):
                q=[lookup[u,v,k] for u,v in ((i,j),(i+1,j),(i+1,j+1),(i,j+1))]
                # u runs +Z, v runs -X, determinant toward -Y (panel 0).
                if k:q.reverse()
                panels.append(q)
                surface.append((0 if -BODY<=i<BODY else (-1 if i<0 else 1),k))
    seams={}
    for q in panels:
        for a,b in zip(q,q[1:]+q[:1]):
            if (b,a) in seams: del seams[b,a]
            else: seams[a,b]=1
    for a,b in seams:
        i,j,k=where[a];ii,jj,kk=where[b]
        if k or j==jj==TORSO or (j==jj==0 and abs(i+ii)<LIP*2) or abs(i+ii)==EXTENT*2: continue
        panels.append([b,a,lookup[i,j,1],lookup[ii,jj,1]])
        surface.append((0 if abs(i+ii)<=BODY*2 else (-1 if i<0 else 1),2))
    for q in panels:
        for a,b in zip(q,q[1:]+q[:1]):tie(a,b,150)
        for a,b in zip(q[:2],q[2:]):tie(a,b,27)
    norm=np.array(norm,np.float64)
    for idx,(i,j,k) in enumerate(where):
        for di,dj in [(1,0),(0,1)]:
            for l,K in [(2,12),(3,2.5)]:
                if (i+l*di,j+l*dj,k) in lookup:
                    tie(idx,lookup[i+l*di,j+l*dj,k],K)
    ex=[];offset=[0]
    for a in range(len(norm)):
        ex.extend(sorted(skip[a]));offset.append(len(ex))
    edges=np.array([(a,b,h) for (a,b),(h,K) in pairs.items()])
    K=np.array([k if k>30 else k*pliancy for d,k in pairs.values()])
    if gather:
        for (a,b),row in zip(pairs,edges):
            i,j,k=where[a]; I,J,K0=where[b]
            if i==I and j==J:continue
            s,t=.5*(i+I),.5*(j+J)
            # Natural growth of washed knit along the grain of each piece
            # except near tight cuffs and the linked shoulder and underarm seams.
            sleeve=abs(s)>BODY
            gauge=np.clip((EXTENT-abs(s)-3)/8,0,1) if sleeve else np.clip((TORSO-t-3)/8,0,1)
            cord=min(t,ARM-t) if sleeve else t
            off=(abs(i-I) if sleeve else abs(j-J)) / max(1,math.hypot(i-I,j-J))
            heat=.7+.35*math.cos(.21*s-.33*t)+.2*math.sin(.32*s+.12*t)
            row[2]*=1+gather*(.3+.7*off)*(gauge*min(1.,cord/4)*heat-.30)
            if sleeve:
                stretch=math.exp(-((abs(s)-39)/11)**2)
                row[2]*=1+slouch*stretch*(.39+.61*off)*(.8+.35*math.sin(.44*s+.31*t))


    return dict(norm=norm,uv=np.array(where),faces=np.array(panels),surface=np.array(surface),edges=edges,K=K,
                skip=np.array(ex,np.int32),first=np.array(offset,np.int32))

def drape(p,opt):
    out=[]
    for u,v,r in p:
        # Lay the hem loosely underneath the front with a single fold.
        # Hand placement is asymmetric. All supports are removed at t=0.
        radius=.263
        curl=.030
        fold=opt.fold+.021*sin(3+12*u)+opt.skew*u
        r=r*opt.over
        t=max(0,min(pi,(v-fold)/curl))
        lateral=min(fold,v)+(curl+r)*sin(t)-max(0,v-fold-pi*curl)
        # The bias of the folded hem determines how much material the
        # shoulder can feed onto the palm rest before the post takes load.
        s=u-opt.offset+opt.bias*(.172-lateral)
        arc=opt.front if s>0 else opt.back
        a=min(abs(s)/radius,arc)
        extra=max(abs(s)-radius*a,0.)
        warp=lateral
        h=opt.over*((curl+r)*cos(t)-curl)+opt.wave*(.026*sin(48*warp+.4+10*u)+.009*sin(81*warp+3*u)+.016*sin(18*warp-17*u))
        # Let the outer cuff twist slightly as the fingers release it.
        h+=.024*sin(11*u+16*warp)*min(1,max(0,(abs(u)-.24)/.2))
        h+=opt.slouch*.12*math.exp(-((abs(u)-.45)/.14)**2)*sin(64*u-18*warp)
        dx=opt.x-(1-opt.compress)*lateral+opt.twist*s+.009*sin(14*s+6*warp)
        z=opt.z+math.copysign((radius+h)*sin(a)+extra*cos(a),s)
        y=opt.y+(radius+h)*cos(a)-radius-extra*sin(a)
        out.append([dx,y,z])
    return np.array(out)

def run(opt):
    out=Path(opt.out)
    out.mkdir(parents=True,exist_ok=True)
    if min(opt.steps,opt.passes,opt.report,opt.pliancy,opt.thickness,opt.standoff,opt.dt,opt.length)<=0:
        raise ValueError('Time, solve counts, spacing and stiffness must be positive')
    kernel=solver(out); tris,labels=chair_shell(out)
    data=pattern(opt.pliancy,opt.gather,opt.slouch,opt.length); p=drape(data['norm'],opt)
    d,ids,n=nearest(kernel,p,tris)
    print('release',p.shape,'bounds',p.min(0),p.max(0),'minimum clearance',d.min(),flush=True)
    steps,passes=opt.steps,opt.passes
    report=opt.report
    sample=np.empty((steps//report,len(p),3))
    now=time.monotonic()
    kernel.gravity(len(p),p,len(tris),tris,len(data['edges']),data['edges'],data['K'],data['first'],data['skip'],
                   steps,passes,opt.dt,H*H*.315,opt.thickness,opt.standoff,opt.friction,.39,opt.air,report,sample,43.)
    print('runtime',time.monotonic()-now)
    d,ids,n=nearest(kernel,p,tris)
    stretch=data['edges']
    ds=np.linalg.norm(p[stretch[:,0].astype(int)]-p[stretch[:,1].astype(int)],axis=1)/stretch[:,2]
    print('settled',p.min(0),p.max(0),'clearance',d.min(),'support',len(d[d<opt.standoff+.0002]))
    print('extension percentiles',np.percentile(ds[data['K']>30],[1,10,50,90,99]))
    print('supports',set(labels[i] for i in ids[d<opt.standoff+.0002]))
    np.savez_compressed(out/(opt.name+'.npz'),**data,mesh=p,sample=sample)
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--out',default='art');ap.add_argument('--name',default='study')
    for k,v in dict(steps=580,passes=10,report=58,dt=.0036,thickness=.0101,standoff=.0065,air=2.3,friction=.645,
                      offset=-.012,front=.447,back=1.135,fold=.266,x=.349,y=1.016,z=-.336,twist=.050,wave=1.,compress=.19,pliancy=.45,gather=.093,over=1.,slouch=0.,length=.468,bias=0.,skew=0.).items():
        ap.add_argument('--'+k,default=v,type=type(v))
    run(ap.parse_args())

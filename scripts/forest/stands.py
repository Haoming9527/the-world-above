"""Group the measured grove projections for the distant forest.

The sun coefficients are directional and camera-independent. Each orthographic
sample sees the foremost valid twig, then integrates attenuation by the other
crowns of the stand. Original plant scans are credited in docs/grove.md.
"""
from math import cos, sin, exp, sqrt, pi
from pathlib import Path
import numpy as np
from PIL import Image
from numba import njit
from scipy.ndimage import distance_transform_edt

ROOT=Path(__file__).resolve().parents[2]
BUNDLE=ROOT/'public/grove'
TILE=128
SUPERSAMPLE=4
SOURCE=144
GROUPS=12
DIRECTIONS=np.array([[1,.274,0],[-1,.274,0],[0,.274,1],[0,.274,-1],[0,1,0]],float)
DIRECTIONS/=np.linalg.norm(DIRECTIONS,axis=1,keepdims=True)


def model(row):
    rng=np.random.default_rng(9973+row*18457)
    # These groups match the canonical plot classes in src/forest/plan.js.
    members=[
        '001000000001','000001000010010','011111101111','011111100111011',
        '22220020022','2020022202022','333333333333','33333',
        '010','00010','1110','2202'
    ][row]
    slots=rng.choice(16,len(members),replace=False)
    trees=[]
    for species,slot in zip(members,slots):
        k=int(species)
        x=(slot%4-1.5+rng.uniform(-.31,.31))*8.976
        z=(slot//4-1.5+rng.uniform(-.31,.31))*10.
        angle=rng.integers(6)
        turn=pi*angle/3
        h=(16.,17.,13.,7.)[k]*rng.uniform(.78,1.17)
        r=h*(.47,.48,.53,.48)[k]*rng.uniform(.91,1.07)
        crown=h*(.678,.777,.623,.71)[k]
        high=h*(.27,.184,.36,.29)[k]
        trees.append([x,z,h,r,crown,high,2*k+rng.integers(2),angle,sin(turn),cos(turn)])
    tree=np.array(trees,float)
    lo=np.min(tree[:,:2]-tree[:,3:4],axis=0)
    hi=np.max(tree[:,:2]+tree[:,3:4],axis=0)
    tree[:,:2]-=(lo+hi)*.5
    count=len(tree)
    spread=1.44 if count==1 else 1.27 if count<7 else 1.18
    width,length=(hi-lo)*spread
    top=tree[:,2].max()
    height=top if count==1 else .66*top+.40*tree[:,2].mean()
    return tree,width,length,height


@njit
def traverse(tree,omit,px,py,pz,v):
    """Intersect the ray to an emitter with the surrounding crown volumes."""
    total=0.
    sun=DIRECTIONS[v]
    for j in range(len(tree)):
        if j==omit:continue
        t=tree[j]
        dx,dy,dz=t[0]-px,t[4]-py,t[1]-pz
        xz=1./(.86*t[3])**2
        y=1./t[5]**2
        aa=xz*(1.-sun[1]*sun[1])+y*sun[1]*sun[1]
        dot=xz*(dx*sun[0]+dz*sun[2])+y*dy*sun[1]
        peak=dot/aa
        q=xz*(dx*dx+dz*dz)+y*dy*dy-dot*peak
        if q>=1.:continue
        dzeta=sqrt((1.-q)/aa)
        path=max(0.,peak+dzeta)-max(0.,peak-dzeta)
        total+=path/t[3]
    return exp(-.83*total)


@njit
def sample_group(tree,width,length,height,column,albedo,nr,drive):
    n=SUPERSAMPLE*TILE
    buf=np.zeros((TILE,TILE,8),np.float32)
    a=column*pi/3.
    cap=column==3
    ca,sa=cos(a),sin(a)
    span=sqrt((width*ca)**2+(length*sa)**2)
    if len(tree)>1:span*=1.+.14*abs(2*ca*sa)
    for j in range(n):
        for i in range(n):
            u=(i+.5)/n
            v=(j+.5)/n
            px=(u-.5)*width
            pz=(v-.5)*length
            py=(.94-v)*height/.88
            if not cap:
                px=(u-.5)*span*ca
                pz=-(u-.5)*span*sa
            winner=-1
            nearest=-1.e5
            tx,ty=0,0
            flip=False
            for k in range(len(tree)):
                t=tree[k]
                dx=px-t[0]
                dz=pz-t[1]
                if cap:
                    x=.5+(t[9]*dx-t[8]*dz)/(1.4*t[2])
                    y=.5+(t[8]*dx+t[9]*dz)/(1.4*t[2])
                    heading=3
                    reflected=False
                else:
                    x=.5+(dx*ca-dz*sa)/(1.4*t[2])
                    y=.94-py*.88/t[2]
                    direct=(column-int(t[7]))%6
                    heading=direct%3
                    reflected=direct>=3
                    if reflected:x=1.-x
                if x<=.0 or y<=.0 or x>=1. or y>=1.:continue
                xx=heading*SOURCE+int(x*SOURCE)
                yy=int(t[6])*SOURCE+int(y*SOURCE)
                if albedo[yy,xx,3]<.375:continue
                depth=(nr[yy,xx,2]-.5)*t[2]*1.4
                depth+=.55*t[2] if cap else sa*t[0]+ca*t[1]
                if depth<=nearest:continue
                nearest=depth
                winner=k
                tx=xx
                ty=yy
                flip=reflected
            if winner<0:continue
            if cap:py=nearest
            else:
                px+=nearest*sa
                pz+=nearest*ca
            t=tree[winner]
            value=np.empty(5,np.float32)
            for m in range(5):
                if m==4:
                    coeff=(nr[ty,tx,3]*255.-64.)/191.
                else:
                    sx=DIRECTIONS[m,0]
                    sz=DIRECTIONS[m,2]
                    if flip:
                        dot=2.*(sx*sa+sz*ca)
                        sx-=dot*sa
                        sz-=dot*ca
                    x=sx*t[9]-sz*t[8]
                    z=sx*t[8]+sz*t[9]
                    across=drive[ty,tx,0] if x>0 else drive[ty,tx,1]
                    along=drive[ty,tx,2] if z>0 else (drive[ty,tx,3]*255.-64.)/191.
                    coeff=(across*abs(x)+along*abs(z))/(abs(x)+abs(z))
                tau=traverse(tree,winner,px,py,pz,m)
                value[m]=tau*coeff
            sky=.77+.23*tau
            dst=buf[j//SUPERSAMPLE,i//SUPERSAMPLE]
            for c in range(3):dst[c]+=albedo[ty,tx,c]**2.2*sky
            dst[3]+=1.
            dst[4]+=.25*(value[0]+value[1]+value[2]+value[3])/sky
            dst[5]+=.5+.5*(value[0]-value[1])/sky
            dst[6]+=.5+.5*(value[2]-value[3])/sky
            dst[7]+=value[4]/sky
    return buf


def pack(buf):
    live=buf[:,:,3].copy()
    alpha=(live/(SUPERSAMPLE**2))**.78
    buf/=np.maximum(1.,live[:,:,None])
    ys,xs=distance_transform_edt(alpha<.16,return_distances=False,return_indices=True)
    out=buf[ys,xs]
    out[:,:,:3]**=(1./2.2)
    out[:,:,3]=alpha
    out[:2,:,3]=out[-2:,:,3]=out[:,:2,3]=out[:,-2:,3]=0.
    # Keep the data texture clear of zero alpha during browser conversions.
    out[:,:,7]=(64.+191.*np.rint(out[:,:,7]*31)/31.)/255.
    return np.rint(out*255).clip(0,255).astype('uint8')


def produce(out):
    def decode(name):
        return np.asarray(Image.open(BUNDLE/name).convert('RGBA'),dtype=np.float32)/255.
    maps=[decode(name) for name in ['canopy.webp','canopy-nr.webp','canopy-drive.webp']]
    assert all(a.shape[:2]==(8*SOURCE,4*SOURCE) for a in maps)
    # Single trees use their actual nursery plate, including orientation
    # and both variants, at every scale. Only clustered stands need a bake.
    atlas=np.zeros((GROUPS*TILE,4*TILE,8),np.uint8)
    for row in range(GROUPS):
        group=model(row)
        for col in range(4):
            buf=sample_group(*group,col,*maps)
            atlas[row*TILE:(row+1)*TILE,col*TILE:(col+1)*TILE]=pack(buf)
    out.mkdir(parents=True,exist_ok=True)
    for i,name in enumerate(['stands','irradiance']):
        path=out/(name+'.webp')
        Image.fromarray(atlas[:,:,4*i:4*i+4]).save(path,quality=85,exact=True,method=5)
        print(name,path.stat().st_size,'bytes',flush=True)


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,default=ROOT/'public/forest')
    args=parser.parse_args()
    produce(args.out)

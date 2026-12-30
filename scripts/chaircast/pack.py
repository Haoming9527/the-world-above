"""Build a cooked static cloth mesh in chair coordinates."""
import argparse, gzip, math, struct
from pathlib import Path
import numpy as np
from scipy import sparse
from pattern import H,BODY,TORSO,EXTENT,SMOCK

def normals(p,t):
    a,b,c=p[t].transpose((1,0,2))
    n=np.cross(b-a,c-a)
    out=np.zeros_like(p)
    for m in range(3):np.add.at(out,t[:,m],n)
    return out/np.maximum(1e-10,np.linalg.norm(out,axis=1,keepdims=True))
def smooth(p,faces,rounds):
    a,b=faces.ravel(),np.roll(faces,-1,1).ravel()
    i,j=np.r_[a,b],np.r_[b,a]
    W=sparse.csr_matrix((np.ones(len(i)),(i,j)),shape=(len(p),len(p)))
    W=sparse.diags(1/W.sum(1).A1)@W
    for _ in range(rounds):p=p*.62+.38*(W@p)
    return p
def make(data,args,*,particles=None):
    f=data['faces'];p=data['mesh']
    norm=data['norm'];where=data['uv'];panels=data['surface']
    if getattr(args,'support',False):
        from press import support
        p=support(p,f,args.smooth,out=args.work)
    else:
        p=smooth(p,f,args.smooth)
    if getattr(args,'slack',False):
        from slack import release
        p=release(p,data,args.work)
    t=np.concatenate([f[:,[0,1,2]],f[:,[0,2,3]]])
    n=normals(p,t)
    points=[];coords=[];tints=[];vectors=[];faces=[]
    mapped={}
    def one(i,section,panel,axis=None,band=0):
        key=i,section,panel==2,axis,band
        if key in mapped:return mapped[key]
        idx=mapped[key]=len(points)
        u,v,r=norm[i];I,J,K=where[i]
        # Separate knitting direction in body and sleeves.
        if section:
            c=EXTENT-abs(I)
            cuff=c<=5
            st=(v if section>0 else -v,(abs(u)-BODY*H))
            base=1.04 if not cuff else 1.
            if c==0: base=.69
            if c==5: base=.85
        else:
            c=TORSO-J
            st=(u,v)
            base=1 if c>3 else .88
        if panel==2:
            base*=.86
            st=(r,v) if axis==0 else (u,r)
        base*=.98+.032*math.sin(9.1*u+13.2*v)+.019*math.sin(37.1*u-11.05*v)
        # Pale wear at the elbows and the folded, linked edge of the welt.
        if section:base+=.072*math.exp(-((abs(I)-38)/6.4)**2-((J-8)/6.)**2)
        elif c<4:base+=.021*math.cos(c*math.pi)

        color=np.array([.467,.651,.724])*base
        if band==1:color=np.array([.901,.837,.708])*base
        if band:st=(st[0]*1.336,st[1]*1.03)
        # Keep the longer sleeve links in signed 16-bit UV range. Shift the
        # whole chart by two repeats to preserve phase at the wrist seam.
        if band and section and panel==2 and axis!=0:st=(st[0]-.192*section,st[1])
        coords.append(st);points.append(p[i]);vectors.append(n[i]);tints.append(color)
        return idx
    for q,(section,panel) in zip(f,panels):
        axis=int(np.ptp(norm[q,0])>np.ptp(norm[q,1])) if panel==2 else None
        course=EXTENT-np.mean(np.abs(where[q,0]))
        band=0
        if section and course<5:band=1 if 1<course<3 else 2
        if not section and np.mean(where[q,1])>TORSO-4:band=3
        a,b,c,d=[one(i,section,panel,axis,band) for i in q]
        if np.linalg.norm(p[q[0]]-p[q[2]])<np.linalg.norm(p[q[1]]-p[q[3]]):
            faces.extend([[a,b,c],[a,c,d]])
        else:faces.extend([[b,c,d],[b,d,a]])
    if particles is not None:
        # Use the first knitted face per particle, before rolled edges and
        # the repair introduce extra vertices with separate shading normals.
        for (i,*_),index in mapped.items():
            if particles[i]<0: particles[i]=index
    from trim import rolled,darning
    builder=(points,vectors,coords,tints,faces)
    rolled(builder,p,n,f,where)
    darning(builder,p,n,where,f)
    return [np.array(x) for x in builder]
def corner_normals(p, normals, triangles):
    """Keep shading normals on the visible side of every incident triangle.

    At a linked corner a diagonal may change after smoothing. Work in
    the actual 20 micron lattice and respect the snorm8 direction grid.
    Project only the affected corner into the common normal cone.
    """
    from scipy.optimize import LinearConstraint, minimize
    points=np.rint((p-[0,.5,0])*50000)/50000
    a,b,c=points[triangles].transpose(1,0,2)
    sides=np.cross(b-a,c-a)
    sides/=np.linalg.norm(sides,axis=1,keepdims=True)
    encoded=np.rint(normals*127)/127
    agreement=np.einsum('ij,ikj->ik',sides,encoded[triangles])
    result=normals.copy()
    for index in np.unique(triangles[agreement<.01]):
        faces=sides[(triangles==index).any(1)]
        base=normals[index]
        def loss(x):
            shift=x-base
            return .5*shift@shift, shift
        fit=minimize(loss,base,method='SLSQP',jac=True,
                     constraints=LinearConstraint(faces,.05,np.inf))
        if not fit.success:
            raise ValueError(f'Folded corner has no admissible normal at {index}')
        direction=fit.x/np.linalg.norm(fit.x)
        # Choose the closest representable direction. A very narrow crease
        # can require a neighbouring code after rounding.
        code=np.rint(127*direction)
        if np.min(faces@code)<=0:
            step=np.indices((5,5,5)).reshape(3,-1).T-2
            choices=np.clip(code+step,-127,127)
            valid=choices[np.min(choices@faces.T,axis=1)>0]
            if not len(valid):
                raise ValueError(f'Corner {index} requires a wider roll')
            code=valid[np.argmin(np.linalg.norm(valid-127*direction,axis=1))]
        result[index]=code/127
    return result

def write(name,sets):
    p,n,uv,c,t=sets
    n=corner_normals(p,n,t)
    raw=bytearray(struct.pack('<II',len(p),t.size))
    for a,scale,fmt in [(p-[0,.5,0],50000,'<i2'),(n,127,'<i1'),(uv,32000,'<i2'),(c,255,'|u1'),(t,1,'<u2')]:
        channel=np.rint(a*scale)
        assert np.min(channel)>=np.iinfo(fmt).min and np.max(channel)<=np.iinfo(fmt).max
        raw+=np.asarray(channel.T,dtype=fmt).tobytes()
    name.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
    print(name,len(p),len(t),name.stat().st_size)
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('files',nargs='+')
    ap.add_argument('--smooth',type=int,default=8)
    ap.add_argument('--work',type=Path,default=Path('art'))
    ap.add_argument('--support',action='store_true')
    ap.add_argument('--out',type=Path,default=SMOCK/'public/chaircast')
    args=ap.parse_args()
    args.work.mkdir(parents=True,exist_ok=True)
    args.out.mkdir(parents=True,exist_ok=True)
    for path in args.files:
        data=np.load(path)
        write(args.out/(Path(path).stem+'.bin'),make(data,args))

"""Fitted eyelid margins and individual lashes, tied to the closing lid."""
import numpy as np
from scipy.interpolate import CubicSpline
from anatomy import Part,rigid,normals,BROW
from accessories import MATERIAL,INK,FIRED

# Medial to lateral edges of the MPFB head's lid loops. The opposite eye
# uses exactly the same topology with a vertex offset of 6784.
MARGIN=[[63,60,57,54,1,0,6,9,12,15,18,21],
        [72,53,50,47,44,41,36,33,30,27]]

def lashes(person):
    r=np.random.default_rng(1374+sum(map(ord,person.spec['name'])))
    strips=[]
    for side in [-1,1]:
        for lid,row in enumerate(MARGIN):
            ids=np.array(row)+(6784 if side==1 else 0)
            p=person.skin[ids]
            arc=np.r_[0.,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
            curve=CubicSpline(arc/arc[-1],np.column_stack((p,person.lids[ids])))
            t=np.linspace(.0,1.,27)
            axis=curve(t)
            depth=.00038 if lid else .00046
            tint=FIRED if lid else INK
            # The narrow wet lower edge is paler than the dense upper lash
            # roots. Both follow the same lid displacement as the adjacent skin.
            width=depth*np.sin(np.pi*t)**.46
            left=axis.copy()
            right=axis.copy()
            left[:,2]-=.00083
            left[:,1]+=width*(1. if lid else -1.)
            right[:,2]+=.00027
            if lid:
                # The paler wet lower margin rolls in towards the
                # cornea. Its sloping crest catches oblique skylight.
                crest=axis.copy()
                crest[:,2]-=.00017
                crest[:,1]+=width*.78
                strips.extend([(left,crest,tint),(crest,right,tint)])
            else:strips.append((left,right,tint))
            count=16 if lid else 31
            for s in (np.arange(count)+r.uniform(.08,.94,count))/count:
                h=.17+.77*s
                root=curve(h)
                scale=(.38+.62*np.sin(h*np.pi)**.61)*r.uniform(.71,1.24)
                length=(.0027 if lid else .0045)*scale
                turn=1.13*side*(h-.49+r.normal(0,.1))
                angle=r.uniform(.23,.59)
                x,y,z=turn,angle*(-1. if lid else 1.),1.
                t=np.array([.0,.6,1.])
                path=np.tile(root,(3,1))
                path[:,:3]+=np.outer(t*length,[x,y,z])
                path[:,1]-=.00044*np.sin(t*np.pi)
                path[:,2]-=.00031
                if not lid:
                    path[:,4]-=t*(.00196+length*.36)
                    path[:,5]-=t*.00039
                w=np.outer([.000114,.000061,.000016],[1.,0.,-turn,0.,0.,0.])
                strips.append((path+w,path-w,INK))
    points=[];col=[];faces=[]
    for left,right,colour in strips:
        off=len(points)
        for i in range(len(left)-1):
            j=off+i*2
            faces.extend([[j,j+1,j+2],[j+2,j+1,j+3]])
        for a,b in zip(left,right):
            points.extend([a,b])
            col.extend([[.62,(colour+.5)/8.]]*2)
    v=np.array(points)
    ix=np.array(faces)
    edges=Part('Lid margins',v[:,:3],normals(v[:,:3],ix),np.array(col),ix,
                rigid(len(v),'head'),BROW,MATERIAL,blink=v[:,3:])
    edges.mode[edges.uv[:,1]>.5]=15
    return edges


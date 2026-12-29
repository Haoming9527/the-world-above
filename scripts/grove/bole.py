"""Construct one watertight surface across buttresses and large forks.

Each scaffold comes from the skeleton used by the mid-distance proxy. Smooth
minimum blends smaller offshoots into their parent, preserving a rolled collar.
"""
from pathlib import Path
import subprocess
import numpy as np
from skimage.measure import marching_cubes

from geometry import length, unit


class Bole:
    def __init__(self,base):
        self.cell=base*.088
        self.components=[]

    def append(self,line,radii,base=False):
        self.components.append((line,np.asarray(radii),base))

    def _fill(self):
        cell=self.cell
        lines=np.concatenate([line for line,_,_ in self.components])
        radius=max(np.max(r) for _,r,_ in self.components)
        lo=np.floor((lines.min(0)-radius*1.51)/cell).astype(int)
        hi=np.ceil((lines.max(0)+radius*1.51)/cell).astype(int)
        field=np.full(hi-lo+1,100.,dtype=np.float32)
        for line,radii,base in self.components:
            tolerance=.75*radii.max()
            k=radii.max()*(.08 if base else .59)
            grow=1.4*radii.max()+tolerance
            a=np.maximum(lo,np.floor((line.min(0)-grow)/cell).astype(int))
            b=np.minimum(hi,np.ceil((line.max(0)+grow)/cell).astype(int))
            tile=np.full(b-a+1,100.,dtype=np.float32)
            for p,q,r,s in zip(line,line[1:],radii,radii[1:]):
                extent=1.31*max(r,s)+k+cell*2
                first=np.maximum(a,np.floor((np.minimum(p,q)-extent)/cell).astype(int))
                last=np.minimum(b,np.ceil((np.maximum(p,q)+extent)/cell).astype(int))
                index=tuple(slice(int(i),int(j)+1) for i,j in zip(first-a,last-a))
                fragment=tile[index]
                x,y,z=np.ogrid[tuple(slice(int(i),int(j)+1) for i,j in zip(first,last))]
                dx,dy,dz=(x*cell-p[0]).astype('f'),(y*cell-p[1]).astype('f'),(z*cell-p[2]).astype('f')
                d=(q-p).astype('f')
                t=((dx*d[0]+dy*d[1]+dz*d[2])/max(1.e-8,float(d@d))).clip(0,1)
                u,v,w=dx-d[0]*t,dy-d[1]*t,dz-d[2]*t
                rad=float(r)+(float(s-r))*t
                if base:
                    angle=np.arctan2(w,u)
                    lift=(dy+p[1]).astype('f')
                    furrows=.055*np.cos(angle*3+.61+lift*.68)+.041*np.sin(5*angle+.48*lift)
                    furrows+=.057*np.sin(7*angle+.45)*np.exp(-np.maximum(0,lift)*2.1)
                    rad*=1.+furrows
                distance=np.sqrt(u*u+v*v+w*w)-rad
                np.minimum(fragment,distance,out=fragment)
            index=tuple(slice(int(i),int(j)+1) for i,j in zip(a-lo,b-lo))
            old=field[index]
            blend=np.maximum(0.,1.-np.abs(old-tile)/k)
            old[:]=np.minimum(old,tile)-.25*k*blend*blend
        return field,lo

    def surface(self,goal,attempt=0):
        field,lo=self._fill()
        p,t,n,_=marching_cubes(field,level=0.,allow_degenerate=False)
        p=((p+lo)*self.cell).astype('<f4')
        data=(np.array([len(p),goal],dtype='<u4').tobytes()+p.tobytes()+t.astype('<u4').tobytes())
        buf=subprocess.run(['node',str(Path(__file__).with_name('reduce.mjs'))],
                           input=data,stdout=subprocess.PIPE,check=True).stdout
        indices=np.frombuffer(buf,dtype='<u4')
        keep,remap=np.unique(indices,return_inverse=True)
        p=p[keep]
        triangles=remap.reshape(-1,3)
        # Check closure again after the error-constrained simplification.
        edges=np.sort(np.column_stack((triangles.ravel(),np.roll(triangles,1,axis=1).ravel())),axis=1)
        _,counts=np.unique(edges,axis=0,return_counts=True)
        if not (counts==2).all():
            # Sub-cell gaps at acute branch junctions can collapse under
            # edge contraction. Refine the field and remesh the whole union.
            if attempt<3:
                self.cell*=.86
                return self.surface(goal,attempt+1)
            raise ValueError('Unexpected degree in trunk surface')
        # The outside of the implicit surface must face outwards.
        a,b,c=p[triangles.T]
        f=np.cross(b-a,c-a)
        if np.sum(f*a)<0:
            triangles=triangles[:,::-1]
            f=-f
        normals=np.zeros_like(p)
        for i in range(3):
            np.add.at(normals,triangles[:,i],f)
        normals=unit(normals)
        if (length(normals)<.9).any():raise ValueError('Degenerate trunk')
        # A negative U asks for triplanar bark across the fused junction.
        uv=np.column_stack((np.full(len(p),-4.),p[:,1]*.7))
        return p,normals,uv,triangles


"""Interpolate the actual deformed cloth over its horizontal light chart.

The UVs are a linear projection onto the bearing plane. The shading sample
must sit on the yarn at that UV, including slopes and compressed areas.
All positions are in metres in the same room frame as the tracer.
"""
import numpy as np


def unit(v):
    n=np.linalg.norm(v,axis=-1,keepdims=True)
    assert n.min()>1.e-14
    return v/n


def cross(a,b):
    return a[...,0]*b[...,1]-a[...,1]*b[...,0]


class Drape:
    pitch=.018

    def __init__(self,root,chart):
        sector=chart['drape']
        p=np.memmap(root/'tri.bin','<f4','r').reshape(-1,15)
        start=sector['first']
        t=p[start:start+sector['count'],:9].reshape(-1,3,3).astype(float)
        assert len(t)==sector['count'] and np.isfinite(t).all()
        normals=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
        keep=np.linalg.norm(normals,axis=1)>1.e-14
        t=t[keep];normals=normals[keep]
        # A height field must have a single upwards-facing layer. Piping,
        # overlap hems and the underside are separate blocker meshes.
        assert (normals[:,1]>1.e-14).all(),'Folded or vertical face in top chart'
        xyz,index=np.unique(t.reshape(-1,3),axis=0,return_inverse=True)
        index=index.reshape(-1,3)
        sums=np.zeros_like(xyz)
        for col in range(3):
            np.add.at(sums,index[:,col],normals)
        self.xyz=xyz
        self.index=index
        self.normals=unit(sums)
        self.tri=t[:,:,[0,2]]
        # Exact edge adjacency, used only on residual chart texels just
        # outside a wavy edge. Never extrapolate beyond the real cloth.
        pairs=np.sort(index[:,[0,1,1,2,2,0]].reshape(-1,2),axis=1)
        pairs,counts=np.unique(pairs,axis=0,return_counts=True)
        self.edges=pairs[counts==1]
        lo=np.floor(self.tri.min(axis=1)/self.pitch).astype('i')
        hi=np.floor(self.tri.max(axis=1)/self.pitch).astype('i')
        width,height=(hi+1-lo).T
        runs=width*height
        seg=np.repeat(np.arange(len(runs)),runs)
        offset=np.arange(len(seg))-np.repeat(runs.cumsum()-runs,runs)
        x=lo[seg,0]+offset%width[seg]
        z=lo[seg,1]+offset//width[seg]
        bucket=x*65536+z
        order=np.argsort(bucket,kind='stable')
        self.keys=bucket[order]
        self.ids=seg[order]

    def _edge(self,xz,sites):
        a,b=self.xyz[self.edges].transpose(1,0,2)
        n,m=self.normals[self.edges].transpose(1,0,2)
        start=a[:,[0,2]]
        along=(b-a)[:,[0,2]]
        length=np.sum(along**2,axis=1)
        distance=0.
        for off in range(0,len(xz),128):
            x=xz[off:off+128]
            delta=x[:,None,:]-start
            u=np.clip(np.sum(delta*along,axis=2)/length,0,1)
            d=np.sum((delta-u[:,:,None]*along)**2,axis=2)
            indices=np.arange(len(x)),np.argmin(d,axis=1)
            j=indices[1];t=u[indices][:,None]
            distance=max(distance,np.sqrt(d[indices].max()))
            sites[off:off+len(x),:3]=(1.-t)*a[j]+t*b[j]
            sites[off:off+len(x),3:]=(1.-t)*n[j]+t*m[j]
        return distance

    def place(self,samples):
        """Fill x,y,z,nx,ny,nz in place. Return the number of edge samples."""
        out=samples.reshape(-1,6)
        xz=out[:,[0,2]].astype(float)
        bins=np.floor(xz/self.pitch).astype('i')
        key=bins[:,0]*65536+bins[:,1]
        begin=np.searchsorted(self.keys,key)
        size=np.searchsorted(self.keys,key,side='right')-begin
        found=np.zeros(len(out),bool)
        for off in range(0,len(out),4096):
            counts=size[off:off+4096]
            target=off+np.repeat(np.arange(len(counts)),counts)
            offset=np.arange(len(target))-np.repeat(counts.cumsum()-counts,counts)
            idx=self.ids[begin[target]+offset]
            tri=self.tri[idx]
            a,b,c=tri.transpose(1,0,2)
            p=xz[target]-a
            den=cross(b-a,c-a)
            u=cross(p,c-a)/den
            v=cross(b-a,p)/den
            w=1.-u-v
            hit=(u>=-1.e-8)&(v>=-1.e-8)&(w>=-1.e-8)
            take=target[hit]
            verts=self.index[idx[hit]]
            weights=np.stack((w[hit],u[hit],v[hit]),axis=1)
            out[take,1]=np.einsum('ij,ij->i',weights,self.xyz[verts,1])
            out[take,3:]=np.einsum('ij,ijk->ik',weights,self.normals[verts])
            found[take]=True
        missing=~found
        sites=out[missing].copy()
        spread=self._edge(xz[missing],sites)
        assert spread<.015,('Top chart beyond the 15 mm edge reserve',spread)
        out[missing]=sites
        out[:,3:]=unit(out[:,3:])
        # A 70 μm vertical offset ensures separation from the same yarn.
        # The angular sample itself is still aligned with its local normal.
        out[:,1]+=.00007
        assert np.isfinite(out).all() and (out[:,4]>.2).all()
        print('Draped receivers',len(out),'edge',len(sites),
              'edge travel (mm)',round(1000*spread,3),
              'heights (mm)',np.round([out[:,1].min()*1000,out[:,1].max()*1000],3))
        return len(sites)

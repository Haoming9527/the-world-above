"""Precompute thickness on the rim of the ear in the fitted skin mesh."""
import numpy as np
from scipy.spatial import cKDTree
from anatomy import SKIN,unit
from complexion import ease

def opposite(points,rays,triangles):
    # Rays originate on the outer skin. Test the opposite orientation so
    # an oblique exit from the helix is not confused with an entering ray.
    a,b,c=triangles.transpose(2,0,1,3)
    e=b-a
    f=c-a
    d=rays[:,None,:]
    q=points[:,None,:]-a
    h=np.cross(d,f)
    r=np.cross(q,e)
    dot=lambda x,y:np.einsum('ijk,ijk->ij',x,y)
    det=dot(e,h)
    inv=1./np.minimum(-1.e-12,det)
    u,v,t=inv*dot(h,q),inv*dot(d,r),inv*dot(f,r)
    valid=(det< -1.e-10)&(u>=-1.e-7)&(v>=-1.e-7)&(u+v<=1.0000001)&(t>.00033)
    return np.min(np.where(valid,t,.1),axis=1)

def thickness(parts,bones):
    surface=np.concatenate([f.p[f.ix] for f in parts if f.style==SKIN])
    local=surface.mean(1)-bones['head']
    x,y,z=local.T
    ears=surface[(np.abs(x)>.034)&(np.abs(y-.021)<.094)&(np.abs(z)<.093)]
    candidates=cKDTree(ears.mean(1))
    for f in parts:
        if f.style!=SKIN: continue
        x,y,z=(f.p-bones['head']).T
        # Do not touch the moving mouth, eyelids or fingers. The threshold
        # below only selects candidates. Transmission requires a real exit.
        rim=ease(.055,.068,np.abs(x))*ease(.055,.028,np.abs(z))*ease(.061,.032,np.abs(y-.024))
        indices=np.flatnonzero((rim>.0)&(f.mode==0)&(np.linalg.norm(f.blink,axis=1)<1.e-7))
        if not len(indices):continue
        p=f.p[indices]
        rays=-f.n[indices]
        nearest=candidates.query(p,k=208)[1]
        d=opposite(p,rays,ears[nearest])
        valid=(d<.018)&(d>.0004)
        ids=indices[valid]
        distance=d[valid]
        # Store metres and an attenuated transfer term in the two otherwise
        # unused expression channels. Four millimetres is a fitted falloff
        # length for this model. No medical interpretation is intended.
        t=np.exp(-distance/.0041)*rim[ids]
        f.mode[ids]=10
        f.blink[ids,0]=distance
        f.blink[ids,1]=.02*t


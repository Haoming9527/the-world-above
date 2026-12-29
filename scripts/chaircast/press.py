"""Relax the render surface while preserving support on sawn end grain, welt and pad."""
from pathlib import Path
import numpy as np
from scipy import sparse
from pattern import nearest,solver,chair_shell

def laplacian(faces,count):
    a,b=faces.ravel(),np.roll(faces,-1,1).ravel()
    i,j=np.r_[a,b],np.r_[b,a]
    W=sparse.csr_matrix((np.ones(len(i)),(i,j)),shape=(count,count))
    return sparse.diags(1/W.sum(1).A1)@W
def support(p,f,rounds=6,*,out=Path('art')):
    raw=p.copy(); W=laplacian(f,len(p))
    kernel=solver(out);tris,labels=chair_shell(out)
    dist,indices,n=nearest(kernel,p,tris)
    dots=np.sum(n*(W@n),axis=1).clip(0,1)
    # Chair-space normals establish oriented supporting planes. On convex
    # corners the triangles bridging samples must clear the feature too.
    d=np.clip(.00075+.024*(1-dots),.00075,.0054)
    d=np.where(dist>.019,-.03,d)
    drift=.006*np.exp(-np.maximum(0,dist-.009)/.016)*np.power(dots,3.5)
    delta=-n*drift[:,None]
    for _ in range(3):delta=.37*delta+.63*(W@delta)
    p=p+delta
    for k in range(rounds):
        p=.62*p+.38*(W@p)
        signed=dist+np.sum(n*(p-raw),axis=1)
        clearance=np.maximum(0,d-signed)
        p=p+clearance[:,None]*n
    # A dished pair of panels can contract across the small end-grain cap
    # under Laplacian fairing. Carry all layers together through a monotone
    # deformation of space so that an outer fold cannot be driven through
    # the inner one. Its radius and height are taken from furniture.js.
    sm=raw.copy()
    for k in range(rounds):sm=.62*sm+.38*(W@sm)
    x,y,z=sm.T
    r=np.hypot(x-.304,z+.346)
    def cut(x):q=np.clip(x,0.,1.);return q*q*(3-2*q)
    upper=cut((y-.762)/.038)*cut((.076-r)/.039)
    crown=cut((.049-r)/.028)
    top=.824+.0032+.53*(y-.808)
    lift=(top-y).clip(0,.03)*crown
    sm[:,1]+=lift
    p=p+(sm-p)*upper[:,None]
    clearance,faces,N=nearest(kernel,p,tris)
    # Compress the spun pile towards broad supporting patches without
    # departing from the shape of smaller details such as the welt.
    bend=np.sum(N*(W@N),axis=1).clip(0,1)
    pressure=.5+.5*cut((.774-p[:,1])/.066)
    pad=.00068+.007*(1-bend)
    load=np.minimum(.0048,np.maximum(0,clearance-pad))
    reach=1-cut((clearance-.005)/.022)
    correction=-(load*pressure*reach*bend**2*(1-upper))[:,None]*N
    correction=.57*correction+.43*(W@correction)
    return p+correction

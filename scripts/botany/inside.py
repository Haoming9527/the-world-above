"""Interior garden in the bedroom and kitchen."""
import numpy as np

from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components

from mesh import Plant, unit, turn
from pots import stoneware, bed, turntable
from source import PACHIRA, HEART, ZEBRA, CALATHEA


def money_tree(scans, atlas):
    obj = Plant('pachira', atlas)
    stoneware(obj)
    # Spread the mature split canopy laterally above the trunk. The same
    # deformation field on bark and leaves preserves existing grafts.
    for i in (0,4):
        pos,nrm,uv,tri = scans.read(PACHIRA,i)
        x,y,z = pos.T.copy()
        layers = np.maximum(y-.45,0.)
        spread = 1.18 + np.minimum(.51,2.7*layers)
        derivative = np.where((y>.45) & (layers*2.7<.51),2.7,0.)
        pos[:,0] = spread*x - .035 + .09*y
        pos[:,1] = 1.16*y + .414
        pos[:,2] = 1.18*z
        nrm[:,0] /= spread
        nrm[:,1] = (nrm[:,1] - (.09 + derivative*x)*nrm[:,0])/1.16
        nrm[:,2] /= 1.18
        nrm = unit(nrm)
        growth = np.clip(y/1.28,0.,1.)
        lateral = np.clip(np.hypot(x,z)*3.,0.,1.)
        stem = i == 0
        if stem:
            # Only the mature trunk occupies this part of the source atlas.
            uv = (2048*uv - [816,838]) / [1232,1210]
        variation = .84 + .35*growth + .05*np.cos(13*z + .3)
        tint = variation[:,None] * (np.array([1.,1.,1.]) if stem else np.array([1.12,1.04,.95]))
        obj.add(pos,nrm,uv,tri,'bark' if stem else 'palm',tint=tint,
                tissue=0. if stem else .90, breeze=.34*growth**2+.10*lateral*growth,
                flutter=.45*lateral*growth,limit=5200 if stem else 8730)
    return obj


def arrowhead(scans, atlas):
    obj = Plant('heart', atlas)
    pos,nrm,uv,tri = scans.read(HEART,0,True)
    pos[:,1] -= pos[:,1].min()
    obj.add(pos,nrm,uv,tri,'pot',limit=3240)
    # Retain fine aggregate through relief and a sampled soil bed in place
    # of thousands of separate grit triangles in the original scan.
    bed(obj,31,.312,.196,strips=8,edges=43)
    pos,nrm,uv,tri = scans.read(HEART,1,True)
    height = np.clip((pos[:,1]-.310)/.53,0.,1.)
    lean = np.clip((np.linalg.norm(pos[:,[0,2]],axis=1)-.04)/.33,0.,1.)
    movable = np.clip((pos[:,1]-.308)/.08,0.,1.)
    obj.add(pos,nrm,uv,tri,'heart',tissue=.78,
            breeze=movable*(.10*height+.1*lean),flutter=.46*lean*movable,limit=7850)
    return obj


def narrow_tips(pos,tri):
    # Restore the threadlike tips of H. attenuata. The scan's disconnected
    # blades have broad square caps where thin surfaces were not resolved.
    _, welded = np.unique(pos.round(5),axis=0,return_inverse=True)
    faces = welded[tri]
    graph = csr_matrix((np.ones(faces.size),(faces.ravel(),np.roll(faces,1,axis=1).ravel())))
    count, components = connected_components(graph,directed=False)
    which = components[welded]
    tint = np.ones((len(pos),3))
    for i in range(count):
        idx = np.flatnonzero(which == i)
        pts = pos[idx]
        root = np.array([.012,.14,.008])
        distance = np.linalg.norm(pts-root,axis=1)
        last = distance.max()-distance
        end = pts[last <= .002].mean(0)
        if np.linalg.norm(np.ptp(pts[last <= .002],axis=0)) > .014:
            continue
        prev = pts[(last > .002) & (last <= .014)]
        tangent = unit(end-(prev.mean(0) if len(prev) else root))
        factor = np.clip(1-(last-.002)/.006,0,1)[:,None]
        pos[idx] += .869*factor*(end+.0027*tangent-pts)
        if i%7 == 2:
            tint[idx] += factor * np.array([.396,-.43,-.68])
    return tint


def haworthia(scans, atlas):
    obj = Plant('succulent', atlas)
    for i in range(4):
        pos,nrm,uv,tri = scans.read(ZEBRA,i,True)
        # Register all four scan sections to the support plane and retain
        # under a quarter millimetre of tolerance for the uneven bottom.
        pos[:,1] = np.maximum(0.,pos[:,1]-.00061)
        tone = narrow_tips(pos,tri) if i==2 else 1.
        obj.add(pos,nrm,uv,tri,'zebra',tissue=.16 if i==2 else 0.,tint=tone,
                limit=[1380,411,3394,2390][i])
    return obj


def calathea(scans, atlas):
    obj = Plant('calathea', atlas)
    # Integrated reservoir with a narrow shadow line above the bare foot.
    turntable(obj,[(.004,.007),(.102,.007),(.108,0),(.119,0),(.124,.006),
                   (.124,.011),(.115,.012),(.115,.016),(.127,.018),
                   (.135,.028),(.144,.046),(.154,.085),(.159,.151),
                   (.162,.263),(.161,.29),(.158,.296),(.152,.298),
                   (.146,.296),(.143,.289),(.143,.227)],'glaze',sides=53)
    bed(obj,28,.267,.145,strips=8,edges=29)
    # The shorter daughter clump grows from the same rootstock.
    for i,scale,angle,dx,dz,limit in [(0,[.985,1.21,.985],0.,0.,0.,5180),
                                      (2,[.776,.973,.776],1.66,-.028,.039,2350)]:
        p,n,uv,tri = scans.read(CALATHEA,i)
        rot = turn(angle)
        pos = (p*scale) @ rot.T + [dx,.264,dz]
        height = np.clip(p[:,1]/.42,0.,1.)
        spread = np.clip(np.linalg.norm(p[:,[0,2]],axis=1)/.32,0.,1.)
        movable = np.clip((pos[:,1]-.268)/.07,0.,1.)
        obj.add(pos,unit(n/scale) @ rot.T,uv,tri,'calathea',tissue=.81,
                breeze=movable*(.14*height+.11*spread),
                flutter=.49*spread*movable,limit=limit)
    return obj

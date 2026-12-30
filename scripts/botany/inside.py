"""Interior garden in the bedroom and kitchen."""
import numpy as np

from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components

from mesh import Plant, unit, turn, tube
from pots import stoneware, terracotta, bed, turntable
from source import PACHIRA, HEART, ZEBRA, CALATHEA


# Measured in the deformed scan's frame. Each collar starts inside a stem
# and narrows as it winds over the compost. Last rings lie under the soil.
# The slender feeder branches from the exposed knee on the right.
ROOTS = [
    [(-81,415,59,12),(-89,391,78,8),(-101,387,86,6),
     (-111,384,88,5.7),(-124,379,89,5.4),(-132,377,96,4.6),
     (-131,375,108,4.1),(-123,373,115,3.3),(-117,350,116,2.5)],
    [(-27,412,45,10),(-23,386,64,9),(-15,384,83,5.7),
     (-4,383,94,5),(8,382,98,4.2),(14,381,109,3.8),
     (8,382,119,3.6),(-3,382,125,3.2),(-12,381,136,2.9),
     (-8,378,143,2.5),(1,353,149,1.7)],
    [(25,417,5,12),(39,396,22,11),(56,384,36,8),
     (73,381,61,6.5),(90,379,67,5),(107,376,64,4.8),
     (121,376,69,4.3),(129,373,77,3.6),(128,352,92,2.6)],
    [(73,381,61,3.2),(80,378,77,3),(91,377,95,2.5),
     (92,377,108,2.2),(86,376,118,2),(75,358,126,1.4)],
    [(28,414,-23,13),(54,395,-33,10),(67,387,-41,7),
     (90,375,-51,4.8),(106,370,-63,3.5),(119,350,-79,2.5)],
    [(-49,405,-52,11),(-57,392,-80,8),(-66,382,-90,7),
     (-68,379,-104,4.7),(-81,377,-126,3),(-94,352,-138,1.9)]
]


def roots(obj):
    for i,branch in enumerate(ROOTS):
        line = np.asarray(branch)/1000.
        radius = line[:,3]
        tone = np.array([1.52,1.55,1.55])*(1.10+.17*np.sin(1.64*i+.82))
        u = .03+.103*i
        tube(obj,line[:,:3],radius,tone,sides=5 if i==3 else 6,
             tissue=0.,mat='root',limits=(u,.07,u+.44,.93))


def money_tree(scans, atlas):
    obj = Plant('pachira', atlas)
    stoneware(obj)
    # The crown builder uses the same spread and lean for each graft.
    # Only the lower trunk lengthens as it meets the shallower vessel.
    pos,nrm,uv,tri = scans.read(PACHIRA,0)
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
    h = np.clip((pos[:,1]-.45)/.39,0.,1.)
    pos[:,1] -= .054*(1.-h*h*(3.-2.*h))
    nrm[:,1] /= 1.+(.054/.39)*6.*h*(1.-h)
    # Place the original, truncated root ball cleanly under the compost.
    foot = np.clip((.428-pos[:,1])/.054,0.,1.)
    pos[:,1] -= .010*foot**2
    nrm[:,1] /= 1.+(.020/.054)*foot
    growth = np.clip(y/1.28,0.,1.)
    anchor = np.clip((pos[:,1]-.428)/.204,0.,1.)
    growth *= anchor*anchor*(3.-2.*anchor)
    lateral = np.clip(np.hypot(x,z)*3.,0.,1.)
    uv = (2048*uv - [816,838]) / [1232,1210]
    variation = .84 + .35*growth + .05*np.cos(13*z + .3)
    # The lower shoulders carry patches of pale, mature cork. Unequal
    # collars rise around the individual swollen stems.
    weather = pos[:,1] + .018*np.sin(39*x+.6) + .013*np.cos(102*z)
    collar = np.clip((.491-weather)/.074,0.,1.)
    color = np.ones(3) + collar[:,None]*[.69,.78,.82]
    roots(obj)
    obj.add(pos,unit(nrm),uv,tri,'bark',tint=variation[:,None] * color,
            breeze=.34*growth**2+.10*lateral*growth,
            flutter=.45*lateral*growth,limit=5200)
    return obj


def arrowhead(scans, atlas):
    obj = Plant('heart', atlas)
    terracotta(obj)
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

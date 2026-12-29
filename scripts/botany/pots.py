"""Thrown clay, folded troughs and soil. Bottom contact is always y=0."""
from math import tau

import numpy as np

from mesh import uvbox, unit, axis, vec


def fill_cap(obj, ring, material, shade, up, offset=0.):
    # The closing triangles share the *same* boundary as the turned form.
    # Their independent horizontal normal preserves the edge of the footing.
    n = len(ring)-1
    centre = np.array([0.,ring[0,1]+offset,0.])
    points = np.vstack((centre,ring[:-1]))
    j = np.arange(n)
    tri = np.column_stack((j*0,j+1,(j+1)%n+1))
    if not up:
        tri = tri[:,::-1]
    normals = np.tile([0.,1. if up else -1.,0.],(n+1,1))
    uv = np.array([.5,.53]) + points[:,[0,2]]*(.48/np.max(np.abs(points[:,[0,2]]),axis=0))
    obj.add(points,normals,uv,tri,material,tint=shade)


def profile_v(profile, low, high):
    # Map by accumulated distance along the wall and lip so horizontal ledges
    # do not collapse to one line of the image. Stop at the inner wall.
    xy = np.array(profile)
    length = np.r_[0,np.cumsum(np.linalg.norm(np.diff(xy,axis=0),axis=1))]
    v = 1.-np.clip((length-length[low]) / (length[high]-length[low]),0,1)
    return v


def turntable(obj, profile, material='clay', tint=(1,1,1), sides=58):
    radii, y = np.asarray(profile).T
    nr = len(profile)
    p = np.linspace(0,tau,sides+1)[None,:]
    # Slight runout from hand throwing. The base stays planar.
    rr = radii[:,None]*(1 + .003*np.cos(p*3 + .5) + .0018*np.sin(4*p+.4 + y[:,None]*5))
    yy = y[:,None]+np.sin(2*p)*np.minimum(.00045,y[:,None]*.005)
    points = np.stack((np.cos(p)*rr,yy,-np.sin(p)*rr),axis=2)
    uv = uvbox(nr,sides+1)
    v = profile_v(profile,1,len(y)-2)
    v[0] = .36
    v[-1] = .43
    uv[:,1] = np.repeat(v,sides+1)
    obj.grid(points,material,uv,tint=tint,seam=True)
    fill_cap(obj,points[0],material,tint,False)
    if radii[-1] < .007:
        fill_cap(obj,points[-1],material,tint,True)


def bed(obj, seed, top, radius=None, extent=None, strips=16, edges=32):
    """Soil meeting the inner wall just below the lip, with small irregular clods."""
    rng = np.random.default_rng(seed)
    if radius is not None:
        p = np.linspace(0,tau,edges+1)[None,:]
        r = np.linspace(1,.0001,strips+1)[:,None]
        x = np.cos(p)*r*radius
        z = -np.sin(p)*r*radius
        ratio = .46 if obj.atlas.name == 'garden' else .98
        uv = np.column_stack([.5+.5*ratio*x.ravel()/radius,.5+.5*z.ravel()/radius])
        d = 1-r
    else:
        w, depth = extent
        x, z = np.meshgrid(np.linspace(-w,w,edges+1),np.linspace(depth,-depth,strips+1))
        uv = uvbox(strips+1,edges+1)
        uv[:,1] = (.06 if seed==9 else .46) + .48*uv[:,1]
        d = np.minimum((w-np.abs(x))/depth,(depth-np.abs(z))/depth)
    h = top + .0028*rng.normal(size=x.shape) + .003*np.sin(x*42+z*36) - .006*np.exp(-d*14)
    if radius:
        h[:,-1] = h[:,0]
        h[-1,:] = top
    points = np.stack((x,h,z),axis=2)
    obj.grid(points,'soil',uv,seam=radius is not None,tint=(.74,.78,.85))
    # Irregular chips of baked expanded clay and dark bark mulch. Attach to
    # the sampled soil mesh with barycentric interpolation, with part buried.
    chips(obj,points,rng,36 if radius else 65)


def chips(obj,points,rng,count):
    rows,cols,_ = points.shape
    tris = np.array([[0,2,1],[0,3,2],[0,4,3],[0,1,4],
                     [5,1,2],[5,2,3],[5,3,4],[5,4,1]])
    for j in range(count):
        row = rng.integers(0,rows-1)
        col = rng.integers(0,cols-1)
        q = points[row,col]
        centre = np.vstack((q,points[row+1,col],points[row,col+1])).T @ rng.dirichlet(np.ones(3))
        layer = rng.random()
        phase = rng.random()*tau
        wide = axis(phase)
        length = axis(phase+tau/4)
        extent = rng.uniform(.004,.015)
        delta = np.array([vec(0,extent*.39,0),wide*.54*extent,length*extent,-wide*.61*extent,
                           -length*extent*.91,vec(0,-extent*.6,0)])
        delta *= rng.uniform(.76,1.28,(6,3))
        tone = np.array([1.,.86,.75])*(.51 if layer<.60 else 1.6)
        uv = rng.uniform(.085,.91,(1,2)) + rng.uniform(-.012,.012,(6,2))
        obj.add(centre+delta,unit(delta),uv,tris,'clay' if layer>.83 else 'soil',tone)


def stoneware(obj):
    # Earthenware saucer and pale slip pot, separated at the bearing ring.
    turntable(obj,[(.002,.005),(.130,.005),(.135,0),(.151,0),(.157,.004),
                   (.206,.025),(.210,.036),(.208,.041),(.201,.041),(.197,.035),
                   (.184,.021),(.173,.018),(.003,.018)],
              sides=44, tint=(.80,.76,.70))
    turntable(obj,[(.003,.028),(.144,.028),(.151,.018),(.170,.018),(.177,.023),
                   (.191,.046),(.205,.084),(.225,.145),(.239,.215),(.246,.284),
                   (.246,.334),(.244,.370),(.236,.412),(.226,.450),(.221,.461),
                   (.216,.462),(.210,.462),(.205,.458),(.207,.448),(.213,.422),(.217,.386)],
              sides=66,tint=(1.12,1.17,1.2))
    bed(obj,45,.423,.215,strips=10,edges=45)


def tomato_pot(obj):
    turntable(obj,[(.003,.008),(.127,.008),(.128,0),(.147,0),(.151,.003),(.180,.006),
                   (.193,.012),(.207,.045),(.208,.049),(.205,.054),(.195,.052),(.183,.020),
                   (.159,.017),(.004,.017)], sides=45,tint=(.78,.71,.64))
    turntable(obj,[(.003,.025),(.12,.025),(.125,.017),(.135,.017),(.141,.020),(.148,.033),
                   (.179,.224),(.187,.254),(.188,.269),(.191,.273),(.203,.275),(.207,.280),
                   (.208,.314),(.207,.324),(.203,.328),(.188,.328),(.183,.324),
                   (.183,.310),(.168,.257)], sides=58)
    bed(obj,79,.294,.184,strips=8,edges=40)


def trough_shell(obj, profile, tint):
    # Horizontal loops of an inset rounded rectangle. A little taper allows
    # removal from the mould. Closely spaced rows retain the folded lip.
    rings = []
    for hx,hz,y,r in profile:
        ring = []
        for i in range(4):
            cx,cz = [(1,-1),(-1,-1),(-1,1),(1,1)][i]
            for angle in np.linspace(i*tau/4,(i+1)*tau/4,5):
                ring.append((cx*(hx-r)+np.cos(angle)*r,y,cz*(hz-r)-np.sin(angle)*r))
            if i%2 == 0:
                for f in np.linspace(1,-1,9)[1:-1]:
                    ring.append((cx*f*(hx-r),y,cz*hz))
            else:
                ring.append((cx*hx,y,0))
        rings.append(ring+[ring[0]])
    p = np.asarray(rings)
    nrows, ncols = p.shape[:2]
    u = np.cumsum(np.r_[0,np.linalg.norm(np.diff(p[0],axis=0),axis=1)])
    uv = uvbox(nrows,ncols)
    uv[:,0] = np.tile(u/u[-1],nrows)
    uv[:,1] = np.repeat(profile_v(np.array(profile)[:,[0,2]],0,nrows-1),ncols)
    obj.grid(p,'tray',uv,tint=tint,seam=True)
    fill_cap(obj,p[0],'tray',tint,False,.002)
    if profile[-1][2] < .05:
        fill_cap(obj,p[-1],'tray',(.318,.295,.238),True)


def trough(obj, seed):
    tint = (.76,.79,.68) if seed == 9 else (1.05,1.05,1.)
    trough_shell(obj,[(.689,.181,0,.029),(.693,.184,.004,.033),(.70,.190,.039,.036),
                      (.698,.188,.045,.035),(.689,.179,.045,.035),(.687,.177,.041,.035),
                      (.68,.169,.013,.027),(.67,.16,.009,.025)],(.51,.49,.45))
    trough_shell(obj,[(.621,.126,.009,.019),(.635,.14,.009,.025),(.642,.147,.016,.028),
                      (.663,.168,.250,.030),(.665,.169,.258,.031),(.68,.184,.263,.032),
                      (.681,.185,.269,.033),(.681,.185,.281,.034),(.677,.181,.286,.033),
                      (.656,.16,.286,.026),(.652,.156,.282,.023),(.646,.15,.220,.021)],tint)
    bed(obj,seed,.248,extent=(.651,.155),strips=8,edges=33)


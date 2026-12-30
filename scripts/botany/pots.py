"""Thrown clay, folded troughs and soil. Bottom contact is always y=0."""
from math import tau

import numpy as np

from mesh import uvbox, unit, axis, vec, normals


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


# Wheel profiles in millimetres, read from the underside toward the well.
# Supporting rings stay level. The top of the saucer is a flat ledge at 17.
SAUCER = [
    (124,5),(132,0),(151,0),(156,3),(202,26),(212,34),(214,41),
    (212,45),(208,47),(202,44),(201,40),(188,23),(173,17)
]
STONEWARE = [
    (129,26),(138,17),(159,17),(165,20),(167,29),(179,34),
    (186,41),(199,59),(218,92),(235,140),(245,191),(248,238),
    (247,270),(243,315),(242,345),(246,356),(251,359),(254,365),
    (256,378),(253,386),(247,390),(240,391),(233,388),
    (229,382),(229,373),(226,361),(225,345)
]


def wheel(obj, profile, material, sides, phase, tint=(1.,1.,1.), saucer=False):
    """One continuous throw, including the returning wall below the soil."""
    radius, y = np.array(profile).T[:, :, None]/1000.
    a = np.linspace(tau/4, 5*tau/4, sides+1)[None,:]
    height = y/y.max()
    # A slowly changing eccentricity and a smaller thumb ripple at the lip.
    # Both drift up the piece. Keep the weight on one plane at the bearing.
    rise = np.clip((height-.15)/.85,0,1)
    rnd = phase+height*1.7
    warp = .0056*np.cos(2*a+rnd)+.003*np.cos(3*a-.6*rnd)+.0022*np.sin(6*a+.36*rnd)
    r = radius*(1.+warp+.002*rise**3*np.cos(11*a+rnd))
    h = rise*(.00155*np.sin(2*a+phase)+.00063*np.cos(5*a-phase)
              +.00041*rise**2*np.sin(13*a+.2))
    if saucer:
        h *= np.clip((height-.40)/.60,0,1)*.66
    points = np.stack((r*np.cos(a)+.0014*rise*np.sin(phase),y+h,
                       -r*np.sin(a)+.0017*rise*np.cos(phase)),axis=2)
    # Keep both copies of the UV seam coincident through quantization.
    points[:,-1] = points[:,0]
    uv = uvbox(len(y),sides+1)
    v = profile_v(profile,0,len(y)-1)
    if saucer:
        # The shallow tray is a separate piece. Only use its own height's
        # worth of unmarked glaze, with a different angular registration.
        v = .317+.253*v
        points = np.roll(points[:,:-1],11,axis=1)
        points = np.concatenate((points,points[:,:1]),axis=1)
    uv[:,1] = np.repeat(v,sides+1)
    obj.grid(points,material,uv,tint=tint,seam=True)
    fill_cap(obj,points[0],material,tint,False)
    if saucer:
        fill_cap(obj,points[-1],material,tint,True)


# Measurements follow the scanned red earthenware. Preserve the footprint
# and the placement of its embossed collar when reducing the hidden bowl.
RED = [
    (104,4),(111,0),(122,0),(127,1),(139,15),(163,46),(186,77),
    (209,112),(225,145),(234,175),(237,198),(235,222),(230,239),
    (220,260),(210,273),(205,285),(206,296),(211,307),(222,314),
    (231,320),(233,327),(230,333),(222,336),(213,336),(205,332),
    (199,326),(192,308),(190,287)
]


def scattering(obj,points,tri,surface,rng,radius,count):
    """Partly buried pumice, bark flakes and expanded clay in the root zone."""
    # Candidate sites lie directly on the triangulated surface. Tapered
    # skirts enter the soil. Discard sites under the trunk or in the wall.
    pieces = []
    for i in range(count*12):
        face = points[tri[rng.integers(len(tri))]]
        site = rng.dirichlet([2.,2.,2.]) @ face
        x,y,z = site
        if np.hypot(x+.032,z-.016)<(.101 if obj.name=='pachira' else .053):
            continue
        sample = rng.random()
        if sample < .46:
            # Perlite. Angular grains stand proud, the finer ones are
            # also present in the mix on the texture itself.
            extent = rng.uniform(.0028,.0067)
            width = rng.uniform(.52,.91)
            lift = rng.uniform(.47,.95)
            tint = np.array([1.44,1.36,1.32])*rng.uniform(.83,1.37)
        elif sample < .73:
            extent = rng.uniform(.005,.014)
            width = rng.uniform(.46,.87)
            lift = rng.uniform(.47,.90)
            tint = np.array([.77,.411,.23])*rng.uniform(.66,1.68)
        else:
            extent = rng.uniform(.008,.022)
            width = rng.uniform(.28,.51)
            lift = rng.uniform(.22,.47)
            tint = np.array([.41,.265,.214])*rng.uniform(.51,1.41)
        if np.hypot(x,z)+extent>=radius-.010:
            continue
        if any((x-a)**2+(z-b)**2 < (.805*(extent+e))**2 for a,b,e in pieces):
            continue
        pieces.append((x,z,extent))
        phi = rng.random()*tau
        # An irregular ridge spanning the long axis and a low, broken skirt.
        # The ridge is shorter on the mineral grains than on the bark flakes.
        a = np.arange(5)*tau/5 + rng.uniform(-.16,.16,5)
        radius_xy = rng.uniform(.80,1.08,5)
        dx,dz = radius_xy*np.cos(a), -radius_xy*np.sin(a)*width
        along,across = axis(phi),axis(phi+tau/4)
        ring = dx[:,None]*along+dz[:,None]*across
        offset = np.vstack((ring,along*rng.uniform(.20,.57),-along*rng.uniform(.16,.47)))
        offset[:5,1] = rng.uniform(-.31,-.08,5)
        offset[5:,1] = lift*rng.uniform(.62,1.,2)
        offset[5:] += across*rng.uniform(-.25,.25,(2,1))*width
        normals = offset.copy()
        normals[:5,1] = .29
        normals[5:,1] += .35
        faces = np.array([[0,1,5],[1,2,6],[2,3,6],[3,4,6],[4,0,5],[5,1,6],[4,5,6]])
        uv = rng.uniform(.19,.81,(1,2))+offset[:,[0,2]]*[.108,.16]
        piece = site+extent*offset
        # Conform all five open edges to the actual triangles. A chip can
        # straddle a furrow or lie on a slope where a level cut would hover.
        rim = piece[:5]
        step = np.linspace(0.,1.,17)[:,None,None]
        edge = rim+step*(np.roll(rim,-1,axis=0)-rim)
        floor = surface(edge[:,:,0],-edge[:,:,2])
        gap = np.maximum(0.,edge[:,:,1]-floor+.00035).max(axis=0)
        rim[:,1] -= np.maximum(gap,np.roll(gap,1))
        obj.add(piece,unit(normals),uv,faces,'grit',tint)
        if len(pieces)==count:
            return
    raise ValueError('Could not place all soil fragments')


def heap(obj, seed, level, rise, radius, edges, inside, fragments):
    """The centre stays higher where the root ball holds on to the compost."""
    from scipy.interpolate import LinearNDInterpolator
    from scipy.spatial import Delaunay
    rng = np.random.default_rng(seed)
    phi = np.arange(edges)*tau/edges
    i = np.arange(inside)
    # Distribute the vertices by surface area, with a closed outer contour
    # entering the wall. No pole or seam in the centre of the planting.
    a = np.r_[phi,i*2.3999632297+rng.uniform(-.019,.019,inside)]
    r = radius*np.r_[np.ones(edges),.953*np.sqrt((i+.382)/inside)]
    x,z = np.cos(a)*r,-np.sin(a)*r
    mesh = Delaunay(np.column_stack((x,-z)))
    tri = mesh.simplices
    uv = np.column_stack([.5+.48*x/radius,.5+.48*z/radius])
    distance = np.hypot(x+.023,z-.013)/radius
    noise = rng.normal(size=x.shape)*.00365+.0027*np.sin(x*40+z*51)
    h = level + rise*(1-np.minimum(1,distance**1.6)) + noise
    if obj.name=='pachira':
        h += .008*np.exp(-((x+.057)**2+(z-.078)**2)/.0031)
    points = np.column_stack((x,h,z))
    tone = np.array([1.26,1.22,1.20])*(.95+.135*rng.standard_normal((len(h),1)))
    obj.add(points,normals(points,tri),uv,tri,'soil',tint=tone)
    scattering(obj,points,tri,LinearNDInterpolator(mesh,h),rng,radius,fragments)


def stoneware(obj):
    wheel(obj,SAUCER,'clay',40,2.5,(.67,.60,.52),saucer=True)
    wheel(obj,STONEWARE,'clay',54,.25)
    heap(obj,45,.365,.020,.234,48,255,105)


def terracotta(obj):
    wheel(obj,RED,'pot',49,1.4)
    heap(obj,31,.309,.009,.198,44,198,72)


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


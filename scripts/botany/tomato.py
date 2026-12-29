"""A small indeterminate tomato on a single bamboo cane."""
from math import cos, sin, pi, tau

import numpy as np

from mesh import Plant, vec, axis, unit, blade, tube, short_uv, uvbox
from pots import tomato_pot

up = vec(0,1,0)
stake = vec(-.036,0,-.028)
green = (.224,.355,.056)
jute = (.78,.603,.352)


def catmull(points, steps=2):
    points = np.asarray(points)
    p = np.vstack((2*points[0]-points[1], points, 2*points[-1]-points[-2]))
    t = np.arange(steps)[:,None]/steps
    segments = []
    for a,b,c,d in zip(p,p[1:],p[2:],p[3:]):
        segments.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.vstack(segments+[points[-1]])


def tied_wind(points):
    # Keep the staked main shoot still and move unsupported growth progressively.
    s = np.clip((np.linalg.norm(points[..., [0,2]],axis=-1)-.030)/.235,0,1)
    return dict(breeze=s*.38, flutter=s**1.8*.39)


def truss_wind(points):
    # A laden truss has much more mass than an adjacent leaf.
    return {k:v*.17 for k,v in tied_wind(points).items()}


def tie(obj,p):
    """A pair of open loops joining cane to stem, finished with two loose ears."""
    c = stake + up*p[1]
    diff = p-c
    d = unit(diff)
    s = np.cross(up,d)
    gap = np.linalg.norm(diff)
    x = np.linspace(0,1,29)
    a = x*tau
    q = ((p+c)*.5 + np.cos(a[:,None])*d*(gap*.5+.010) +
         np.sin(2*a[:,None])*s*.012 + up*(.004*np.sin(a[:,None])+.0016*np.sin(4*a[:,None])))
    tube(obj,q,.00145,jute,sides=5,tissue=0.)
    start = q[0]
    for k in (-1,1):
        arc = np.linspace(0,tau,10)
        n = np.sin(arc)
        loop = start + .006*up*n[:,None] + d*.015*(1-np.cos(arc[:,None])) + s*k*(.005*n+.006)[:,None]
        loop[0]=start
        loop[-1]=start
        tube(obj,loop,.00122,jute,sides=4,tissue=0.)
        tail = np.array([start, start+s*k*.011-.006*up, start + s*k*.023-.028*up,
                         start+s*k*.026-.044*up])
        tube(obj,tail,[.0012,.0012,.00115,.00053],jute,sides=4,tissue=0.)


def leaf(obj,rng,base,angle,scale,age):
    d = axis(angle)
    s = np.cross(d,up)
    f = np.linspace(0,1,7)[:,None]
    # Compound leaf on a curved rachis, alternating side pairs.
    curve = rng.uniform(-.05,.04)
    centre = base+scale*(d*f*.26 + up*(.082*np.sin(pi*f)+f*(.05-age*.103)) + curve*s*f*f)
    bent = catmull(centre)
    tube(obj,bent,np.linspace(.0038,.0013,len(bent)),green,sides=5,windy=tied_wind)
    for j in range(2,6):
        for sign in (-1,1):
            bend = rng.uniform(.17,.78)
            direction = unit(s*sign + bend*d)
            spread = np.cross(direction,up)
            origin = bent[j*2] + (bent[j*2+1]-bent[j*2])*(.31 if sign>0 else 0.)
            size = scale * rng.uniform(.69,1.26) * (1.15 if j in [3,4] else .76)
            end = origin + size*(.109*direction - up*rng.uniform(.014,.077))
            color = np.array([1.,1.05,.96])*rng.uniform(.8,1.17)
            blade(obj,origin,end,.033*size,spread,.014*size,-.008*size,color,'tomato',rows=5,
                  cols=3,tilt=rng.uniform(-.017,.017),wind=tied_wind)
    blade(obj,centre[6],centre[6]+scale*(.118*d-.045*up),.047*scale,s,.025,-.010,
          (1.02,.91,.90),'tomato',rows=6,cols=3,tilt=-.013,wind=tied_wind)


def fruit(obj,tip,r,stage,lean):
    shade = [( .397,.61,.119),(.644,.68,.134),(1.03,.427,.057),
             (1.158,.155,.036),(.879,.038,.017)][stage]
    centre = tip - up*.981*r
    a = np.linspace(0,tau,17)[None,:]
    phi = np.linspace(-pi/2,pi/2,11)[:,None]
    w = np.cos(phi)*(1+.018*np.sin(4*a + lean))
    sn = np.sin(phi)
    h = (sn * (1.055 - .109*np.maximum(sn,0.)**7) + .032) + a*0.
    pos = centre + r*np.stack([w*np.cos(a),h,-w*np.sin(a)],axis=2)
    nrm = unit(np.stack([w*np.cos(a),sn+0*a,-w*np.sin(a)],axis=2))
    uv = uvbox(11,17,(.028,.93,.447,.05))
    tint = (.81+.17*np.cos(phi)+.12*np.sin(phi))[:,:,None] * np.array(shade)
    obj.grid(pos,'small',uv,nrm=nrm,tint=np.repeat(tint,17,axis=1).reshape(-1,3),
             tissue=.10,seam=True,detail='berry',**truss_wind(pos))
    for k in range(5):
        d = axis(k*tau/5+lean)
        end = tip + r*(d*1.06 + up*(.12+.30*sin(k*11+lean)))
        blade(obj,tip+.02*up*r,end,.197*r,np.cross(d,up),-.026*r,.018*r,(.125,.212,.03),'small',
              rows=4,cols=3,narrow=True,tissue=.51,wind=truss_wind)


def truss(obj,rng,base,angle,stages):
    d = axis(angle)
    side = np.cross(d,up)
    s = np.linspace(0,1,len(stages)+2)[:,None]
    nodes = base + d*(.168*np.sin(s*pi*.42)) + up*(.039*np.sin(s*pi)-.182*s**1.87)
    curve = catmull(nodes)
    tube(obj,curve,np.linspace(.0037,.00147,len(curve)),green,sides=5,windy=truss_wind)
    for k,stage in enumerate(stages):
        sign = 1 if k%2 else -1
        direction = side*sign
        size = (.019+.0006*stage)*rng.uniform(.91,1.11)*(.9 if k+1==len(stages) else 1.)
        p = nodes[k+2]
        p1 = p + direction*.022 + up*.008 + d*.01
        tip = p + direction*(.035+rng.random()*.007) - up*.021 + .031*d
        joint = catmull([p,p1,tip+.016*up,tip])
        tube(obj,joint,[.002,.00194,.00185,.00231,.00209,.00185,.00244],
             green,sides=5,windy=truss_wind)
        fruit(obj,tip,size,stage,rng.uniform(0,tau))


def bloom(obj,base):
    d = axis(1.1)
    end = base + .088*d + .022*up
    tube(obj,np.array([base,(base+end)*.5+.023*up,end]),[.002,.0018,.0012],green,windy=tied_wind)
    for i in range(4):
        p = end + .021*axis(i*1.71)-up*(.013+i*.004)
        tube(obj,np.array([end,p]),.00094,green,sides=4,windy=tied_wind)
        for k in range(5):
            v = axis(k*tau/5+.56*i)
            blade(obj,p,p+.014*v+.004*up,.005,np.cross(v,up),.004,.002,
                  (1.12,.722,.034),'small',rows=3,cols=3,narrow=True,tissue=.67,wind=tied_wind)
        tube(obj,np.array([p,p-.010*up]),[.0038,.0011],(1.1,.49,.014),sides=6,windy=tied_wind)


def tomatoes(atlas):
    rng = np.random.default_rng(1924)
    obj = Plant('tomato',atlas)
    tomato_pot(obj)
    line = []
    width = []
    for y in [.26,.494,.76,1.10,1.32]:
        line += [stake+up*(y+d) for d in ([-.012,-.004,.0,.006] if .3<y<1.2 else [0])]
        width += [.0090,.0094,.0103,.0092] if .3<y<1.2 else [.0094]
    tube(obj,np.array(line),width,(.742,.519,.254),sides=12,tissue=0.,cap=True)
    t = np.linspace(0,1,16)
    p = np.column_stack([.022*np.sin(t*13)-.005, .272+t*1.016, .021*np.cos(t*12)+.006])
    p[-2:] += vec(.022,0,-.031)
    r = np.linspace(.0081,.0023,len(p))
    main = catmull(p,3)
    tube(obj,main,np.linspace(r[0],r[-1],len(main)),green,sides=9)
    for j in (3,7,11):
        tie(obj,p[j])
    for j in (2,3,4,5,6,7,8,9,10,11,12,13,14,15):
        scale = (1.17-.046*j)*rng.uniform(.83,1.16)
        leaf(obj,rng,p[j],j*2.4+.48,scale,1-j/16)
    # Truss azimuths leave room for foliage to clear the berries as it bends.
    truss(obj,rng,p[6],2.205,[4,4,3,2,1])
    truss(obj,rng,p[9],-.449,[4,3,2,1,1,0])
    truss(obj,rng,p[12],.445,[1,0,0,0,0])
    bloom(obj,p[14])
    return obj


"""Two balcony gardens with culinary plants, ferns and long-lived flowers."""
from math import pi, tau, cos, sin

import numpy as np

from mesh import Plant, axis, blade, tube, turn, unit, vec, uvbox
from pots import trough
from source import FERN, SORREL, VINCA


def movable(p, height=.36, amount=1):
    f = np.clip((p[...,1]-.248)/height,0,1)
    return dict(breeze=amount*.42*f**1.4,flutter=amount*.44*f)


def cluster(obj, scans, kind, variant, x,z, grow, direction, budget, tone=(1,1,1)):
    p, n, uv, tri = scans.read(kind,variant)
    mat = {FERN:'fern',SORREL:'sorrel',VINCA:'vinca'}[kind]
    if kind == VINCA:
        # Bark is tiled vertically in the leftmost 4% of the source atlas.
        # Fit repeats into our atlas without wrapping across adjacent leaves.
        trunk = uv[:,0] <= .0401
        y = uv[trunk,1]
        uv[trunk,1] = (y-y.min())/(y.max()-y.min())
    rot = turn(direction)
    n = n @ rot.T
    p = (p @ rot.T)*grow + vec(x,.241 if kind != SORREL else .246,z)
    obj.add(p,n,uv,tri,mat,tint=tone,tissue=.69,limit=budget,
            **movable(p,p[:,1].max()-.247, .44 if kind==SORREL else 1.))


def shoot(obj, rng, x, z, length, direction, blossom):
    # A cut-back vinca forms a short multi-stemmed cushion below the longer
    # stems. Retain separate blades that turn alternately toward the light.
    up = vec(0,1,0)
    d = axis(direction)
    s = np.cross(d,up)
    t = np.linspace(0,1,6)[:,None]
    sh = rng.uniform(.03,.145)
    p = (vec(x,.237,z) + d*sh*t**.7 + up*(length*t + sh*.24*np.sin(t*pi))
         + s*rng.uniform(-.047,.04)*t*t)
    tube(obj,p,np.linspace(.0024,.0012,len(p)),(.21,.27,.072),sides=4,windy=movable)
    charts = [
        ([.205,.151],[.369,.175],.044),
        ([.55,.712],[.747,.696],.055),
        ([.59,.086],[.754,.117],.040),
    ]
    for node in range(1,6):
        az = direction+node*1.52+rng.uniform(-.29,.29)
        for sign in (-1,1):
            f = np.linspace(0,1,5)[:,None,None]
            u = np.linspace(-1,1,3)[None,:,None]
            a = sign*axis(az)
            side = np.cross(a,up)
            width = rng.uniform(.017,.026)
            height = rng.uniform(-.015,.042)
            span = rng.uniform(.063,.099)*(1.-.061*node)
            mid = p[node]+f*(span*a+height*up)+.016*up*np.sin(f*pi)
            pos = mid + u*width*(side+up*rng.uniform(-.26,.26)) - up*(u*u)*.004
            a,b,w = charts[rng.integers(0,len(charts))]
            tangent = unit(np.subtract(b,a))
            norm = np.array([-tangent[1],tangent[0]])
            uv = np.array(a) + f*np.subtract(b,a) + u*w*norm
            tint = np.array([.84,1.08,1.18])*rng.uniform(.85,1.24)
            obj.grid(pos,'vinca',uv.reshape(-1,2),tissue=.67,tint=tint,**movable(pos))
    if blossom:
        # A shallow five-lobed funnel. The central eye meets the terminal stem.
        angle = rng.uniform(0,tau)
        horizon = axis(angle)
        A = unit(horizon + rng.uniform(-.3,.65)*up)
        B = np.cross(horizon,up)
        uv = uvbox(5,5)
        x = 2*uv[:,0:1]-1
        z = 1-2*uv[:,1:2]
        r = rng.uniform(.021,.027)
        eye = p[-1] + .012*horizon + up*rng.uniform(.033,.049)
        tube(obj,np.stack([p[-1],eye]),[.00137,.001],(.23,.32,.068),sides=5,windy=movable)
        points = eye + r*(x*A + z*B) + .008*up*np.sqrt(x*x+z*z)
        uv = uv*np.array([.246,.25]) + [.283,.237]
        obj.grid(points.reshape(5,5,3),'vinca',uv,tissue=.86,tint=(1.,.866,.72),
                 **movable(points))


def flowers(scans,atlas):
    obj = Plant('flower',atlas)
    trough(obj,16)
    rng = np.random.default_rng(988)
    for x,z,count in [(-.22,.016,8),(-.04,.055,4),(.211,-.019,5),(.523,.027,4)]:
        for j in range(count):
            angle = j*2.4+x*8
            shoot(obj,rng,x+.04*cos(angle),z+.047*sin(angle),
                  rng.uniform(.116,.263),angle,rng.random()>.24)
    for variant,x,z,s,rot in [(0,-.465,.044,.50,-1.5),(2,.458,.018,.71,.5),(3,.148,.052,.48,-.4)]:
        cluster(obj,scans,FERN,variant,x,z,s,rot,1770,(1.1,1.08,.93))
    for args in [(3,-.235,.008,1.13,.87,3900),(0,-.016,.044,1.26,1.9,2020)]:
        cluster(obj,scans,VINCA,*args)
    for i,(x,z) in enumerate([(-.278,.087),(.29,.115),(.314,.082),(-.605,.096),(-.085,.12),(.42,.041)]):
        cluster(obj,scans,SORREL,[1,2,3,1,4,7][i],x,z,1.32,i*1.83,272,(.84,.84,.88))
    return obj


def basil(obj,rng,x,z,scale,yaw):
    up = vec(0,1,0)
    base = vec(x,.241,z)
    steps = np.arange(7)
    bent = axis(yaw+.1)
    p = (base + scale*steps[:,None]*.056*up + scale*steps[:,None]**1.55*.006*bent +
         rng.uniform(-.007,.007,(7,3)))
    p[0,1] = .238
    tube(obj,p,np.linspace(.004,.0019,len(p)),(.33,.57,.09),windy=movable)
    for node in range(1,7):
        # Opposing pairs alternate orthogonally up the stem. Successively
        # smaller, brighter leaves surround the growing tip.
        a = yaw+node*1.57+rng.uniform(-.25,.25)
        for j in range(2):
            d = axis(a+j*pi)
            size = scale*rng.uniform(.9,1.16)*(1.44-.149*node)
            tip = p[node] + size*(d*.084+up*(.012*node-.04+rng.uniform(-.017,.018)))
            tint = (node*.06+.76)*np.array([1.03,1.,.96])
            blade(obj,p[node],tip,.033*size,np.cross(d,up),.025*size,-.008*size,
                  tint,'basil',rows=5,cols=3,tilt=rng.uniform(-.01,.01),wind=movable)


def rosemary(obj,rng,x,z):
    # Stiff erect shoots with narrow, opposite, revolute leaves.
    up = vec(0,1,0)
    step = np.linspace(0.,1.,9).reshape(-1,1)
    origin = vec(x,.235,z)
    for i in range(12):
        a = i*2.4
        d = axis(a)
        length = rng.uniform(.235,.406)
        width = .085+.082*rng.random()
        p = origin + up*length*step + d*width*step**.85 + np.sin(step*5.)*.011*axis(a+1.57)
        p += d*(.009 + i*.004)
        tube(obj,p,np.linspace(.003,.0009,len(p)),(.23,.187,.079),sides=4,windy=movable)
        for k in range(1,23):
            t = k/23*7+1
            j = min(int(t),7)
            base = p[j] + (p[j+1]-p[j])*(t-j)
            phase = a+k*1.5+rng.uniform(-.24,.24)
            for sign in (-1,1):
                leaf = sign*axis(phase)
                tip = base + .012*d + .027*leaf + up*rng.uniform(.010,.051)
                tone = np.array([.12,.246,.081])*rng.uniform(.87,1.25)
                blade(obj,base,tip,.0039,np.cross(leaf,up),.003,.001,tone,'small',
                      rows=3,cols=2,tissue=.37,wind=movable,narrow=True)


def chives(obj,rng,x,z):
    up = vec(0,1,0)
    for k in range(49):
        a = k*2.39
        d = axis(a)
        lift = rng.uniform(.092,.316)
        horiz = rng.uniform(.01,.15)
        base = vec(x,.235,z)+d*rng.uniform(.02,.072)
        tip = base + horiz*d + up*lift
        bend = rng.uniform(.012,.067)
        tone = np.array([.11,.29,.047])*rng.uniform(.65,1.34)
        blade(obj,base,tip,.0042,np.cross(d,up),bend,.003,tone,'small',
              rows=6,cols=3,tissue=.51,wind=movable,narrow=True)


def herbs(scans,atlas):
    rng = np.random.default_rng(322)
    obj = Plant('herbs',atlas)
    trough(obj,9)
    for i in range(11):
        x = -.45 + .118*cos(2.4*i) + rng.uniform(-.04,.04)
        z = .085*sin(2.4*i)
        basil(obj,rng,x,z,rng.uniform(.58,1.12),2.4*i)
    rosemary(obj,rng,.36,.014)
    rosemary(obj,rng,.053,.016)
    chives(obj,rng,.55,.027)
    chives(obj,rng,-.15,-.01)
    cluster(obj,scans,SORREL,4,-.193,.096,1.43,.64,602)
    cluster(obj,scans,FERN,3,-.54,.093,.53,-.8,770,(1.11,1.04,.98))
    return obj


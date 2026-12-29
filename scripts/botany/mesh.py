"""Small geometry routines in metres. UV v increases down the image."""
from math import cos, sin, tau

import numpy as np


def vec(x=0., y=0., z=0.):
    return np.array((x, y, z), dtype=float)


def axis(a):
    return vec(cos(a), 0, sin(a))


def unit(v):
    return v / np.maximum(1e-10, np.linalg.norm(v, axis=-1, keepdims=True))


def turn(ang):
    return np.array([[cos(ang), 0, -sin(ang)], [0, 1, 0], [sin(ang), 0, cos(ang)]])


def faces(rows, cols):
    a = (np.arange(rows-1)[:,None]*cols + np.arange(cols-1)[None,:]).ravel()
    return np.concatenate([np.column_stack([a,a+1,a+cols]),
                           np.column_stack([a+1,a+cols+1,a+cols])])


def normals(pos, tri):
    n = np.zeros_like(pos, dtype=float)
    a,b,c = pos[tri.T]
    fn = unit(np.cross(b-a, c-a))
    for j in range(3):
        np.add.at(n, tri[:,j], fn)
    return unit(n)


def uvbox(rows, cols, limits=(0.,1.,1.,0.)):
    u1, v1, u2, v2 = limits
    x, y = np.meshgrid(np.linspace(u1,u2,cols),np.linspace(v1,v2,rows))
    return np.column_stack([x.ravel(),y.ravel()])


def short_uv(rows, cols, u=.74, width=.10):
    return uvbox(rows, cols, (u-width,.93,u+width,.07))


class Plant:
    def __init__(self, name, atlas):
        self.name = name
        self.atlas = atlas
        self.parts = []

    def add(self, pos, nrm, uv, tri, material, tint=(1.,1.,1.),
            tissue=0., breeze=0., flutter=0., limit=None, detail=''):
        count = len(pos)
        assert np.isfinite(pos).all() and count == len(uv)
        projected = self.atlas.project(material, uv)
        def field(v):
            return np.broadcast_to(np.asarray(v).reshape(-1), (count,))
        vertex = np.column_stack([pos,nrm,projected,np.broadcast_to(tint,(count,3)),
                                  field(tissue),field(breeze),field(flutter)])
        self.parts.append((vertex,tri,limit or len(tri),detail or material))

    def grid(self, points, material, uv=None, nrm=None, seam=False, reverse=False, **kwargs):
        rows, cols, _ = points.shape
        pos = points.reshape((-1,3)).astype(float)
        tri = faces(rows,cols)
        if reverse:
            tri = tri[:,::-1]
        if nrm is None:
            nrm = normals(pos,tri).reshape(points.shape)
            if seam:
                nrm[:,0] = nrm[:,-1] = unit(nrm[:,0]+nrm[:,-1])
        if uv is None:
            uv = uvbox(rows,cols)
        self.add(pos,nrm.reshape(-1,3),uv,tri,material,**kwargs)

    def write(self, cache):
        # Preserve part identity through simplification and validation.
        parts = []
        start = faces_start = 0
        with (cache / (self.name+'.vert')).open('wb') as v, (cache / (self.name+'.tri')).open('wb') as f:
            for vertex,tri,limit,detail in self.parts:
                assert vertex.shape[1] == 14
                vertex.astype('<f4').tofile(v)
                tri.astype('<u4').tofile(f)
                if len(tri) < 1:
                    continue
                parts.append([start,len(vertex),faces_start,len(tri),limit,detail])
                start += len(vertex)
                faces_start += len(tri)

        bounds = np.vstack([p[0][:,:3] for p in self.parts])
        print(self.name, np.round(bounds.min(0),3), np.round(bounds.max(0),3),
              faces_start, '->',sum(p[4] for p in parts), flush=True)
        return {'name':self.name,'texture':self.atlas.name,'size':self.atlas.size.tolist(),'parts':parts}


def tube(obj, line, radius, color, sides=5, tissue=.12, windy=None, mat='small',
         limits=(.61,.97,.93,.03), cap=False, **kwargs):
    line = np.asarray(line)
    tangent = unit(np.gradient(line,axis=0))
    start = np.eye(3)[np.argmin(np.abs(tangent[0]))]
    normal = []
    for t in tangent:
        start = unit(start - t*np.dot(start,t))
        normal.append(start.copy())
    normal = np.array(normal)
    lateral = np.cross(tangent,normal)
    a = np.linspace(0,tau,sides+1)[None,:,None]
    n = np.cos(a)*normal[:,None,:] + np.sin(a)*lateral[:,None,:]
    points = line[:,None,:] + n*np.asarray(radius).reshape(-1,1,1)
    wind = {} if windy is None else windy(points)
    obj.grid(points,mat,uvbox(len(line),sides+1,limits),nrm=n,tint=color,tissue=tissue,
             **wind,**kwargs)
    if cap:
        for j,sgn in [(0,-1),(-1,1)]:
            tri = np.array([(0,i,i+1) for i in range(1,sides-1)])
            obj.add(points[j,:sides],np.tile(tangent[j]*sgn,(sides,1)),
                    np.tile([.84,.3],(sides,1)),tri[:,::sgn],mat,color)


def blade(obj, base, tip, wide, spread, lift, bend, color, material,
          rows=5, cols=3, tilt=0., detail='', wind=None, tissue=.88, narrow=False):
    """Curved blade, connected at its petiole, central fold and twisted tip."""
    u = np.linspace(-1,1,cols)[None,:,None]
    t = np.linspace(0,1,rows)[:,None,None]
    arc = 4*t*(1-t)
    side = unit(spread)
    up = unit(np.cross(side,tip-base))
    if up[1] < 0:
        side,up = -side,-up
    centre = base + t*(tip-base) + arc*lift*vec(0,1,0)
    width = wide*(.2+.8*np.sin(np.pi*t)**.7) if narrow else wide
    curl = np.abs(u)**1.4 * bend * (.4+.6*arc) + tilt*t*u
    pos = centre + width*u*side + curl*up
    uv = short_uv(rows,cols) if narrow else uvbox(rows,cols)
    windargs = {} if wind is None else wind(pos)
    obj.grid(pos,material,uv,tint=color,tissue=tissue,detail=detail,**windargs)


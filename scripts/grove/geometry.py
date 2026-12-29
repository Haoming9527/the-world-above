"""Metre-space construction of a matched pair of instancable plants."""
from functools import lru_cache
from math import cos,sin,tau
import numpy as np

from atlas import BARK_SIZE,rect

UP=np.array((0.,1.,0.))
FRONT=np.array((0.,0.,1.))
RIGHT=np.array((1.,0.,0.))


def direction(a):
    return np.array([cos(a),0.,sin(a)])


def length(x):
    return np.linalg.norm(x,axis=-1)


def unit(x):
    return x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1.e-9)


def lerp(a,b,t):
    return (1.-t)*a+t*b


def along(line,t):
    u=np.clip(t,0,1)*(len(line)-1)
    i=min(len(line)-2,int(u))
    return lerp(line[i],line[i+1],u-i)


def spline(a,steps=2):
    if steps==1:
        return np.array(a,dtype=float)
    p=np.asarray(a)
    x=np.vstack((2*p[0]-p[1],p,2*p[-1]-p[-2]))
    t=np.arange(steps)[:,None]/steps
    return np.vstack([.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)
                      for a,b,c,d in zip(x,x[1:],x[2:],x[3:])] + [x[-2]])


def transported(tangents):
    # Parallel transport avoids an arbitrary spin or a cartesian pole at bends.
    e=np.eye(3)[np.argmin(np.abs(tangents[0]))]
    vectors=[]
    for t in tangents:
        e=unit(e-t*np.dot(e,t))
        vectors.append(e)
    n=np.array(vectors)
    return n,np.cross(tangents,n)


@lru_cache(maxsize=None)
def faces(rows,cols):
    a=(np.arange(rows-1)[:,None]*cols+np.arange(cols-1)[None,:]).ravel()
    return np.concatenate((np.column_stack([a,a+1,a+cols]),np.column_stack([a+1,a+cols+1,a+cols])))


@lru_cache(maxsize=None)
def fan(count,outer):
    return np.array([(0,i,i+1) if outer else (0,i+1,i) for i in range(1,count-1)])


@lru_cache(maxsize=None)
def meshgrid(rows,cols):
    x,y=np.meshgrid(np.linspace(-1,1,cols),np.linspace(0,1,rows))
    return x.ravel()[:,None],y.ravel()[:,None]


@lru_cache(maxsize=None)
def texcoords(name,rows,cols,flip=False):
    x,y=meshgrid(rows,cols)
    u,v,w,h=rect(name)
    return np.hstack([u+(.5-.5*x if flip else .5+.5*x)*w,v+(1-y)*h])


class Shape:
    def __init__(self,level):
        self.level=level
        self.positions=[]
        self.faces=[]
        self.v=0
        self.tris=[0,0]
        self.branches=0
        self.sprigs=0

    def add(self,p,n,uv,idx,code,shade=1.,flutter=0.):
        count=len(p)
        vert=np.empty((count,12),dtype=np.float32)
        vert[:,:3]=p
        vert[:,3:6]=n
        vert[:,6:8]=uv
        vert[:,8]=code
        vert[:,9]=shade
        vert[:,10]=0.
        vert[:,11]=flutter
        self.tris[int(code>=4)]+=len(idx)
        self.positions.append(vert)
        self.faces.append(idx+self.v)
        self.v+=count

    def stem(self,line,radii,material,sides=7,seed=0.,base=False,detail=1.,tint=1.):
        """A closed, tapering sweep. The collar sinks into the parent radius."""
        self.branches+=1
        line=np.asarray(line)
        rows=len(line)
        radii=np.broadcast_to(np.asarray(radii),(rows,))
        tangent=unit(np.gradient(line,axis=0))
        u,v=transported(tangent)
        y=np.r_[0.,np.cumsum(length(np.diff(line,axis=0)))]
        a=np.linspace(0,tau,sides+1)[None,:]+seed
        radial=np.cos(a)[:,:,None]*u[:,None,:]+np.sin(a)[:,:,None]*v[:,None,:]
        # Longitudinal ridges follow the growth direction in the trunk.
        distance=y[:,None]
        profile=1+detail*(.041*np.cos(3*a+.89+distance*.40)
                          +.026*np.sin(5*a-.86+distance*.69)
                          +.012*np.cos(8*a+distance*1.54))
        if base:
            toes=.13*np.cos(6*a+.73)+.08*np.sin(4*a-.82)
            profile+=toes*np.exp(-np.maximum(line[:,1:2],0.)*2.5)
        pos=line[:,None,:]+radial*radii[:,None,None]*profile[:,:,None]
        deriv=np.gradient(pos,axis=0)
        across=np.roll(pos[:,:-1],-1,axis=1)-np.roll(pos[:,:-1],1,axis=1)
        normal=unit(np.cross(np.concatenate((across,across[:,:1]),axis=1),deriv))
        # Anchor a wrapping bark tile to a whole number of circuits around the
        # trunk. Smaller limbs retain a fraction of the image for scale.
        tw,th=BARK_SIZE[material]
        turns=tau*np.median(radii)/tw
        if turns>.79:turns=max(1.,round(turns))
        u0=(seed*.618)%1
        uu=np.linspace(u0,u0+turns,sides+1)[None,:]+.01*distance
        vv=1.-distance/th+seed*.181+0.*uu
        uv=np.stack((uu,vv),axis=-1)
        startidx=self.v
        self.add(pos.reshape(-1,3),normal.reshape(-1,3),uv.reshape(-1,2),
                 faces(rows,sides+1),material,shade=tint)
        for i in [0,-1]:
            cap=pos[i,:sides]
            end=(i==-1)
            if radii[i]<.13 or self.level:
                offset=startidx+((rows-1)*(sides+1) if end else 0)
                self.faces.append(fan(sides,end)+offset)
                self.tris[0]+=sides-2
                continue
            capUV=(cap-line[i])@np.array([u[i],v[i]]).T/np.array([tw,th])+.5
            self.add(cap,(1. if end else -1.)*tangent[i],capUV,fan(sides,end),
                     material,shade=tint*(.69 if end else .85))

    def leaflet(self,name,root,tip,side,width,normal,bow=0.,tilt=0.,shade=1.,
                flutter=.36,rows=3,cols=3,flip=False,bend=None,fold=.08,shade_tip=0.,flutter_start=0.):
        """Folded sheet with explicit centreline attachment and biased normals."""
        self.sprigs+=1
        x,t=meshgrid(rows,cols)
        along_axis=tip-root
        d=unit(along_axis)
        side=side-d*np.dot(side,d)
        if np.dot(side,side)<1e-8:side=np.cross(d,np.eye(3)[np.argmin(np.abs(d))])
        side=unit(side)
        flat=np.cross(side,d)
        if np.dot(flat,normal)<0:
            side,flat=-side,-flat
        # In the near asset a centre column holds the terminal stem at
        # exactly the parent node, even as the blade edge curls away.
        curved=x*width*tilt*t - np.abs(x)*fold*width*t*(1.8-t)
        delta=bow*4*t*(1-t)
        p=root+t*along_axis+x*side*width*.5+curved*flat+delta*(flat if bend is None else bend)
        edge=.55*tilt*t-fold*x*t*1.66
        n=unit(normal*.68+flat*.43-side*edge-d*(2*bow/max(.002,length(along_axis)))*(1-2*t))
        uv=texcoords(name,rows,cols,flip)
        self.add(p,n,uv,faces(rows,cols),4,shade=shade+shade_tip*t[:,0],flutter=lerp(flutter_start,flutter,t[:,0]))

    def arrays(self,species,height,radius):
        v=np.vstack(self.positions)
        idx=np.vstack(self.faces).astype(np.uint32)
        assert np.isfinite(v).all()
        assert np.allclose(length(v[:,3:6]),1.,atol=.001)
        p=v[:,:3]
        # Shared roots on intersecting parts experience the same displacement
        # field regardless of local tangent, LOD or branch tessellation.
        dy=np.maximum(0.,p[:,1]/height)
        radial=np.hypot(p[:,0],p[:,2])/radius
        sw={'pine':.58,'pear':.51,'plane':.82,'willow':.93,
            'shrub':.30,'grass':.36,'ivy':.095}[species]
        if species=='ivy':
            weight=np.clip(-p[:,1]/height,0.,1.)**1.2
        elif species=='grass':
            weight=np.clip(dy*.6+radial*.75,0,1)*np.clip(dy*6,0,1)
        elif species=='willow':
            weight=np.clip(dy**1.62+.50*radial**1.8,0.,1.)
        else:
            weight=np.clip(dy**1.52*(.82+.23*radial),0.,1.)
        v[:,10]=sw*weight
        # Lock all roots below the soil surface.
        if species!='ivy':
            v[:,10:12]*=np.clip(p[:,1,None]*8.,0.,1.)
        return v,idx


class Pair:
    def __init__(self,species,variant,height,radius,foot):
        self.species=species
        self.variant=variant
        self.name=species+str(variant)
        self.height,self.radius,self.foot=height,radius,foot
        self.near=Shape(0)
        self.mid=Shape(1)

    def export(self,cache):
        # Keep a common scale factor for both levels and the canopy views.
        frames=[level.arrays(self.species,self.height,self.radius)
                for level in ([self.near,self.mid,self.low] if hasattr(self,'low') else [self.near,self.mid])]
        p=frames[0][0][:,:3]
        top=p[:,1].max() if self.species!='ivy' else -p[:,1].min()
        yscale=self.height/top
        reach=np.max(np.hypot(p[:,0],p[:,2]))
        xscale=self.radius/reach
        if self.species=='ivy':
            xscale=self.radius/np.max(np.abs(p[:,0]))
        scale=np.array([xscale,yscale,xscale if self.species!='ivy' else 1.])
        files=[]
        for level,(vertices,indices) in enumerate(frames):
            vertices[:,:3]*=scale
            vertices[:,3:6]=unit(vertices[:,3:6]/scale)
            if self.species=='ivy':
                assert vertices[:,2].min()>=-.151
            basename=self.name+'-'+str(level)
            vertices.astype('<f4').tofile(cache/(basename+'.v'))
            indices.astype('<u4').tofile(cache/(basename+'.i'))
            files.append(basename)
        trunk=float(self.foot*xscale)
        print(self.name,'near',self.near.tris,'=',sum(self.near.tris),
              'mid',self.mid.tris,'=',sum(self.mid.tris),
              'scale',np.round(scale[:2],2),'trunk',round(trunk,3),flush=True)
        return dict(id=self.species,variant=self.variant,files=files,height=self.height,
                    radius=self.radius,trunk=trunk)


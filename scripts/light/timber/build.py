"""Contact histories of the oil-wax finish, in metres.

R8 values are a signed departure from the surrounding board. Positive
values indicate burnishing or refreshed oil. Abraded, dry regions have
lower values. All paths and pressures are authored for this apartment.
"""
from pathlib import Path
import argparse
import cv2
import numpy as np
from PIL import Image


def smooth(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)


class Stock:
    def __init__(self,w,h,X,Z,seed):
        self.w,self.h=w,h
        self.dx,self.dz=X/w,Z/h
        self.x=(np.arange(w,dtype='f')+.5-w*.5)[None,:]*self.dx
        self.z=(np.arange(h,dtype='f')+.5-h*.5)[:,None]*self.dz
        self.rng=np.random.default_rng(seed)
        self.v=np.zeros((h,w),dtype='f')

    def grain(self,dx,dz):
        # Small changes in penetration along a worked, porous surface.
        w=max(2,round(self.dx*self.w/dx))
        h=max(2,round(self.dz*self.h/dz))
        return cv2.resize(self.rng.standard_normal((h,w)).astype('f'),
                          (self.w,self.h),interpolation=cv2.INTER_CUBIC)

    def mark(self,x,z,across,along,strength,angle=0):
        # Elliptical pressure distribution. Angle measured from the z axis.
        c,s=np.cos(angle),np.sin(angle)
        wx,wz=2.3*(abs(across*c)+abs(along*s)),2.3*(abs(across*s)+abs(along*c))
        i=np.searchsorted(self.x[0],[x-wx,x+wx])
        j=np.searchsorted(self.z[:,0],[z-wz,z+wz])
        u=self.x[:,i[0]:i[1]]-x;v=self.z[j[0]:j[1]]-z
        d=((c*u-s*v)/across)**2+((s*u+c*v)/along)**2
        self.v[j[0]:j[1],i[0]:i[1]]+=strength*np.exp(-d)

    def trace(self,cx,cz,radius,width,strength):
        x=self.x-cx;z=self.z-cz
        theta=np.arctan2(z,x)
        gap=np.hypot(x,z)-radius
        self.v+=strength*np.exp(-(gap/width)**2)*smooth(.41+.58*np.sin(theta*2-.9)+.17*np.cos(theta*13))


def boards():
    p=Stock(1536,1536,8.54,8.54,34512)
    # Repeated routes. A soft slipper rocks from heel to ball, with
    # stride, foot angle and lateral separation varying between trips.
    paths=[
      (260,[(.23,4.32),(.06,3.42),(-.09,2.18),(-.27,.32),(-.29,-1.15),(-.25,-3.84)]),
      (194,[(-1.61,1.54),(-1.19,1.03),(-.69,.4),(-.68,-1.04),(-.25,-3.87)]),
      (95,[(-1.52,1.32),(-.32,.99),(.66,1.25),(2.33,1.41),(3.04,2.17)]),
      (114,[(.2,4.28),(.21,3.55),(.81,2.86),(1.77,2.52),(2.91,2.18)]),
      (78,[(3.12,2.21),(2.61,1.18),(1.73,.42),(.22,.09),(-.94,-.19),(-2.14,-1.23)]),
      (47,[(-1.46,1.41),(-1.56,.31),(-1.77,-.82),(-2.01,-1.88),(-2.24,-2.34)]),
      (77,[(-.05,.69),(.16,-.22),(.51,-.41),(1.04,-.56),(1.86,-.94),(1.98,-1.86)])]
    footfalls=0
    for trips,raw in paths:
        route=np.asarray(raw)
        distance=np.r_[0.,np.cumsum(np.linalg.norm(np.diff(route,axis=0),axis=1))]
        for j in range(trips):
            s=p.rng.uniform(0.,.6)
            lateral=p.rng.normal(0,.153)
            side=p.rng.choice([-1.,1.])
            while s<distance[-1]:
                i=np.searchsorted(distance,s)
                v=route[i]-route[i-1]
                at=route[i-1]+v*(s-distance[i-1])/(distance[i]-distance[i-1])
                v/=np.linalg.norm(v)
                n=np.array([v[1],-v[0]])
                centre=at+n*(lateral+.087*side+p.rng.normal(0,.042))
                angle=np.arctan2(v[0],v[1])+side*.082+p.rng.normal(0,.09)
                pressure=p.rng.uniform(.62,1.31)
                p.mark(*centre,.045,.097,pressure*.55,angle)
                p.mark(*(centre-.081*v),.038,.04,pressure*.84,angle)
                p.mark(*(centre+.065*v),.051,.057,pressure,angle)
                footfalls+=1
                side=-side
                s+=p.rng.uniform(.442,.721)
    # The threshold and turns are cleaned and dried frequently. The
    # gate and hearth see small changes in sheen after each re-oiling.
    foot=cv2.GaussianBlur(p.v,(0,0),3.8)
    print('Footfalls',footfalls,'99th percentile pressure',float(np.quantile(foot,.99)))
    foot=1.-np.exp(-foot/13.)
    x,z=p.x,p.z
    protected=np.zeros_like(p.v)
    for X,Z,w,d,yaw in [(1.73,-1.423,2.76,2.678,-.019),(-1.38,1.239,1.126,1.562,.007)]:
        dx=x-X;dz=z-Z;c=np.cos(yaw);s=np.sin(yaw)
        gap=np.maximum(abs(c*dx-s*dz)-w*.5,abs(s*dx+c*dz)-d*.5)
        protected=np.maximum(protected,1.-smooth((gap+.03)/.15))
    p.v[:]=0
    for i in range(243):
        a=p.rng.uniform(-.55,.4)
        p.mark(p.rng.normal(-.22,.49),p.rng.uniform(-3.85,.24),
               p.rng.uniform(.007,.045),p.rng.uniform(.034,.175),
               p.rng.normal(-.019,.101),a)
    sweep=.49+.26*p.grain(.186,.45)+.112*p.grain(.057,.084)
    patina=foot*sweep+(.09+.12*foot)*p.grain(.243,.334)+p.v
    p.v[:]=0
    p.mark(-.21,-3.42,.97,.46,-.67)
    p.mark(.235,3.78,.854,.38,-.47)
    # Lifted pots leave incomplete, slightly dry arcs where a saucer
    # caught moisture. Their centres follow the fixed botanical survey.
    for x0,z0,r in [(-3.467,-2.544,.11),(-2.824,-2.775,.166),(3.213,-2.905,.164)]:
        p.trace(x0,z0,r+.018,.011,-.36)
        p.mark(x0,z0,.236,.292,-.18,.32)
    patina=(patina+p.v)*(1.-protected)
    return patina+.036*p.grain(.01,.084)


def table():
    # The panel is packed with grain running vertically in the atlas.
    # Artwork axes here remain local table +X and +Z.
    p=Stock(896,512,1.216,.696,79079)
    x,z=p.x,p.z
    radius=np.hypot(x/.575,z/.32)
    normal=np.arctan2(z/.32,x/.575)
    # Repeated contact at the side nearest the loose chair. A shallow
    # oil film over the rounded lip is harder to maintain underneath.
    lip=np.exp(-((radius-.988)/.066)**2)
    p.v+=lip*(.3+.32*np.cos(normal+.66)+.065*np.sin(4*normal))
    for cx,cz,wx,wz,v,angle in [(.29,-.25,.116,.043,.53,-.4),(-.12,.301,.19,.039,.39,.18),
            (.391,-.148,.092,.046,.37,-.56),(.41,.223,.079,.026,.29,.42),
            (.045,-.118,.094,.115,.29,-.38),(-.204,.173,.136,.093,-.2,.57)]:
        p.mark(cx,cz,wx,wz,v,angle)
    # A saucer set down just beyond its usual location, then wiped.
    for x0,z0,r,f in [(.053,-.14,.05,-.41),(-.042,-.039,.062,-.19),(-.258,.021,.096,.21)]:
        p.trace(x0,z0,r,.0027,f)
    for i in range(32):
        p.mark(p.rng.uniform(-.21,.24),p.rng.uniform(-.21,.21),
               p.rng.uniform(.0006,.0017),p.rng.uniform(.003,.044),
               p.rng.normal(-.154,.084),p.rng.uniform(.57,1.86))
    # Oil re-coating follows the grain. The end nearest the chair
    # is usually wiped down sooner, leaving more visible penetration.
    reseal=p.grain(.087,.023)*.143+p.grain(.052,.006)*.052
    p.v+=reseal*(.76+smooth((x-.012)/.425))
    return p.v.T


def chair():
    p=Stock(512,608,.808,.876,173716)
    for s in [-1,1]:
        # Weight transfers onto the front of the arm with the thumb curled
        # over the inside edge. Tone on the real rest is already in the mesh.
        p.mark(.31*s,.211,.058,.096,.52,.104*s)
        p.mark(.321*s,.32,.038,.043,.28,-.155*s)
        p.mark(.307*s,.044,.036,.113,.37,-.092*s)
        for i in range(4):
            p.mark((.282+.012*i)*s,.277+.009*np.cos(i),.008,.047,.16,.14*s)
    # Pressure is uneven across earlywood and latewood in the same rest.
    p.v+=(.24+np.abs(p.v))*p.grain(.006,.036)*.24
    return p.v+.05*p.grain(.024,.048)+.023*p.grain(.002,.031)


def generate(output):
    output.mkdir(exist_ok=True,parents=True)
    f=np.zeros((1536,2048),np.float32)
    f[:,:1536]=boards()
    f[:896,1536:]=table()
    f[928:,1536:]=chair()
    for region in (f[:,:1536],f[:896,1536:],f[928:,1536:]):
        print('Film p01/mean/p99',np.round([np.quantile(region,.01),region.mean(),np.quantile(region,.99)],4))
    code=np.clip(np.rint(f*127+128),0,255).astype('uint8')
    for name,src in [('oil',code),('oil-small',cv2.resize(code,(1024,768),interpolation=cv2.INTER_AREA))]:
        path=output/(name+'.webp')
        Image.fromarray(src).save(path,quality=85,method=6)
        recovered=np.asarray(Image.open(path).convert('L')).astype('f')
        rms=np.sqrt(np.mean((recovered-src)**2))
        assert rms<2.5 and np.isfinite(recovered).all()
        print(path,path.stat().st_size,'bytes, RMS levels',round(float(rms),3))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('output',type=Path,nargs='?',default=Path('public/home'))
    cv2.setNumThreads(1)
    generate(parser.parse_args().output)

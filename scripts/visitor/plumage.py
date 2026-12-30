"""Make the visitor's feather, keratin and tarsal scale atlas. No photo pixels."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates

TARGET=Path(__file__).resolve().parents[2]/'public/visitor'
TARGET.mkdir(parents=True,exist_ok=True)
W,H=1536,1280
PAD=5
rng=np.random.default_rng(819044)
pi=np.pi
S=np.sin
C=np.cos
A=np.abs
color=np.zeros((H,W,4),dtype='uint8')
normal=np.zeros((H,W,3),dtype='uint8')


def noise(shape,blur=0):
    n=rng.normal(size=shape)
    if np.any(blur):
        n=gaussian_filter(n,blur,mode='wrap')
    return n/n.std()


def grid(w,h):
    y,x=np.mgrid[:h-PAD*2,:w-PAD*2]
    return x/x.shape[1],1-y/y.shape[0]


def clip(x):
    return np.clip(x,0,1)


def smooth(a,b,x):
    t=clip((x-a)/(b-a))
    return t*t*(3-2*t)


def paint(shape,c):
    return np.broadcast_to(np.array(c),(*shape,3)).astype('float64').copy()


def glaze(base,c,weight):
    return base+(np.array(c)-base)*clip(weight)[...,None]


def ellipse(x,y,cx,cy,a,b,e=.1):
    return smooth(1+e,1-e,((x-cx)/a)**2+((y-cy)/b)**2)


def wash(a,amount):
    return a+amount[...,None]


def cells(x0,y0,c,height,opacity=None):
    dx=np.gradient(height,axis=1)
    dy=np.gradient(height,axis=0)
    inv=1/np.sqrt(dx*dx+dy*dy+1)
    n=127.5+127.5*np.stack([-dx*inv,dy*inv,inv],-1)
    a=np.ones_like(height) if opacity is None else opacity
    rgba=np.concatenate([c,255*a[...,None]],-1)
    for atlas,data in [(color,rgba),(normal,n)]:
        padded=np.pad(np.clip(np.rint(data),0,255).astype('uint8'),((PAD,PAD),(PAD,PAD),(0,0)),mode='edge')
        atlas[y0:y0+padded.shape[0],x0:x0+padded.shape[1]]=padded


def field(x,y,w,h,sx,sy):
    # Pull an anisotropic tuft field along the changing direction of growth.
    a=noise((h,w),(sy,sx))
    return map_coordinates(a,(y%h,x%w),order=1,mode='wrap')


def tips(path,course,run,width):
    # Each row laps the next. Bend the two sides of each feather away
    # from its centreline and feather out the small shadow under its end.
    # A separate seed keeps the markings independent of the construction.
    grid=np.random.default_rng(619).random((97,89,5))
    x=path/run
    row=np.floor(x).astype('int32')
    u=x-row
    y=course/width+.53*row+.18*S(row*2.6)
    column=np.floor(y).astype('int32')
    phase,length,slope,shade,spacing=grid[row%97,column%89].transpose(2,0,1)
    v=y-column-.5+.23*(phase-.5)+.26*(u-.5)*(slope-.5)
    q=u-.62+.59*v*v+.37*(length-.5)
    edge=np.exp(-(v/.43)**4)*smooth(.025,.31,u)*smooth(.996,.741,u)
    lip=.71*np.exp(-((q+.066)/.069)**2)-np.exp(-((q-.046)/.096)**2)
    rachis=.45*np.exp(-(v/.05)**2)*smooth(.13,-.18,q)
    barb=S((9+spacing*5)*(q-.33*A(v))*2*pi)
    return edge*(lip+rachis+.59*(shade-.5)+.205*barb)


def head():
    u,v=grid(960,480)
    h,w=u.shape
    # The beak sits at phi=0. The feathers move outward over the cheek and
    # turn down behind the ear. The dark ear coverts rise slightly at the front.
    angle=A((u-.5)*2*pi)
    y=v*35.5-19
    sh=u.shape
    path=angle*147+noise(sh,4)*1.3
    course=14*y+22*angle**1.45+3.7*S(angle*3.4+y*.31)+noise(sh,9)*1.24
    drift=field(path,course,w,h,4.9,.42)
    layer=field(path,course,w,h,7.31,3.7)
    fibre=field(path,course,w,h,2.71,.19)
    edge=.36*drift+.39*layer+.175*noise(sh)
    t=y+edge
    a=angle+.043*edge+.023*noise(sh,3)
    base=paint(sh,(191,185,166))
    base=glaze(base,[221,216,202],smooth(-9,1,t))
    collar=smooth(-12,-6.1,t)*smooth(-3,-6,t)
    base=wash(base,19*collar)
    crown=8.55-1.77*a-6.89*smooth(1.26,2.52,a)
    # A pale arc of auriculars meets the cap immediately behind the eye.
    crown+=1.79*ellipse(a,t,1.625,4.2,.462,5.54,.93)
    top=paint(sh,(91,52,37))
    top=glaze(top,(121,71,45),.76*smooth(6,15,t)+.13*layer)
    top=wash(top,3.7*noise(sh,12)+2.6*layer)
    base=glaze(base,top,smooth(-.73,.58,t-crown))
    # Black lores, eye surround, ear patch and throat bib.
    eye=ellipse(a,t,1.278,5.97,.222,2.83,.26)
    stripe=smooth(1.31,1.04,a)*smooth(2.94,5.31,t)*smooth(8.72,6.86,t)
    brow=ellipse(a,t,1.28,6.23,.287,3.58,.57)
    base=glaze(base,[166,134,103],.48*brow)
    ear=ellipse(a,t-3.5*(a-1.73),1.75,-1.87,.323,3.43,.41)
    throat=smooth(.05,.145,.455+.061*S(t*.74)+.046*layer-a-.143*smooth(-7,-13,t))
    throat*=smooth(-19,-16,t)*smooth(8,6,t)
    mask=np.maximum.reduce([eye,stripe,ear,throat])
    ink=paint(sh,(20,18,18))
    ink=wash(ink,4.8*noise(sh,4)+3*smooth(0,4,t))
    base=glaze(base,ink,mask)
    lap=tips(path,course,35,21)
    detail=13.9*drift+7.2*layer+11.35*fibre+4.7*noise(sh)+17.4*lap
    base=wash(base,detail*(1-.31*mask))
    height=.174*drift+.113*fibre+.105*layer+.33*lap
    return base,height


def torso():
    u,v=grid(960,800)
    h,w=u.shape
    a=A(u-.5)*2*pi
    z=46-84*v
    sh=u.shape
    # A shallow dark line divides the two ventral feather tracts.
    path=z*8.9+noise(sh,17)*1.9
    course=a*149+11.1*S(.081*z+2.56*a)-.48*z+1.9*noise(sh,14)
    f=field(path,course,w,h,7.4,.48)
    long=field(path,course,w,h,10,3.6)
    fine=field(path,course,w,h,2.4,.25)
    A1=a+.015*f+.024*long+.011*noise(sh,5.2)
    belly=paint(sh,(174,166,147))
    belly=glaze(belly,[192,191,183],smooth(.8,2.46,a))
    belly=glaze(belly,[141,113,81],smooth(2.32,1.43,a)*smooth(-32,-14,z))
    belly=glaze(belly,[144,116,88],smooth(9,44,z)*.53)
    belly=wash(belly,-39*np.exp(-((pi-a-.016*S(.24*z))/.066)**2)*smooth(-25,-10,z))
    nape=smooth(-13,-29,z)*smooth(1.52,.84,a)
    dorsal=paint(sh,(125,79,44))
    dorsal=glaze(dorsal,[191,141,85],.51+.23*long)
    stripe=course/9.51+S(path*.018+course*.041)*1.03+.049*f
    bars=smooth(-.25,.34,C(stripe)+.33*long+.077*f+.476*noise(sh,(33,9)))
    bars*=smooth(1.48,.69,A1)*(1-.48*smooth(21,37,z))
    dorsal=glaze(dorsal,[51,37,27],bars)
    dorsal=glaze(dorsal,[216,206,184],nape)
    base=glaze(belly,dorsal,smooth(1.47,.93,A1))
    base=glaze(base,[36,29,29],smooth(-26,-36,z)*smooth(2.71,3.06,A1))
    lap=tips(path,course,46,28)
    d=13.81*f+8.94*long+9.42*fine+4.43*noise(sh)+5.7*noise(sh,18)+24*lap
    base=wash(base,d)
    return base,.165*f+.145*long+.113*fine+.41*lap


def vane(index,secondary=False):
    # The central rachis, proximal vane and frayed margins have separate
    # relief. Each pen uses a different seed and curvature field.
    h=192 if secondary else 640
    u,v=grid(96,h)
    sh=u.shape
    q=(u-.48)*2+.041*S(v*7.6+index*2)
    w=A(q)
    scale=.67 if secondary else 1.0
    run=v*h-w*(36-13*v)*scale+1.77*noise(sh,13)
    barb=field(run,w*39,96,h,.37,6)
    bunched=field(run,w*39,96,h,2.73,9)
    strand=.8*barb+.42*bunched
    if secondary:
        base=paint(sh,[(108,68,44),(111,68,38),(132,82,47)][index%3])
        shaftColor=[203,157,102]
        tip=.866+.036*S(index*11.31)
        edge=.83+.084*S(index*2.04)
        central=clip(1.16-.24*v+.1*bunched)
        base=glaze(base,[52,37,29],central*smooth(edge+.12,edge-.13,w+.13*v+.031*strand))
        if index<6:
            trim=smooth(edge-.15,edge+.07,w-.04*strand)
            base=glaze(base,[157,121,81],trim*.79)
            pale=smooth(tip-.043,tip+.035,v+.056*w*w+.014*strand)
            base=glaze(base,[225,211,183],pale)
        elif index<9:
            base=glaze(base,[117,65,34],smooth(.1,.91,v)*.92)
        else:
            base=glaze(base,[123,82,51],smooth(.38,.81,w-.04*strand))
    else:
        middle=[(73,55,43),(60,46,39),(86,58,43),(90,60,43),(89,70,54),(62,46,33)][index]
        edgeColor=[(132,102,73),(151,121,88),(168,128,77),(173,138,89),(145,121,85),(147,110,71)][index]
        shaftColor=[181,146,111]
        base=paint(sh,middle)
        # Exposed margins are broader than the fine ribs they frame.
        trim=smooth(.719,.965,w+.03*strand+.073*S(v*6+index))
        base=glaze(base,edgeColor,trim)
        base=glaze(base,[221,196,155],smooth(.817,.975,w+.03*strand)*.57)
        base=glaze(base,[177,126,79],smooth(.951,.998,v+.012*strand)*.41)
    shaft=np.exp(-(q/(.016+.027*(1-v)))**2)
    groove=np.exp(-((w-.058)/.033)**2)
    base=glaze(base,shaftColor,shaft*.34)
    base=wash(base,10.43*strand+4.37*noise(sh)+5.1*noise(sh,9)-8.7*groove)
    height=.077*strand+.33*shaft+.081*bunched-.18*groove
    alpha=smooth(1.04,.925,w+.026*barb+.031*bunched)
    alpha*=smooth(1,.97,v+.008*barb)
    cuts=field(run,w,96,h,.27,9)
    alpha*=1-smooth(2.12,2.77,cuts)*smooth(.76,.99,w)
    cells(960+(index%6)*96,640+(index//6)*192 if secondary else 0,base,height,alpha)


def keratin():
    u,v=grid(288,256)
    sh=u.shape
    n=noise(sh,(14,1.3))
    band=S(2*pi*v*14.2+u*1.47+.52*noise(sh,6.4))
    plate=np.exp(-((band+1)*6)**2)
    base=wash(paint(sh,[157,112,88]),8*n+5.6*noise(sh)+4.4*noise(sh,7)-21*plate)
    cells(960,1024,base,-.34*plate+.061*n+.036*noise(sh))
    n=noise(sh,(7,.95))
    base=wash(paint(sh,[61,56,53]),5.3*n+2.4*noise(sh)+5.2*noise(sh,7))
    cells(1248,1024,base,.031*n+.021*noise(sh))


def main():
    face,crest=head()
    body,flock=torso()
    # Match the chest edge of the neck to the trunk across the curved UV cut.
    u,v=grid(960,480)
    phi=(u-.5)*2*pi
    a=pi-A(phi)
    y=v*35.5-19
    theta=np.where(phi>=0,pi,-pi)-phi
    r=18-8*C(theta)+clip((y+19)/14.66)*(14-6*C(theta))
    x=(theta/(2*pi)+.5)*(body.shape[1]-1)
    z=(1-(r+46)/84)*(body.shape[0]-1)
    def throat(m):
        return map_coordinates(m,(z,x),order=1,mode='nearest')
    source=np.stack([throat(body[...,i]) for i in range(3)],-1)
    f=smooth(-18.82,-10.91+2.71*C(theta),y+.24*crest)
    f=np.maximum(f,smooth(-19,-15,y)*smooth(2.55,3.1,a))
    face=glaze(source,face,f)
    crest=throat(flock)*(1-f)+crest*f
    cells(0,0,face,crest)
    cells(0,480,body,flock)
    for i in range(6):
        vane(i)
    for i in range(12):
        vane(i,True)
    keratin()
    Image.fromarray(color).save(TARGET/'plumage.webp',quality=92,method=6)
    Image.fromarray(normal).save(TARGET/'relief.webp',quality=82,method=6)


if __name__=='__main__':
    main()

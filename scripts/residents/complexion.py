"""Dermal variation in the fixed portrait UV chart of the fitted head.

Colour is inherited from the CC0 skin, then adjusted in local regions.
The relief is derived from the same lines and pores as the albedo.
"""
import numpy as np
import cv2
from anatomy import unit

def ease(a,b,t):
    h=np.clip((t-a)/(b-a),0,1)
    return h*h*(3.-2.*h)

def bump(height):
    y,x=np.gradient(height)
    return unit(np.stack((-x,y,np.ones_like(y)),axis=-1))

# Width, arch, centre, coverage and sRGB hair tint. Individual tapered
# strokes run along anatomical growth direction in the portrait chart.
BROWS={
  'Nilo': (7.7,4.0,828.2, .86,(33,27,25)),
  'Sena': (5.85,3.0,827.2, .79,(30,24,23)),
  'Arin': (7.1,3.8,828.1, .78,(64,55,47)),
  'Tali': (5.8,3.6,827.4, .76,(84,54,40)),
  'Mal':  (7.5,3.1,828.5, .82,(32,26,23)),
  'Leena':(6.0,4.4,827.7, .71,(52,42,37)),
  'Ezra': (8.3,3.7,828.9, .87,(63,43,34)),
  'Yara': (6.9,4.9,827.4, .83,(41,29,26))
}

def eyebrows(size,origin,span,spec):
    rng=np.random.default_rng(1771+sum(map(ord,spec['name'])))
    thickness,arch,level,opacity,pigment=BROWS[spec['name']]
    H,W=size
    n=3
    mask=np.zeros((H*n,W*n),np.uint8)
    t=np.linspace(0.,1.,6)
    for sign in (1.,-1.):
        inner=rng.uniform(13,16)
        length=rng.uniform(41.,47.)
        shift=rng.uniform(-.76,.76)
        peak=rng.uniform(.52,.64)
        # The lower stems meet the descending hairs of the upper row,
        # leaving an irregular band of darker roots. The tips fan toward
        # the temple and grow progressively shorter and less dense.
        count=int(27.*thickness)
        for k in range(count):
            a=rng.beta(1.02,1.38)
            x0=inner+length*a+rng.normal(0.,.79)
            reach=rng.uniform(3.,7.5)*ease(-.17,.36,a)
            x=x0+reach*t+rng.uniform(-.54,.55)*np.sin(t*3.14)
            theta=(x-inner)/length
            ridge=level+shift+arch*(np.abs((theta-peak)/peak)**1.77-.56)
            ridge+=2.54*ease(.64,1.13,theta)
            depth=thickness*(.65+.35*ease(.0,.31,a))*(1.-.62*ease(.51,1.03,a))
            root=rng.uniform(-.43,.59)+rng.normal(0,.118)
            curl=rng.uniform(.0,.23)*np.sin(t*np.pi)
            flow=(.312+.217*rng.random())*(1.-ease(.03,.48,a))+.38*root
            y=ridge+depth*(root-flow*t-curl)+rng.normal(0,.53)+t*rng.normal(0,.80)
            coords=np.column_stack((y,x*sign+516.8))/1000
            line=np.int32(np.rint((coords-origin)/span*np.array([W,H])*n*8.))
            color=int(rng.uniform(157,255))
            cv2.polylines(mask,[line[:4]],False,color,2,cv2.LINE_AA,3)
            cv2.polylines(mask,[line[3:]],False,color,1,cv2.LINE_AA,3)
    hair=cv2.resize(mask,(W,H),interpolation=cv2.INTER_AREA).astype('f')/255.
    base=cv2.GaussianBlur(hair,(11,11),1.94)
    weight=opacity*np.clip(.83*hair+.235*base,0.,1.)
    return weight,np.array(pigment)

def knuckles(image,spec):
    # Creases already aligned with metacarpals, nail beds and digital
    # joints in the input chart. Retain the small-area contrast and use
    # it to perturb the surface over each joint.
    img=image.astype(np.float32)
    grey=img[:,:,:3].mean(2)
    slope=grey-cv2.GaussianBlur(grey,(17,17),2.84)
    wrinkle=grey-cv2.GaussianBlur(grey,(5,5),.91)
    high=np.clip(.0057*slope+.0035*wrinkle,-.199,.173)
    img[:,:,:3]*=1.+high[:,:,None]
    return img,bump(.015*slope+.009*wrinkle).astype('f')

# The lip outline follows the chart's vermilion border. The central
# indentation turns into two shallow peaks and then narrows at the corners.
def lips_shape(x,y):
    a=np.abs(x)
    q=a/21.9
    upper=896.4+10.4*q**2-1.37*np.exp(-((a-5.8)/3.15)**2)
    lower=921.6-11.8*q**1.66
    return ease(upper-1.,upper+.8,y)*ease(lower+1.3,lower-1.12,y)*ease(23.,18.6,a)

def face_response(f):
    # Rigid head vertices have three unused joint indices. Two give the
    # target normal for the strongest local expression. The last one
    # stores roughness and the root of local positive curvature in m^-1.
    # Estimate normal change against a welded copy to avoid a chart seam.
    from anatomy import normals
    p,ids=np.unique(np.round(f.p,7),axis=0,return_inverse=True)
    ids=ids.reshape(-1)
    ix=ids[f.ix]
    base=normals(p,ix)
    delta=np.zeros_like(p)
    active=(f.mode<=2)&(np.linalg.norm(f.blink,axis=1)>.00008)
    delta[ids[active]]=np.round(f.blink[active]*5800.)/5800.
    target=unit(f.n+(normals(p+delta,ix)-base)[ids])
    # Average signed normal curvature over incident edges. Squared
    # length weights keep tiny lid triangles from dominating the estimate.
    edges=ix[:,[0,1,1,2,2,0]].reshape(-1,2)
    a,b=edges.T
    vector=p[a]-p[b]
    length=np.sum(vector*vector,axis=1)
    slope=np.sum(vector*(base[a]-base[b]),axis=1)
    num=np.bincount(a,slope,minlength=len(p))
    den=np.bincount(a,length,minlength=len(p))
    curvature=np.clip(num[ids]/np.maximum(den[ids],1.e-8),.0,200.)
    y,x=(f.uv-[0.,.5168]).T*1000.
    def spot(x0,y0,w,h):
        return np.exp(-((abs(x)-x0)/w)**2-((y-y0)/h)**2)
    vermilion=lips_shape(x,y)
    nose=spot(0.,875.,12.,13.)+.52*spot(0.,854.,7.,21.)
    roughness=.544-.079*spot(0.,805.,46.,24.)-.143*nose-.06*spot(34.,861.,22.,16.)
    roughness-=.084*spot(31.,844.,16.,8.)+.108*vermilion+.063*vermilion*ease(908,919,y)
    roughness+=.031*f.owner.get('beard_shadow',0.)*spot(0.,930.,54.,31.)
    q=np.clip(np.round((roughness-.309)/.018),1,15)
    k=np.round(np.sqrt(curvature/200.)*15.)
    # A zero target is an explicit sentinel. Static areas only need the
    # finish byte, leaving the other channels easy to compress.
    target[~active]=0.
    target[np.linalg.norm(target-f.n,axis=1)<.018]=0.
    return np.column_stack([target,16.*k+q])

def portrait(image,origin,span,spec):
    size=image.shape[:2]
    H,W=size
    # UV increases from forehead toward chin along the first coordinate.
    y=((np.arange(W)+.5)/W*span[0]+origin[0])[None,:]*1000
    x=((np.arange(H)+.5)/H*span[1]+origin[1]-.5168)[:,None]*1000
    a=abs(x)
    r=np.random.default_rng(18119+sum(map(ord,spec['name'])))
    def field(n):
        values=r.normal(size=(max(3,H//n),max(3,W//n))).astype('f')
        return cv2.resize(values,(W,H),interpolation=cv2.INTER_CUBIC)
    def gaussian(k):return np.exp(-np.square(k))
    def spot(x0,y0,w,h):return gaussian((a-x0)/w)*gaussian((y-y0)/h)
    noise=field(1)
    pigment=field(15)
    fleck=field(3)
    age=ease(24,73,spec['years'])
    sun=spot(35,863,28,11)+spot(0,857,14,27)
    cheek=spot(42,872,25,20)
    skin=spot(0,860,75,81)
    eyes=spot(31,845,17,10)
    lips=lips_shape(x,y+.31*fleck)
    blush=.032*sun+.047*cheek+.052*spot(0,877,12,13)+.136*lips
    tint=(.018*pigment+.01*field(6))*.7+blush
    img=image.astype(np.float32)
    img[:,:,0]*=(1.+tint*.28)
    img[:,:,1]*=(1.-tint*1.35)
    img[:,:,2]*=(1.-tint*.92)
    micro=field(2)
    hue=field(26)
    pores=.018*noise+.019*micro+.012*fleck+.006*hue+.006*field(5)
    # Small irregular pigment concentrations on the upper cheeks.
    marks=np.zeros(size,np.float32)
    density=spec.get('freckles',.34)
    for i in range(int(230*density+14)):
        px,py=(r.choice([-1,1])*r.uniform(13,67),r.normal(873,12))
        if i<9:py=r.uniform(792,933)
        q=(int((py/1000-origin[0])/span[0]*W),int(((px/1000+.5168)-origin[1])/span[1]*H))
        cv2.circle(marks,q,1 if i>6 else 2,float(r.uniform(.035,.18) if i>6 else r.uniform(.14,.41)),-1)
    marks=cv2.GaussianBlur(marks,(5,5),.71)
    # Nasolabial folds, the lower lid margin, brow and expression lines.
    c=abs(x+.95*np.sin(y*.093))
    d=y-883.5
    smile=(c-12.-4.72*np.sqrt(np.maximum(.1,d*.68))-.25*fleck)
    fold=gaussian(smile/1.42)*gaussian((d-16.)/14.)*ease(0,4,d)
    under=y-(856.7-.012*(a-32.4)**2+.34*pigment)
    lid=gaussian(under/.95)*gaussian((a-32)/17)
    brow=spot(31,831,20,5.5)
    browline=gaussian((y-830.-.013*(a-35.)**2+.34*fleck)/3.25)
    brow+=browline*gaussian((a-31.)/17.)
    aging=0
    for i in range(3):
        wrinkle=y-(804+6.9*i+1.5*np.cos(x*.081)+.64*pigment)
        aging+=gaussian(wrinkle/.74)*gaussian(x/35.)
        crinkle=y-(846+(a-42)*(.07+.26*i)+.34*pigment)
        aging+=gaussian(crinkle/.71)*gaussian((a-51)/7.)
    lines=(.42+.78*age)*fold+(.44+.51*age)*lid+(.085+.87*age)*aging
    # Short beard shadow below the cheek line and above the upper lip.
    jaw=ease(922.-.81*a,946.-.87*a,y+3.60*pigment+1.75*fleck)
    beard=jaw*ease(94,63,a)*ease(968,943,y)
    beard+=spot(9,897,10,5)*.82
    beard+=spot(0,927,9,5)*.63
    beard=spec.get('beard_shadow',0.)*np.clip(beard*(1.-lips),0.,1.)
    bristles=beard*ease(-.27,1.75,noise+.4*fleck)
    shadow=1.-beard*.19-bristles*.36
    # Radial furrows stretch toward the border. The upper lip slopes
    # inward and carries a slightly deeper, cooler colour.
    pleats=np.sin(3.86*x*(1.0+.009*(y-909.))+.53*pigment+.33*fleck)
    crease=lips*np.maximum(0.,pleats)**4
    shadow*=1.-.119*crease-.081*lips*ease(912.,899.,y)
    img[:,:,0]*=1.-.025*lips
    img[:,:,1]*=1.-.035*lips
    img[:,:,2]*=1.+.049*lips
    bright=(1.-.17*lines-.08*eyes-.091*brow-.044*spot(32,854,23,12))*(1.+pores-marks)
    img[:,:,:3]*=(bright*shadow)[:,:,None]
    weight,pigment=eyebrows(size,origin,span,spec)
    img[:,:,:3]+=(pigment-img[:,:,:3])*weight[:,:,None]
    relief=(pores*3.1-.36*lines-.267*crease+.09*bristles+.321*weight)*(.42+.58*skin)
    return img,bump(relief).astype('f')


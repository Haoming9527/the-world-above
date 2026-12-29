"""Personal articles with hand-fitted supports. All lengths are in metres."""
import numpy as np
from PIL import Image
from scipy.interpolate import CubicSpline
from scipy.spatial.transform import Rotation
from scipy.spatial import cKDTree
from anatomy import unit,normals,rigid,Part,LOOKUP,BAG,COAT,SPECTACLES

METAL=12
TAU=2*np.pi
X,Y,Z=np.eye(3)
INK,LINEN,SADDLE,TRIM,BRASS,STEEL,FIRED,CHALK=range(8)
MATERIAL=('generated','hardware')

def swatches():
    rng=np.random.default_rng(81137)
    y,x=np.mgrid[0:256,0:256]
    grain=rng.normal(0.,3.,x.shape)+2.7*np.sin(y*.232)
    weave=5*np.cos(x*2.1)*np.sin(y*1.71)+2.4*np.sin(x*.75)
    colors=[[32,34,34],[102,105,89],[107,66,42],[61,49,38],
            [199,139,64],[129,132,131],[142,73,46],[199,190,173]]
    image=np.array(colors,dtype=float)[y//32]
    noise=grain+weave*(y<128)
    return Image.fromarray(np.uint8(np.clip(image+noise[:,:,None],0.,255.))).convert('RGBA')

def rectangle(pr,corner=.22):
    # Close the section at the bottom, in counter-clockwise winding.
    a=np.linspace(-np.pi,np.pi,pr+1)
    return np.stack([np.sign(f)*np.abs(f)**corner for f in [np.cos(a),np.sin(a)]],axis=1)

def grid(m,n,reverse=False):
    i,j=np.mgrid[:m-1,:n-1]
    a=(n*i+j).reshape(-1)
    faces=np.column_stack((a,a+n,a+1,a+n,a+n+1,a+1)).reshape(-1,3)
    return faces[:,::-1] if reverse else faces

class Article:
    def __init__(self,label,bone,style=BAG):
        self.label=label
        self.bone=bone
        self.style=style
        self.v=[]
        self.k=[]
        self.uv=[]
        self.w=[]
        self.size=0

    def surface(self,xyz,swatch,flip=False,weights=None):
        m,n=xyz.shape[:2]
        if weights is None:weights=rigid(m*n,self.bone)
        a,b=np.mgrid[0.:1.:complex(m),0.:1.:complex(n)]
        uv=np.stack((.04+.92*a,(swatch+.26+.48*b)/8.),axis=2)
        self.v.append(xyz.reshape(-1,3))
        self.uv.append(uv.reshape(-1,2))
        self.w.append(weights.reshape(m*n,-1))
        self.k.append(grid(m,n,flip)+self.size)
        self.size+=m*n

    def roundbox(self,point,radii,rotation,swatch,curve=0.,corners=.32):
        around=rectangle(24,corners)
        h=np.linspace(-np.pi/2,np.pi/2,11)
        scale=np.cos(h)**corners
        scale[[0,-1]]=0.
        p=np.zeros((len(h),len(around),3))
        p[:,:,:2]=radii[:2]*around[None,:,:]*scale[:,None,None]
        p[:,:,2]=(np.sign(h)*np.abs(np.sin(h))**corners)[:,None]*radii[2]
        p[:,:,2]-=curve*(p[:,:,0]/radii[0])**2
        self.surface(p@rotation.T+point,swatch,True)

    def dial(self,center,radius,layers,frame,swatch):
        angle=np.linspace(0,TAU,29)
        loops=[]
        for r,h in layers:
            circles=np.stack([r*radius*np.cos(angle),r*radius*np.sin(angle),h+angle*0],axis=1)
            loops.append(circles@frame.T+center)
        self.surface(np.array(loops),swatch,True)

    def create(self):
        p=np.concatenate(self.v)
        ix=np.concatenate(self.k)
        uv=np.concatenate(self.uv)
        weights=np.concatenate(self.w)
        tr=p[ix]
        valid=np.linalg.norm(np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]),axis=1)>1.e-11
        ix=ix[valid]
        shell,mapping=np.unique(np.round(p,7),axis=0,return_inverse=True)
        mapping=mapping.reshape(-1)
        n=normals(shell,mapping[ix])[mapping]
        return Part(self.label,p,n,uv,ix,weights,self.style,MATERIAL)

def hinges(points,labels):
    # The sidearm tapers towards the lens. Fit a vertical hinge barrel
    # between each forward end and the curved outer rim, on its own axis.
    frame=Article('Hinge','head',METAL)
    turn=Rotation.from_euler('x',-np.pi/2).as_matrix()
    for index,sign in [(2,-1),(4,1)]:
        arm=points[labels==index]
        tip=arm[arm[:,2]>arm[:,2].max()-.0012].mean(0)
        centre=tip-.00073*sign*X+.00033*Z
        frame.dial(centre,.00132,[(0.,-.0024),(.82,-.0024),(1.,-.00206),
                   (1.,.00206),(.82,.0024),(0.,.0024)],turn,STEEL)
        frame.dial(centre,.00069,[(1.,.00234),(.87,.00260),(0.,.00268)],turn,BRASS)
    return frame.create()

def watch(bones):
    # The forearm section just proximal to the wrist is elliptical. Its
    # local axes and watch case rotate together as the wearer pronates.
    wrist=bones['hand_l']
    along=unit(wrist-bones['lowerarm_l'])
    radial=unit(np.cross(along,Y))
    across=np.cross(along,radial)
    top=-.837*radial-.547*across
    axis=np.cross(top,along)
    frame=np.stack((along,axis,top),axis=1)
    pivot=wrist-.047*along+.001*across
    strap=Article('Watchband','lowerarm_l')
    bezel=Article('Watch','lowerarm_l',METAL)
    out=[]
    for w,h in rectangle(12):
        angle=np.linspace(0,TAU,31)
        band=(.030+h*.0016)*np.cos(angle[:,None])*radial+(.028+h*.0016)*np.sin(angle[:,None])*across
        out.append(pivot+w*.0104*along+band)
    strap.surface(np.array(out),TRIM)
    point=pivot+.028*top
    bezel.dial(point,.018,[(.0,-.002),(.89,-.002),(1.,0.),(1.,.005),(.95,.006),(.82,.006),(.80,.004)],frame,STEEL)
    strap.dial(point,.018,[(.83,.0044),(.0,.0044)],frame,INK)
    # A paused sweep, with unequal lengths for the two hands.
    for sweep,r in [(.49,.009),(-1.08,.012)]:
        basis=frame@Rotation.from_rotvec(Z*sweep).as_matrix()
        center=point+.0049*top+.45*r*basis[:,1]
        strap.roundbox(center,np.array([.00053,.55*r,.00031]),basis,CHALK,corners=.53)
    return [strap.create(),bezel.create()]

def sling(garment):
    # Belt centreline over left clavicle, across the back, through the
    # clearance beneath the right arm. Endpoints are embedded in the bag.
    path=np.array([
        [.023,1.183,.173, .23,0,1],
        [.034,1.249,.159, .25,.04,1],
        [.068,1.308,.143, .28,.3,1],
        [.094,1.356,.116, .29,.5,1],
        [.113,1.396,.079, .24,.75,.58],
        [.121,1.437,.036, .17,.9,.38],
        [.116,1.449,-.028, .23,1.,0],
        [.106,1.428,-.079, .28,.8,-.66],
        [.083,1.376,-.105, .24,.49,-.88],
        [.049,1.32,-.113, .15,0,-1],
        [.006,1.258,-.098, .02,0,-1],
        [-.056,1.184,-.085, -.25,0,-1],
        [-.118,1.141,-.064, -.62,0,-.84],
        [-.151,1.115,-.032, -.92,0,-.42],
        [-.162,1.094,.018, -1.,0,0],
        [-.158,1.096,.077, -.9,0,.49],
        [-.134,1.108,.147, -.84,0,.54]
    ])
    distance=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path[:,:3],axis=0),axis=1))]
    curve=CubicSpline(distance,path)
    d=np.linspace(0,distance[-1],101)
    support=curve(d)
    p,n=support[:,:3],unit(support[:,3:])
    tangent=unit(curve(d,1)[:,:3])
    side=unit(np.cross(tangent,n))
    n=np.cross(side,tangent)
    band=Article('Twilled strap','spine_03')
    section=rectangle(12,.32)
    w=side[:,None,:]*.0156*section[None,:,0:1]
    points=p[:,None,:]+w
    # Conform both edges, not just the centre, against the actual sewn
    # surface. Sample skinning on the same triangles as each strap anchor.
    carrier=garment.weights[:,:6].sum(1)
    faces=garment.ix[carrier[garment.ix].mean(1)>.37]
    surface=garment.p[faces]
    mesh=cKDTree(surface.mean(1))
    _,near=mesh.query(points.reshape(-1,3),k=24)
    xyz=surface[near]
    normals=np.repeat(n,len(section),axis=0)[:,None,:]
    a=xyz[:,:,0]
    ex=xyz[:,:,1]-a
    ey=xyz[:,:,2]-a
    delta=points.reshape(-1,3)[:,None,:]-a
    def dot(a,b):return np.sum(a*b,axis=-1)
    axis=np.cross(normals,ey)
    det=dot(ex,axis)
    denom=np.where(abs(det)>1.e-10,det,1.)
    u=dot(delta,axis)/denom
    axis2=np.cross(delta,ex)
    v=dot(normals,axis2)/denom
    depth=dot(ey,axis2)/denom
    valid=(np.minimum(u,v)>-.002)&(u+v<=1.002)&(abs(det)>1.e-10)&(abs(depth)<.028)
    idx=np.argmax(np.where(valid,depth,-99.),axis=1)
    r=np.arange(len(idx))
    blend=np.stack((1.-u-v,u,v),axis=-1)[r,idx]
    sample=garment.weights[faces[near[r,idx]]]
    weights=(sample*blend[:,:,None]).sum(1)
    weights=np.where(valid.any(1)[:,None],weights,rigid(len(weights),'spine_03'))
    # Clamp loose under-arm weights to the torso.
    weights[:,6:]=0
    weights=np.maximum(0.,weights)
    weights/=np.maximum(1.e-7,weights.sum(1,keepdims=True))
    outward=np.where(valid.any(1),depth[r,idx],-.005).reshape(len(d),-1)
    ratio=np.sin(np.pi*np.clip(d/.072,0,.5))*np.sin(np.pi*np.clip((d[-1]-d)/.072,0,.5))
    offset=.004+np.maximum(-.005,outward)
    points+=n[:,None,:]*(offset[:,:,None]*ratio[:,None,None]+.0023*section[None,:,1:2])
    band.surface(points,TRIM,weights=weights)
    bag=Article('Dispatcher bag','spine_03')
    trim=Article('Clasp','spine_03',METAL)
    orientation=Rotation.from_euler('YXZ',[-17.,-3.,11.],degrees=True).as_matrix()
    center=np.array([-.051,1.133,.178])
    front=orientation[:,2]
    bag.roundbox(center,np.array([.104,.061,.034]),orientation,FIRED,.017)
    bag.roundbox(center+orientation@[.0,.018,.035],np.array([.099,.035,.004]),orientation,SADDLE,.016)
    bag.roundbox(center+orientation@[.0,-.019,.041],np.array([.014,.022,.002]),orientation,TRIM)
    point=center+orientation@[.0,-.024,.043]
    trim.dial(point,.006,[(.91,.0),(1.,.0015),(.85,.003),(.0,.0035)],orientation,BRASS)
    return [band.create(),bag.create(),trim.create()]

def earrings(person,rise,pearl=False):
    name='toigo_pearl_earrings' if pearl else 'ews_hoop_earrings'
    c=person.lib.cloth('jewelry01','clothes/'+name)
    p,_=person.fit(c)
    # Mask joins in the closed earlobe at the original piercing point.
    p[:,1]+=rise
    if not pearl:
        for sign in [1,-1]:
            take=p[:,0]*sign>0
            arc=p[take]
            pivot=arc[np.argmax(arc[:,1])]
            p[take]=pivot+.30*(arc-pivot)
    ix=c.obj.faces
    slot=CHALK if pearl else BRASS
    uv=np.tile([.52,(slot+.46)/8.],(len(p),1))
    uv[:,0]+=(p[:,1]-np.mean(p[:,1]))*14.
    return Part('Pearls' if pearl else 'Hoops',p,normals(p,ix),uv,ix,
        rigid(len(p),'head'),METAL if not pearl else SPECTACLES,MATERIAL)

def articles(person,parts,rise):
    name=person.spec['name']
    if name=='Arin':return watch(person.joints)
    if name=='Tali':return sling(next(f for f in parts if f.style==COAT))
    if name in ['Sena','Yara']:return [earrings(person,rise,name=='Yara')]
    return []


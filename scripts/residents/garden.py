"""Mei's orchard clothes and folded edge sun hat, in bind coordinates."""
from PIL import Image
import cv2
import numpy as np
from anatomy import Part,unit,normals,rigid,SCARF
from accessories import grid,Article,TRIM,BRASS,STEEL,CHALK
from apron import Drape,cross_section
from scipy.interpolate import RectBivariateSpline
from scipy.ndimage import gaussian_filter
from anatomy import COAT

def reed():
    # Horizontally coiled braid. Reverse the lay on alternate courses
    # and darken the fold between them. A madder hatband interrupts it.
    rng=np.random.default_rng(1881)
    y,x=np.mgrid[0:256,0:296]
    sample=(x-.5)*288./296
    v=y+.22*np.sin(sample*.17)+.17*np.cos(sample*.56)
    row=np.floor(v/4.)
    height=v%4.
    sign=1.-2.*(row%2)
    thread=np.cos(1.04719755*sample+sign*(height-2.)*.973)
    hollow=np.exp(-((height-.66)/.62)**2)
    straw=np.array([173.,140.,91.])+np.zeros((*x.shape,3))
    reed=rng.normal(size=64)[row.astype(int)%64]
    streak=rng.normal(0.,4.03,x.shape)
    noise=rng.normal(0.,8.36,(64,48))
    dry=cv2.resize(noise,(296,256),interpolation=cv2.INTER_CUBIC)
    straw+=(streak+dry+7.*reed+13.2*thread-29.6*hollow)[:,:,None]
    cloth=np.array([89,47,33])+(.68*streak+.39*dry+5.*np.cos(x*2.)+4.*np.sin(y*1.84))[:,:,None]
    cloth[91:94]=[189,150,81]
    cloth[117:119]=[171,131,77]
    cloth[98:100]=[131,72,44]
    cloth[113:115]=[131,72,44]
    straw[85:128]=cloth[85:128]
    straw[220:226]=[165,103,51]
    straw[227:246]*=.81
    return Image.fromarray(np.uint8(np.clip(straw,0,255))).convert('RGBA')

def braid_relief(image):
    l=image[:,:,:3].mean(2).astype(np.float32)
    height=.023*(l-cv2.GaussianBlur(l,(9,9),1.87))
    dy,dx=np.gradient(height)
    return unit(np.stack([-dx,dy,np.ones_like(dx)],axis=-1))

def hat(head):
    # Radius in the horizontal plane, height above the head joint, and
    # vertical texture coordinate. The ribbon stands clear of the body
    # and the brim turns back under itself above the bound outside edge.
    section=np.array([
        [.000,.188,4],[.027,.190,19],[.061,.195,47],[.078,.194,59],
        [.087,.184,68],[.094,.159,75],[.099,.133,81],[.102,.131,85],
        [.103,.128,88],[.103,.099,125],[.101,.097,129],[.105,.096,134],
        [.133,.093,155],[.156,.089,181],[.174,.086,205],[.178,.086,220],
        [.180,.084,226],[.179,.082,232],[.176,.082,242],[.17,.083,250]
    ])
    # Six repeated sections align with the pitch of the same woven braid.
    n=72
    a=np.linspace(-np.pi,np.pi,n,endpoint=False)
    sweep,level=section[:,0:1],section[:,1:2]
    warp=np.sin(a*3.-.25)+.57*np.cos(a*2.+.43)+.46*np.sin(a*5.+.58)
    skirt=np.clip((sweep-.10)/.08,0.,1.)
    factor=1.+.0075*warp+.013*skirt*np.sin(4.*a+.28)
    x=sweep*factor*np.sin(a)
    z=sweep*factor*(1.254-.116*skirt)*np.cos(a)
    y=level-.047*x+.051*z+.0017*np.sin(2.*a)*sweep/.10
    y+=skirt**1.33*(.0083*warp+.0018*np.cos(7.*a))
    p=np.stack([x,y,z],axis=-1)+head
    rows=section.shape[0]
    indices=grid(rows,n+1)
    back=indices//(n+1)*n+indices%(n+1)%n
    normal=normals(p.reshape(-1,3),back)
    normal[:n]=[0.,1.,0.]
    uv=np.mgrid[:rows,:n//6+1]
    U=.016+.968*uv[1]*6/n
    V=section[:,2:]/256+0.*U
    pattern=np.stack([U,V],axis=-1).reshape(-1,2)
    groups=[]
    for s in range(6):
        around=np.arange(s*n//6,(s+1)*n//6+1)%n
        groups.append((np.arange(rows)[:,None]*n+around).ravel())
    ids=np.concatenate(groups)
    points=p.reshape(-1,3)[ids]
    uv=np.tile(pattern,(6,1))
    ix=np.concatenate([grid(rows,n//6+1)+s*len(pattern) for s in range(6)])
    return Part('Sun hat',points,normal[ids],uv,ix,rigid(len(points),'head'),SCARF,
                ('generated','willow'))

def band(head):
    # Inner band fits just inside the dressed hair. Keep the wider
    # straw crown off it, with the folded blanket stitch turned under.
    o=Article('Sweatband','head',SCARF)
    angle=np.linspace(-np.pi,np.pi,49)
    rows=[]
    for r,h in [(.101,.104),(.103,.097),(.095,.089),(.089,.087),(.087,.102)]:
        x=r*np.sin(angle)
        z=r*1.244*np.cos(angle)
        y=h-.047*x+.051*z
        rows.append(np.column_stack([x,y,z])+head)
    o.surface(np.array(rows),TRIM)
    return o.create()

def pencil(drape):
    # A lacquered orchard pencil with a brass collar and graphite core,
    # carried with the point inside the stitched patch pocket.
    article=Article('Pencil','spine_02',SCARF)
    origin=drape.point(drape.waist-.037,.21,.007)
    axis=unit(np.array([.108,1.,.049]))
    side=unit(np.cross(axis,[0.,0.,1.]))
    facing=np.column_stack((side,np.cross(axis,side),axis))
    article.dial(origin,.0039,[(0.,-.071),(1.,-.070),(1.,.059),(.0,.059)],facing,BRASS)
    article.dial(origin,.0042,[(1.,.047),(.97,.052),(1.,.053)],facing,TRIM)
    article.dial(origin,.0041,[(1.,.056),(1.,.066),(.77,.066)],facing,STEEL)
    article.dial(origin,.00365,[(1.,.065),(1.,.070),(.78,.071),(0.,.071)],facing,CHALK)
    f=article.create()
    # Match the weight of the pocket mouth across the whole rigid pencil.
    f.weights[:]=drape.weights(origin[None,:])[0]
    return f

class OrchardDrape(Drape):
    """The orchard bib fits over a thin T-shirt. Its waist tape pulls
    close enough to hold a pencil between the pocket and the belt.
    Only the skirt below the waistband needs reserved walking ease."""
    def __init__(self,bones,parts):
        super().__init__(bones,parts)
        tee=next(f for f in parts if f.style==COAT)
        pairs=tee.ix[:,[[0,1],[1,2],[2,0]]].reshape(-1,2)
        arm=tee.weights[:,[7,8,9,15,16,17]].sum(axis=1)
        pairs=pairs[arm[pairs].mean(1)<.16]
        a,b=tee.p[pairs].transpose(1,0,2)
        ys=np.linspace(self.waist-.044,self.high+.005,48)
        angles=np.linspace(-np.pi,np.pi,121)
        rows=[]
        for y in ys:
            active=(a[:,1]<y)!=(b[:,1]<y)
            p,q=a[active],b[active]
            points=p+(q-p)*((y-p[:,1])/(q[:,1]-p[:,1]))[:,None]
            rows.append(cross_section(points[:,[0,2]],angles,[0,.004]))
        fitted=gaussian_filter(np.array(rows),(.79,.94))
        # Tension between the sash and chest takes up slack over the lower
        # ribs. A small bow remains below the embroidered patch.
        start=np.searchsorted(ys,self.waist)
        for col in fitted.T:
            stop=start+np.argmax(col[start:])
            if stop>start:
                line=np.linspace(col[start],col[stop],stop-start+1)
                segment=col[start:stop+1]
                segment+=.86*np.maximum(0.,line-segment)
        fitted+=.0053+.0051*np.exp(-((np.abs(angles)-2.49)/.247)**2)
        fitted+=.0029*np.clip((ys-self.waist-.01)/.069,0.,1.)[:,None]
        self.fitted=RectBivariateSpline(ys,angles,fitted)
        self.loose=self.radius

    def suspenders(self,center,side):
        f=super().suspenders(center,side)
        # The last stitches turn in under the belt. Follow the curvature
        # of the shirt right to the end of the strap.
        origin=f.p[-5:].copy()
        origin[:,2]=.01
        back,w=self.project(origin,np.broadcast_to([0.,0.,-1.],origin.shape))
        f.p[-5:]=back+[.0,.0,.0015]
        f.weights[-5:]=w
        f.n=normals(f.p,f.ix)
        return f

    def point(self,y,u,extra=0.,tie=False):
        y,u=np.broadcast_arrays(y,u)
        t=u if tie else u*self.angle(y)
        a=np.clip((y-self.waist+.035)/.026,0.,1.)
        if tie:
            # The waist tape runs over both ends of each panel.
            a=np.ones_like(t)
            extra=extra*np.clip((2.35-np.abs(t))/.54,0.,1.)
        delta=self.fitted.ev(y,t)-self.loose.ev(y,t)
        return super().point(y,u,extra+a*a*(3.-2.*a)*delta,tie)

def orchard(bones,parts):
    d=OrchardDrape(bones,parts)
    outfit=[*d.make('Yara'),pencil(d),hat(bones['head']),band(bones['head'])]
    for part in outfit:part.mode[:]=5
    return outfit


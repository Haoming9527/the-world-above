"""A fitted Second Bloom service apron, sampled over the actual outfit."""
import cv2
import numpy as np
from PIL import Image
from scipy.interpolate import RectBivariateSpline,PchipInterpolator
from scipy.ndimage import gaussian_filter,maximum_filter1d
from scipy.spatial import cKDTree,ConvexHull
from accessories import Article,BRASS,METAL
from anatomy import Part,COAT,PANTS,FIXED,LOOKUP,normals,unit
from groom import sample

CLOTH=('generated','service-linen')
TAU=2*np.pi

def linen():
    # Stable slubs in the warp. The embroidered pear echoes the counter
    # fascia, with a single loose blossom alongside the stalk.
    r=np.random.default_rng(73685)
    y,x=np.mgrid[:704,:512]
    weave=2.6*np.sin(x*2.68)+2.1*np.sin(y*2.43)
    weave+=r.normal(0,2.35,(1,512))+r.normal(0,2.95,x.shape)
    wash=cv2.resize(r.normal(0,2.7,(26,18)),(512,704),interpolation=cv2.INTER_CUBIC)
    apron=np.empty((*x.shape,3),np.float32)
    apron[:]=[61,80,69]
    apron[:,390:]=[79,71,50]
    apron[440:,390:]=[55,69,61]
    # Room for a patch pocket and two selvages in the same dye lot.
    for i in [8,367,402,502]:
        apron[:,i-3:i]+=[6,7,4]
        apron[:,i:i+1]*=.69
        apron[::2,i-1:i]+=[25,23,19]
    for j in [9,682,691]:
        apron[j-3:j,:378]+=[6,7,4]
        apron[j:j+1,:378]*=.64
        apron[j+1,:378:2]+=[32,30,24]
    for i in [451,458,659]:
        apron[i-1:i+1,390:]+=10
        apron[i+1,390::3]+=36
    # A small faded storage pear embroidered on the bib.
    mask=np.zeros((704,512),np.uint8)
    cv2.ellipse(mask,(182,81),(15,16),8,0,360,202,-1,cv2.LINE_AA)
    cv2.ellipse(mask,(184,69),(10,13),12,0,360,201,-1,cv2.LINE_AA)
    cv2.line(mask,(185,59),(190,50),254,2,cv2.LINE_AA)
    cv2.ellipse(mask,(195,52),(7,3),-19,0,360,231,-1,cv2.LINE_AA)
    for a in np.arange(5)*TAU/5:
        cv2.ellipse(mask,(int(179+4*np.sin(a)),int(52+4*np.cos(a))),(2,2),0,0,360,244,-1,cv2.LINE_AA)
    cv2.line(mask,(190,73),(193,80),88,1,cv2.LINE_AA)
    apron+=(np.array([234,201,142])-apron)*(mask/255.)[:,:,None]
    apron+=(weave+wash)[:,:,None]
    return Image.fromarray(np.uint8(np.clip(apron,0,255))).convert('RGBA')

def insignia():
    # Two stitched patches. The intake desk repeats the linked wheels
    # on the workshop sign. A grafted cutting marks the nursery apron.
    r=np.random.default_rng(93876)
    field=np.empty((120,240,3),np.uint8)
    for i,fill in enumerate([(34,57,61),(119,94,58)]):
        patch=field[:,i*120:(i+1)*120]
        patch[:]=fill
        thread=(211,192,151) if i==0 else (231,203,152)
        cv2.rectangle(patch,(8,8),(111,111),tuple(int(v*.7) for v in fill),2)
        for q in range(14,105,7):
            for edge in (11,108):
                cv2.line(patch,(q,edge),(q+3,edge),thread,1,cv2.LINE_AA)
                cv2.line(patch,(edge,q),(edge,q+3),thread,1,cv2.LINE_AA)
        if i==0:
            for cx in (41,78):cv2.circle(patch,(cx,60),20,thread,5,cv2.LINE_AA)
            cv2.line(patch,(45,82),(74,37),(190,128,47),6,cv2.LINE_AA)
        else:
            cv2.line(patch,(53,96),(69,24),thread,4,cv2.LINE_AA)
            cv2.line(patch,(58,80),(41,53),thread,3,cv2.LINE_AA)
            for x,y,a in [(44,58,-44),(68,38,21),(77,61,56)]:
                cv2.ellipse(patch,(x,y),(8,18),a,0,360,thread,-1,cv2.LINE_AA)
            for y in (73,79,85):cv2.line(patch,(47,y-2),(65,y+2),(87,73,51),3)
    y,x=np.mgrid[:120,:240]
    grain=2.82*np.sin(2.71*x)+2.18*np.cos(2.33*y)+r.normal(0,3.67,x.shape)
    return Image.fromarray(np.uint8(np.clip(field+grain[:,:,None],0,255))).convert('RGBA')

def cross_section(points,angle,center):
    # Cloth resting under tension bridges concavities at darts and buttons.
    # A radial query against each supporting plane is continuous at seams.
    hull=ConvexHull(points-center)
    s=np.column_stack((np.sin(angle),np.cos(angle)))
    slope=hull.equations[:,:2]@s.T
    r=np.min(-hull.equations[:,2:]/np.maximum(slope,.000001),axis=0)
    assert np.min(r)>.021
    return r

class Drape:
    def __init__(self,bones,parts):
        outer=[f for f in parts if f.style in (COAT,PANTS,FIXED)]
        seed=np.random.default_rng(19437)
        upper=[f for f in parts if f.style in (COAT,FIXED)]
        up=np.concatenate([f.p for f in upper])
        ids=np.concatenate([f.ix+k for f,k in zip(upper,np.cumsum([0]+[len(f.p) for f in upper[:-1]]))])
        w=np.concatenate([f.weights for f in upper])
        high=up[ids,1].max(1)>bones['spine_02'][1]
        side=np.abs(up[ids,0]).min(1)<.159
        near=ids[high&side]
        self.shirt=(up[near],w,near)
        pts=[];skin=[]
        for f in outer:
            k,q=sample(max(70,8*len(f.ix)),f.p[f.ix],seed)
            slots=f.ix[k]
            w=np.einsum('ni,nij->nj',q,f.weights[slots])
            p=np.einsum('ni,nij->nj',q,f.p[slots])
            outside=w[:,[7,8,9,15,16,17]].sum(axis=1)<.16
            pts.append(p[outside]);skin.append(w[outside])
        p=np.concatenate(pts)
        self.near=cKDTree(p)
        self.w=np.concatenate(skin)
        self.p=p
        self.shoulder=bones['neck_01'][1]
        self.waist=bones['spine_02'][1]+.028
        self.high=self.shoulder-.137
        self.low=bones['pelvis'][1]-.269
        self.rise=bones['pelvis'][1]
        ys=np.linspace(self.low-.014,self.high+.023,56)
        angles=np.linspace(-np.pi,np.pi,97)
        radial=[]
        for y in ys:
            # In the bind pose the thighs angle outward toward each knee.
            # Carry the upper thigh width to the hanging hem.
            row=max(y,self.rise-.068)
            use=p[np.abs(p[:,1]-row)<.015]
            use=use[np.abs(use[:,0])<.21]
            radius=cross_section(use[:,[0,2]],angles,[0,.004])
            radial.append(radius)
        drape=np.array(radial)
        drape=gaussian_filter(maximum_filter1d(drape,3,axis=0),(.97,1.18))
        # Drop under gravity from the hips. A few mm of reserve under each
        # pleat permit the weight shift from one supporting leg to the other.
        under=np.clip((self.rise-ys)/.15,0,1)
        drape+=.008+.011*under[:,None]
        # A worn sash pulls in at the back, with only a few millimetres
        # of ease over the shirt seams.
        pulled=np.exp(-((ys-self.waist)/.091)**2)
        drape-=.0076*PchipInterpolator([0,.63,1.47,3.15],[0.,.02,.83,1.])(np.abs(angles))[None,:]*pulled[:,None]
        self.radius=RectBivariateSpline(ys,angles,drape)
        self.angle=PchipInterpolator([self.low,self.rise,self.waist,self.high-.076,self.high],
                                     [1.34,1.42,1.49,.92,.698])

    def point(self,y,u,extra=0.,tie=False):
        y,u=np.broadcast_arrays(y,u)
        t=u if tie else u*self.angle(y)
        h=np.clip((self.waist-y)/.126,0.,1.)
        crease=np.cos(t*13.+y*2.)*.0044+np.sin(t*25.-y*3.5)*.0029
        radius=self.radius.ev(y,t)+extra+h*crease
        allowance=.054*np.clip((self.rise-.03-y)/.19,0.,1.)
        return np.stack([radius*np.sin(t),y,.004+radius*np.cos(t)+allowance],axis=-1)

    def weights(self,p):
        d,j=self.near.query(p,k=9)
        f=1/(.0028**2+d*d)
        w=np.einsum('ni,nij->nj',f,self.w[j])
        w[:,[7,8,9,15,16,17]]=0.
        w[:,0]+=w[:,[10,11,18,19]].sum(1)
        w[:,[10,11,18,19]]=0.
        return w/w.sum(axis=1,keepdims=True)

    def panel(self,label,p,box,direction):
        rows,cols,_=p.shape
        x1,y1,x2,y2=box
        yy,xx=np.mgrid[y1:y2:complex(rows),x1:x2:complex(cols)]
        uv=np.column_stack([xx.ravel()/512,yy.ravel()/704])
        y,x=np.mgrid[:rows-1,:cols-1]
        ix=((y*cols+x).reshape(-1,1)+[0,1,cols,cols,1,cols+1]).reshape(-1,3)
        v=p.reshape(-1,3)
        n=normals(v,ix)
        k=(rows//2)*cols+cols//2
        if np.dot(n[k],direction)<0:
            ix=ix[:,::-1]
            n=-n
        return Part(label,v,n,uv,ix,self.weights(v),FIXED,CLOTH)

    def project(self,origin,direction):
        # Cast rays through the actual shirt panels. At a moving shoulder
        # both edges of the strap inherit the barycentric skin weights of
        # their own points on the seam. There may be two layers at a collar.
        tri,weights,ids=self.shirt
        a,b,c=tri.transpose(1,0,2)
        e,f=b-a,c-a
        out=[];blend=[]
        dot=lambda a,b:np.einsum('...i,...i->...',a,b)
        for start in range(0,len(origin),24):
            d=direction[start:start+24,None]
            p=origin[start:start+24,None]
            q=p-a
            h=np.cross(d,f)
            r=np.cross(q,e)
            det=dot(e,h)
            inv=1./np.where(np.abs(det)>1.e-11,det,1.)
            u,v,t=inv*dot(h,q),inv*dot(d,r),inv*dot(f,r)
            valid=(np.abs(det)>1.e-11)&(u>=-.00001)&(v>=-.00001)&(u+v<=1.00001)&(t>.01)&(t<.25)
            K=np.arange(len(p))
            j=np.argmax(np.where(valid,t,-1.),axis=1)
            dist=t[K,j]
            assert np.all(valid[K,j]),'Open shoulder seam'
            q=np.column_stack([1-u[K,j]-v[K,j],u[K,j],v[K,j]])
            bc=np.einsum('ji,jik->jk',q,weights[ids[j]])
            out.append(p[:,0]+(dist+.005)[:,None]*d[:,0]);blend.append(bc)
        return np.concatenate(out),np.concatenate(blend)

    def suspenders(self,center,side):
        track=np.linspace(-.011,.011,5)
        angle=np.linspace(.114,np.pi+.156,39)
        x=track+center[0]
        y0=self.high-.012
        origins=np.stack(np.broadcast_arrays(x[None,:],angle[:,None]*0+y0,.01),axis=2)
        rays=np.stack(np.broadcast_arrays(0.*x,np.sin(angle)[:,None],np.cos(angle)[:,None]),axis=2)
        arc,w=self.project(origins.reshape(-1,3),rays.reshape(-1,3))
        arc=arc.reshape(-1,5,3)
        # Continue to the waist tape, easing out to the back fastening.
        y0=arc[-1,:,1]
        last=self.point(self.waist,side*2.49,.001,True)
        t=np.linspace(.0,1.,16)[1:,None]
        x=(1.-t)*center[0]+t*last[0]+track[None,:]
        y=(1.-t)*y0[None,:]+t*(self.waist-.006)
        z=np.full_like(y,.01)
        start=np.stack([x,y,z],axis=2).reshape(-1,3)
        back,weights=self.project(start,np.broadcast_to([0.,0.,-1.],start.shape))
        p=np.concatenate([center+track[:,None]*[1.,0.,0.],arc.reshape(-1,3),back])
        W=np.concatenate([self.weights(p[:5]),w,weights])
        # Keep the last stitch under the sash. The strap is tucked
        # between the shirt and the outward face of the tape.
        p[-5:,2]=last[2]
        f=self.panel('Shoulder tape',p.reshape(-1,5,3),(398,16,506,414),[0,1,0])
        f.weights=W
        return f

    def make(self,name):
        y,u=np.mgrid[self.low:self.high:56j,-1.:1.:39j]
        apron=self.point(y,u)
        apron[:,:,1]+=.0035*np.sin(11.5*u)*np.clip((self.rise-y)*3.77,0,1)
        pieces=[self.panel('Bib and skirt',apron,(4,697,374,3),[0,0,1])]
        y,u=np.mgrid[self.waist-.019:self.waist+.018:6j,-np.pi:np.pi:58j]
        sash=self.point(y,u,.0045,True)
        pieces.append(self.panel('Waist tape',sash,(397,413,507,25),[0,0,1]))
        y,u=np.mgrid[self.waist-.210:self.waist-.037:14j,-.42:.445:20j]
        pocket=self.point(y,u,.004+np.clip((y-self.waist+.191)*.059,0,.012))
        pieces.append(self.panel('Apron pocket',pocket,(397,666,507,446),[0,0,1]))
        hardware=Article('Apron snaps','spine_03',METAL)
        for side in (-1,1):
            # The straps pass over the shoulders and terminate under the waist tape.
            center=self.point(self.high-.013,side*.754,.004)
            pieces.append(self.suspenders(center,side))
            a=self.point(self.high-.015,side*.75,.0048)
            n=unit(a-self.point(self.high-.015,side*.75,.0))
            across=unit(np.cross([0,1,0],n))
            turn=np.stack([across,[0,1,0],n],axis=1)
            hardware.dial(a,.0059,[(1.,0.),(1.,.002),(.86,.003),(.0,.0034)],turn,BRASS)
        pieces.append(hardware.create())
        for f in pieces:f.mode[:]=5
        y,u=np.mgrid[self.high-.107:self.high-.027:9j,-.338:.338:11j]
        patch=self.panel('Trade patch',self.point(y,u,.00176),(0,704,512,0),[0,0,1])
        k=int(name in ('Leena','Yara'))
        patch.uv=(patch.uv*np.array([110,110])+np.array([5+120*k,5]))/[240,120]
        patch.image=('generated','work-patch')
        patch.mode[:]=5 if name=='Yara' else 8+k
        pieces.append(patch)
        return pieces

def apron(bones,parts,person):
    if person not in ('Tali','Leena'):return []
    return Drape(bones,parts).make(person)


def towel_weave():
    rng=np.random.default_rng(78171)
    y,x=np.mgrid[:352,:128]
    d=np.minimum(y,351-y)
    threads=4.8*np.sin(x*2.42)+4.1*np.cos(y*2.65)+rng.normal(0.,4.73,y.shape)
    canvas=np.zeros((*y.shape,3))+[194,188,167]
    canvas[((d>=11)&(d<=19))|((d>=24)&(d<=26))]=[74,89,79]
    canvas[(d==21)|(d==22)]=[147,90,65]
    canvas[(x==5)|(x==122)|(d==4)]-=26.
    return Image.fromarray(np.uint8(canvas+threads[:,:,None])).convert('RGBA')

def service_cloth(parts,pose):
    from stride import transform
    from anatomy import rigid
    from accessories import grid
    b='lowerarm_l'
    elbow=pose.position(b)
    axis=unit(pose.position('hand_l')-elbow)
    across=unit(np.cross([0,1,0],axis))
    frame=np.stack([across,np.cross(axis,across),axis],axis=1)
    palette=pose.palette()
    p=np.concatenate([transform(f.p,f.weights,palette) for f in parts
        if f.style in (COAT,FIXED) and f.mode[0]!=5])
    p=(p-elbow)@frame
    p=p[np.linalg.norm(p[:,:2],axis=1)<.087]
    arc=np.linspace(-np.pi*.5,np.pi*.5,15)
    folds=np.linspace(.056,.183,27)
    radii=[]
    for z in folds:
        cloud=p[np.abs(p[:,2]-z)<.019,:2]
        radii.append(cross_section(cloud,arc,[0,0]))
    support=gaussian_filter(np.array(radii),(1.85,.73))+.002
    sections=[];uv=[]
    for i,d in enumerate(folds):
        u=i/(len(folds)-1)
        r=support[i]+.0012*np.cos(21*u)
        local=np.column_stack([r*np.sin(arc),r*np.cos(arc),d+arc*0])
        bridge=elbow+local@frame.T
        def edge(start,side):
            h=np.linspace(1/13,1,13)
            drop=(.159+.011*np.sin(6.7*u)) if side<0 else .228+.007*np.cos(7.1*u)
            pleats=.0096*np.cos(18.6*u+.56*h)+.003*np.sin(32.2*u+1.03*h)
            w=side*h*(.004+pleats)+side*.0021*(h>.91)
            return start+np.outer(w,across)-np.outer(h*drop,[0.,1.,0.])
        line=np.vstack([edge(bridge[0],-1)[::-1],bridge,edge(bridge[-1],1)])
        sections.append(line)
        distance=np.r_[0.,np.cumsum(np.linalg.norm(np.diff(line,axis=0),axis=1))]
        uv.append(np.column_stack([.015+u*.97+distance*0,.009+.982*distance/distance[-1]]))
    # Keep both support and fabric in the forearm frame as the server
    # breathes, so the crown of the towel never slips through the sleeve.
    v=(np.concatenate(sections)-pose.t[b])@pose.r[b]
    ix=grid(len(folds),len(sections[0]))
    f=Part('Service cloth',v,normals(v,ix),np.concatenate(uv),ix,rigid(len(v),b),
           FIXED,('generated','bar-cloth'))
    f.mode[:]=7
    return f

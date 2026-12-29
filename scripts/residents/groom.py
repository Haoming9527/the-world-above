"""A grown edge and brushed, tapered locks over fitted hair shells."""
from io import BytesIO
import cv2
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d
from PIL import Image
from anatomy import Part,unit,normals,rigid,HAIR
from fabric import smooth

SHEET=('generated','strands')
TONE={'Nilo':0,'Sena':1,'Arin':7,'Tali':3,'Mal':6,'Leena':4,'Ezra':5,'Yara':2}
COLOURS=[[22,20,20],[17,14,13],[14,11,10],[76,49,33],
         [107,100,88],[69,51,42],[31,32,32],[34,33,32]]

def fibres():
    # Each lock contains many smaller stems. Keep an empty border between
    # clusters so mipmapping does not close the silhouette into broad strips.
    r=np.random.default_rng(6305)
    image=np.empty((512,384,4),np.uint8)
    for i,ink in enumerate(COLOURS):
        for v,density in enumerate([19,29,38,47]):
            sample=np.zeros((256,96,4),np.uint8)
            sample[:,:,:3]=ink
            t=np.linspace(0.,1.,27)
            direction=r.choice([-1.,1.])
            for j in range(density):
                length=r.uniform(.52,1.)
                t0=r.uniform(.015,.136)
                s=t0+(1.-t0-.018)*length*t
                spread=r.normal(0,.155)
                x=.5+spread*(.96-.41*t)+direction*np.sin(t*3.14)*r.uniform(-.078,.086)
                x+=r.uniform(-.32,.32)*t*t
                p=np.column_stack([np.clip(x,.068,.932)*96,s*256])
                colour=np.array(ink)*r.uniform(.7,1.41)+r.normal(0.,3.)
                cv2.polylines(sample,[np.int32(np.rint(4*p))],False,
                    (*colour,float(r.uniform(189,255))),int(r.integers(1,4)),cv2.LINE_AA,2)
            patch=cv2.resize(sample,(48,128),interpolation=cv2.INTER_AREA)
            image[128*v:128*(v+1),48*i:48*(i+1)]=patch
    return Image.fromarray(image)

def texture(albedo,label):
    # The structure tensor's low eigenvector follows the parting of each
    # fitted lock. Store that undirected tangent as twice its angle so
    # filtering at the texture wrap cannot flip the direction of a glint.
    rng=np.random.default_rng(75131+sum(map(ord,label)))
    rgb=albedo[:,:,:3].astype(np.float32)
    L=.26*rgb[:,:,0]+.64*rgb[:,:,1]+.10*rgb[:,:,2]
    alpha=albedo[:,:,3].astype(np.float32)/255.
    def blur(x,s):
        return cv2.GaussianBlur(x,(0,0),s)
    detail=(L-blur(L,1.12))/(9.+L)
    y,x=np.gradient(np.log(10.+L))
    e=blur(x*x+y*y,2.16)+.000076
    u=blur(y*y-x*x,2.16)/e
    v=-2.*blur(x*y,2.16)/e
    magnitude=np.hypot(u,v)
    theta=.5*np.arctan2(v,u)
    tx,ty=np.cos(theta),np.sin(theta)
    # Comb fine variation along the local fibres. Unlike UV noise, the
    # resulting ridges turn as the locks sweep around the crown.
    noise=rng.normal(size=x.shape).astype(np.float32)
    j,i=np.indices(x.shape,dtype=np.float32)
    def lateral(sample,d):
        return cv2.remap(sample,i-ty*d,j+tx*d,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
    streak=noise
    for d in [1.04,2.27,3.81]:
        a=cv2.remap(streak,i+tx*d,j+ty*d,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
        b=cv2.remap(streak,i-tx*d,j-ty*d,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
        streak=.48*streak+.26*(a+b)
    streak/=max(.01,streak.std())
    # Reduce old, broad highlights in the colour source. The view and
    # the live sun, rather than the source light, now place the sheen.
    mid=np.median(L[alpha>.53])
    local=blur(L*alpha,11.1)/np.maximum(.01,blur(alpha,11.1))
    amt=.38 if label in ('short01','short02') else .53
    balance=np.clip(((mid+6.)/(local+6.))**amt,.61,1.41)
    if label=='Combed edge':
        balance=1.
    amplitude=.72*detail+.126*streak+.042*noise
    rgb*=np.clip((1.+amplitude)*balance,.31,1.84)[:,:,None]
    albedo[:,:,:3]=np.uint8(np.clip(rgb,3.,235.))
    ridge=.46*detail+.21*streak
    slope=np.clip((lateral(ridge,1.18)-lateral(ridge,-1.18))*1.41,-.93,.93)
    confidence=magnitude**.49
    if label=='Combed edge':
        # Short flyaways already follow the V axis of their narrow cards.
        tx[:]=0.;ty[:]=1.;confidence[:]=.82
    flow=np.stack(((tx*tx-ty*ty)*confidence,slope,2.*tx*ty*confidence),axis=-1)
    return np.uint8(np.clip(flow*127.5+127.5,0,255))

class Surface:
    def __init__(self,p,n):
        self.p=p
        self.n=n
        self.kd=cKDTree(p)

    def project(self,points):
        # Resolve the closest local tangent planes. This smooths motion of
        # adjacent roots between triangles without erasing a broad parting.
        d,j=self.kd.query(points,k=4)
        normal=self.n[j]
        cost=np.einsum('...ij,...ij->...i',self.p[j]-points[...,None,:],normal)
        w=1./(.00085**2+d*d)
        w/=w.sum(axis=-1,keepdims=True)
        n=unit((normal*w[...,None]).sum(axis=-2))
        return points+(w*cost).sum(axis=-1,keepdims=True)*n,n

def scalp(person):
    f=person.mesh.faces[person.body]
    vertices=np.unique(f)
    selection=vertices[person.skin[vertices,1]>person.joints['head'][1]-.076]
    return Surface(person.skin[selection],normals(person.skin,f)[selection])

def sample(count,triangles,rng):
    # Stratification by projected area avoids privileging a dense topology.
    a,b,c=triangles.transpose(1,0,2)
    if a.shape[1]==3:
        area=np.linalg.norm(np.cross(b-a,c-a),axis=1)
    else:
        area=np.abs((b-a)[:,0]*(c-a)[:,1]-(b-a)[:,1]*(c-a)[:,0])
    k=rng.choice(len(a),count,p=area/area.sum())
    q=rng.dirichlet([1.,1.,1.],count)
    return k,q

def coverage(person,head):
    # The original coiffures mix opaque sections and transparent edges.
    # Respect that coverage in the soft contact term and the new strands.
    rng=np.random.default_rng(6739)
    ix=head.ix
    k,q=sample(109000,head.p[ix],rng)
    points=np.einsum('ni,nij->nj',q,head.p[ix[k]])
    if head.image[0]!='generated':
        pic=np.asarray(Image.open(BytesIO(person.lib.read(head.image))).convert('RGBA'))
        def alpha(uv):
            x,y=np.int32(np.clip(uv,0.,.9999)*[pic.shape[1],pic.shape[0]]).T
            return pic[y,x,3]
        uv=np.einsum('ni,nij->nj',q,head.uv[ix[k]])
        points=points[alpha(uv)>108]
        head.cover=alpha(head.uv[head.ix].mean(1))>136
    head.solid=True
    person.roots=points
    return cKDTree(points)

def contact_tone(section,image,origin,span):
    # Sample visible skin in the same three-dimensional frame as the fitted
    # cap. At the temples cut stubble produces a gradual, irregular edge.
    h,w=image.shape[:2]
    rng=np.random.default_rng(6307)
    uv=(section.uv-origin)/span*[w,h]
    k,q=sample(w*h,uv[section.ix],rng)
    ids=section.ix[k]
    points=np.einsum('ni,nij->nj',q,section.p[ids])
    pixels=np.einsum('ni,nij->nj',q,uv[ids])
    x,y=np.int32(np.clip(pixels,0,[w-1,h-1])).T
    radius=cKDTree(section.roots).query(points)[0]
    energy=.26*np.exp(-(radius/.008)**2)+.64*np.exp(-(radius/.0039)**2)
    def average(val):
        patch=np.bincount(y*w+x,val,minlength=h*w).reshape(h,w).astype(np.float32)
        return cv2.GaussianBlur(patch,(7,7),1.12)
    mask=average(energy)/np.maximum(.001,average(None))
    name=section.owner['name']
    if name in ('Leena','Yara','Ezra'):mask*=.51
    else:
        # Bright pinholes appeared at the base of tightly gathered hair.
        # Use a denser shadow at the actual sampled root line. Retain
        # variations at individual follicles where the fringe thins.
        mask*=rng.uniform(.64,1.91,(h,w))
        mask=np.maximum(mask,.61*cv2.GaussianBlur(mask,(5,5),.82))
    image[:,:,:3]*=1.-np.clip(mask,0.,.72)[:,:,None]

def locks(person,p,ix,edges,head,coils=False):
    style=person.spec['name']
    shade=TONE[style]
    rng=np.random.default_rng(1743+shade*7057)
    center=person.joints['head']+np.array([0.,.059,-.009])
    ellipsoid=np.array([.087,.12,.109])**2
    toward=unit((p-center)/ellipsoid)
    n=normals(p,ix)
    n=np.where((n*toward).sum(1,keepdims=True)<.25,toward,n)
    n=unit(.59*n+.41*toward)
    shell=Surface(p,n)
    dense=coverage(person,head)
    skin=scalp(person)
    arrays=[]
    def comb(a,b,start,end,radius,width,frizz=False):
        # Lift a lock from one contact point and return its tip into the
        # main volume. A few stems are allowed to break the contour.
        count=len(a)
        steps=6 if not coils else 7
        t=np.linspace(0.,1.,steps)[None,:,None]
        s=np.sin(np.pi*t)
        forward=unit(b-a)
        lateral=unit(np.cross(forward,start))
        turn=rng.normal(0.,.25,count)
        curl=(.16 if not coils else .85)
        a=a-start*.00047
        crest=(radius[:,None]*rng.uniform(.83,1.14,(count,1)))[:,None]
        u=unit(start[:,None]*(1.-t)+end[:,None]*t)
        v=unit(np.cross(forward[:,None],u))
        stem=a[:,None]*(1.-t)+b[:,None]*t
        sway=turn[:,None,None]*s+curl*np.sin(2*np.pi*t+.07)
        stem+=u*(s*crest-.0006*t)
        stem+=v*s*sway*width[:,None,None]
        if frizz:
            stem+=u*t*t*rng.uniform(-.0005,.004,(count,1,1))
        taper=np.sin(np.pi*t)**.82
        stripe=v*width[:,None,None]*.5*(.055+.945*taper)
        path=np.stack([stem-stripe,stem+stripe],axis=2)
        normals_pair=np.stack([unit(u-.31*v),unit(u+.31*v)],axis=2)
        uv=np.zeros((count,steps,2,2))
        uv[:,:,:,0]=(shade+np.array([.047,.953]))/8.
        choice=rng.integers(0,3 if frizz else 4,count)
        uv[:,:,:,1]=(choice[:,None,None]+.016+t*.956)/4.
        a,b=np.mgrid[:count,:steps-1]
        k=2*(a*steps+b).reshape(-1,1)
        idx=(k+np.array([0,1,2,2,1,3])).reshape((-1,3))
        arrays.append((path.reshape(-1,3),normals_pair.reshape(-1,3),uv.reshape(-1,2),idx))

    if style not in ('Leena','Yara'):
        # The roots start on skin, including each temple, then turn onto
        # the fitted scalp shell. The back is shorter, following the nape.
        a,b=p[edges[:,0]],p[edges[:,1]]
        length=np.linalg.norm(a-b,axis=1)
        priority=length*(1.+1.95*(a[:,2]>center[2]+.017))
        count=227 if coils else 129
        k=rng.choice(len(a),count,p=priority/priority.sum())
        f=rng.random((count,1))
        anchor=a[k]+(b[k]-a[k])*f
        edge=unit(b[k]-a[k])
        _,root=skin.project(anchor)
        radial=unit((anchor-center)/ellipsoid)
        root=np.where((root*radial).sum(1,keepdims=True)<.4,radial,root)
        axis=unit(np.cross(root,edge))
        # The face winding supplies the inward edge tangent. Where the
        # original sheet is reversed, follow the side pointing at the cap.
        aim=unit(np.array([0.,.036,-.027])+center-anchor)
        axis=np.where((aim*axis).sum(1,keepdims=True)<0,-axis,axis)
        axis=unit(axis+rng.normal(.14,.33,(count,1))*edge)
        extension=rng.uniform(-.0028,.0022,(count,1))
        contact,start=skin.project(anchor-extension*axis)
        tip,end=shell.project(anchor+rng.uniform(.008,.018,(count,1))*axis)
        valid=(np.linalg.norm(contact-anchor,axis=1)<.01)&(np.linalg.norm(tip-anchor,axis=1)<.026)
        valid&=(np.einsum('ij,ij->i',start,end)>.22)
        valid&=dense.query(tip)[0]<.0023
        valid&=dense.query(contact)[0]<.0034
        scales=rng.uniform(.00039,.00196,count)*(.78 if coils else 1.)
        widths=rng.uniform(.00031,.00127,count)
        comb(contact[valid],tip[valid],start[valid],end[valid],scales[valid],widths[valid])

    # Brushing direction is projected onto the crown. The bob falls around
    # the face, the tied ponytail converges at the clasp, and close cuts
    # are shorter at the nape. Uneven locks break up reflected highlights.
    a,b,c=[p[ix[:,j]] for j in range(3)]
    weights=np.linalg.norm(np.cross(b-a,c-a),axis=1)
    weights*=.14+.86*smooth(((a-center)*toward[ix[:,0]]).sum(1)/.07)
    count=153 if not coils else 278
    k=rng.choice(len(a),count,p=weights/weights.sum())
    q=rng.dirichlet([1.,1.,1.],count)
    contact=np.einsum('ni,nij->nj',q,p[ix[k]])
    start=unit(np.einsum('ni,nij->nj',q,n[ix[k]]))
    direction={'Nilo':[.39,-.11,-.92],'Arin':[.36,.14,-.88],
               'Mal':[.17,.21,-.87],'Leena':[-.24,-.76,.14],
               'Ezra':[.73,-.05,.81],'Yara':[-.81,-.19,-.65]}.get(style,[.2,.2,-.9])
    direction=np.tile(direction,(count,1))
    if style=='Tali':direction=unit(center+[0.,.03,-.125]-contact)
    if coils:direction=rng.normal(size=direction.shape)
    direction+=rng.normal(0.,.215,direction.shape)
    forward=unit(direction-(direction*start).sum(1,keepdims=True)*start)
    length=rng.uniform(.013,.042,(count,1)) if not coils else rng.uniform(.004,.012,(count,1))
    if style in ['Mal','Arin']:length*=.65
    tip,end=shell.project(contact+forward*length)
    valid=np.einsum('ij,ij->i',start,end)>.43
    valid&=np.linalg.norm(tip-contact,axis=1)<.057
    valid&=(dense.query(tip)[0]<.0021)&(dense.query(contact)[0]<.0018)
    scales=rng.uniform(.00123,.00365,count)*(.79 if coils else 1.)
    widths=rng.uniform(.00065,.0032,count)*(.87 if coils else 1.)
    comb(contact[valid],tip[valid],start[valid],end[valid],scales[valid],widths[valid],True)

    points,norm,uv,faces=map(list,zip(*arrays))
    offsets=np.cumsum([0]+[len(v) for v in points[:-1]])
    pos=np.concatenate(points)
    indices=np.concatenate([ix+o for ix,o in zip(faces,offsets)])
    part=Part('Combed edge',pos,np.concatenate(norm),np.concatenate(uv),indices,
                rigid(len(pos),'head'),HAIR,SHEET)
    part.under=hairline(person,skin,dense,style,shade)
    return part


def tuck(style,q):
    """Brush the longer fringes back from the eyes. Rotate the locks
    about their parting with a little sweep back towards each temple.
    The cut and its individual flyaways share this deformation."""
    if style not in ('Leena','Yara'):return q
    bob=style=='Leena'
    cx,cy=(.029,.114) if bob else (.044,.101)
    x,y,z=q.T
    dx,dy=cx-x,cy-y
    r=np.hypot(dx,dy)
    # The roots stay fixed. The tips remain clear of the line of sight
    # and straighten out again towards the jaw.
    turn=.653 if bob else .178
    strength=turn*smooth((z-.024)/.061)*smooth((r-.002)/.077)
    strength*=1.-smooth((r-.094)/.069)
    strength*=1.-smooth((x-.012)/.022)
    theta=strength*dy/np.maximum(.001,r)
    c,s=np.cos(theta),np.sin(theta)
    x1=cx-(dx*c+dy*s)
    y1=cy-(dy*c-dx*s)
    z1=z-3.47*(x1*x1-x*x)
    return np.column_stack((x1,y1,z1))

def hairline(person,skin,dense,style,shade):
    """Resolve loose temple and fringe hairs against the actual head."""
    rng=np.random.default_rng(409+shade*931)
    pivot=person.joints['head']
    long=style in ('Leena','Yara')
    loose=style=='Ezra'
    count={'Nilo':64,'Mal':76,'Sena':77,'Tali':91,'Arin':32,
           'Leena':83,'Ezra':85,'Yara':84}[style]
    if style=='Leena':
        # The bob has no free edge at its parting. Trace the two visible
        # sides of the rolled front, then anchor each fibre in the hair.
        left=np.array([[31,95,92],[19,65,102],[8,44,104],[-11,22,108],
                       [-19,13,105],[-31,4,99],[-48,-5,86],[-50,-24,78]])
        right=np.array([[47,95,75],[56,80,72],[61,71,70],[63,62,69],
                        [65,53,69],[66,41,69],[67,25,66],[65,6,61]])
        q=np.linspace(0.,1.,len(left))
        a=rng.uniform(.0,.74,count)
        choose=(rng.random(count)>.70)[:,None]
        wiggle=rng.uniform(.11,.24,count)
        def guide(t):
            r=np.where(choose,CubicSpline(q,right)(t),CubicSpline(q,left)(t))
            return pivot+tuck(style,.001*r)
        start=guide(a)
        mid=guide(a+wiggle*.59)
        tip=guide(a+wiggle)
        offset=np.where(choose,-1.,1.)*np.array([1.,0.,.19])
        tip+=offset*rng.uniform(-.00015,.0066,(count,1))
        mid+=offset*rng.uniform(.0004,.0056,(count,1))
    else:
        # Sample the lower envelope of the hair actually visible in
        # front of the forehead, with transparent holes filtered out.
        x,y,z=(person.roots-pivot).T
        guides=[]
        length=.053 if long or loose else .047
        for u in np.linspace(-length,length,43):
            valid=(np.abs(x-u)<.0027)&(z>.063)&(y>.021)
            visible=np.flatnonzero(valid)
            if len(visible)<3: continue
            low=visible[np.argsort(y[visible])[:5]]
            p=person.roots[low].mean(0)
            p[0]=pivot[0]+u
            guides.append(p)
        guides=gaussian_filter1d(np.array(guides),.88,axis=0)
        if len(guides)<5:return None
        rim=CubicSpline(guides[:,0]-pivot[0],guides)
        if long:
            a=rng.uniform(-length+.020,length,count)
            sweep=rng.uniform(.016,.036,count)
            start=rim(a)
            start[:,1]+=rng.uniform(.001,.006,count)
            mid=rim(np.maximum(-length,a-.61*sweep))
            mid[:,1]-=rng.uniform(.0009,.0051,count)
            tip=rim(np.maximum(-length,a-sweep))
            tip[:,1]-=rng.uniform(.001,.008,count)
            tip[:,2]-=rng.uniform(-.001,.004,count)
        elif loose:
            a=rng.uniform(-length+.002,length-.005,count)
            start=rim(a)
            start[:,1]+=rng.uniform(.004,.014,count)
            start[:,2]+=rng.uniform(.003,.006,count)
            dx=rng.uniform(-.002,.012,count)
            mid=rim(np.clip(a+.56*dx,-length,length))
            mid[:,2]+=rng.uniform(.003,.008,count)
            mid[:,1]+=rng.uniform(-.001,.004,count)
            tip=rim(np.clip(a+dx,-length,length))
            tip[:,2]+=rng.uniform(.0002,.004,count)
            tip[:,1]-=rng.uniform(.0015,.010,count)
        else:
            a=rng.uniform(-length,length,count)
            start=rim(a)
            start[:,1]+=rng.uniform(.004,.012,count)
            dx=rng.uniform(-.004,.0025,count)
            mid=rim(np.clip(a+.52*dx,-length,length))
            mid[:,2]+=rng.uniform(.0001,.0014,count)
            tip=rim(np.clip(a+dx,-length,length))
            tip[:,1]-=rng.uniform(.0001,.0045,count)
            tip,front=skin.project(tip)
            tip+=front*rng.uniform(.0,.00054,(count,1))
            mid_,n=skin.project(mid)
            gap=np.sum((mid-mid_)*n,axis=1,keepdims=True)
            mid=mid_+n*np.clip(gap,.00072,.0031)
    # Snap the root to an opaque part of the fitted volume. A smooth
    # quadratic leaves that contact and bends back toward the forehead.
    dist,nearest=dense.query(start)
    start=person.roots[nearest]
    center=pivot+[0.,.052,-.012]
    start=start-.00052*unit(start-center)
    width=rng.uniform(.00053,.00183,count)*(.88 if long else 1.15)
    front=np.broadcast_to([0.,0.,1.],tip.shape)
    control=2.*mid-.5*(start+tip)
    steps=7 if long else 5
    t=np.linspace(.0,1.,steps)[None,:,None]
    p=(1.-t)**2*start[:,None,:]+2.*t*(1.-t)*control[:,None,:]+t*t*tip[:,None,:]
    normals_=unit(.39*unit(p-center)+.61*front[:,None,:])
    flow=unit(np.gradient(p,axis=1))
    across=unit(np.cross(flow,normals_))
    seed=rng.uniform(.0,2*np.pi,(count,1,1))
    curl=np.sin(t*np.pi*2.)*np.sin(seed)
    p+=across*(curl*t*(1.-t)*(.0048 if style=='Sena' else .0013))
    edge=across*(.5*width[:,None,None])*(.65+.43*np.sin(np.pi*t)-.611*t*t)
    points=np.stack([p-edge,p+edge],axis=2)
    shadeN=np.stack([unit(normals_-.17*across),unit(normals_+.17*across)],axis=2)
    uv=np.zeros((count,steps,2,2))
    uv[:,:,:,0]=(shade+np.array([.096,.904]))/8.
    variant=rng.integers(2,4,count)
    uv[:,:,:,1]=(variant[:,None,None]+.023+t*.834)/4.
    # Reject any stem with an unreachable origin or a kink caused by
    # jumping through the volume to a different layer of the hairstyle.
    keep=(dist<.008)&(np.einsum('ij,ij->i',flow[:,0],flow[:,-1])>-.64)
    keep&=np.max(np.linalg.norm(np.diff(p,axis=1),axis=2),axis=1)<.013
    if not keep.any():return None
    i,j=np.mgrid[:keep.sum(),:steps-1]
    k=2*(i*steps+j).reshape(-1,1)
    faces=(k+np.array([0,1,2,2,1,3])).reshape(-1,3)
    pos=points[keep].reshape(-1,3)
    return Part('Fine roots',pos,shadeN[keep].reshape(-1,3),uv[keep].reshape(-1,2),faces,
                rigid(len(pos),'head'),HAIR,SHEET)

"""Texture preparation. Crop covered charts, dilate seams, then pack all looks."""
from io import BytesIO
from math import ceil
import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.sparse import csr_array
from scipy.sparse.csgraph import connected_components
from types import SimpleNamespace
import paper
import garden
from complexion import portrait,knuckles
from hair import material as curls
from groom import fibres,texture as brush,contact_tone
from accessories import swatches
from apron import linen,towel_weave,insignia
from functools import lru_cache
from anatomy import SKIN,EYES,HAIR,COAT,PANTS,SHOE,FIXED,SPECTACLES,BAG,BROW,SCARF,unit

GUTTER=12
SCALE={EYES:256,BROW:232,HAIR:624,SHOE:408,SPECTACLES:320,BAG:416,SCARF:512}
ALIGN=8

def align(x):
    return ceil(x/ALIGN)*ALIGN

def mask(parts,w,h):
    out=np.zeros((h,w),np.uint8)
    for f in parts:
        p=np.int32(np.round(f.uv*[w,h]-.5))
        for t in p[f.ix]:cv2.fillConvexPoly(out,t,1)
    return out

def fill(image,visible,distance):
    # A texture sampled exactly on the edge of its UV chart still needs
    # colour underneath its filter footprint, including mipmap footprints.
    d,nearest=distance_transform_edt(~visible,return_indices=True)
    pad=(d<=distance)&~visible
    image[pad]=image[tuple(nearest[:,pad])]
    return image

def chart_key(part):
    if part.style==SKIN:return part.image,(part.label,part.owner['name'])
    return part.image,None

@lru_cache(1)
def curled():
    return curls()

def read(lib,ref):
    if ref[1]=='gauge-6':return paper.sheet()
    if ref[1]=='service-linen':return linen()
    if ref[1]=='bar-cloth':return towel_weave()
    if ref[1]=='work-patch':return insignia()
    if ref[1]=='hardware':return swatches()
    if ref[1]=='strands':return fibres()
    if ref[1]=='willow':return garden.reed()
    if ref[0]=='generated':return curled()[int(ref[1]=='curl-normal')]
    return Image.open(BytesIO(lib.read(ref))).convert('RGBA')

def grey(rgb):
    return rgb@np.array([.23,.67,.1],np.float32)

def rgb8(f):
    return np.uint8(np.clip(np.round(f),0,255))

def stitch_pique(image,active,origin,span):
    # This polo has a plain dye map. Add grain in the garment's flat
    # pieces, with a separately knitted and tipped rib on the turn-down
    # collar. The stitches follow the actual warped seams and placket.
    h,w=active.shape
    y,x=np.mgrid[:h,:w]
    v,u=(origin[1]+span[1]*(y+.5)/h)*512,(origin[0]+span[0]*(x+.5)/w)*512
    rng=np.random.default_rng(735)
    nap=cv2.resize(rng.normal(0.,1.,(h//6,w//6)).astype(np.float32),(w,h),
        interpolation=cv2.INTER_CUBIC)
    pile=rng.normal(0.,1.,x.shape)
    weave=(.38*np.sin(2.81*x)*np.cos(y*1.76)+.31*np.cos(2.69*y)+.31*pile)
    collar=(u>404.)&(u<456.)&(v>207.)
    rib=.54*np.cos(u*2.38+np.sin(v*.14)*.9)+.22*pile
    texture=np.where(collar,rib,weave)
    distance=cv2.distanceTransform(active.astype(np.uint8),cv2.DIST_L2,5)
    def line(d,r):return np.exp(-((distance-d)/r)**2)
    seam=line(2.4,1.25)
    trough=.175*seam+.078*line(.7,1.4)
    pick=.13*line(3.59,1.13)*np.clip(.74+.38*np.sin(1.24*x+.77*y),.0,1.)
    border=collar*(.49*line(5.4,2.16)-.24*line(8.72,1.49)+.14*line(10.9,.89))
    fade=np.clip((u-292)/13.,0.,1.)
    print_ink=1.-border-trough+pick-.081*fade
    image[:,:,:3]=rgb8(image[:,:,:3]*((1.+.089*texture+.026*nap)*print_ink)[:,:,None])
    dx,dy=np.gradient(.32*texture-.59*trough+.217*pick-.19*border)
    return rgb8(127.5+127.5*unit(np.stack([-dy,dx,np.ones_like(dx)],axis=-1)))

class Chart:
    def __init__(self,lib,ref,parts):
        self.name=parts[0].label
        self.parts=parts
        style=parts[0].style
        self.label=(ref[1],self.name)
        src=read(lib,ref)
        # Keep roughly 2px/mm for exposed faces. The back of the head and
        # almost all hands and necks have low frequency surface variation.
        side=({'Face':1824,'Crown':480,'Hands':384}.get(self.name) or SCALE.get(style,944))*parts[0].scale
        uv=np.concatenate([p.uv for p in parts],axis=0)
        aspect=np.array(src.size)/max(src.size)
        lower=np.floor(uv.min(axis=0)*src.size-3).astype(int)
        upper=np.ceil(uv.max(axis=0)*src.size+3).astype(int)
        lower=np.clip(lower,0,np.array(src.size)-1)
        upper=np.clip(upper,lower+1,np.array(src.size))
        self.lower=lower/src.size
        self.span=(upper-lower)/src.size
        size=tuple(max(32,align(v)) for v in np.minimum(upper-lower,aspect*side*self.span))
        box=(*lower,*upper)
        if style==SKIN:
            # Do this before filtering. Discard all texels that do not map
            # to this exposed facial or hand chart, even in hidden regions.
            use=mask(parts,*src.size)
            img=np.array(src)
            keep=cv2.dilate(use,np.ones((5,5),np.uint8))>0
            img[~keep]=np.median(img[keep],axis=0)
            src=Image.fromarray(img)
        image=np.array(src.crop(box).resize(size,Image.Resampling.LANCZOS))
        # Normal maps are handled in the same chart coordinates as albedo.
        nref=parts[0].detail
        detail=None
        if nref and nref!=ref:
            nm=read(lib,nref)
            nbox=tuple(round(v) for v in np.multiply([*self.lower,*(self.lower+self.span)],nm.size*2))
            nm=np.asarray(nm.crop(nbox).resize(size,Image.Resampling.LANCZOS),np.float32)[:,:,:3]
            if nm[:,:,2].mean()>nm[:,:,0].mean()+20:
                detail=rgb8(127.5+127.5*unit(nm-127.5))
        if style==SKIN:
            spec=parts[0].owner
            raw=image.astype(np.float32)
            if self.name=='Face':
                raw,extra=portrait(image,self.lower,self.span,spec)
                detail=rgb8(127.5+127.5*extra)
            if self.name.startswith('Palm'):
                raw,extra=knuckles(raw,spec)
                detail=rgb8(127.5+127.5*extra)
            if hasattr(parts[0],'roots'):
                contact_tone(parts[0],raw,self.lower,self.span)
            raw[:,:,:3]*=spec.get('complexion',(.91,.885,.885))
            image=rgb8(raw)
        if style==SPECTACLES and ref[0]!='generated':
            image[:,:,:3]=rgb8(.205*image[:,:,:3]+np.array([12,11,9]))
        if self.name=='Sun hat':
            detail=rgb8(127.5+127.5*garden.braid_relief(image))
        if self.name=='toigo_ankle_boots_female':
            image[:,:,:3]=rgb8(image[:,:,:3]*np.array([.30,.225,.19])+10.)
        if self.name=='bob02':
            image[:,:,:3]=rgb8(.57*image[:,:,:3]+9.)
        if self.name=='shoes01':
            image[:,:,:3]=rgb8(image[:,:,:3]*np.array([.54,.56,.60]))
        if style==HAIR and detail is None:
            detail=brush(image,self.name)
        if style==EYES:
            rgb=image[:,:,:3].astype(np.float32)
            # Modal pupil centres of the two source charts, in UV space.
            # Retain radial striae and the limbal rim. Use deeper chestnut
            # and umber irises under the clear specular lobe.
            y,x=np.mgrid[0:size[1],0:size[0]]
            u=(x+.5)*self.span[0]/size[0]+self.lower[0]
            v=(y+.5)*self.span[1]/size[1]+self.lower[1]
            r=np.minimum(np.hypot(u-.292,v-.706),np.hypot(u-.707,v-.297))
            iris=np.clip((.114-r)/.014,0,1)[:,:,None]
            # Retrieve radial fibres from the ring around the pupil and
            # extend them inward for bright-light contraction. The shader
            # places the moving aperture in the fitted corneal frame.
            cx,cy=np.where(u<.5,.292,.707),np.where(u<.5,.706,.297)
            ratio=np.maximum(.052,r)/np.maximum(.0002,r)
            tx=((cx+(u-cx)*ratio-self.lower[0])/self.span[0]*size[0]-.5).astype('f')
            ty=((cy+(v-cy)*ratio-self.lower[1])/self.span[1]*size[1]-.5).astype('f')
            irisL=cv2.remap(grey(rgb),tx,ty,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
            angle=np.arctan2(v-cy,u-cx)
            fibre=1.+.089*np.sin(41.*angle+13.*r)+.073*np.sin(67.*angle-16.*r)
            rim=1.-.424*np.exp(-((r-.100)/.0091)**2)
            L=(np.maximum(19.,irisL)*fibre*rim)[:,:,None]
            dark='light' not in ref[1]
            color=np.array([1.31,1.02,.875]) if dark else np.array([1.17,1.005,.86])
            body=(L*(1.156 if dark else .724)+9.3)*color
            # The translucent conjunctiva is warmer towards each canthus,
            # particularly where the lids meet the avascular cornea.
            border=np.clip((r-.111)/.108,0.,1.)[:,:,None]
            wet=rgb*(np.array([.91,.873,.843])-border*np.array([.085,.205,.172]))
            eye=(.05*rgb+.95*body)*iris+wet*(1.-iris)
            image[:,:,:3]=rgb8(eye)
        self.w,self.h=np.array(size)+2*GUTTER
        for part in parts:
            part.uv=np.clip((part.uv-self.lower)/self.span,0,1)
        valid=mask(parts,*size)>0
        if self.name=='namuhekam_male_polo_shirt':
            detail=stitch_pique(image,valid,self.lower,self.span)
        styles=set(f.style for f in parts)
        for section in [COAT,PANTS]:
            if section not in styles:continue
            area=mask([p for p in parts if p.style==section],*size)>0
            luma=grey(image[area,:3].astype(np.float32))
            mid=np.percentile(luma,55)
            # A garment keeps its own fine grain and seam contrast as the
            # textile dye changes between residents sharing the same cut.
            L=192*((luma+.04*mid)/(1.04*max(16.,mid)))**.96
            image[area,:3]=rgb8(L[:,None])
        if style in (HAIR,BROW):
            # Preserve subpixel strands when generating mip levels.
            alpha=image[:,:,3]/255.
            if style==BROW:alpha=alpha**1.07*.96
            else:alpha=alpha**.81
            image[:,:,3]=rgb8(255*alpha)
        else:
            image[:,:,3]=255
        # Store a buffer of adjacent colours around each UV island. Keep
        # transparent areas transparent on loose hair cards and lashes.
        if style not in (HAIR,BROW):
            image[~valid]=np.median(image[valid],axis=0)
            fill(image,valid,11)
            if detail is not None:
                detail[~valid]=[128,128,255]
                fill(detail,valid,11)
        g=GUTTER
        self.albedo=np.pad(image,((g,g),(g,g),(0,0)),mode='edge')
        self.detail=np.pad(detail,((g,g),(g,g),(0,0)),mode='edge') if detail is not None else None

    def set(self,x,y,w,h):
        for part in self.parts:
            part.uv=(part.uv*np.array([self.w-2*GUTTER,self.h-2*GUTTER])+[x+GUTTER,y+GUTTER])/[w,h]

def pack(charts,width,height):
    # Maximal rectangles with a short-side fit score. All charts stay
    # upright so anisotropic gradients match the normal maps.
    free=[(0,0,width,height)]
    placed=[]
    for chart in sorted(charts,key=lambda c:(max(c.w,c.h),c.w*c.h),reverse=True):
        choices=[]
        for l,t,r,b in free:
            a,c=r-l-chart.w,b-t-chart.h
            if min(a,c)>=0:choices.append((min(a,c),max(a,c),t,l))
        if not choices:return None
        _,_,y,x=min(choices)
        placed.append((chart,x,y))
        x2,y2=x+chart.w,y+chart.h
        new=set()
        for l,t,r,b in free:
            if x>=r or x2<=l or y>=b or y2<=t:
                new.add((l,t,r,b))
                continue
            if x>l:new.add((l,t,x,b))
            if x2<r:new.add((x2,t,r,b))
            if y>t:new.add((l,t,r,y))
            if y2<b:new.add((l,y2,r,b))
        free=[(l,t,r,b) for l,t,r,b in new if not any(
            p<=l and q<=t and u>=r and v>=b and (l,t,r,b)!=(p,q,u,v)
            for p,q,u,v in new)]
    return placed

def islands(f):
    # Keep UV seams intact. A hand spread across the map needs only two
    # square islands. The other islands are neck and forearm fragments.
    n=len(f.p)
    graph=csr_array((np.ones(f.ix.size),(f.ix.ravel(),np.roll(f.ix,1,axis=1).ravel())),shape=(n,n))
    count,parts=connected_components(graph,directed=False)
    name=f.owner['name']
    for i in range(count):
        vertices=np.flatnonzero(parts==i)
        mask=parts[f.ix[:,0]]==i
        ix=np.searchsorted(vertices,f.ix[mask])
        assert np.all(parts[f.ix[mask]]==i)
        isHand=np.max(f.weights[vertices][:,[9,17]])>.99 and len(vertices)>400
        if isHand:
            left=np.max(f.weights[vertices][:,9])>.9
            support=(name=='Nilo' and not left) or (name=='Yara' and left)
            side=1370 if support else 737 if name in ('Leena','Ezra','Sena','Tali') else 482
            label='Palm '+str(i)
        else:
            side=390
            label='Arm '+str(i)
        item=SimpleNamespace(label=label,style=SKIN,image=f.image,detail=f.detail,scale=side/944.,
            owner=f.owner,uv=f.uv[vertices].copy(),ix=ix)
        yield item,vertices

def atlas(lib,actors,directory):
    groups={}
    uvReplacements=[]
    for parts in actors:
        for f in parts:
            if f.label=='Hands':
                for piece,selection in islands(f):
                    groups[chart_key(piece)]=[piece]
                    uvReplacements.append((f,piece,selection))
            elif f.image is not None:groups.setdefault(chart_key(f),[]).append(f)
    page=paper.chart()
    groups[chart_key(page)]=[page]
    charts=[Chart(lib,ref,parts) for (ref,name),parts in groups.items()]
    candidates=[(w,h) for w in range(1024,4097,128) for h in range(1024,w+1,128)
        if w*h>=sum(c.w*c.h for c in charts)]
    for w,h in sorted(candidates,key=lambda s:s[0]*s[1]+.045*(s[0]-s[1])**2):
        layout=pack(charts,w,h)
        if layout:break
    else:raise ValueError('Atlas over 4096 px')
    print('Cloth atlas',w,h,len(charts),'charts',flush=True)
    image=np.full((h,w,4),[135,128,125,255],np.uint8)
    normal=np.full((h,w,3),[128,128,255],np.uint8)
    for c,x,y in layout:
        c.set(x,y,w,h)
        image[y:y+c.h,x:x+c.w]=c.albedo
        if c.detail is not None:normal[y:y+c.h,x:x+c.w]=c.detail
    for target,piece,indices in uvReplacements:target.uv[indices]=piece.uv
    Image.fromarray(image).save(directory/'cloth.webp',quality=83,alpha_quality=49,method=5)
    Image.fromarray(normal).resize((w//2,h//2),Image.Resampling.LANCZOS).save(directory/'weave.webp',quality=77,method=5)
    return page.uv[[0,2]].round(7).tolist()


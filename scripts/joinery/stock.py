"""Cut heathered wool, knit and linen. All panels use metres in the same
directions as the existing garment and cushion UVs. Only subpixel loft and
variation of the pile are here. All silhouette and contact is geometric.
"""
from pathlib import Path
import sys
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter

W,H=800,400
# x,y,width,height, starting UV in metres, metric width and height
CUTS={
    'bow':     (0,0,224,128,-.35,-.2,.7,.40),
    'chair':   (0,128,224,224,.7104,-.37,.74,.74),
    'left':    (224,0,288,112,-.717,.174,1.136,.448),
    'right':   (224,112,288,112,.354,.486,1.136,.448),
    'tick':    (224,224,144,144,-.028,-.027,.509,.498),
    'knit':    (512,0,240,224,-.32,-.042,.64,.663),
    'pad':     (368,224,432,144,-1.26,-.71,2.17,.68),
    'boxing':  (0,368,800,32,-.045,-.055,5.47,.22),
}
def bell(t):return np.exp(-t*t)
def smooth(t):
    t=t.clip(0.,1.)
    return t*t*(3-2*t)
def press(name,seed):
    i,j,n,m,u,v,w,h=CUTS[name]
    du,dv=w/n,h/m
    y,x=np.indices((m,n))
    x=u+(x+.5)*du;y=v+(y+.5)*dv
    rng=np.random.default_rng(seed)
    def weight(a,b):
        field=gaussian_filter(rng.normal(size=(m,n)),(b/dv,a/du),mode='wrap')
        return (field-field.mean())/field.std()
    # The two partially blended lots give flecks several loops long. A
    # slowly drifting proportion changes from shuttle to shuttle. Knitted
    # courses have only one feed. The picked pattern is in the finer maps.
    warp=weight(.0013,.010)
    weft=weight(.014,.0015)
    slubs=weight(.0026,.0021)
    bobbin=weight(.017,.016)
    takeup=weight(.037,.0041)
    tow=.025*warp+.019*weft+.060*slubs+.016*bobbin+.011*takeup
    if name=='knit':tow=.016*weft+.071*warp+.044*slubs+.021*bobbin+.017*takeup
    if name=='tick':tow*=.61
    if name=='boxing':tow*=.68
    # A crease cuts into the raised pile and pushes up the neighbouring
    # fibres. Heights in mm. Support and welt remain at their sampled mesh.
    height=np.zeros((m,n));pressure=np.zeros_like(height)
    def crease(a,b,length,width,angle,depth,curve=.08):
        c,s=np.cos(angle),np.sin(angle)
        t=((x-a)*c+(y-b)*s)/length
        z=((y-b)*c-(x-a)*s-(curve*length)*t*t)/width
        pinch=-bell(z)+.39*bell((z-1.45)*.77)+.23*bell((z+1.8)*.61)
        height[:]+=depth*pinch*bell(1.28*t)
    def fan(a,b,angle,span,pitch=.017):
        q=rng.uniform(-.37,.37)
        for k in range(-2,3):
            phi=angle+q*.32-.09*k+rng.uniform(-.07,.07)
            along=span*rng.uniform(.31,.64)
            cross=k*pitch*rng.uniform(.71,1.19)
            u=a+along*np.cos(phi)-cross*np.sin(phi)
            v=b+along*np.sin(phi)+cross*np.cos(phi)
            crease(u,v,along*rng.uniform(1.12,1.91),rng.uniform(.0041,.0084),
                  phi,rng.uniform(.43,1.43),rng.uniform(-.16,.16))
    def push(u,v,w,h,k):
        pressure[:]+=k*bell((x-u)/w)*bell((y-v)/h)
    if name=='bow':
        push(-.009,-.032,.179,.097,1.13)
        push(.071,-.093,.16,.039,.48)
        fan(-.182,-.144,1.1,.135)
        fan(-.264,.086,-.56,.092)
        fan(.083,-.143,1.92,.061)
        fan(.226,.14,-2.11,.103)
        crease(-.09,-.068,.108,.0074,.25,.71,-.28)
        crease(.028,-.081,.086,.008,.08,.47,.14)
        edge=np.minimum(.283-np.abs(x),.142-np.abs(y))
    elif name=='chair':
        x-=1.0804
        for a in (-.108,.086):
            push(a,.028,.104,.189,.99)
            fan(a*1.72,.269,-1.57+a*3,.132)
            fan(a*2.7,-.086,1.62+np.sign(a)*1.4,.135)
            fan(.084*np.sign(a),-.255,1.63,.076)
        edge=np.minimum(.289-np.abs(x),.274-np.abs(y))
    elif name=='pad':
        for a,p in [(-.69,1.),(.31,.63)]:
            push(a,-.376,.267,.16,p)
            for s in (-1,1):
                fan(a+s*.18,-.649,1.6+s*.63,.178)
                fan(a+s*.218,-.173,-1.57-s*.41,.157)
            crease(a-.045,-.576,.169,.01,-.07,p*.53,.23)
        edge=np.minimum(1.048-np.abs(x+.172),.29-np.abs(y+.368))
    elif name in ('left','right'):
        x-=(-.149 if name=='left' else .922)
        y-=(.208 if name=='left' else .520)
        push(.039,.122,.234,.14,1.10)
        for s in (-1,1):
            fan(.348*s,.008,1.56+s*.39,.134)
            fan(.522*s,.19,1.7+s*1.31,.138)
        edge=np.minimum(.532-np.abs(x),np.minimum(y,.37-y))
    elif name=='tick':
        for a in (.073,.321):
            fan(a,.032,1.26+a,.137)
        fan(.014,.324,-.37,.083)
        fan(.43,.351,-2.4,.105)
        edge=np.minimum(.226-np.abs(x-.226),.222-np.abs(y-.222))
    elif name=='knit':
        # Short shifts of the knit near the linked shoulder and waist.
        for a in (-.228,.18):fan(a,.063,1.67+2*a,.121)
        fan(-.09,.522,-1.36,.087)
        push(.004,.532,.162,.034,.32)
        edge=np.minimum(.279-np.abs(x),np.minimum(y,.565-y))
    else:
        # Broad seat pressure leaves the pile just above the lower piping.
        for a in (.566,1.59):
            push(a,.068,.25,.037,.76)
            fan(a+.126,.08,-1.84,.061,.022)
        edge=np.minimum(y,.11-y)
    if name in ('bow','chair'):
        # Wadding gathers just inside the seam, at the end of the boxing.
        pin=.006+.00096*weight(.017,.013)
        height+=.81*bell((edge-.016)/.011)-.59*bell((edge-pin)/.0047)
    hem=smooth(edge/.013)
    pressure=np.minimum(pressure,1)
    height=height*hem
    # Small hills from uneven take-up sit below the seam-scale geometry.
    height+=hem*(.053*warp+.067*weft+.038*slubs)
    dy,dx=np.gradient(height*.001,dv,du)
    # Sky fraction of the short hollows, evaluated in the local tangent.
    # At slope r the blocked part of a cosine hemisphere is r²/(1+r²).
    # Keep this separate from yarn reflectance.
    block=np.zeros_like(x)
    for a,b in [(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1),(1,-1)]:
        slope=0.
        for k in (1,2,3,5,8):
            dist=k*np.hypot(a*du,b*dv)
            dh=np.roll(height,(-b*k,-a*k),(0,1))-height
            slope=np.maximum(slope,(.001*dh-k*(dx*a*du+dy*b*dv))/dist)
        block+=slope*slope/(1+slope*slope)/8.

    # The raised nap wears flat at the low points and close to the welt.
    gloss=.084*bell((edge-.012)/.014)-.074*pressure
    colour=tow*(1-.19*pressure)+gloss
    colour-=colour.mean()
    cover=smooth(np.minimum.reduce([x*0+np.arange(n)[None,:],x*0+(n-1-np.arange(n)[None,:]),
       y*0+np.arange(m)[:,None],y*0+(m-1-np.arange(m)[:,None])])/3)
    # Put tone on luma. Subsampled WebP chroma can carry broad slopes.
    red,blue=-dx/.68,-dy/.68
    green=-(.299*red+.114*blue)/.587
    data=(np.dstack((red,green,blue))+(colour/1.32)[...,None])*cover[...,None]
    print(name,'mm range',height.min().round(3),height.max().round(3),'slopes',np.max(np.hypot(dx,dy)).round(3),
        'colour deviation',colour.std().round(3),'clipped %',np.mean(abs(data)>.5).round(5)*100)
    return np.dstack((data,127./255.-np.rint(255*block*cover)/255.))

def build(dest):
    field=np.zeros((H,W,4));field[...,3]=127./255.
    count=np.zeros((H,W))
    for k,(name,(x,y,w,h,*_)) in enumerate(CUTS.items()):
        field[y:y+h,x:x+w]=press(name,25675+k)
        count[y:y+h,x:x+w]+=1
    assert count.max()==1
    dest.mkdir(exist_ok=True,parents=True)
    im=Image.fromarray(np.rint(128+255*field).clip(0,255).astype('uint8'))
    for key,image in [('carded',im),('carded-small',im.resize((W//2,H//2),Image.Resampling.LANCZOS))]:
        name=dest/(key+'.webp')
        image.save(name,quality=86,method=6)
        a=np.asarray(Image.open(name)).astype(float)
        print(name,name.stat().st_size,'mean',a.mean((0,1)).round(3),'rms error',np.sqrt(((a-np.asarray(image))**2).mean((0,1))).round(3))

if __name__=='__main__':
    build(Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[2]/'public'/'home')

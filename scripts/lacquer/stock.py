"""Unlit finishing marks in metres. One scalar per texel, centred on 128."""
from pathlib import Path
import sys
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image

rng = np.random.default_rng(38113)
def field(width, height, spacing, ox, oy):
    x = ox + (np.arange(width)+.5)*spacing
    y = oy + (np.arange(height)+.5)*spacing
    def noise(radius, ry=None):
        scale = ((ry or radius)/spacing,radius/spacing)
        a = gaussian_filter(rng.normal(size=(height,width)),scale)
        return (a-a.mean())/a.std()
    return (*np.meshgrid(x, y), noise)

def bell(x):
    return np.exp(-x*x)

def blend(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)

def wash():
    # Work a damp edge with overlapping fans of a wide brush. A stroke
    # has a long sweep, the pressure of a heel and a feathered trailing end.
    h,w=384,1024
    pitch=9.6/w
    x,y,noise=field(w,h,pitch,-.8,-.18)
    shift=.015*noise(.044)+.005*noise(.017)
    f=.42*noise(.21)+.19*noise(.071)
    for side in [-1,1]:
        for _ in range(1170):
            i,j=rng.integers(w),rng.integers(h)
            q=np.s_[max(0,j-60):j+61,max(0,i-60):i+61]
            u=x[q]-x[j,i];v=y[q]-y[j,i]
            angle=side*rng.normal(.98,.34)
            c,s=np.cos(angle),np.sin(angle)
            t=(u*c+v*s)/rng.uniform(.16,.38)
            across=(v*c-u*s+rng.normal(.051,.035)*t*t+shift[q]) /rng.uniform(.047,.124)
            pressure=(.78-.26*t)*blend((1.-np.abs(t))*2)
            edge=blend((1.1-np.abs(across))*2.6)
            tone=rng.normal(0,.46)+.10*np.sin(across*13.)+.15*bell((across+.79)/.16)
            f[q]+=pressure*edge*(tone-.67*f[q])
    f=gaussian_filter(f,.76)+.12*noise(.019)+.067*noise(.0063)
    return .28*(f-f.mean())/f.std()

def pulls():
    x,y,noise=field(1024,128,2.65/1024,-1.325,-.165625)
    # Repeated grasp at the top of the inside bevel. Follow the curved
    # corners of the slots, with more pressure on the two middle fingers.
    f=.12*noise(.139,.040)+.084*noise(.048,.008)+.044*noise(.013,.0028)
    grain=noise(.038,.004)
    dry=bell((y+.104)/.008)
    f-=.19*dry*(1+.31*grain)
    for cx,side,weight in [(-.835,-1,.82),(0,1,1),(.835,1,.47)]:
        u=x-cx;v=y-.061
        edge=np.hypot(np.maximum(np.abs(u)-.046,0),v)-.011
        finger=bell((u-.007*side)/.052)
        polish=bell((edge-.0008)/.008)*finger
        palm=bell((v-.02+u*.1)/.013)*bell((u-.011*side)/.039)
        f+=weight*(.88*polish+.34*palm)*(1+.15*grain)
        # A soft rub just below the opening where the thumb rests.
        f+=weight*.24*bell((u+.028*side)/.017)*bell((v+.02)/.011)
    return f-f.mean()

def fabric(piece):
    if piece=='top':
        x,y,noise=field(768,224,2.216/768,-1.28,-.6911666667)
        edge=np.minimum(1.048-np.abs(x+.172), .290-np.abs(y+.368))
    elif piece=='box':
        x,y,noise=field(1024,32,5.47/1024,-.045,-.03046875)
        edge=np.minimum(y,.11-y)
    else:
        x,y,noise=field(256,224,.564/256,-.0555,-.02475)
        edge=np.minimum(.2265-np.abs(x-.2265),.222-np.abs(y-.222))
    # A shallow ridge of surplus cloth forms wherever a seam arrests
    # strain. Folds taper under tension towards a person's sitting place.
    f=.035*noise(.007,.011)
    def crease(a,b,angle,length,width,lift,curve):
        c,s=np.cos(angle),np.sin(angle)
        t=((x-a)*c+(y-b)*s)/length
        v=((y-b)*c-(x-a)*s+curve*length*t*t)/width
        f[:]+=lift*(.58*bell((v+1.38)/1.24)-bell(v)+.34*bell((v-1.7)/1.17))*bell(t)
    def fan(a,b,angle,length,splay):
        for k in [-1,0,1]:
            offset=rng.normal(k*.036,.005)
            r=angle+splay*k+rng.normal(0,.13)
            l=length*rng.uniform(.54,1.12)
            crease(a+.45*l*np.cos(r)-offset*np.sin(angle),b+.45*l*np.sin(r)+offset*np.cos(angle),
                   r,l*.69,rng.uniform(.005,.011),rng.uniform(.42,.92),rng.normal(0,.105))
    if piece=='top':
        for u,w in [(-.69,1),(.31,.73)]:
            for side in [-1,1]:
                fan(u+.19*side,-.657,1.57+side*.59,.155*w,-.18)
                fan(u+.27*side,-.212,-1.57-side*.76,.107*w,.155)
            crease(u+.008,-.596,.136,.132,.012,.43,.135)
        fan(-1.187,-.425,-.59,.148,.25)
        f+=.27*bell((edge-.018)/.010)
    elif piece=='box':
        for x0 in [.504,.691,1.42,1.688]:
            fan(x0,.103,-1.61,.057,.12)
        f+=.19*bell((edge-.024)/.008)-.16*bell((edge-.015)/.007)
    else:
        fan(.053,.012,.91,.142,-.216)
        fan(.377,.005,2.06,.153,-.22)
        fan(.44,.265,2.47,.069,.19)
        crease(.214,.081,.141,.071,.011,.46,-.169)
    return f*blend(edge/.014)

def generate(root):
    root.mkdir(parents=True,exist_ok=True)
    stock=np.zeros((768,1024))
    stock[:384]=wash()
    stock[384:512]=pulls()
    stock[512:736,:768]=fabric('top')
    stock[512:736,768:]=fabric('tick')
    stock[736:]=fabric('box')
    assert np.isfinite(stock).all()
    assert (np.abs(stock)>1).mean()<.002
    full=Image.fromarray(np.clip(np.rint(128+stock*127),0,255).astype('u1'))
    for name,image in [('rub',full),('rub-small',full.resize((512,384),Image.Resampling.LANCZOS))]:
        p=root/(name+'.webp')
        image.save(p,format='WebP',quality=84,method=6)
        samples=np.asarray(Image.open(p).convert('L')).astype(float)
        print(name,p.stat().st_size,'bytes', 'decoded wall mean',round(samples[:len(samples)//2].mean(),3))
        assert abs(samples[:len(samples)//2].mean()-128)<.6
        # Test the actual filtered values on the 7 mm band above each
        # milled opening and on untouched timber beside it.
        v,u=np.indices(samples.shape)
        scale=2.65/samples.shape[1]
        dx=(u+.5-samples.shape[1]*.5)*scale
        dy=(v+.5-samples.shape[0]*(448/768))*scale
        for centre in [-.835,0,.835]:
            du=np.abs(dx-centre)
            grip=samples[(du<.045)&(dy>=.072)&(dy<.079)].mean()
            face=samples[(du>.09)&(du<.37)&(np.abs(dy)<.075)].mean()
            assert grip>face>0
            print('drawer',centre,'roughness change',round(-.195*(grip-face)/127,4))

if __name__=='__main__':
    generate(Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[2]/'public/library')

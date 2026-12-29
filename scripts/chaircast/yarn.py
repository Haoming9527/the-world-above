"""Small seamless colour and relief plates woven at ~12 px per stitch."""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter

n=768
length=.096
seed=np.random.default_rng(6237)
def fibres(b,a):
    f=gaussian_filter(seed.normal(size=(n,n)),sigma=(b,a),mode='wrap')
    return f/f.std()
def bake(out):
    def save(x,name):
        x=np.clip(np.rint(x*255),0,255).astype(np.uint8)
        im=Image.fromarray(x)
        im=im.resize((384,384),Image.Resampling.LANCZOS)
        im.save(out/(name+'.webp'),quality=89,method=6)
    def mix(a,b,t):return a+(b-a)*t
    y,x=np.indices((n,n),dtype=float)/n
    # Heathered 2x2 rib. Two raised knitted columns alternate with two
    # recessed purl columns. Courses are 2.67 mm, wales 3 mm at rest.
    xx=x*32+.065*fibres(64,27)+.021*fibres(7,9)
    yy=y*36+.070*fibres(22,42)+.022*fibres(7,7)
    tau=2*np.pi
    rib=.5+.5*np.cos(tau*xx/4)
    rib=np.clip(.035+1.3*rib,0,1)
    def yarn(phase):
        h=((xx+.5)%1)-.5
        theta=tau*(yy+.09*np.sin(xx*tau/12)) 
        line=np.abs(h)-.225-.084*np.cos(theta+phase)
        strand=np.exp(-(line/.157)**2)
        chevron=(.5+.5*np.cos(tau*(yy+np.abs(h)*1.08)))
        return strand*(.6+.4*chevron)+.15*chevron
    purl=np.maximum(.57*yarn(np.pi),(.5+.5*np.cos(tau*(yy+.16*np.sin(tau*xx))))**2)
    peak=yarn(0)
    ridge=mix(purl,peak,rib)
    # Short down softens the dark interstices. Longer fibres follow the ply.
    nap=fibres(.51,.53)
    slubs=fibres(2.4,.9)
    twist=np.sin(tau*(yy*4+xx*6))*ridge
    heather=1.02+.014*fibres(25,31)+.022*fibres(5,18)+.031*fibres(2.3,1.6)
    relief=.443*ridge+.60*rib+.021*slubs+.019*nap+.041*twist
    grey=np.clip(.602+.243*ridge+.139*rib+.043*slubs+.062*nap+.038*twist,0,1)
    tint=(grey*heather)[:,:,None]*np.array([1.013,1.,.986])
    texel=length*1e3/n
    normal=np.stack([-(np.roll(relief,-1,1)-np.roll(relief,1,1))/(2*texel),
                       (np.roll(relief,-1,0)-np.roll(relief,1,0))/(2*texel),np.ones_like(relief)],axis=-1)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    save(tint,'marled')
    save(normal*.5+.5,'stitch')
if __name__=='__main__':
    out=Path(__file__).resolve().parents[2]/'public/chaircast'
    out.mkdir(parents=True,exist_ok=True)
    bake(out)

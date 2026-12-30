"""Independent optical reference from unjittered subcells and a finite sensor."""
import json
import sys
import numpy as np
from pathlib import Path
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.special import erf
Y=np.array([.2126,.7152,.0722])
read_json=lambda f:json.loads(f.read_text())
rms=lambda x:np.sqrt(np.mean(np.square(x,dtype=float)))
mix=lambda a,b,t:a+t*(b-a)
smooth=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
def load16(file,w,h):
    data=np.fromfile(file,dtype='<f2')
    img=data.reshape(-1,h,w,4)[:,::-1,:,:]
    assert np.isfinite(img).all(),file
    return img
def save(img,where):
    Image.fromarray(np.clip(np.rint(img),0,255).astype(np.uint8)).save(where)
def coords(width,height,x=0,y=0):
    rows,cols=np.indices((height,width))
    return np.stack((cols+x+.5,rows+y+.5),axis=-1)
def readRGB(tex,uv):
    h,w=tex.shape[:2]
    coords=(uv*np.array([w,h])-.5).transpose(2,0,1)[::-1]
    return np.stack([map_coordinates(channel,coords,mode='nearest',order=1) for channel in tex.astype(float).transpose(2,0,1)[:3]],axis=-1)
def diffracted(pos,sun):
    # Sensor coordinates here count positive y downwards, with optical
    # centre measured from the bottom in the camera's own coordinates.
    cx,cy,sx,sy=sun['gate']
    x=(pos[...,0]-cx)*sx
    y=(1-pos[...,1]-cy)*sy
    r2=x*x+y*y
    a,b,s1,s2=sun['stop']
    def wing(w,n):
        return (n-1)/(np.pi*w)*(1+r2/w)**(-n)
    power=.033*wing(s1,1.71)+.017*wing(s2,1.56)
    radius=np.sqrt(a*a+.000841*r2)
    phi=np.arctan2(.199709,.979855)
    area=0
    for i in range(7):
        angle=phi+i*2*np.pi/7
        chord=np.maximum(0.,1-((x*np.cos(angle)+y*np.sin(angle))/radius)**2)
        area+=1.08*np.sqrt(chord)+(.23*np.pi)*chord
    line=area*b/(radius*(r2+radius**2))
    through=(1-smooth((r2-.16)/.20))[...,None]*sun['incident']
    return through*(power[...,None]+line[...,None]*[.000610,.000545,.000462])
def transfer(rgb,light,pos,shape,glow,stray=True,dither=False):
    p=pos/shape
    d=(p-.5)*[1,.77]
    v=1-.44*np.sum(d**2,axis=-1,keepdims=True)
    L=rgb+light['veil']*readRGB(glow,p) if stray else rgb
    if stray and light.get('sun'):
        L=L+diffracted(p,light['sun'])
    L=np.maximum(L*(2**light['ev']*v)*light['white'],0)
    if 'shoulder' in light:
        knee,strength=light['shoulder']
        L=L*(1+(L.max(axis=-1,keepdims=True)/knee)**3)**(-strength/3.)
    L=L**1.035
    # AgX matrices and transfer from Three.js r188 tonemapping_pars_fragment, MIT.
    # Matrix columns in GLSL storage order. Multiplication here uses row vectors.
    rec=np.array([[.6274,.0691,.0164],[.3293,.9195,.088],[.0433,.0113,.8956]])
    inset=np.array([[.856627153315983,.137318972929847,.11189821299995],
                    [.095121240538159,.761241990602591,.07679941860319],
                    [.048251606145858,.101439036467562,.81130236839686]])
    outset=np.array([[1.12710058181444,-.141329763498438,-.141329763498438],
                     [-.110606643096603,1.15782370221627,-.110606643096603],
                     [-.016493938717835,-.016493938717834,1.25193640659504]])
    srgb=np.array([[1.6605,-.1246,-.0182],[-.5876,1.1329,-.1006],[-.0728,-.0083,1.1187]])
    c=np.clip((np.log2(np.maximum(1.e-10,L@rec@inset))+12.47393)/16.499999,0,1)
    f=15.5*c**6-40.14*c**5+31.96*c**4-6.868*c**3+.4298*c**2+.1191*c-.00232
    q=np.clip(np.maximum(f@outset,0)**2.2@srgb,0,1)
    c=np.where(q<=.0031308,12.92*q,1.055*q**.41666-.055)
    printColor=[.021,.024,.03]+smooth((c-.055)/(.976-.055))*[.977,.974,.97]
    c=mix(c,printColor,light['print'])
    c=mix((c@Y)[...,None],c,light['sat'])
    if dither:
        ij=pos.astype(np.float32)*[1,-1]+[0,shape[1]]
        pixel=(ij+np.floor(np.float32(light['uTime'])*np.float32(24))%101).astype(np.float32)
        a=pixel@np.array([.06711056,.00583715],dtype=np.float32)
        g=(np.float32(52.982)*(a%1))%1-.5
        c+=g[...,None]*.007
    return np.clip(c*255,0,255)
class Plate:
    def __init__(self,folder,reference=True):
        self.path=Path(folder)
        self.config=read_json(self.path/'status.json')
        self.log=read_json(self.path/'route.json')
        self.frames=self.log['route']
        self.nfull=self.log['frame']
        self.tag=self.path.name
        self.shape=np.array(self.log['size'])
        self.box=self.config['refBox'].copy()
        # The saved plate ends at x=852. Discard rays outside it.
        self.box[2]=min(self.box[2],self.config["historyBox"][0]+self.config["historyBox"][2]-self.box[0])
        self.hbox=self.config['historyBox']
        x,y,w,h=self.box
        u,v,a,b=self.hbox
        self.pos=coords(w,h,x,y)
        self.grid=coords(a,b,u,v)
        self.subset=np.s_[y-v:y-v+h,x-u:x-u+w]
        self.film=load16(self.path/('live-%d.f16'%self.nfull),a,b)[0].astype(np.float32)
        raw=self.path/('sharp-%d.f16'%self.nfull)
        self.sharp=load16(raw,a,b)[0].astype(np.float32) if raw.exists() else None
        self.glow=load16(self.path/'glow.f16',*self.log['glow'])[0,...,:3]
        actual=self.path/'actual.png'
        self.img=np.array(Image.open(actual).convert('RGB').crop((x,y,x+w,y+h)),dtype=float)
        self.lens=(self.pos-.5*self.shape)*2/max(self.shape)
        if reference:
            self.reference()
    def modes(self):
        if self.tag=='touch':
            upper={} if self.box[1]>685 else dict(
                bird=(212,698,245,731),feet=(220,714,243,729),
                railtop=(29,709,263,743),sunrail=(250,713,343,737),
                posttop=(148,721,184,850),landing=(340,692,414,732),
                span=(400,744,471,798),grove=(19,646,185,708),
                ripples=(242,760,323,850),walk=(180,884,455,912))
            return dict(**upper,roof=(145,856,325,893),lip=(184,872,302,892),pier=(176,884,417,909),
                wall=(240,934,392,951),boxes=(225,915,457,953),
                post=(148,854,180,979),rail=(86,956,467,989),leaves=(203,851,321,922),pavement=(78,905,232,946),
                pad=(185,906,228,936),metal=(189,946,264,978))
        if self.tag=='desktop':
            return dict(bird=(614,965,704,1035),head=(667,964,703,991),rim=(673,968,699,980),tail=(616,1007,660,1034),
                breast=(664,986,695,1013),feet=(644,1007,704,1034),rail=(689,1011,852,1051),
                wake=(574,916,713,959),wave=(713,956,844,1008),aft=(718,895,819,923))
        if self.tag=='print':
            return dict(bird=(1228,1930,1408,2070),head=(1334,1928,1406,1982),tail=(1232,2014,1320,2068),
                breast=(1328,1972,1390,2026),feet=(1288,2014,1408,2068),rail=(1378,2022,1468,2102))
        return dict(all=(0,0,*self.shape))
    def crop(self,rect):
        x,y,w,h=self.box
        u,v,a,b=rect
        return np.s_[max(v-y,0):min(b-y,h),max(u-x,0):min(a-x,w)]
    def display(self,rgb,**kw):
        if rgb.shape[:2]==self.grid.shape[:2]:rgb=rgb[self.subset]
        return transfer(rgb[...,:3],self.log,self.pos,self.shape,self.glow,**kw)
    def reference(self,external=None,prefix=''):
        x,y,w,h=self.box
        path=self.path if external is None else Path(external)
        n=read_json(path/(prefix+'reference.json'))['samples']
        self.n=n
        self.rays=np.empty((h,n,w,n,4),np.float32)
        count=0
        for file in path.glob(prefix+'samples-*.f16'):
            j,i=map(int,file.stem[len(prefix):].split('-')[1:])
            if i>=n or j>=n:continue
            piece=load16(file,self.config["refBox"][2],h)[:,:,:w,:]
            self.rays[:,n-1-j,:,i:i+len(piece),:]=piece.transpose(1,2,0,3)
            count+=len(piece)
        assert count==n*n
        self.high=self.rays.reshape(h*n,w*n,4)
        self.mean=self.rays.mean(axis=(1,3))
        return self
    def exact(self,split=.221,s=0.252,fringe=.052,cells=1.0):
        # Integrate radiance from uniformly spaced pupil samples against the
        # convolution of a square pixel, two separated spots per axis and a
        # Gaussian approximation for the remaining optical spread.
        n=self.n
        h,w=self.pos.shape[:2]
        image=self.lens
        height2=(image**2).sum(axis=-1)
        drift=height2[...,None]*image*fringe*min(1.7,max(self.shape)/1920)
        delta=drift[:,:,None,:]*np.array([-.91,0.,1.])[None,None,:,None]
        hot=lambda x:erf(x/(np.sqrt(2)*s))*.5
        def kernel(x):
            return (.5*(hot(x+.5*cells-split)-hot(x-.5*cells-split)
                        +hot(x+.5*cells+split)-hot(x-.5*cells+split)))/cells
        # All samples are at cell centres. The first source axis increases
        # downwards. Both lateral components are converted once.
        r=2
        buf=np.pad(self.high[:,:,:3],((n*r,n*r),(n*r,n*r),(0,0)),mode='edge')
        # Field term varies slowly on this scale. Apply separable weights.
        q=np.arange(-r*n,(r+1)*n)/n+.5/n-.5
        dy=[kernel((x-delta[...,1]).astype(np.float32)) for x in q]
        dx=[kernel((x-delta[...,0]).astype(np.float32)) for x in q]
        # Evaluate the narrow kernel in two steps. Lateral separation is
        # computed at the centre of the nearest source row in the first step.
        ax=np.zeros(((h+2*r)*n,w,3),dtype=np.float32)
        for i,t in enumerate(dx):
            wi=np.repeat(np.pad(t,((r,r),(0,0),(0,0)),mode='edge'),n,axis=0)/n
            ax+=buf[:,i:i+w*n:n,:]*wi
        out=np.zeros((h,w,3),dtype=np.float32)
        for j,t in enumerate(dy):out+=ax[j:j+h*n:n,:,:]*t/n
        return out

def high_pass(img):
    return img-gaussian_filter(img,(.84,.84),mode='nearest')
def serration(ref,ours):
    # Second difference along the reference contour at its strongest edges.
    gy,gx=np.gradient(ref);m=np.hypot(gy,gx)
    select=(m>=np.percentile(m,80))
    tangent=np.stack((gx,-gy),axis=0)/np.maximum(m,.001)
    grid=np.indices(m.shape)
    def dd(x):
        f=lambda c:map_coordinates(x,grid+tangent*c,order=1,mode='nearest')
        return np.abs(f(-1)+f(1)-2*x)
    return rms(dd(ours-ref)[select])


def report(reference_path,others):
    p=Plate(reference_path)
    exposures=[p]
    for folder in others:
        if not (folder/'route.json').exists():
            continue
        q=Plate(folder,False)
        for key in ('frame','uTime','eye','matrix','projection','size'):
            assert np.allclose(p.log[key],q.log[key]),(folder,key)
        assert q.box==p.box
        exposures.append(q)
    target=p.exact()
    displayed=p.display(target)
    save(displayed,p.path/'integrated.png')
    print(p.tag,len(exposures),'exposures,',p.n**2,'reference samples')
    for q in exposures:
        error=rms(q.display(q.film,dither=True)-q.img)
        print(q.path,'display transfer check',round(error,3),'levels RMS')
        save(p.display(q.film),q.path/'same-exposure.png')
    print('Subject    Capture                RMS  Contour   Detail    Energy')
    results={}
    for label,rectangle in p.modes().items():
        r=p.crop(rectangle)
        goal=displayed[r]@Y
        energy=(target[r]@Y).mean()
        results[label]={}
        for q in exposures:
            subset=q.film[q.subset][r][...,:3]
            measured=p.display(q.film)[r]@Y
            entry=dict(rms=float(rms(measured-goal)),
                contour=float(serration(goal,measured)),
                detail=float(rms(high_pass(measured))/max(.001,rms(high_pass(goal)))),
                energy=float((subset@Y).mean()/max(1e-7,energy)-1))
            results[label][str(q.path)]=entry
            print(f"{label:10s} {q.path.parent.name:17s} {entry['rms']:6.3f} {entry['contour']:8.3f} "
                  f"{entry['detail']:8.3f} {entry['energy']:+8.2%}")
    (p.path/'measurements.json').write_text(json.dumps(results,indent=2))

if __name__=='__main__':
    root,*alternates=map(Path,sys.argv[1:])
    targets=[d for d in root.iterdir() if (d/'reference.json').exists()]
    if not targets:
        raise ValueError('The first directory must include a record with reference rays.')
    for folder in sorted(targets):
        report(folder,[path/folder.name for path in alternates])

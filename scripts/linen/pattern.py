"""Relax two cut lengths of semi-sheer linen suspended on the inner track."""
import ctypes as ct
import os
from pathlib import Path
from time import perf_counter

os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"
import numpy as np
from scipy.optimize import minimize

DU = .0122
TOP, LENGTH = 2.908, 2.938
V = np.array([0, .014, .029, .049, .073, .096, .122, .151, .186, .233, .29,
              .355, .425, *np.linspace(.50, 2.525, 29), 2.60, 2.667, 2.723,
              2.77, 2.804, 2.831, 2.849, 2.864, 2.877, 2.889, 2.899, 2.908, 2.916, 2.923, 2.929, 2.934, LENGTH])
P, Q, TAIL = 12, 20, 3
PER = P + Q
ANCHOR, TRACK = 3.826, -3.507

def smooth(a, b, x):
    y = np.clip((x-a)/(b-a), 0, 1)
    return y*y*(3.-2.*y)

def arc(length, count, k):
    # Equally spaced, inextensible segments. k controls the bend radius.
    phase = np.tanh(k * (np.arange(count)+.5-count*.5) * (2./count))
    low, high = 0., 1.851
    for _ in range(26):
        angle = .5*(low+high)
        if np.cos(angle*phase).sum()*DU > length:
            low = angle
        else:
            high = angle
    a = .5*(low+high)*phase
    return DU*np.cumsum(np.column_stack((np.cos(a), np.sin(a))), axis=0)

def targets(side, gather):
    west = side < 0
    n = 11 if west else 10
    lead = 1.37 if west else 1.62
    span = ANCHOR - 3.933 + (3.933-lead)*(1.-gather*.61)
    m = PER*n + P+2*TAIL+1
    rng = np.random.default_rng(13815 if west else 66876)
    stop = np.arange(n+1)
    phase = 1.81 if west else .14
    # The guide rail allows irregular intervals. The pieces between pockets all
    # contain the same yardage, so narrower bays have deeper return folds.
    drift = rng.uniform(-.15,.15,n)
    drift += np.sin(1.65*np.arange(n)+phase)*.082
    drift -= drift.mean()
    memory = rng.uniform(-.42,.42,n)
    memory += .35*np.sin(1.71*np.arange(n)+phase)
    memory -= memory.mean()
    shape = rng.uniform(.1,2.4,n+1)
    off = rng.uniform(-.8,1.0,n+1)
    tilt = rng.uniform(-.9,.9,n+1)
    tips = rng.uniform(-.8,.8,n+1)
    pucker = rng.uniform(.73,1.41,n+1)
    width = np.linspace(0,1,m)
    # Warp shrinkage and the heel of the last pull vary along the foot.
    # A long edge return and a broad high spot keep the weighted turn
    # from buckling as a series of identical cusps.
    wmet = width*(m-1)*DU
    cut = 1.+.0031*np.sin(width*15+phase)+.0023*np.sin(width*41+1.8*phase)
    cut += .0029*smooth(.86,1.,width)+.0017*np.cos(8.7*wmet+1.63)
    cut += .0017*np.sin(width*6.63+phase)
    set_across = np.interp(width*PER*n,stop*PER,tilt)
    creep = rng.uniform(-1.,1.,n+1)
    dent = rng.uniform(-1.,1.,n+1)
    wash = rng.uniform(.019,.061,n+1)
    wash[-1]=.034
    a = np.empty((len(V),m,3))
    k = np.zeros_like(a)
    pin = np.zeros((len(V),m),dtype=bool)
    # stitch line where each small hook pierces the rear of the double pleat
    hooks = TAIL + P//2 + stop*PER
    pin[0,hooks] = True
    column = np.arange(m)
    near = np.min(abs(column[:,None]-hooks),axis=1)
    for r,s in enumerate(V):
        depth = s/LENGTH
        release = smooth(.075,.82,s)
        pocket = smooth(-.038,.082,s)*(1.-smooth(.082,.19,s))
        sw = smooth(.11,2.45,s)
        heel = smooth(2.679,2.941,s)
        # A breeze and the drag of the hem displace the lower edge. Lateral
        # travel of each pocket stays tied to the projection used by the room.
        inside = sw*(.059+.020*np.sin(2.78*s+phase))
        outside = sw*(.024+.009*np.cos(2.1*s+phase))
        border = .023-.007*gather
        available = span+inside-outside-2*border
        extra = 1.22*memory*smooth(.154,2.72,s) + .155*np.sin(np.arange(n)*1.24+s*1.9+phase)*release
        extra+=.21*smooth(.92,2.54,s)*np.diff(creep)
        extra -= extra.mean()
        pitch = np.clip(1.+drift+extra*(1.-.45*gather),.38,1.67)
        pitch *= available / pitch.sum()
        # Header spacing cannot exceed the available cloth between pleats.
        # Preserve the total run while moving slack to adjacent pockets.
        for _ in range(6):
            excess=np.maximum(pitch-(.248+release*.055),0)
            pitch-=excess
            pitch+=(.3-pitch)*excess.sum()/(.3-pitch).sum()
        widths = np.r_[pitch[0],pitch[1:],pitch[-1]]
        centres = outside+border+np.r_[0.,np.cumsum(pitch)]
        end = release*(.031*np.sin(stop*1.57+s*1.62+phase)+.017*off+
                       .022*np.sin(.44*stop-2.04*s+phase))
        end += (stop/n)**3*sw*.069
        end += .016*np.sin(stop*2.7+1.64*s+phase)*sw
        end += .025*release + heel*.032*tips
        end += (.033*creep*np.cos(2.81*s+1.7*tilt)+.026*dent*np.sin(2.48*s+phase))*release
        end += .028*np.sin(1.04*stop+2.87*phase-.74*s)*sw
        end += .007*np.sin(s*8.55+stop*2.57)*sw
        end += .004*release*np.sin(s*20.14+stop*1.98)*np.sin(s*.8)
        end += .0045*tilt*(1.-release)
        end += .0019*np.sin(2.*stop+phase)*pocket
        end = np.clip(end,-.025-.025*(1.-gather),.126)
        pinch = .0275+.004*tilt-.0095*pocket
        # The longer the release, the more slack migrates from the sewn
        # double pleat to the field of the curtain.
        relaxed = np.clip((.443+.242*off+.126*np.sin(s*1.52+shape*4.1))*widths,
                          .011,.139)
        pinch += (relaxed-pinch)*smooth(.077,.71,s)
        shift = .011+.007*sw
        tail = .5*pinch[[0,-1]] + shift
        centres = tail[0]+outside+(span+inside-outside-tail.sum())*(centres-centres[0])/(centres[-1]-centres[0])
        # The hem drags against the boards as a panel is drawn. A broad
        # lateral set and a smaller counterfold persist after the pull.
        a1=(.082 if west else .067)*smooth(.134,1.334,s)*np.sin((1.55 if west else 1.38)*s+phase*.47-.221)
        a2=.025*smooth(.155,.873,s)*np.sin(1.861*s+phase)
        centres+=(1.-.68*gather)*(a1*np.sin(np.pi*stop/n)+a2*np.sin(2.*np.pi*stop/n))
        lo = centres-.5*pinch
        hi = centres+.5*pinch
        xz = []
        def knot(x,z):
            xz.append(np.array([x,z]))
        def add_arc(x,z,count,beta,sign):
            start=xz[-1]
            delta=np.array([x,z])-start
            dist=np.linalg.norm(delta)
            t=delta/dist
            normal=np.array([-t[1],t[0]])*sign
            shape=arc(dist,count,beta)
            shape[:,0]*=dist/shape[-1,0]
            line=shape[:,0,None]*t+shape[:,1,None]*normal
            xz.extend(start+line)
        # Turned side hems are two plies with a narrow second turn.
        knot(lo[0]-shift,end[0]+.033)
        add_arc(lo[0],end[0],TAIL,5.,1.)
        for j in range(n+1):
            frac=.5+.23*tilt[j]*release
            b=4.43+shape[j]
            # Blend the two sewn lobes to a free single fold as the stiff tape
            # ends. The physical solve releases the associated residual strain.
            z=end[j]
            start=len(xz)-1
            add_arc(lo[j]+pinch[j]*frac,z,P//2,b,-1.)
            add_arc(hi[j],z,P//2,b,-1.)
            extra=np.array(xz[start+1:])
            del xz[start+1:]
            add_arc(hi[j],z,P,2.8+pucker[j]+gather*4.,-1.)
            w=smooth(.079,.465+.35*pucker[j],s)*np.clip(1.04+.21*off[j],.77,1.)
            xz[start+1:]=extra*(1.-w)+w*np.array(xz[start+1:])
            if j<n:
                add_arc(lo[j+1],end[j+1],Q,2.04+shape[j]+gather*4.31,1.)
        add_arc(hi[n]+shift,end[n]+.033,TAIL,5.,-1.)
        a[r,:,0],a[r,:,2]=np.array(xz).T
        # Lateral rest from the last draw overlaps nearby pleats without
        # giving every return the same angle.
        bias=smooth(.12,1.014,s)*(.23+.151*set_across+.124*np.sin(wmet*4.517+.718*s+phase))
        lean=bias*(1.-smooth(2.733,2.911,s)*.48)*(.99-.26*gather)
        a[r,:,0]-=lean*a[r,:,2]*smooth(0,.18,wmet)*(1.-smooth(.91,1.,width))
        rest=smooth(.236,1.21,s)*(.022*np.sin(wmet*4.43+1.535*s+phase)
               +.015*np.sin(wmet*7.37-1.168*s+phase))
        a[r,:,0]+=rest*smooth(0,.18,wmet)*(1.-smooth(.87,1.,width))*(1.-.74*gather)
        # Slight droop between supports, unconstrained on the free edge.
        sag=.0036*np.sin(np.pi*near/PER)**2
        a[r,:,1]=TOP-s*cut-sag-.0017*np.sin(width*43.+phase)*release
        a[r,:,1]+=smooth(.04,.4,s)*.004
        a[r,:,2]+=heel*(.014*np.sin(width*91.+phase)+.011*np.sin(width*153.14+.4))
        a[r,:,2]+=.005*release*np.sin(80*width+4*s)*np.sin(26*width+7.1*s+phase)
        # The untrimmed drop has a 30 mm break at the floor. Small residual
        # bends and contact with the floor guide the weighted double turn into
        # loose alternating pockets, without prescribing the final silhouette.
        curl=smooth(2.692,2.924,s)
        line=(s-2.792)*46.4+phase
        p=width*53+phase
        kick=np.interp(width*PER*n,stop*PER,wash)
        a[r,:,2]+=curl*(1.-.75*smooth(.925,1.,width))*(.025*np.sin(line+1.77*np.sin(p))+.015*np.cos(1.4*line+p*2.3))
        a[r,:,2]+=smooth(2.82,LENGTH,s)*kick
        a[r,:,0]+=curl*(1.-.59*smooth(.923,1.,width))*(.018*np.sin(line*.64+p*.43)+.013*np.sin(line*1.1+p*1.61))
        a[r,:,1]+=smooth(2.782,LENGTH,s)*(.033+LENGTH*(cut-1.))
        a[r,:,0]+=.003*release*np.sin(width*59.-s*4.5)*np.sin(s*1.959)
        # Weak residual pressure for imperfectly ironed cloth, stiffer on the
        # header tape, edge seams and folded hem.
        k[r,:,0]=25.+32.*pocket+61.*heel
        k[r,:,2]=18.+22.*pocket+63.*heel
        k[r,:,0]+=420.*np.exp(-np.minimum(column,m-1-column)*.81)
        k[r,:,2]+=31.*np.exp(-np.minimum(column,m-1-column)*.51)
        k[r,:,:]+=np.array([8100.,6200.,8600.])[None,:]*(1.-smooth(.075,.109,s))
        k[r,:,:]+=np.array([1500.,500.,1400.])[None,:]*np.exp(-near[:,None]/3.)*pocket
    return a,k,pin,hooks,cut

def solve(side,gather,lib,steps=1350):
    t0=perf_counter()
    target,k,pins,hooks,cut = targets(side,gather)
    v=V
    n,m=target.shape[:2]
    evaluate=ct.CDLL(str(Path(lib).resolve())).membrane
    evaluate.restype=ct.c_double
    ptr=np.ctypeslib.ndpointer(dtype=np.float64,flags="C_CONTIGUOUS")
    evaluate.argtypes=[ct.c_int,ct.c_int,ct.c_double,*([ptr]*6)]
    precond=1/np.sqrt(530.*np.gradient(v)/DU + 750.*DU/np.gradient(v))
    scale=np.ascontiguousarray(precond[:,None,None]*(~pins)[:,:,None])
    def objective(raw):
        values=target+raw.reshape(target.shape)*scale
        grad=np.empty_like(values)
        f=evaluate(n,m,DU,v,cut,values,target,k,grad)
        return f,(scale*grad).ravel()
    result=minimize(objective,np.zeros(target.size),jac=True,method='L-BFGS-B',
                    options={'ftol':1.e-13,'maxcor':9,'maxiter':steps,'gtol':5.e-8})
    x=target+scale*result.x.reshape(target.shape)
    print('W' if side<0 else 'E',gather,'elapsed',round(perf_counter()-t0,2),
          'energy',round(result.fun,5),'iterations',result.nit,
          'grad',round(float(np.abs(result.jac).max()),7),flush=True)
    return x,hooks,cut

def metric(x,cut):
    ex=np.diff(x,axis=1)/DU
    ey=np.diff(x,axis=0)/np.diff(V)[:,None,None]/cut[None,:,None]
    norm=lambda v:np.linalg.norm(v,axis=-1)
    angle=(np.sum((ex[1:]+ex[:-1])*(ey[:,1:]+ey[:,:-1]),axis=-1)*.25)
    fmt=lambda x:np.round(np.percentile(x,[0,.1,1,50,99,99.9,100]),4)
    print('min, p0.1, p1, p50, p99, p99.9, max')
    print('weft',fmt(norm(ex)),'warp',fmt(norm(ey)),'shear',fmt(angle))
    print('planar dx/du',fmt(ex[...,0]),'dy/dv',fmt(-ey[...,1]))
    print('bottom',fmt(x[-1,:,1]),'z',fmt(x[...,2]),'leading',fmt(x[:,-1,0]))
    print('outside',fmt(x[:,0,0]))


"""Re-cut the garments over the fitted joints before skinning.

A panel has little slack at the shoulder and elbow tip, but its inner
surface is compressed by bending. Represent a few broad buckles here in
geometry. The original weave, pockets and threadwork live in the atlas.
"""
import numpy as np
from anatomy import COAT,FIXED,PANTS,LOOKUP,unit,normals

def smooth(x):
    h=np.clip(x,0,1)
    return h*h*(3.-2.*h)

def refine(f):
    # Simultaneously split every edge. Project its midpoint partway toward
    # the two tangent planes, keeping sharp turnbacks at the cuff and collar.
    ix=f.ix
    edges=np.vstack((ix[:,[0,1]],ix[:,[1,2]],ix[:,[2,0]]))
    pair,order=np.unique(np.sort(edges,axis=1),return_inverse=True,axis=0)
    start=len(f.p)
    a,b=pair.T
    def mean(x):return .5*(x[a]+x[b])
    mid=mean(f.p)
    delta=np.zeros_like(mid)
    for k in [a,b]:
        delta-=.5*f.n[k]*((mid-f.p[k])*f.n[k]).sum(1,keepdims=True)
    k=smooth(((f.n[a]*f.n[b]).sum(1,keepdims=True)-.75)/.24)
    delta*=k*np.minimum(1,.0025/np.maximum(1.e-9,np.linalg.norm(delta,axis=1,keepdims=True)))
    f.p=np.concatenate((f.p,mid+delta))
    f.n=np.concatenate((f.n,unit(mean(f.n))))
    for key in ['uv','weights','blink','ao','mode']:
        x=getattr(f,key)
        setattr(f,key,np.concatenate((x,mean(x))))
    a,b,c=ix.T
    u,v,w=(order+start).reshape(3,-1)
    f.ix=np.vstack((np.stack((a,u,w),1),np.stack((u,b,v),1),np.stack((w,v,c),1),np.stack((u,v,w),1))).astype(np.int32)

def roll(distance,width):
    h=distance/width
    return (1-h*h)*np.exp(-.5*h*h)

def cut(f,b,seed):
    if f.style not in (PANTS,COAT,FIXED):return
    # Two passes on sparse panels preserve a folded ankle or sleeve hem
    # even when the source clothing is only a few dozen vertices high.
    limit=17000 if f.style==PANTS else 9600 if f.style==COAT else 2600
    while len(f.ix)<limit and len(f.ix)>10:refine(f)
    x,y,z=f.p.T
    length=(b['neck_01'][1]-b['pelvis'][1])/.572
    offset=np.zeros_like(f.p)
    for side,sign in [('l',1),('r',-1)]:
        # Reverse the diagonal bias on the two sides. Folds sit slightly
        # differently even in the same garment as the cloth settles.
        phi=seed*1.37+sign*2.12
        phase=np.sin(phi)
        def bone(name):return b[name+'_'+side]
        def influence(names):return sum(f.weights[:,LOOKUP[s+'_'+side]] for s in names)
        # Sleeves. The elbow and wrist axes lie obliquely in the bind pose.
        sleeve=smooth((influence(['upperarm','lowerarm','hand'])-.38)/.48)
        if sleeve.any():
            a,c,d=bone('upperarm'),bone('lowerarm'),bone('hand')
            axis=unit(d-a)
            tip=unit(c-a)
            ulnar=unit(d-c)
            e1,e2=f.p@tip-c@tip,f.p@ulnar-c@ulnar
            t=np.where((f.p-c)@axis>0,e2,e1)
            plane=unit(np.cross(tip,ulnar))
            interior=unit(ulnar-tip)
            sidewall=((f.p-c)@plane)
            crease=((f.p-c)@interior)
            compression=smooth((crease+np.abs(t)*.40+.024)/.086)
            elbow=(t+phase*.012-.43*sidewall+.012*np.sin(20*sidewall+phi))/length
            ease=roll(elbow+.036,.020)*.0068-roll(elbow+.005,.015)*.0075
            ease+=roll(elbow-.024-.78*sidewall,.022)*.0072
            ease+=roll(t/length-.074+.21*sidewall,.024)*.0061
            ease+=roll(t/length+.122+.51*sidewall,.020)*.0041
            wrist=((f.p-d)@ulnar)/length
            hem=roll(wrist+.044+.23*sidewall+.010*phase,.021)*.006
            hem-=roll(wrist+.082-.21*sidewall,.015)*.004
            arm=hem*.75+ease*(.22+.78*compression)
            # The doubled short-sleeve binding crosses the upper arm
            # about 85 mm before the elbow. Leave another 1.5 mm here
            # for the rolled edge as the biceps moves against it.
            if f.label=='toigo_basic_tucked_t-shirt':
                arm+=.0015*smooth((t+.125)/.028)
            # Additional ease for a folded wool cuff. A hand in
            # pronation brings the bony outer wrist up against the rib.
            if f.label=='toigo_fisherman_sweater':
                arm+=.0073*smooth((wrist+.065)/.036)
            centre=c+np.minimum(t,0)[:,None]*tip+np.maximum(t,0)[:,None]*ulnar
            radial=unit(f.p-centre)
            offset+=radial*(sleeve*(arm-.0048*smooth((t+.11)/.17)))[:,None]
        leg=smooth((influence(['thigh','calf','foot'])-.18)/.5)
        if leg.any():
            hip,knee,ankle=bone('thigh'),bone('calf'),bone('foot')
            above=smooth((y-knee[1])/(hip[1]-knee[1]))
            below=smooth((knee[1]-y)/(knee[1]-ankle[1]))
            lateral=(sign*(x-knee[0]-(ankle[0]-knee[0])*below-(hip[0]-knee[0])*above))/length
            forward=(z-knee[2]-(ankle[2]-knee[2])*below-(hip[2]-knee[2])*above)/length
            t=(y-knee[1])/length
            back=smooth((.046-forward)/.071)
            shin=t-.45*lateral-.015*phase
            # Short diagonal ridges interlock in the hollow behind the knee.
            excess=roll(shin+.025,.019)*.009*back
            excess-=roll(shin-.014+.18*lateral,.023)*.0072*(.35+.65*back)
            excess+=roll(t-.049+.36*lateral,.02)*.005*back
            excess+=roll(t+.066+.4*lateral-.02*phase,.021)*.0049
            # The cuff piles up above the instep. The inner side drops
            # slightly onto the shoe, while the rear skims the heel counter.
            v=(y-ankle[1])/length
            excess+=roll(v-.043+.30*forward+.12*lateral-.01*phase,.017)*.0082
            excess-=roll(v-.084-.17*forward-.33*lateral,.018)*.0073
            excess+=roll(v-.131+.25*lateral,.026)*.0049
            excess+=roll(v-.168-.41*lateral,.023)*.0038
            # Short tension diagonals run out from the upper inseam.
            thigh=(y-hip[1])/length
            excess+=roll(thigh+.18-.30*lateral-.24*forward,.019)*.0033
            excess-=roll(thigh+.134-.36*lateral-.15*forward,.021)*.004
            radial=unit(np.stack((sign*lateral,np.zeros_like(t),forward),axis=1))
            offset+=radial*(leg*excess*.72)[:,None]
    if f.style in (COAT,FIXED):
        waist=smooth((f.weights[:,:4].sum(1)-.54)/.37)
        u=(y-b['pelvis'][1])/length
        front=smooth((z+.08)/.17)
        curve=u-.063+.11*np.sin(6.8*x+.43+seed*.6)*front
        side=smooth((np.abs(x)-.024)/.09)
        body=unit(np.stack((x,np.zeros_like(x),z-.017),axis=1))
        pressure=waist*side*(
            roll(curve,.026)*.0041-roll(curve-.066+.44*x,.022)*.0044
            +roll(u-.21-.24*x,.031)*.0041
            +roll(u-.32+.19*x,.022)*.0045)
        if f.label=='male_casualsuit05' and f.style==FIXED:
            pressure-=.0041*smooth((.56-u)/.12)
        if f.label=='namuhekam_male_polo_shirt':
            # The knit tends to hang from the shoulder seam, collecting
            # slack toward the lower armhole and just above the waistband.
            p=(x-.006)*np.where(x>0.,1.1,-1.)/length
            t=(b['neck_01'][1]-y)/length
            reach=t+.65*p-.342+.016*np.sin(8.7*x)
            stretch=t-.78*p-.091
            folds=.0032*roll(reach,.018)-.0028*roll(reach-.032,.013)
            folds+=.0047*roll(stretch-.158,.022)-.0044*roll(stretch-.188,.016)
            folds-=.0031*roll(t-.59+.069*np.cos(x*12.),.014)
            pressure+=folds*waist*side*smooth((t-.103)/.063)
        offset+=body*pressure[:,None]
    # Displace both sides of thin folded hems together. Average coincident
    # positions before normal evaluation to keep diffuse seams watertight.
    seam,labels=np.unique(np.round(f.p,7),axis=0,return_inverse=True)
    labels=labels.reshape(-1)
    delta=offset*length
    move=np.zeros_like(seam)
    np.add.at(move,labels,delta)
    move/=np.bincount(labels)[:,None]
    f.p+=move[labels]
    # Keep original duplicated normals where the tailor used a hard edge.
    _,normal_split=np.unique(np.round(np.column_stack([f.p,f.n]),6),axis=0,return_inverse=True)
    normal_split=normal_split.reshape(-1)
    v=np.zeros((np.max(normal_split)+1,3))
    v[normal_split]=f.p
    updated=normals(v,normal_split[f.ix])[normal_split]
    same=(updated*f.n).sum(1)>.15
    f.n[same]=unit(.94*updated[same]+.06*f.n[same])


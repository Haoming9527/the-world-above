"""Distance-parametrized locomotion and rest, generated on each fitted skeleton.

Units are metres. The gait starts at left heel strike. Joint transforms are
world-from-bind, written as dual quaternions, in x,y,z,w order.
"""
import numpy as np
from typing import NamedTuple
from scipy.optimize import minimize
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.spatial.transform import Rotation
from anatomy import BONES,LOOKUP,unit,SIDES,SHOE,PANTS,COAT,SKIN,FIXED

PI=np.pi
TAU=2*np.pi
RAD=np.pi/180
UP=np.array([0.,1.,0.])
FWD=np.array([0.,0.,1.])
SIDE=np.array([1.,0.,0.])
IDENTITY=np.eye(3)
STEPS=80
HOLD=32
RISE=24
REST=32
STANCE=.6125

def rot(yaw=0,pitch=0,roll=0):
    return Rotation.from_euler('YXZ',[yaw,pitch,roll],degrees=True).as_matrix()

def cross(a,b):
    return np.asarray([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]])

def matrix(direction,pole):
    y=-unit(direction)
    x=unit(cross(y,pole))
    z=cross(x,y)
    return np.stack((x,y,z),axis=-1)

def from_to(a,b):
    a,b=unit(a),unit(b)
    q=np.array([*cross(a,b),1.+np.dot(a,b)])
    return Rotation.from_quat(q).as_matrix()

def qmul(a,b):
    return np.concatenate((np.cross(a[...,:3],b[...,:3])+a[...,3:]*b[...,:3]+b[...,3:]*a[...,:3],
        a[...,3:]*b[...,3:]-np.sum(a[...,:3]*b[...,:3],axis=-1,keepdims=True)),axis=-1)

def dq(rotations,translations):
    q=Rotation.from_matrix(rotations).as_quat()
    q=np.where(q[:,3:]<0,-q,q)
    offset=np.concatenate((translations,np.zeros((len(q),1))),axis=1)
    return np.concatenate((q,.5*qmul(offset,q)),axis=1)

def transform(pos,weights,palette):
    t=weights@palette
    t/=np.maximum(1.e-9,np.linalg.norm(t[:,:4],axis=1,keepdims=True))
    q,w,r,h=t[:,:3],t[:,3:4],t[:,4:7],t[:,7:]
    return pos+2*(np.cross(q,np.cross(q,pos)+w*pos)+w*r-h*q+np.cross(q,r))

def ik(start,end,l1,l2,pole):
    path=end-start
    d=np.linalg.norm(path)
    axis=path/d
    reach=min(d,l1+l2-1.e-8)
    h=(l1*l1-l2*l2+reach*reach)/(2*reach)
    front=unit(pole-axis*np.dot(axis,pole))
    return start+h*axis+np.sqrt(max(0.,l1*l1-h*h))*front

def hermite(points):
    a=np.array(points)
    return PchipInterpolator(a[:,0],a[:,1])
    
# Segments that need quiet contact use monotone interpolation, avoiding
# overshoot where a small error reads as heel drift against paving joints.
pitch=hermite([(0,-17),(.045,-6),(.095,0),(.32,0),(.405,4),(.475,11),(.52,19),
    (.56,32),(.6125,54),(.655,65),(.71,54),(.78,32),(.815,17),(.88,-4),(.96,-18),(1,-17)])
knee=hermite([(0,5),(.065,11),(.13,15.5),(.225,10),(.31,6),(.39,4.5),(.48,9),
    (.535,15),(.6125,34),(.71,61),(.78,57),(.82,47),(.91,17),(.975,4),(1,5)])
lift=hermite([(.6125,0),(.64,.012),(.71,.026),(.78,.018),(.835,.012),(.89,.02),(.93,.022),(.98,.0035),(1,0)])

class Shoe:
    def __init__(self,bones,shoes,side,stride,stance,width):
        self.ankle='foot_'+side
        self.ball='ball_'+side
        self.base=bones[self.ankle]
        self.pivot=bones[self.ball]
        self.side=1 if side=='l' else -1
        self.stride=stride
        self.stance=stance
        self.width=width
        p=np.concatenate([piece.p for piece in shoes])
        weight=np.concatenate([piece.weights for piece in shoes])
        w=weight[:,[LOOKUP[self.ankle],LOOKUP[self.ball]]]
        bottom=w.sum(1)>.999
        bottom&=p[:,1] < p[bottom,1].min()+.068
        self.patch=p[bottom]
        self.weight=w[bottom]
        self.poses=self.roll()
        self.step_end=self.poses[-1]['foot']
        self.step_start=self.poses[0]['foot']
        travel=self.step_end[2]
        self.swing=CubicSpline([STANCE,.688,.771,.856,.939,1],
            [travel,travel+.04*stride,travel+.20*stride,self.step_start[2]-.12*stride,self.step_start[2]+.018*stride,self.step_start[2]],
            bc_type=((1,(travel-self.poses[-2]['foot'][2])*STEPS),(1,(self.poses[1]['foot'][2]-self.step_start[2])*STEPS)))

    def local(self,angle,toe,turn):
        ankle_rot=rot(turn*self.side,angle)
        toe_rot=rot(turn*self.side,toe)
        offset=ankle_rot@(self.pivot-self.base)-toe_rot@self.pivot
        palette=dq([ankle_rot,toe_rot],[-ankle_rot@self.base,offset])
        sole=transform(self.patch,self.weight,palette)
        return {'sole':sole,'floor':-sole[:,1].min(),'rear':ankle_rot,'toe':toe_rot}

    def walk_local(self,t):
        angle=float(pitch(t))
        toe=angle if angle<0 else max(0,(angle-13)*.82)
        return self.local(angle,toe,4.2)

    def roll(self):
        # Integrate the displacement of the points carrying load. The pivot
        # migrates from heel to forefoot as the shoe lifts onto its toes.
        poses=[]
        position=np.array([self.side*self.width,.0,self.stride*.193])
        previous=None
        for i in range(round(STEPS*STANCE)+1):
            current=self.walk_local(i/STEPS)
            sole=current['sole']
            if previous is not None:
                mid=.5*(previous+sole)
                near=mid[:,1]-mid[:,1].min()<.0012
                position-=np.mean((sole-previous)[near],axis=0)
            position[1]=current['floor']
            previous=sole
            current['foot']=position.copy()-FWD*(i/STEPS)*self.stride
            poses.append(current)
        return poses

    def walk(self,i):
        t=i/STEPS
        if t<=STANCE:
            return self.poses[i]
        d=self.walk_local(t)
        phase=(t-STANCE)/(1-STANCE)
        x=mix(self.step_end[0],self.step_start[0],phase)+self.side*.018*np.sin(PI*phase)**2
        d['foot']=np.array([x,d['floor']+float(lift(t)),float(self.swing(t))])
        return d

    def rest(self,sit,skew):
        d=self.local(0,0,7.4+skew)
        width=.5*self.stance
        d['foot']=np.array([self.side*width,d['floor'],self.side*skew*.015+sit*.34])
        return d

def mix(a,b,t):return (1-t)*a+t*b

def ease(a,b,t):
    h=np.clip((t-a)/(b-a),0.,1.)
    return h*h*(3.-2.*h)

def gap_to_lap(hands,cloth):
    # Project a hand vertically onto the upper trouser surface, taking
    # the uppermost triangle where folded fabric overlaps itself.
    from scipy.spatial import cKDTree
    cloth=cloth[(cloth[:,:,2].max(1)>.08)&(cloth[:,:,1].max(1)>.42)]
    tri=cloth[:,:,[0,2]]
    q=hands[:,[0,2]]
    _,near=cKDTree(tri.mean(1)).query(q,k=min(18,len(tri)))
    a,b,c=np.moveaxis(tri[near],2,0)
    def wedge(a,b):return a[:,:,0]*b[:,:,1]-a[:,:,1]*b[:,:,0]
    den=wedge(b-a,c-a)
    div=np.where(abs(den)>1.e-10,den,1)
    f=wedge(b-a,q[:,None]-a)/div
    g=wedge(q[:,None]-a,c-a)/div
    bary=np.stack((1.-f-g,g,f),axis=2)
    inside=(abs(den)>1.e-10)&(bary.min(2)>-1.e-5)
    surface=(cloth[near,: ,1]*bary).sum(2)
    return np.min(np.where(inside,hands[:,1,None]-surface,.15))

class Pose:
    def __init__(self,bones):
        self.bind=bones
        self.r={}
        self.t={}
    def add(self,bone,xyz,turn):
        self.r[bone]=turn
        self.t[bone]=xyz-turn@self.bind[bone]
    def position(self,bone,parent=None):
        s=parent or bone
        return self.r[s]@self.bind[bone]+self.t[s]
    def chain(self,bone,parent,turn):
        self.add(bone,self.position(bone,parent),turn)
    def palette(self):
        return dq([self.r[k] for k in BONES],[self.t[k] for k in BONES])

class Manner(NamedTuple):
    lean:float           # forward lean when seated, degrees
    shoulder:float       # habitual turn about gravity
    gaze:float           # seated head yaw
    dip:float            # inclination of the face
    tilt:float
    hands:tuple          # forward reach of each wrist in metres
    inward:tuple         # inward component of the fingers' heading
    bias:float           # idle weight shift, metres
    free:float           # unequal arm swing when standing

MANNERS={
    'Nilo':Manner(13,-3,-12,9,2,(.188,.228),(.20,.47),.011, 3.5),
    'Sena':Manner(8,4,21,1,-1.8,(.232,.184),(.53,.14),-.017,-4.8),
    'Arin':Manner(16,1,3,17,1.4,(.174,.182),(.16,.22),.014,-2.2),
    'Tali':Manner(11,-3,-23,-2,2.7,(.208,.219),(.35,.73),.019,4.4),
    'Mal':Manner(8,-2,-15,5,-3.1,(.226,.219),(.12,.41),-.013,2.6),
    'Leena':Manner(10,2,9,13,1.3,(.214,.190),(.62,.56),-.018,-4.0),
    'Ezra':Manner(17,4,12,15,-1.7,(.244,.22),(.18,.13),.012,-3.2),
    'Yara':Manner(9,-3,-8,1,3.8,(.176,.235),(.67,.20),.008,4.9)
}

class Resident:
    def __init__(self,bones,parts,spec):
        self.bones=bones
        self.spec=spec
        self.pose=MANNERS[spec['name']]
        self.stride=spec.get('stride',spec['stature']*.762)
        self.seat=.45+.10
        self.resting={side:.147 for side in SIDES}
        self.arm=spec.get('arm',1.)
        shoes=[p for p in parts if p.style==SHOE]
        hip_width=bones['thigh_l'][0]*1.82
        width=spec.get('width',.066)
        self.feet={s:Shoe(bones,shoes,s,self.stride,hip_width,width) for s in SIDES}
        self.legs={}
        for side in SIDES:
            hip,knee0,ankle=[bones[k+'_'+side] for k in ('thigh','calf','foot')]
            self.legs[side]=(np.linalg.norm(hip-knee0),np.linalg.norm(ankle-knee0))

        # Reconcile the hip height demanded by the striking and pushing
        # legs at double contact. Shoe lasts have different heel radii.
        self.shift=0.
        for _ in range(2):
            balance=[]
            for i in (0,1,3):
                solution=self.gait(i)
                lead=solution[5]['l']
                tail=solution[5]['r']
                balance.append(lead-tail)
            self.shift+=np.average(balance,weights=[.65,.25,.1])/0.80
        self.fit_seat(parts)

    def fit_seat(self,parts):
        garments=[f for f in parts if f.style==PANTS]
        if not garments:garments=[f for f in parts if f.style in (COAT,FIXED)]
        for _ in range(4):
            vp=self.idle(0,1).palette()
            pants=np.concatenate([transform(f.p,f.weights,vp)[f.ix] for f in garments])
            p=pants.reshape(-1,3)
            bind=np.concatenate([f.p[f.ix].reshape(-1,3) for f in garments])
            proximal=bind[:,1]>self.bones['pelvis'][1]-.224
            low=p[proximal&(p[:,2]<.226),1].min()
            self.seat+=.449-low
        assert .498<self.seat<.685,(self.spec['name'],self.seat)
        # Overalls continue up to the shoulder. Only the lap supports
        # the hand, never the bib or the shoulder straps above it.
        lap=(bind.reshape(-1,3,3)[:,:,1].max(1)<self.bones['pelvis'][1]+.065)
        pants=pants[lap]
        hand=next(f for f in parts if f.label=='Hands')
        for s in SIDES:
            active=hand.weights[:,LOOKUP['hand_'+s]]>.96
            for _ in range(2):
                vp=self.idle(0,1).palette()
                fingers=transform(hand.p[active],hand.weights[active],vp)
                self.resting[s]-=gap_to_lap(fingers,pants)-.0009
            assert .029<self.resting[s]<.205,(self.spec['name'],s,self.resting[s])

    def torso(self,pose,center,hip,angles,head):
        pose.add('pelvis',center,hip)
        a,b,c=angles
        pose.chain('spine_01','pelvis',a)
        pose.chain('spine_02','spine_01',b)
        pose.chain('spine_03','spine_02',c)
        pose.chain('neck_01','spine_03',head)
        pose.chain('head','neck_01',head)

    def arms(self,pose,side,t,walk,sit=0):
        sign=1 if side=='l' else -1
        cl,upper,lower,hand=[k+'_'+side for k in ('clavicle','upperarm','lowerarm','hand')]
        b=self.bones
        phase=TAU*t
        base=pose.r['spine_03']
        hand_index=0 if side=='l' else 1
        mode=self.pose
        if walk:
            # The arm opposite the striking heel reaches forward. A phase
            # offset lets the wrist follow the elbow into the swing.
            arc=-sign*np.cos(phase-.12)*self.arm
            elevation=7.8+sign*.8*np.cos(phase+.2)
            flexion=18.6+arc*6.3-3.6*np.sin(phase*2-.21)
            swing=-9.3+arc*15.1
            clav=base@rot(-sign*arc*2,0,sign*1.6*np.cos(2*phase-.8))
        else:
            swing=-5.5+1.1*np.sin(phase+.59*sign)+sign*mode.free
            elevation=8.6+.36*sign
            flexion=17+1.85*np.cos(phase-.8*sign)-.62*sign*mode.free
            clav=base@rot(0,0,sign*.7*np.cos(phase))
        pose.chain(cl,'spine_03',clav)
        shoulder=pose.position(upper,cl)
        u0=b[lower]-b[upper]
        v0=b[hand]-b[lower]
        len1,len2=np.linalg.norm(u0),np.linalg.norm(v0)
        twist=-sign*(4.7 if walk else 7.)
        u=rot(twist)@rot(0,-swing,sign*elevation)@(-UP)
        v=rot(twist)@rot(0,-swing-flexion,sign*(elevation-3))@(-UP)
        elbow=shoulder+len1*u
        wrist=elbow+len2*v
        if sit>0:
            goal=pose.position('thigh_'+side)+np.array([sign*.021,self.resting[side],mode.hands[hand_index]])
            # Sweep clear of the knees on the way to the lap.
            target=mix(wrist,goal,sit)+np.array([sign*.045,.062,.015])*(4*sit*(1.-sit))
            bend=np.array([sign*.38,-.48,-1.])
            elbow=ik(shoulder,target,len1,len2,bend)
            wrist=target
        u=unit(elbow-shoulder)
        v=unit(wrist-elbow)
        plane=unit(cross(u,v))
        orig=unit(cross(u0,v0))
        ra=matrix(u,cross(plane,u))@matrix(u0,cross(orig,u0)).T
        rb=matrix(v,cross(plane,v))@matrix(v0,cross(orig,v0)).T
        pose.add(upper,shoulder,ra)
        pose.add(lower,elbow,rb)
        # Carry pronation independently of elbow flexion. At rest the
        # thumbs face forward. Seated, the palms turn onto the thighs.
        forward=unit(mix(v,np.array([-sign*mode.inward[hand_index],-.075,1.]),sit))
        across=mix(np.array([-sign*.035,0,1.]),np.array([-sign,0,.01]),sit)
        axis=unit(cross(forward,across))
        palm=np.stack((forward,cross(axis,forward),axis),axis=1)
        pose.add(hand,wrist,palm@b['palms'][side].T)

    def leg(self,pose,side,foot):
        upper,lower,ankle,ball=[k+'_'+side for k in ('thigh','calf','foot','ball')]
        sign=1 if side=='l' else -1
        hip=pose.position(upper,'pelvis')
        pos=foot['foot']
        knee=ik(hip,pos,*self.legs[side],np.array([sign*.088,0,1]))
        a,b=self.bones[lower]-self.bones[upper],self.bones[ankle]-self.bones[lower]
        pose.add(upper,hip,from_to(a,knee-hip))
        pose.add(lower,knee,from_to(b,pos-knee))
        pose.add(ankle,pos,foot['rear'])
        pose.chain(ball,ankle,foot['toe'])

    def height(self,side,angle,d):
        a,b=self.legs[side]
        return np.sqrt(max(.001,a*a+b*b+2*a*b*np.cos(RAD*angle)-d[0]**2-d[2]**2))

    def gait(self,i):
        phase=i/STEPS*TAU
        side_t={'l':i,'r':(i+STEPS//2)%STEPS}
        points={s:self.feet[s].walk(index) for s,index in side_t.items()}
        for s in SIDES:
            points[s]={**points[s],'foot':points[s]['foot']+FWD*self.shift}
        yaw=-5.5*np.cos(phase+.12)
        roll=3.6*np.sin(phase+.44)
        pitch0=.57*np.cos(2*phase+.035)
        pelvis=rot(yaw,pitch0,roll)
        center=np.array([.026*np.sin(phase-.06),0.,.0048*np.sin(phase*2+.18)])
        desired={}
        limits={}
        for s,index in side_t.items():
            hip=center+pelvis@(self.bones['thigh_'+s]-self.bones['pelvis'])
            foot=points[s]['foot']
            delta=foot-hip
            desired[s]=delta[1]+self.height(s,float(knee(index/STEPS)),delta)
            limits[s]=delta[1]+self.height(s,4.5,delta)
        lead='l' if i<STEPS//2 else 'r'
        back='r' if lead=='l' else 'l'
        blend=min(1,side_t[lead]/(STEPS*(STANCE-.5)))
        blend=blend*blend*(3-2*blend)
        target=mix(desired[back],desired[lead],blend)
        limit=min(limits[s] for s in SIDES if side_t[s]/STEPS<=STANCE)
        return center,pelvis,points,target,limit,desired,limits

    def plan(self):
        # Solve periodic quadratics in the body and swinging ankles. Use the
        # actual dimensions of this actor and shoes to enforce heel strike,
        # tread roll, toe clearance, knee extension and smooth set-down.
        gait=[self.gait(i) for i in range(STEPS)]
        eye=np.eye(STEPS)
        D=np.roll(eye,1,0)-2*eye+np.roll(eye,-1,0)
        def fair(target,lo,hi,k):
            M=eye+k*(D.T@D)
            def error(y):
                g=M@y-target
                return (g-target)@y*.5,g
            y0=np.clip(target,lo,hi)
            return minimize(error,y0,jac=True,bounds=list(zip(lo,hi)),method='L-BFGS-B',
                options={'ftol':1.e-15,'gtol':1.e-11,'maxiter':700}).x
        # A periodic two- and four-beat fit limits pelvis acceleration
        # at contact. The pointwise inequalities keep both shanks in reach.
        target=np.array([g[3] for g in gait])
        limit=np.array([g[4] for g in gait])
        t=TAU*np.arange(STEPS)/STEPS
        B=np.stack((np.ones(STEPS),np.sin(2*t),np.cos(2*t),np.sin(4*t),np.cos(4*t)),axis=1)
        costs=np.diag([0.,0.,0.,117.,117.])
        M=B.T@B+costs
        rhs=B.T@target
        x=np.array([limit.min(),0.,0.,0.,0.])
        res=minimize(lambda x:((.5*M@x-rhs)@x,M@x-rhs),x,jac=True,method='SLSQP',
            constraints=[dict(type='ineq',fun=lambda x:limit-B@x,jac=lambda x:-B)],
            options={'ftol':1.e-14})
        center=np.minimum(B@res.x,limit)
        for s in SIDES:
            shifts=(np.arange(STEPS)+STEPS//2*(s=='r'))%STEPS
            contact=shifts<=round(STANCE*STEPS)
            for axis in [2,1]:
                pos=np.array([g[2][s]['foot'][axis] for g in gait])
                if axis==2:
                    target=pos
                    lo=np.where(contact,pos,-2.)
                    seq=fair(target,lo,np.where(contact,pos,2.),42)
                else:
                    # Knee flexion is the monotone inverse of ankle height
                    # throughout swing. Fit it directly to obtain a smooth
                    # bend across toe-off while respecting shoe clearance.
                    hip=np.stack([g[0]+g[1]@(self.bones['thigh_'+s]-self.bones['pelvis']) for g in gait])
                    hip[:,1]=hip[:,1]+center
                    ankle=np.stack([g[2][s]['foot'] for g in gait])
                    dist=np.sum((hip-ankle)**2,axis=1)
                    radial=dist-(hip[:,1]-pos)**2
                    a,b=self.legs[s]
                    lower=np.arccos(np.clip((dist-a*a-b*b)/(2*a*b),-1,1))/RAD
                    angle=fair(knee(shifts/STEPS),lower,np.where(contact,lower,89.),16)
                    seq=hip[:,1]-np.sqrt(a*a+b*b+2*a*b*np.cos(RAD*angle)-radial)
                    seq=np.where(contact,pos,seq)
                for i,v in enumerate(seq):gait[i][2][s]['foot'][axis]=v
        for i,y in enumerate(center):gait[i][0][1]=y
        return gait

    def step(self,i):
        phase=i/STEPS*TAU
        if not hasattr(self,'walk'): self.walk=self.plan()
        center,pelvis,points=self.walk[i][:3]
        pose=Pose(self.bones)
        yaw=-5.5*np.cos(phase+.12)
        roll=3.6*np.sin(phase+.44)
        lean=1.8+.64*np.sin(phase*2-.75)
        head_yaw=self.spec.get('gaze',1.5)+1.18*np.cos(phase-.6)
        self.torso(pose,center,pelvis,[
            rot(yaw*.5,lean*.5,roll*.55),
            rot(-yaw*.27,lean*.76,-roll*.16),
            rot(-yaw*.97,lean,-roll*.52)],
            rot(head_yaw,self.spec.get('nod',1.3)+.8*np.sin(phase*2-.3),-roll*.23))
        for s in SIDES:
            self.leg(pose,s,points[s])
            self.arms(pose,s,i/STEPS,True)
        return pose

    def idle(self,t,sit=0,bow=0.,turn=0.):
        phase=TAU*t
        sway=np.sin(phase+.3)
        skew=1.8
        reach=ease(.05,.82,sit)
        descend=ease(.065,.82,sit)
        brace=ease(0,.62,sit)*(1.-ease(.67,1.,sit))
        mode=self.pose
        lean=bow+(1-reach)*(1.4+.39*np.cos(phase*2))+reach*(mode.lean+1.64*np.sin(phase))+(31.-mode.lean)*brace
        pelvis=rot((1.85*sway+mode.shoulder*.36)*(1-reach),-4*reach+8.*brace,
                   (1.32*sway+mode.bias*83)*(1-reach))
        center=np.array([(.020*sway+mode.bias)*(1-reach),0,.005*np.sin(phase)*(1-reach)])
        points={s:self.feet[s].rest(reach,skew) for s in SIDES}
        limit=2.
        for s in SIDES:
            hip=center+pelvis@(self.bones['thigh_'+s]-self.bones['pelvis'])
            delta=points[s]['foot']-hip
            limit=min(limit,delta[1]+self.height(s,6.8,delta))
        center[1]=mix(limit-.0011*(1+np.cos(phase)),self.seat,descend)
        pose=Pose(self.bones)
        attention=np.tanh(1.52*np.sin(phase-.61))+.22*np.sin(2*phase+.36)
        glance=10.6*attention+mix(mode.gaze*.32,mode.gaze,reach)
        tilt=-1.22*np.sin(phase-.5)+mode.tilt
        pitch=mix(2.,mode.dip,reach)+2.43*np.cos(phase-.19)+brace*7
        self.torso(pose,center,pelvis,[
            rot(0,lean*.36,tilt*.12),rot(1.53*sway+mode.shoulder*.33,lean*.69,tilt*.24),
            rot(turn+3.2*np.sin(phase-.89)+mode.shoulder,lean,tilt*.51)],
            rot(glance,pitch,tilt))
        for s in SIDES:
            self.leg(pose,s,points[s])
            self.arms(pose,s,t,False,ease(.08,.91,sit))
        return pose


def sample_pose(resident,pose):
    # Store two contact patches after the palette. These drive the soft,
    # per-foot occlusion and broad projected shadows under a moving person.
    palette=pose.palette()
    shoes=[]
    for side in SIDES:
        shoe=resident.feet[side]
        sole=transform(shoe.patch,shoe.weight,palette[[LOOKUP[shoe.ankle],LOOKUP[shoe.ball]]])
        near=sole[:,1]-sole[:,1].min()
        # A loose spatial average avoids jumping as a new tread comes down.
        center=np.average(sole,axis=0,weights=np.exp(-near/.023))
        shoes.extend([center[0],sole[:,1].min(),center[2],pose.r[shoe.ankle][2,2]])
    return np.concatenate((palette.ravel(),shoes))

def clips(resident):
    rows=[]
    for i in range(STEPS):rows.append(sample_pose(resident,resident.step(i)))
    for i in range(HOLD):rows.append(sample_pose(resident,resident.idle(i/HOLD)))
    for i in range(RISE+1):rows.append(sample_pose(resident,resident.idle(0,i/RISE)))
    for i in range(REST):rows.append(sample_pose(resident,resident.idle(i/REST,1)))
    result=np.asarray(rows,dtype=np.float32)
    assert np.isfinite(result).all()
    return result

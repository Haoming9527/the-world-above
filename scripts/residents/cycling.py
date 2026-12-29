"""Rider fitting against the built Aster, using metres and local +Z forward.

The root on the riding plane is 860 mm behind the front hub. Both bicycle
and cargo tricycle use these same handlebar, saddle and bottom bracket fits.
Positive phase turns the right crank from top into a forward downstroke.
"""
import numpy as np
import subprocess
from functools import lru_cache
from pathlib import Path
from scipy.spatial.transform import Rotation
from anatomy import BONES,SIDES,LOOKUP,PANTS,unit
from stride import Pose,TAU,RAD,rot,transform,ik,matrix,cross,mix,ease,sample_pose

BASE=.860
RADIUS=.170
STOP=1.09
TILT=.133
TURN=13
SPIN=48
HOLD=17
STEER=.326
POST=.301
POST_ANGLE=np.array([0.,1.,POST])
HEAD=np.array([0.,.742,BASE-.168])
AXIS=unit(np.array([0.,1.,-.364]))
PIVOT=.535
GRASP=rot(roll=26.)

@lru_cache(maxsize=1)
def fixture():
    # The upper leather surface is read from the built mesh using a
    # sub-millimetre raster of vertical rays. The same queries include
    # the skirt, rolled edges and central channel.
    src=Path(__file__).with_name('seat.mjs')
    raw=subprocess.check_output(['node',src,'--float32'])
    data=np.frombuffer(raw,dtype='<f4').astype(float)
    bracket=data[:3].copy()
    bracket[2]=BASE-bracket[2]
    grid=np.zeros((548,432))
    f=data[3:].reshape(-1,3,3)
    q=f[:,:,[0,2]]*2000+np.array([216,-1400])
    def det(x,y):return x[...,0]*y[...,1]-x[...,1]*y[...,0]
    a,b,c=q.transpose(1,0,2)
    den=det(b-a,c-a)
    for i in np.where(abs(den)>.0001)[0]:
        low=np.ceil(q[i].min(0)).astype(int)
        high=np.floor(q[i].max(0)).astype(int)
        y,x=np.mgrid[low[1]:high[1]+1,low[0]:high[0]+1]
        r=np.stack([x,y],-1)-a[i]
        u=det(r,c[i]-a[i])/den[i]
        v=det(b[i]-a[i],r)/den[i]
        value=(1.-u-v)*f[i,0,1]+u*f[i,1,1]+v*f[i,2,1]
        inside=(u>=-1.e-6)&(v>=-1.e-6)&(u+v<=1.000001)
        grid[y,x]=np.maximum(grid[y,x],np.where(inside,value,0.))
    assert .959<grid.max()<.966
    return bracket,grid

def leather(x,z,drop):
    # The seatpost slides along its own axis.
    table=fixture()[1]
    a=np.clip(np.round(216+2000*x).astype(int),0,table.shape[1]-1)
    b=np.clip(np.round(2000*(BASE-z+drop*POST)-1400).astype(int),0,table.shape[0]-1)
    return table[b,a]-drop

def profile():
    # Arrival plane, shoulder and edge readings across the tensioned
    # leather. Half-millimetre units, relative to 850 mm for the heights.
    table=fixture()[1]
    envelope=[]
    for z in range(708,973,2):
        row=table[2*(z-700),216:]
        side=np.nonzero(row)[0]
        if not len(side):
            envelope.append([0,0,0,0])
            continue
        edge=int(side[-1])
        h=[round(2000*(row[round(edge*t)]-.85)) for t in (0.,.87,1.)]
        assert min(h)>0 and max(h)<256
        envelope.append([edge,*h])
    return envelope

def grip(side,steer):
    s=1 if side=='l' else -1
    a=np.array([s*.218,1.083,BASE-.223])
    b=np.array([s*.307,1.103,BASE-.322])
    q=Rotation.from_rotvec(AXIS*steer).as_matrix()
    target=q@(mix(a,b,PIVOT)-HEAD)+HEAD
    thumb=unit(a-b)
    normal=unit(-np.array([0.,1.,0.])+thumb*thumb[1])
    along=cross(thumb,normal*s)
    # A slight extension of the wrist carries load on the heel of the hand.
    # The swept-back bar runs diagonally across the palm. Keeping
    # the knuckle line square to it would kink the wrists over 50°.
    frame=q@np.column_stack((along,thumb,s*normal))@rot(-s*11.5)@GRASP
    return target,frame

def toe(phase):
    # A lightly dorsiflexed ankle at the top. Point into the lower
    # quarter of the power stroke and follow the pedal into recovery.
    return 8.9-7.5*np.cos(phase-.48)+1.26*np.sin(phase*2+.51)

class Rider:
    def __init__(self,resident,parts):
        self.man=resident
        self.name=resident.spec['name']
        self.b=resident.bones
        self.bracket=fixture()[0]
        self.height=1.
        self.drop=0.
        self.lean=27.
        self.foot={}
        self.manner=resident.pose
        self.setfit()
        garment=[f for f in parts if f.style==PANTS]
        points=[];weights=[]
        for f in garment:
            use=f.p[:,1]>self.b['pelvis'][1]-.291
            use&=f.p[:,1]<self.b['pelvis'][1]+.127
            faces=f.ix[use[f.ix].all(1)]
            points.extend([f.p[use],f.p[faces].mean(1)])
            weights.extend([f.weights[use],f.weights[faces].mean(1)])
        self.samples=np.concatenate(points)
        self.wt=np.concatenate(weights)
        for side in SIDES:
            shoe=resident.feet[side]
            # Project the metatarsal region onto the two grippy blocks.
            # Use the lowest tread over the actual platform footprint.
            p=shoe.patch-shoe.base
            sign=1 if side=='l' else -1
            ball=shoe.pivot-shoe.base
            middle=ball.copy()
            middle[1]=0.
            middle[2]-=.014
            front=(abs(p[:,2]-middle[2])<.043)
            middle[0]=p[front,0].mean()
            center=middle
            q=rot(1.85*sign)
            patch=(p-center)@q.T
            anchor=patch[:,0]*self.height+sign*self.overhang
            near=(abs(patch[:,2]*self.height)<.044)&(abs(anchor)<.048)
            assert near.any(),(self.name,side)
            self.foot[side]=(q,center,patch[near,1].min())
    def setfit(self):
        # Sole widths differ. Keep the inner welt clear of the head of
        # the crank while resting the metatarsals on the rubber pads.
        self.overhang={'Nilo':.013,'Sena':.010,'Arin':.014,'Tali':.013,
                       'Mal':.021,'Leena':.015,'Ezra':.013,'Yara':.018}[self.name]
        self.height,self.drop,self.lean,self.frame,bias={
            'Nilo':(1.,.024,23.,1.,-.005),
            'Sena':(1.105,.055,32.,.925,-.009),
            'Arin':(1.,.05,25.,1.,-.006),
            'Tali':(1.05,.055,28.,.965,-.005),
            'Mal':(.992,.0,28.,1.,-.003),
            'Leena':(1.139,.055,31.,.901,-.014),
            'Ezra':(.973,.0,24.,1.,-.008),
            'Yara':(1.062,.054,29.,.946,-.004)
        }[self.name]
        self.center=.949-self.drop+self.height*(self.man.seat-.45)+bias
        self.palms={}
        for side in SIDES:
            sign=1 if side=='l' else -1
            # Distance from the wrist centre to the line of the bar.
            fore={'Nilo':.093,'Sena':.079,'Arin':.087,'Tali':.082,'Mal':.096,
                  'Leena':.077,'Ezra':.09,'Yara':.08}[self.name]
            self.palms[side]=np.array([fore,-.003,sign*.030])

    def pedal(self,phase,side):
        sign=1 if side=='l' else -1
        a=phase+(np.pi if side=='l' else 0.)
        station=self.bracket+np.array([sign*(.145+self.overhang),RADIUS*np.cos(a),RADIUS*np.sin(a)])
        rear,offset,base=self.foot[side]
        pitch=rot(0,toe(a))
        ankle=pitch@(np.array([0.,.0123/self.height-base,0.])-rear@offset)
        turn=pitch@rear
        return dict(foot=station/self.height+ankle,rear=turn,toe=turn)

    def body(self,phase,adjust=0.,rest=0.):
        pose=Pose(self.b)
        roll=-.73*np.cos(phase+.22)-4.75*rest
        yaw=.91*np.sin(phase-.3)
        hip=rot(yaw,7.8,roll)
        x=.0037*np.cos(phase+.29)
        z=.018+.0017*np.cos(2*phase+.21)+self.drop*POST
        center=np.array([x+.008*rest,self.center+adjust-.005*rest,z+.004*rest])/self.height
        lean=self.lean
        torso=[rot(.42*yaw,lean*.60,.47*roll),rot(.09*yaw,lean*.92,-.05*roll),
               rot(-.78*yaw,lean+1.2,-.39*roll)]
        head=rot(.7*self.manner.shoulder+.52*yaw,4.13+.51*np.cos(phase*2),.26*self.manner.tilt+6.2*rest)
        self.man.torso(pose,center,hip,torso,head)
        for side in SIDES:
            foot=self.pedal(phase,side)
            if side=='l' and rest>0:foot=self.stand(pose,foot,rest)
            self.leg(pose,side,foot)
        return pose

    def leg(self,pose,side,foot):
        from stride import from_to
        upper,lower,ankle,ball=[k+'_'+side for k in ('thigh','calf','foot','ball')]
        sign=1 if side=='l' else -1
        hip=pose.position(upper,'pelvis')
        pos=foot['foot']
        knee=ik(hip,pos,*self.man.legs[side],np.array([sign*.227,0.,1.]))
        a,b=self.b[lower]-self.b[upper],self.b[ankle]-self.b[lower]
        pose.add(upper,hip,from_to(a,knee-hip))
        pose.add(lower,knee,from_to(b,pos-knee))
        pose.add(ankle,pos,foot['rear'])
        pose.chain(ball,ankle,foot['toe'])

    def pressure(self,pose):
        blank=pose.palette() if len(pose.r)==len(BONES) else np.array([
            np.r_[0,0,0,1,0,0,0,0] for _ in BONES],dtype=float)
        if len(pose.r)!=len(BONES):
            from stride import dq
            for i,key in enumerate(BONES):
                if key in pose.r:blank[i]=dq([pose.r[key]],[pose.t[key]])[0]
        p=transform(self.samples,self.wt,blank)*self.height
        height=leather(p[:,0],p[:,2],self.drop)
        rear=(p[:,2]<.007+self.drop*POST)&(p[:,2]>-.097)&(abs(p[:,0])<.068)
        rear&=self.samples[:,1]>self.b['pelvis'][1]-.173
        return np.min((p[:,1]-height)[rear])

    def arms(self,pose,steer=0.):
        slack=[]
        for side in SIDES:
            sign=1 if side=='l' else -1
            clav,u,l,h=[k+'_'+side for k in ('clavicle','upperarm','lowerarm','hand')]
            target,hand=grip(side,steer)
            wrist=target/self.height-hand@self.palms[side]
            # Steering recruits the clavicle and shoulder before the elbow
            # extends. Leave the forearm free to rotate around the handle.
            q=rot(-sign*9.+steer*17.,0.,-sign*2.7)@pose.r['spine_03']
            pose.chain(clav,'spine_03',q)
            start=pose.position(u,clav)
            a,b=self.b[l]-self.b[u],self.b[h]-self.b[l]
            upper,lower=np.linalg.norm(a),np.linalg.norm(b)
            slack.append(upper+lower-np.linalg.norm(wrist-start))
            elbow=ik(start,wrist,upper,lower,np.array([sign*.01-.42*steer,-.8,-1.]))
            s=unit(elbow-start);t=unit(wrist-elbow)
            plane=unit(cross(s,t));orig=unit(cross(a,b))
            ra=matrix(s,cross(plane,s))@matrix(a,cross(orig,a)).T
            rb=matrix(t,cross(plane,t))@matrix(b,cross(orig,b)).T
            pose.add(u,start,ra)
            pose.add(l,elbow,rb)
            pose.add(h,wrist,hand@self.b['palms'][side].T)
        return min(slack)

    def stand(self,pose,orig,rest):
        # Left foot clears the platform before lowering to the ground.
        # The bicycle leans into the planted foot. Its tyres stay on the
        # riding plane as the load shifts away from the saddle.
        shoe=self.man.feet['l']
        lean=rot(0.,0.,-TILT/RAD)
        angle={'Nilo':30.,'Arin':31.,'Sena':38.,'Leena':41.,'Tali':37.,
               'Yara':43.,'Ezra':32.,'Mal':25.}[self.name]
        on_road=shoe.local(angle,angle-15.,9.)
        x=.271/self.height
        planted=np.array([x,(on_road['floor']+x*np.sin(TILT))/np.cos(TILT),.033/self.height])
        foot=mix(orig['foot'],planted,rest)
        # Toe-off into a lateral arc to release the instep from the pedal.
        foot[0]+=.079*np.sin(np.pi*rest)
        foot[1]+=.108*np.sin(np.pi*rest)
        def rotation(key):
            turn=Rotation.from_matrix(lean.T@on_road[key]@orig[key].T)
            return Rotation.from_rotvec(turn.as_rotvec()*rest).as_matrix()@orig[key]
        return dict(foot=foot,rear=rotation('rear'),toe=rotation('toe'))

    def knee(self,pose,side):
        a,b=[pose.position(k+'_'+side) for k in ['thigh','foot']]
        c,d=self.man.legs[side]
        reach=np.linalg.norm(b-a)
        return np.arccos(np.clip((reach*reach-c*c-d*d)/(2*c*d),-1,1))/RAD,c+d-reach


    def handle(self,hand):
        # Solve the loaded soft tissue around the leather grip, after the
        # knuckle rotations. Keep the tip of the thumb outside the index.
        delta=hand.grip.copy()
        for side in SIDES:
            key='hand_'+side
            mask=hand.weights[:,LOOKUP[key]]>.90
            palm=self.b['palms'][side]
            center=self.palms[side]
            p=(hand.p[mask]+delta[mask]-self.b[key])@palm-center
            direction=GRASP[1]
            a=p@direction
            radial=p-a[:,None]*direction
            r=np.linalg.norm(radial,axis=1)
            radius=(.0155+.002*(PIVOT-a*self.height/.1348)+.00032)/self.height
            push=np.maximum(0.,radius-r)
            move=unit(radial)*push[:,None]
            delta[mask]+=move@palm.T
        return delta

    def generate(self,base,cues):
        rows=[base]
        at=len(base)
        for stage,n in [('cycle',SPIN),('turn',TURN),('plant',HOLD)]:
            new=[]
            for i in range(n):
                a=i/(n-1)
                phase=TAU*i/n if stage=='cycle' else STOP
                steer=(2*a-1.)*STEER if stage=='turn' else 0.
                rest=a if stage=='plant' else 0.
                pose=self.body(phase,rest=rest)
                slack=self.arms(pose,steer)
                assert slack>.001,(self.name,stage,i,slack)
                for side in SIDES:
                    angle,reach=self.knee(pose,side)
                    assert reach>.002 and 8.<angle<124.,(self.name,stage,i,angle,reach)
                new.append(sample_pose(self.man,pose))
            cues[stage]=[at,n]
            rows.append(np.array(new,dtype=np.float32))
            at+=n
        return np.concatenate(rows),dict(height=self.height,drop=self.drop,frame=self.frame)

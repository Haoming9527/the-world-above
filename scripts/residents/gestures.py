"""Cycles for counter staff and short bouts of conversation."""
import numpy as np
from anatomy import unit,SIDES,LOOKUP,PANTS
from stride import rot,ik,matrix,cross,mix,ease,TAU,sample_pose,gap_to_lap,transform

N=80

def wave(t,center,radius):
    q=abs((t-center+.5)%1.-.5)/radius
    return .5+.5*np.cos(np.pi*q) if q<1. else 0.

def lift_arm(person,pose,side,amount,goal,fingers,across,table=False,greeting=False):
    if amount<=.0:return
    b=person.bones
    sign=1 if side=='l' else -1
    cl,upper,lower,hand=[k+'_'+side for k in ('clavicle','upperarm','lowerarm','hand')]
    u0,v0=b[lower]-b[upper],b[hand]-b[lower]
    len1,len2=np.linalg.norm(u0),np.linalg.norm(v0)
    fromPalm=pose.r[hand]@b['palms'][side]
    # Move the shoulder girdle with the reach, rather than only moving
    # the upper arm around a stationary pivot at the deltoid.
    turn=rot(-sign*amount*4.,0.,sign*amount*2.7)@pose.r[cl]
    pose.chain(cl,'spine_03',turn)
    start=pose.position(upper,cl)
    previous=pose.position(hand)
    oldBend=pose.position(lower)-start
    oldReach=unit(previous-start)
    pole=unit(oldBend-oldReach*np.dot(oldBend,oldReach))
    along=mix(previous,np.array(goal),amount)-start
    wrist=start+unit(along)*min(np.linalg.norm(along),len1+len2-.0018)
    guide=[sign*.295,-.88,-.75] if table else [sign*.69,-.63,-.91]
    if greeting:
        guide=[-1.02,-1.48,-.83+.99*ease(-.32,.01,along[1])]
    pole=unit(mix(pole,np.array(guide),amount))
    elbow=ik(start,wrist,len1,len2,pole)
    u,v=unit(elbow-start),unit(wrist-elbow)
    current,original=unit(cross(u,v)),unit(cross(u0,v0))
    ra=matrix(u,cross(current,u))@matrix(u0,cross(original,u0)).T
    rb=matrix(v,cross(current,v))@matrix(v0,cross(original,v0)).T
    pose.add(upper,start,ra)
    pose.add(lower,elbow,rb)
    # The thumb and finger heading define independent wrist rotation.
    forward=unit(mix(fromPalm[:,0],unit(fingers),amount))
    if greeting:
        forward=unit(mix(v,forward,.76))
    thumb=unit(mix(fromPalm[:,1],unit(across),amount))
    axis=unit(cross(forward,thumb))
    palm=np.stack((forward,cross(axis,forward),axis),axis=1)
    pose.add(hand,wrist,palm@b['palms'][side].T)

def gesture(person,t,mode):
    seated=mode=='table'
    service=mode=='counter'
    stance=int(seated)
    pose=person.idle(t*2,stance)
    name=person.spec['name']
    other=name in ('Leena','Ezra','Mal','Yara')
    sign=-1 if other else 1
    turn='r' if other else 'l'
    rise=wave(t,.186,.155)
    another=wave(t,.366,.101)
    emphasis=wave(t,.238,.061)
    hold=wave(t,.721,.186)
    listen=wave(t,.592,.135)
    nod=wave(t,.515,.039)+.57*wave(t,.603,.038)
    pitch=1.8+1.24*np.sin(t*TAU*2)+nod*5.3-1.74*rise
    yaw=sign*(3.1*np.sin(t*TAU*2)-1.65*rise+8.4*another-12.1*hold)
    if service:
        pitch+=8.6*hold+4.04*another
        yaw+=sign*(3.52-7.6*rise+8.3*listen)
    if seated:pitch+=3.6*hold
    head=rot(yaw,pitch,sign*(1.4+2.4*rise-3.9*listen))
    pose.chain('neck_01','spine_03',head)
    pose.chain('head','neck_01',head)
    shoulder=pose.position('upperarm_l')[1]
    if service:
        for i,side in enumerate([turn,'l' if other else 'r']):
            s=1 if side=='l' else -1
            if i==0:
                q=.073*rise+.035*another-.018*hold
                x=.274-.081*hold-.118*rise+.012*emphasis+.011*np.sin(4*np.pi*t)
                y=shoulder-.251+q+.026*emphasis+.019*listen
                z=.255+.075*rise+.062*hold-.015*listen
                direction=[-s*(.45+.40*hold-.13*rise),-.19+.67*rise+.32*another,1.]
                into=[s*(.19+.24*rise-.69*hold),.88,.082]
                amount=.092+.908*ease(.02,.96,.98*rise+.77*another+.86*hold)
            elif name=='Leena':
                # Support the woven service cloth over the forearm.
                # Keep the wrist just in front of the cuff and allow a
                # few mm of rise and fall with the breath.
                x=.239+.009*np.cos(4*np.pi*t)
                y=1.067+.007*listen+.006*np.cos(4*np.pi*t+.71)
                z=.246+.009*rise
                direction=[-.38,-.21,1.]
                into=[-.42,.94,.07]
                amount=1.
            else:continue
            lift_arm(person,pose,side,amount,[s*x,y,z],direction,into)
    elif seated:
        for i,side in enumerate([turn,'l' if other else 'r']):
            s=1 if side=='l' else -1
            k=.96*rise+.77*another if i==0 else hold
            # Leave the lap by moving outwards. Clear the underside of
            # the tabletop before bringing the hand up to speak.
            raised=ease(.06,.88,k)
            turnPalm=ease(.0,.57,k)
            ahead=ease(.29,.84,k)
            x=.166+.110*np.sin(k*np.pi)-.005*raised
            y=mix(person.table[side],.907,raised)+.019*emphasis
            z=.117+.011*ease(.03,.34,k)+.243*ahead
            lift_arm(person,pose,side,1.,[s*x,y,z],[-s*(1.01-.61*turnPalm),.628*turnPalm-.061,1.],
                [-s*(.996-.87*turnPalm),.082+.88*turnPalm,.24],table=True)
    else:
        for i,side in enumerate([turn,'l' if other else 'r']):
            s=1 if side=='l' else -1
            k=.96*rise+.77*another if i==0 else hold
            if k<.0001:continue
            h=.265-.106*k
            goal=[s*(.303-.115*k),shoulder-h,.307+.046*k]
            lift_arm(person,pose,side,ease(.0,.75,k),goal,[-s*.36,.36*k,1.],
                [-s*(.7-.48*k),.9,.15])
    return pose

# In the reading room a posture is held for several seconds. Keep the
# heel of the hand supported while the eyes and the opposite shoulder turn.
def study(person,t):
    atParcel=person.spec['name']=='Yara'
    sign=1 if atParcel else -1
    side='l' if atParcel else 'r'
    pause=wave(t,.69 if atParcel else .346,.195)
    settle=wave(t,.88,.106)+.67*wave(t,.41,.089)
    move=wave(t,.139,.102)+.38*wave(t,.45,.088)
    turn=(2.41-1.3*pause)*-sign
    pose=person.idle(t*2,1.,10.8-3.7*pause+1.32*settle,turn)
    a=t*TAU
    yaw=sign*(4.8+2.6*np.cos(2*a)+pause*12.71)
    pitch=(30.2 if atParcel else 33.7)+2.1*np.sin(a)-14.7*pause+2.49*settle
    head=rot(yaw,pitch,sign*(-2.14-2.18*move))
    pose.chain('neck_01','spine_03',head)
    pose.chain('head','neck_01',head)
    x=.168-.020*move if atParcel else .14-.042*move
    z=.468+.011*move if atParcel else .438+.027*move
    goal=person.surface
    level=goal+.033
    for _ in range(3):
        # Each solve starts from the idle arm and forearm. Solve the palm
        # plane against the measured desk or board, not the wrist pivot.
        restored={k:(pose.r[k],pose.t[k]) for k in ['clavicle_'+side,'upperarm_'+side,'lowerarm_'+side,'hand_'+side]}
        lift_arm(person,pose,side,1.,[sign*x,level,z],
            [-sign*(.32+.23*move),-.091 if atParcel else -.137,1.],[-sign,.049+.021*move,.12],table=True)
        p,w=person.touch
        hand=transform(p,w,pose.palette())
        d=goal-hand[:,1].min()
        if abs(d)<.0001 or _==2:break
        for k,(r,v) in restored.items():pose.r[k],pose.t[k]=r,v
        level+=d
    return pose

def trade(person,t):
    fitting=person.spec['name']=='Tali'
    explain=wave(t,.214,.163)+.49*wave(t,.426,.094)
    point=wave(t,.741,.163)
    consider=wave(t,.54,.117)
    nod=wave(t,.079,.054)+.46*wave(t,.523,.054)
    pose=person.idle(t*2,0.,3.5+3.48*point-.94*explain,(-5.91 if fitting else 6.12)*point)
    yaw=(-4.-11.2*point if fitting else 6.12+14.21*point)+5.14*consider
    pitch=(1.19 if fitting else 5.91)+16.31*point+6.47*consider+5.53*nod
    head=rot(yaw,pitch,(-4.15 if fitting else 3.18)*explain)
    pose.chain('neck_01','spine_03',head)
    pose.chain('head','neck_01',head)
    shoulder=pose.position('upperarm_l')[1]
    for side in ['l','r']:
        s=1 if side=='l' else -1
        active=bool(fitting^(side=='l'))
        k=(.63*explain+.97*point if active else explain+.31*consider)
        if k<.0001:continue
        amount=ease(.0,.693,k)
        x=.286-.139*k+.014*point
        y=shoulder-(.196 if fitting else .161)+.036*explain-.044*point
        z=.214+.057*k+(.029 if fitting else .083)*point
        palm=[-s*(.73-.27*k),.34*explain-.22*point,1.]
        thumb=[-s*(.38+.63*point),.84-.69*point,.15]
        lift_arm(person,pose,side,amount,[s*x,y,z],palm,thumb)
    return pose

def hello(person,t):
    # One greeting, from a relaxed right hand. The elbow opens out
    # before the wrist rises. A second smaller wave follows the first.
    sway=np.sin(t*TAU)
    raised=ease(.045,.365,t)*(1.-ease(.635,.972,t))
    begin=ease(.0,.273,t)*(1.-ease(.708,1.,t))
    lift=ease(.119,.331,t)*(1.-ease(.656,.872,t))
    first=wave(t,.364,.104)-.81*wave(t,.482,.086)
    second=.65*wave(t,.587,.083)-.44*wave(t,.682,.075)
    swing=first+second
    pose=person.idle(.197+.066*sway,0.,-.95*lift,5.23*raised)
    nod=wave(t,.271,.124)
    face=rot(3.74-5.42*lift,1.16+4.52*nod,-2.38*lift)
    pose.chain('neck_01','spine_03',face)
    pose.chain('head','neck_01',face)
    up=pose.position('upperarm_r')
    reference=pose.position('hand_r')
    x=-.176-.040*swing-.041*np.sin(np.pi*raised)
    y=.092+.016*first+.009*second
    z=.24+.039*np.sin(np.pi*raised)-.012*swing
    goal=mix(reference,up+[x,y,z],raised)
    # The palm passes through a forward extension. The wrist turns
    # towards the visitor as it crosses the shoulder. Follow-through in
    # the fingertips trails the elbow and wrist by a fraction of a beat.
    goal[2]+=.153*np.sin(raised*np.pi)
    fingers=[-.16-.061*raised-.32*swing,-.95+1.904*lift,
             .203+.929*np.sin(np.pi*lift)]
    toward=[1.-lift,-.113,.91*lift]
    thumb=cross(fingers,toward)
    lift_arm(person,pose,'r',begin,goal,fingers,thumb,greeting=True)
    return pose

def table_fit(person,parts):
    base=person.idle(0.,1.)
    person.table={side:base.position('hand_'+side)[1] for side in SIDES}
    pant=[p for p in parts if p.style==PANTS]
    hand=next(f for f in parts if f.label=='Hands')
    for _ in range(2):
        pose=gesture(person,.0,'table').palette()
        cloth=[]
        for f in pant:
            proximal=f.p[f.ix,1].max(1)<person.bones['pelvis'][1]+.065
            cloth.append(transform(f.p,f.weights,pose)[f.ix[proximal]])
        for side in SIDES:
            active=hand.weights[:,LOOKUP['hand_'+side]]>.96
            fingers=transform(hand.p[active],hand.weights[active],pose)
            person.table[side]-=gap_to_lap(fingers,np.concatenate(cloth))-.001
    assert all(.55<v<.811 for v in person.table.values()),person.table

def supplement(person,base,clothing):
    table_fit(person,clothing)
    parts=[base]
    n=len(base)
    cues={}
    for mode in ['table','visit','counter']:
        if mode=='counter' and person.spec['name'] not in ('Tali','Leena'):continue
        clip=np.asarray([sample_pose(person,gesture(person,i/N,mode)) for i in range(N)],np.float32)
        assert np.isfinite(clip).all()
        parts.append(clip)
        cues[mode]=[n,N]
        n+=N
    name=person.spec['name']
    if name in ('Yara','Nilo','Tali','Leena'):
        page=name in ('Yara','Nilo')
        if page:
            hand=next(f for f in clothing if f.label=='Hands')
            use=hand.weights[:,LOOKUP['hand_l' if name=='Yara' else 'hand_r']]>.94
            person.touch=hand.p[use],hand.weights[use]
            person.surface=.8203 if name=='Yara' else .7705
        count=54 if page else 68
        stage=study if page else trade
        clip=np.array([sample_pose(person,stage(person,f/count)) for f in range(count)],np.float32)
        assert np.isfinite(clip).all()
        parts.append(clip)
        cues['study' if page else 'trade']=[n,count]
        n+=count
    if name=='Yara':
        count=65
        cue=np.array([sample_pose(person,hello(person,f/count)) for f in range(count)],np.float32)
        assert np.isfinite(cue).all()
        parts.append(cue)
        cues['hello']=[n,count]
    return np.concatenate(parts),cues


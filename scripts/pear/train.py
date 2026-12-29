"""A half-standard heirloom and three distinct open-centre pear trees."""
from math import sin,cos,pi,tau

import numpy as np

from geometry import (Pair,UP,unit,length,direction,along,lerp,
                      spline,faces,fan,transported)
from timber import Wood,Stock,Graft
from skin import rect

SPECS=((5.6,3.06,.200),(4.4,2.10,.120),(4.4,1.92,.110),(4.4,2.28,.136))

# Each row describes a limb retained by the school. Angle of emergence, union
# height, distance to its old heading cut, vertical rise, calibre, trained axes
# (yaw adjustment, horizontal reach, top, outward bow, extension strength).
HEIRLOOM=(
    (1.435,1.196,.586,.327,.132,
        ((-.363,1.96,3.49,.361,.90),(.153,1.43,4.99,.298,1.08))),
    (-.104,1.435,.723,.353,.118,
        ((-.189,1.81,4.41,.421,1.),(.379,1.66,3.80,.28,.88))),
    (2.625,1.399,.529,.413,.106,((-.198,1.84,4.35,.292,.92),)),
    (3.383,1.708,.427,.401,.092,((.127,1.67,3.98,.292,.84),)),
    (4.691,1.822,.415,.549,.112,((-.354,1.17,4.91,.26,1.04),(.431,1.763,4.15,.375,.91))),
)

# Young rows share training and spacing but not a skeleton.
ROWS=(
    ((1.38,1.05,1.28,3.51),(.17,1.19,1.24,3.96),(2.72,1.26,1.36,3.34),
     (3.71,1.43,1.01,3.97),(5.23,1.47,1.03,3.22)),
    ((1.75,1.15,1.07,3.85),(-.17,1.21,1.23,3.31),(2.98,1.36,1.18,3.58),
     (4.77,1.54,.95,3.95),(.73,1.68,.94,3.87)),
    ((.89,.916,1.43,3.38),(2.35,1.11,1.5,3.24),(3.17,1.16,.95,3.81),
     (4.36,1.31,1.35,3.93),(5.48,1.44,1.42,3.52),(1.73,1.57,.99,3.85))
)


def reduced(line,radius,count):
    i=np.linspace(0,len(line)-1,count)
    return np.array([along(line,x/(len(line)-1)) for x in i]),np.interp(i,np.arange(len(line)),radius)


class Pear(Pair):
    def __init__(self,variant):
        super().__init__('pear',variant,*SPECS[variant])
        self.near,self.mid,self.low=(Wood(i) for i in range(3))
        self.q=np.random.default_rng(6004038+variant*9137)
        self.hero=variant==0
        self.details=np.random.default_rng(2668713+variant*4139)
        self.flowers=np.random.default_rng(856987+variant*8317)
        self.spacing=np.random.default_rng(7997+variant*4139)
        self.skin=[]
        self.outer=[]
        self.age=1 if self.hero else .76
        self.stock=Stock(self.foot,self.hero)
        self.near.cuts=self.stock.cuts
        self.low_blossoms=[]
        self.flowering=np.random.default_rng(160197)
        if self.hero:self.near.unfold=self.unfold
        self.sites=[]
        self.specimens=[]
        self.crown=[]
        self.stocks=[]
        self.trunk()
        arms=HEIRLOOM if self.hero else self.row(variant)
        for k,(theta,y,advance,rise,r,axes) in enumerate(arms):
            self.heading(k,theta,y,advance,rise,r,axes,len(axes)>1)
        self.close_stock()
        self.inspectable_spurs()

    def row(self,v):
        return [(a,y,.425,.34,self.foot*.618,
                 ((self.q.uniform(-.21,.28),reach,top,.219,1.),))
                for a,y,reach,top in ROWS[v-1]]

    def trunk(self):
        q=self.q
        heel=self.foot
        last=[1.914,1.61,1.81,1.711][self.variant]
        pts=np.array([[.019,-.28,-.042],[0.,.0,0.],[.021,.17,.032],
                      [.031,.32,.048],[.026,.48,.067],[-.019,.671,.084],
                      [-.062,1.13,.053],[-.037,1.32,.016],
                      [.012,1.499,.038],[-.019,last,.049]])
        if not self.hero:
            pts[:,0]*=q.uniform(-.98,1.21)
            pts[:,2]*=q.uniform(-.87,1.07)
        rr=heel*np.array([1.489,1.395,1.137,1.027,.986,1.01,.911,.927,.829,.42])
        self.stock.spine=pts
        self.stock.append(pts,rr,True)
        self.mid.twig(pts,rr,10 if self.hero else 7,0,.036,base=True)
        self.low.twig(*reduced(pts,rr,4),5,0,.036,base=True)
        for i in range(7):
            a=tau*i/7+q.uniform(-.218,.197)
            radial,across=direction(a),direction(a+pi*.5)
            L=heel*q.uniform(1.86,3.39)
            bend=across*q.uniform(-.46,.38)*L
            planted=[.39,.96,.29,.57,.34,.781,.42][i]
            toe=np.array([radial*heel*.715+UP*heel*1.49,
                          radial*heel*1.11+UP*heel*.523+.15*bend,
                          radial*L*.716+UP*heel*(planted*.31-.388)+.35*bend,
                          radial*L+bend*.63-UP*heel*(.684-.37*planted),
                          radial*L*1.18+bend-UP*heel*.734])
            rr=heel*np.array([.461,.54,.356,.201,.114])*q.uniform(.82,1.04)
            self.stock.append(toe,rr)
            if planted>.66:
                spur=np.array([toe[1],toe[2]-.095*across,toe[3]-.142*across-.04*UP])
                self.stock.append(spur,heel*np.array([.292,.198,.092]))
            if self.hero:
                self.mid.twig(toe,rr,4,0,a)
        if self.hero:
            # The stump from the removal of a branch across the old access path.
            self.pruning(1.027,2.178,.065,.211,.089)
            self.pruning(.764,-1.242,.068,.239,.081)
        else:
            self.pruning(.806,1.27,heel*.31,heel*1.12,heel*.45)

    def pruning(self,y,a,r,offset,lift):
        p=self.interp(y)
        edge=direction(a)
        d=unit(edge+.36*UP)
        end=p+UP*lift+edge*offset
        self.stock.append(np.array([p,lerp(p,end,.69),end-.879*r*d]),[r*1.4,r,.97*r])
        self.stock.cuts.append(Graft(end,d,np.cross(UP,d),r,a,.218))

    def interp(self,y):
        line=self.stock.spine
        return np.array([np.interp(y,line[:,1],line[:,i]) for i in range(3)])

    def close_stock(self):
        p,n,uv,faces=self.stock.surface(19600 if self.hero else 7660)
        foot=np.clip((p[:,1]+.018)/.217,0,1)
        value=.47+.48*(1.-(1.-foot)**2)
        uv[:,1]=0.
        for origin,axis,r in self.stock.scions:
            delta=p-origin
            distance=delta@axis
            radial=length(delta-distance[:,None]*axis)
            skin=np.clip((distance-.078)*13.,0.,1.)*np.clip((r*2.6-radial)/r,0.,1.)
            uv[:,1]=np.maximum(uv[:,1],skin)
        for path,radii in self.skin:
            for a,b,r in zip(path,path[1:],radii):
                ab=b-a
                t=np.clip(((p-a)@ab)/(ab@ab),0.,1.)
                offset=length((p-a)-t[:,None]*ab)
                uv[:,1]=np.maximum(uv[:,1],np.clip((1.97*r-offset)/r,0.,1.))
        self.near.add(p,n,uv,faces,0,shade=value)
        for cut in self.stock.cuts:
            self.near.wound(cut,(64 if cut.r>.1 else 28) if self.hero else 18)
        self.stocks.append((len(p),len(faces)))

    def heading(self,k,a,y,advance,rise,r,axes,worked):
        start=self.interp(y)
        horizontal=direction(a)
        u=direction(a+pi*.5)
        d=unit(horizontal+.686*UP)
        end=start+horizontal*advance+UP*rise
        elbow=(1 if k%2 else -1)*.067*u
        path=np.array([start,lerp(start,end,.285)+.038*UP+.68*elbow,
                       lerp(start,end,.648)-.034*UP+elbow,
                       end-(.882*r if worked else .0)*d])
        rr=r*np.array([1.16,.958,.91,.937 if worked else .784])
        self.stock.append(path,rr)
        if worked:
            self.stock.cuts.append(Graft(end,d,u,r,2.619+k*.713,.668 if k<2 else .486))
            self.sites.append((end,d,r))
        # The proxy keeps the scar's supporting stock but omits the wound relief.
        self.mid.twig(path,rr,7 if worked else 5,0,a)
        self.low.twig(*reduced(path,rr,3),4,0,a)
        for j,(offset,reach,top,bow,strength) in enumerate(axes):
            if worked:
                side=1 if j else -1
                joint=end+u*(side*.731*r)-d*(.524*r)
                run=unit(d*.604+UP*.62+u*(side*.173))
                base=r*(.426 if j==0 else .451)*strength
                self.stock.scions.append((joint,run,base))
            else:
                joint=path[-1]-.041*d
                run=unit(d+.61*UP+.128*u)
                base=r*.786
            self.axis(k,j,joint,run,base,a+offset,reach,top,bow,worked)

    def axis(self,k,j,joint,run,base,a,L,top,bow,worked):
        q=self.q
        radial,side=direction(a),direction(a+pi*.5)
        target=radial*L+UP*top
        n=10 if self.hero else 8
        line=[joint,joint+run*base*1.71,joint+run*base*3.36]
        sign=q.choice([-1,1])
        for t in np.linspace(.099,1.,n):
            p=lerp(line[2],target,t)
            bend=radial*(bow*sin(1.38*pi*t)*(.97-.37*t))
            bend+=side*(.159*sign*sin(2*pi*t)+q.uniform(-.087,.087))
            bend-=UP*.083*sin(pi*t)
            p+=bend+radial*q.uniform(-.067,.067)
            p[1]=max(line[-1][1]+.032,p[1]+q.uniform(-.071,.067))
            line.append(p)
        p=np.array(line)
        rr=base*np.r_[1.036,.982,.947,np.linspace(.857,.156,n)]
        rr[4:-2]*=q.uniform(.88,1.16,len(rr)-6)
        # Extend the welded skeleton past the first two annual collars. The
        # centre of the sweep starts inside the last welded internode.
        n0=4 if self.hero else 3
        whole=spline(p,2)
        outer=np.interp(np.linspace(0,len(p)-1,len(whole)),np.arange(len(p)),rr)
        collar=outer[:2*n0+1]*np.linspace(1.057,.935,2*n0+1)
        self.stock.append(whole[:2*n0+1],collar)
        if worked:self.skin.append((whole[4:2*n0+1],collar[4:]))
        spine=whole[2*n0-2:]
        radii=outer[2*n0-2:].copy()
        radii[:3]*=np.array([.58,.818,.893])
        idx=len(self.near.positions)
        self.near.twig(spine,radii,13 if self.hero else 9,0,a)
        for v in self.near.positions[idx:]:
            v[:,6]=-4.
            v[:,7]=.88 if worked else .342
        self.mid.twig(p,rr,5,1,a)
        self.low.twig(*reduced(p,rr,6),3,1,a)
        self.crown.append(p)
        narms=int(q.integers(5,8)) if self.hero else int(q.integers(4,7))
        for i,t in enumerate(np.linspace(.18,.961,narms)):
            t+=q.uniform(-.029,.022)
            origin=along(whole,t)
            sgn=1 if (i+k+j)%2 else -1
            yaw=a+sgn*q.uniform(.579,1.38)
            low=self.hero and k<2 and i<=1
            if low:yaw=a+sgn*q.uniform(.238,.79)
            size=np.interp(t*(len(p)-1),np.arange(len(p)),rr)
            self.lateral(origin,yaw,t,size,sgn,low)
        # A few upright shoots escaped the last winter cut.
        for i in range(int(q.integers(1,4))):
            t=q.uniform(.21,.85)
            base=along(whole,t)
            aim=unit(UP+radial*q.uniform(.02,.47)+side*q.uniform(-.32,.27))
            self.extension(base,aim,q.uniform(.27,.57)*self.age,a,thin=True)
        self.spray(p[-1],unit(UP+side*q.uniform(-.55,.47)),a,tip=True)
        self.collect(whole,a,True,2)

    def lateral(self,p,a,t,r,sign,low):
        q=self.q
        radial,side=direction(a),direction(a+pi*.5)
        droop=low or q.random()<.24
        lengthwise=self.age*q.uniform(.50,1.34)*(.96-.42*t)
        rise=self.age*q.uniform(.46,1.29)*(1.-.42*t)
        if droop:rise*=q.uniform(-.109,.389)
        if low:
            lengthwise=self.age*q.uniform(.61,.92)
            rise=q.uniform(.003,.23)
        phase=q.uniform(-.18,.17)
        line=[p]
        for f in np.linspace(.117,1.,6):
            advance=lengthwise*(f+(.115 if not droop else .066)*sin(pi*f))
            h=rise*f+.119*sin(pi*1.86*f)*(1 if droop else -.67)
            if droop:h+=.16*f**5
            s=side*(sign*.079*sin(1.59*pi*f)+q.uniform(-.061,.061)+phase*f)
            line.append(p+radial*advance+s+UP*(h+q.uniform(-.041,.046)))
        line=np.array(line)
        rr=max(.009,r*q.uniform(.459,.664))*np.array([1.,.871,.789,.608,.478,.376,.29])
        n=6 if self.hero else 5
        inspect=line[:,1].min()<(2.94 if self.hero else 2.19)
        subdivisions=3 if inspect else 1
        smooth=spline(line,subdivisions)
        radii=np.interp(np.linspace(0,6,len(smooth)),np.arange(len(line)),rr)
        self.near.twig(smooth,radii,n+int(inspect)*2,1,a,1.03)
        self.mid.twig(*reduced(line,rr,5),4,1,a)
        self.low.twig(*reduced(line,rr*1.16,3),3,1,a)
        self.collect(smooth,a,False,subdivisions)
        n=int(q.integers(3,6)) if self.hero else int(q.integers(2,5))
        for k,t in enumerate(np.linspace(.176,.947,n)):
            root=along(smooth,t)
            yaw=a+(-1 if k%2 else 1)*q.uniform(.44,1.37)
            slope=q.uniform(.25,1.81)
            if droop and k%2:slope=q.uniform(-.59,.63)
            axis=unit(direction(yaw)+slope*UP)
            l=q.uniform(.222,.581)*self.age
            self.extension(root,axis,l,yaw)
        end=unit(line[-1]-line[-2]+UP*.079)
        self.spray(line[-1],end,a,tip=True)
        self.distant(line,a)

    def collect(self,p,yaw,main,every=1):
        q=self.q
        distance=np.sum(length(np.diff(p[::every],axis=0)))
        count=max(1,int(distance/.156))
        for j,t in enumerate(np.linspace(.13,.914,count)):
            t+=q.uniform(-.029,.021)
            root=along(p,t)
            a=yaw+pi*(.5 if j%2 else -.5)+q.uniform(-.56,.61)
            direction3=unit(direction(a)+q.uniform(-.16,1.26)*UP)
            inner=root[1]<(2.48 if self.hero else 1.86)
            if inner and np.hypot(*root[[0,2]])>.786 and q.random()<.537:
                self.specimens.append((root,direction3,a))
            elif q.random()<(.521 if main else .76):
                self.tuft(root,direction3,a)
            if q.random()<(.462 if main else .213):
                self.spray(root,direction3,a,tip=False)

    def extension(self,p,d,L,a,thin=False):
        q=self.q
        side=direction(a+pi*.5)
        shift=side*q.uniform(-.163,.12)*L
        end=p+d*L+.063*UP
        line=np.array([p,p+d*L*.37+shift*.81,p+d*L*.751+shift,end])
        rr=np.array([.009,.007,.005,.0037])*self.age*q.uniform(.85,1.29)
        if thin:rr*=.68
        inspect=line[:,1].min()<(2.77 if self.hero else 1.92)
        smooth=spline(line,2 if inspect else 1)
        radii=np.interp(np.linspace(0,3,len(smooth)),np.arange(len(line)),rr)
        self.near.twig(smooth,radii,(4 if self.hero else 3)+int(inspect),2,a,.93)
        self.mid.twig(*reduced(line,rr*1.092,2),3,2,a)
        count=int(q.integers(1,3)) if thin else int(q.integers(2,5))
        for j,t in enumerate(np.linspace(.288,.89,count)):
            root=along(smooth,t)
            yaw=a+(-1 if j%2 else 1)*q.uniform(.63,1.49)
            direction3=unit(1.03*direction(yaw)+d*q.uniform(.6,1.5)+q.uniform(.036,1.36)*UP)
            if not thin and q.random()<.695:
                self.spray(root,direction3,yaw)
            else:
                self.tuft(root,direction3,yaw)
        self.spray(end,unit(d+UP*.13),a,tip=True,thin=thin)
        if thin:
            self.tuft(along(smooth,.71),unit(.41*d+side),a)
        else:
            # A folded corymb group spans two neighbouring sprays in the mid LOD.
            origin=line[1]
            reach=(end-origin)*.83+unit(d+.47*UP)*self.age*.39
            normal=unit(direction(a)+UP*.58)
            cross=unit(np.cross(reach,normal))
            if length(cross)<.5:cross=side
            self.mid.leaf('crowd'+str(int(q.integers(4))),origin,origin+reach,cross,
                          .507*self.age,normal,2,2,q.uniform(-.15,.13),0.,0.,1.068,.22,q.random()<.5)

    def tuft(self,p,d,a):
        q=self.q
        length=q.uniform(.102,.178)
        tip=p+d*length
        across=direction(a+q.uniform(.83,2.1))
        n=unit(UP*.67+d*.347+direction(a)*.72)
        self.near.leaf('tuft'+str(int(q.integers(3))),p,tip,across,length*.904,n,
                       2,3 if self.hero else 2,q.uniform(-.226,.19),.108,0.,q.uniform(.91,1.08),
                       q.uniform(.093,.18),q.random()<.5)

    def spray(self,p,d,a,tip=False,thin=False):
        q=self.q
        l=q.uniform(.268,.508)*(1.05 if self.hero else .916)
        if thin:l*=.782
        name='shoot'+str(int(q.integers(12)))
        end=p+d*l
        roll=q.uniform(-.94,.88)
        side=direction(a+pi*.5)*cos(roll)+UP*sin(roll)
        axis=unit(np.cross(side,d))
        outward=unit(.63*UP+direction(a))
        if np.dot(axis,outward)<0:axis=-axis
        normal=unit(.57*axis+.64*outward)
        w=l*q.uniform(.568,.79)
        params=(q.uniform(-.19,.19),q.uniform(.069,.16),l*q.uniform(-.082,.089),
                q.uniform(.793,1.21),q.uniform(.206,.337),q.random()<.5)
        if min(p[1],end[1])<(2.638 if self.hero else 2.147):
            self.close_spray(p,end,side,normal,l,a)
        else:
            self.near.leaf(name,p,end,side,w,normal,3 if self.hero else 2,3,*params)
        if tip:
            self.mid.leaf(name,p,end,side,w*1.13,normal,2,2,0.,0.,0.,1.089,.247,q.random()<.5)
        elif self.spacing.random()<(.107 if self.hero else .493):
            self.mid.leaf(name,p,end,side,w*1.07,normal,2,2,0.,0.,0.,.981,.235,params[-1])

    def close_spray(self,p,end,side,normal,l,a):
        # Break up broad cards below head height. The short shoots and their
        # individual leaf petioles remain visible from underneath the canopy.
        q=self.details
        if any(length(p-cut.p)<cut.r*1.74 for cut in self.stock.cuts):return
        axis=unit(end-p)
        across=unit(np.cross(axis,normal))
        outward=unit(np.cross(across,axis))
        r=l*q.uniform(.0089,.013)
        bow=normal*q.uniform(-.12,.10)*l+across*q.uniform(-.061,.061)*l
        stem=np.array([p,lerp(p,end,.36)+bow*.63,lerp(p,end,.708)+bow*.89,end])
        self.near.twig(stem,[1.32*r,r,.771*r,.465*r],4,2,a,1.12)
        for j,t in enumerate([.281,.493,.731,.967]):
            root=along(stem,t)
            theta=2.4*j+q.uniform(-.32,.33)
            radial=across*cos(theta)+outward*sin(theta)
            d=unit(radial+axis*q.uniform(.26,1.37)+.39*UP)
            span=q.uniform(.104,.154)
            n=unit(radial*.92+.65*UP+.35*normal)
            cross=unit(np.cross(d,outward+.25*axis))
            name='tuft'+str(int(q.integers(3)))
            self.near.leaf(name,root,root+d*span,cross,span*.93,n,2,3,
                           q.uniform(-.24,.22),.13,0.,q.uniform(.83,1.16),
                           q.uniform(.094,.186),q.random()<.5)
            leaf=unit(-radial*q.uniform(.35,.88)+.39*UP+axis*.78)
            self.near.leaf('leaf',root,root+leaf*q.uniform(.052,.081),cross,.036,
                           unit(leaf+.67*UP),2,3,.126,.14,0.,q.uniform(.87,1.15),.127)
        self.outer.append((end,axis,a))

    def distant(self,line,a):
        q=self.q
        for k,t in enumerate([.17,.47,.76,.976]):
            root=along(line,t)
            sign=-1 if k%2 else 1
            ray=unit(UP*q.uniform(.58,1.89)+direction(a+sign*q.uniform(.36,1.38)))
            size=q.uniform(.727,1.063)*self.age
            shift=direction(a+sign*1.87)+UP*q.uniform(-.37,.55)
            axis=unit(.61*UP+direction(a))
            name='crowd'+str(int(q.integers(4)))
            self.low.leaf(name,root,root+ray*size,shift,[.728,.705,.645,.705][self.variant]*size,axis,
                          2,2,0.,0.,0.,1.119,.266,q.random()<.5)

    def unfold(self,p,tip,normal):
        # Five short laterals on the low south branch are close enough
        # to see through. Replace the whole flattened spray, including its
        # leaves and stem, with an open cluster on separate flower stalks.
        q=self.flowering
        axis=unit(tip-p)
        across=unit(np.cross(axis,normal))
        up=unit(np.cross(across,axis))
        origin=lerp(p,tip,q.uniform(.48,.619))+.008*UP
        self.near.twig([p,origin],[.0028,.0019],4,2,q.uniform(0,tau),1.13)
        self.low_blossoms.append(origin)
        for j in range(3):
            angle=2.094*j+q.uniform(-.26,.39)
            radial=across*cos(angle)+up*sin(angle)
            d=unit(radial+.34*axis+.23*UP)
            if j==2 and p[2]>2.35:
                # The lateral blade faces the free side of the spur,
                # leaving the hollow above the terminal flower clear.
                d=unit(np.array([-1.,.28,-.35]))
            l=q.uniform(.043,.071)
            root=origin if j else lerp(p,origin,.724)
            self.near.leaf('leaf',root,root+l*d,unit(np.cross(radial,axis)),.494*l,
                           unit(UP*.68+normal),3,3,q.uniform(-.18,.2),.111,l*.052,q.uniform(.87,1.14),.078)
        phase=q.uniform(0,tau)
        # The outer pair is open. A single bud is beginning to show white.
        for j in range(3):
            theta=phase+j*tau/3.
            radial=across*cos(theta)+up*sin(theta)
            d=unit(axis+radial*q.uniform(.48,.81)+UP*q.uniform(.337,.716))
            length=q.uniform(.032,.048)
            base=origin+length*d
            self.near.twig([origin,base],[.00119,.00087],3,2,theta,1.46)
            if j==2:
                self.bud(base,d,.00489,.0124,False)
                continue
            side=unit(np.cross(d,radial))
            perp=np.cross(d,side)
            radius=q.uniform(.01265,.0163)
            self.near.corolla(base,d,side,radius,q,q.uniform(.85,1.056))
            self.bud(base,d,.0035,.0054,True)
            for k in range(9):
                a=theta+k*2.399
                lift=q.uniform(.289,.523)
                depth=q.uniform(.177,.449)
                r=side*cos(a)+perp*sin(a)
                head=base+radius*(d*lift+r*depth)
                self.near.leaf('pollenDry' if k%3 else 'pollen',base+r*.00061,head,
                               perp*cos(a)-side*sin(a),.00116,d,2,2,0.,0.,0.,.91,.003)

    def inspectable_spurs(self):
        q=self.q
        count=24 if self.hero else 4
        # Keep unflattened calyces and cupped flowers where a visitor can
        # approach an overhanging limb. A proximal corymb grows off each spur.
        q.shuffle(self.specimens)
        outward=[]
        # Favour the outermost pollinator-facing buds below the first three
        # limbs. Avoid the occupied space in the crotch between two scions.
        self.outer.sort(key=lambda row:(row[0][1]-1.917)**2-.49*np.hypot(*row[0][[0,2]]))
        for p,d,a in self.outer:
            if len(outward)<min(17,count) and p[1]<2.37 and all(length(p-x)>.167 for x,d0,a0 in outward):
                outward.append((p,d,a))
        self.physical=[]
        for i,(p,d,a) in enumerate(outward+self.specimens):
            if i>=count:
                self.tuft(p,d,a)
                continue
            s=direction(a+pi*.5)
            stem=np.array([p,p+d*.029,p+d*.041+.008*UP+s*.004,p+d*.052+.029*UP])
            calibre=[.006,.0048,.0052,.0033]
            if self.hero and i==0:
                outline=spline(stem,4)
                radii=np.interp(np.linspace(0,3,len(outline)),np.arange(4),[.0051,.0042,.0035,.0027])
                self.near.twig(outline,radii,11,2,a,.914)
            else:self.near.twig(stem,calibre,5,2,a,.905)
            root=stem[-1]
            self.physical.append(root)
            for j in range(5):
                theta=a+j*2.399
                direct=unit(direction(theta)+q.uniform(-.38,1.39)*UP+.46*d)
                l=q.uniform(.04,.081)
                tip=root+l*direct
                across=direction(theta+pi*.5)
                normal=unit(UP*.83+d*.43)
                self.near.leaf('leaf',root,tip,across,l*q.uniform(.42,.65),normal,
                               4,3,q.uniform(-.097,.135),.126,l*.091,q.uniform(.81,1.08),.077)
            n=int(q.integers(5,8))
            opened=int(q.integers(2,n))
            for j in range(n):
                theta=a+tau*j/n
                radial=direction(theta)
                aim=unit(.78*d+radial*q.uniform(.71,1.34)+UP*q.uniform(.33,.98))
                tip=root+aim*q.uniform(.026,.055)
                self.near.twig([root,tip],[.00133,.000964],3,2,theta,1.52)
                if j<opened:
                    radius=q.uniform(.0128,.0181)
                    self.near.corolla(tip,aim,direction(theta+pi*.5),radius,self.flowers,q.uniform(.84,1.04),
                                      detailed=self.hero and i==0)
                    self.bud(tip,aim,.0036,.0058,True)
                    # Individual pollen heads stand proud of the corolla.
                    u=unit(np.cross(aim,radial))
                    v=np.cross(aim,u)
                    g=self.flowers
                    filaments=14 if i<16 else 8
                    for k in range(filaments):
                        phi=k*2.399+theta+g.uniform(-.36,.33)
                        away=u*cos(phi)+v*sin(phi)
                        head=tip+aim*radius*g.uniform(.336,.615)+away*radius*g.uniform(.11,.438)
                        stage='pollenGold' if k%6==1 else 'pollenDry' if k%3 else 'pollen'
                        if self.hero and i==0:
                            self.near.stamen(tip+away*.00033,head,away,stage)
                        else:
                            self.near.leaf(stage,tip+away*.00033,head,v*cos(phi)-u*sin(phi),.00121,
                                           aim,2,2,0.,0.,0.,1.,.008)
                    if self.hero and i==0:
                        for k in range(6):
                            phi=k*tau/6.+theta+.456
                            away=u*cos(phi)+v*sin(phi)
                            head=tip+radius*(aim*(.241+.061*sin(7.21*k))+.251*away)
                            self.near.stamen(tip+away*.00056,head,away,'pollen')
                        self.near.styles(tip,aim,radial,radius)
                else:
                    self.bud(tip,aim,q.uniform(.0034,.0065),q.uniform(.012,.016),False)

    def bud(self,p,d,r,l,calyx):
        shift,across=transported([d])
        folded=self.hero and not calyx and length(p-np.array([.73,1.85,2.427]))<.236
        sides=5 if calyx else 11 if folded else 8
        phi=np.linspace(0,tau,sides+1)[:,None]
        n=shift*np.cos(phi)+across*np.sin(phi)
        if calyx:
            h=np.array([-.86,-.47,.009])
            width=np.array([.281,.693,1.])
            f=np.array([.03,.21,.363])
        elif folded:
            h=np.array([-.077,.079,.23,.442,.654,.84,.938,.981])
            width=np.array([.189,.473,.769,.937,.965,.741,.416,.178])
            f=np.array([.041,.153,.291,.434,.574,.716,.86,.942])
        else:
            h=np.array([-.077,.28,.697,.946])
            width=np.array([.189,.849,.912,.341])
            f=np.array([.041,.242,.72,.914])
        pos=p+d*h[:,None,None]*l+n*width[:,None,None]*r
        normal=unit(n[None,:,:]+np.linspace(-.86,.91,len(h))[:,None,None]*d)
        x,y,w,t=rect('bud')
        angle=np.linspace(.29,.71,sides+1)[None,:]
        if folded:
            pos+=n*.047*r*np.sin(5.*phi[None,:,:]+h[:,None,None]*2.)
            angle=.5+.183*np.cos(2*tau*angle)*np.clip((f[:,None]-.117)*4.,.17,1.)
        uv=np.stack(np.broadcast_arrays(x+w*angle,y+t*(1-f[:,None])),axis=-1)
        start=self.near.v
        self.near.add(pos.reshape(-1,3),normal.reshape(-1,3),uv.reshape(-1,2),faces(len(h),sides+1),4)
        for i in (0,len(h)-1):
            ring=start+(sides+1)*i
            if folded:
                # A rounded pole keeps every cap triangle wide enough
                # to survive packing the complete 5.6 m tree as one mesh.
                tip=d if i else -d
                edge=ring+np.arange(sides)-self.near.v
                tri=np.column_stack([np.zeros(sides,dtype=int),edge,edge+1])
                if not i:tri=tri[:,[0,2,1]]
                crown=p+h[i]*l*d+.031*l*tip
                self.near.add(crown[None,:],tip,[x+w*.5,y+t*(1.-f[i])],tri,4)
            else:
                self.near.faces.append(fan(sides,bool(i))+ring)
                self.near.tris[1]+=sides-2

    def validate_growth(self):
        """Test every near shoot against its already-grown parent capsules."""
        rods=[(line,r) for line,r,_ in self.stock.components]+self.near.bones
        count=len(self.stock.components)
        starts,ends,base,tip,owner=[],[],[],[],[]
        for j,(line,r) in enumerate(rods):
            starts.extend(line[:-1])
            ends.extend(line[1:])
            base.extend(r[:-1])
            tip.extend(r[1:])
            owner.extend([j]*(len(line)-1))
        starts=np.asarray(starts)
        delta=np.asarray(ends)-starts
        base=np.asarray(base)
        dr=np.asarray(tip)-base
        owner=np.asarray(owner)
        inv_length2=1./np.sum(delta**2,axis=1)
        points=np.array([line[0] for line,r in self.near.bones]+self.near.anchors)
        worst=-1.
        for k in range(0,len(points),96):
            lift=points[k:k+96,None,:]-starts
            t=np.clip(np.sum(lift*delta,axis=-1)*inv_length2,0.,1.)
            gap=length(lift-t[...,None]*delta)-base-dr*t
            seq=np.arange(count+k,count+k+len(lift))[:,None]
            gap[owner>=seq]=np.inf
            gaps=gap.min(axis=1)
            worst=max(worst,gaps.max())
            if (gaps>0.).any():
                m=int(gaps.argmax())
                raise ValueError(f'Detached organ {k+m} at {points[k+m]} by {gaps[m]} m')
        print('attachment checks',len(points),'maximum gap',round(float(worst),6),flush=True)

    def export(self,cache):
        self.validate_growth()
        # Match integrated radiance and apparent cover to the nearby tree.
        for v in self.mid.positions:
            if v[0,8]>=4:v[:,9]*=.974 if self.hero else .938
        record=super().export(cache)
        print('low',self.low.tris,'vertices',[x.v for x in (self.near,self.mid,self.low)],
              'physical',len(self.physical)+len(self.low_blossoms),'cut stock',self.stocks,'cards',self.near.sprigs,flush=True)
        p=np.concatenate([v[:,:3] for v in self.near.positions])
        scaleX=self.radius/np.hypot(p[:,0],p[:,2]).max()
        scale=np.array([scaleX,self.height/p[:,1].max(),scaleX])
        record['grafts']=[(c*scale).tolist() for c,d,r in self.sites]
        record['corymbs']=[(c*scale).tolist() for c in self.physical+self.low_blossoms]
        return record

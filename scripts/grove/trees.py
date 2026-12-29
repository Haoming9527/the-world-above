"""Wind-shaped mature trees. Fork paths are shared across detail levels."""
from math import pi,cos,sin,tau
import numpy as np

from bole import Bole
from habits import HABITS
from shoots import attachment
from geometry import Pair, UP, RIGHT, FRONT, unit,length,direction,spline,along,lerp

# height, crown radius, trunk radius, height at first division, scaffold count
DIMENSIONS = {
    'plane':(16.,7.5,.398,3.08,7),
    'pine':(17.,8.16,.424,7.48,6),
    'willow':(13.,7.,.436,2.45,6),
    'pear':(7.,3.38,.183,1.14,6),
}


def separate(points,count):
    """Partition a crown into fairly balanced groups along its major axes."""
    if count==1:return [points]
    d=points-points.mean(0)
    axis=np.linalg.eigh(d.T@d)[1][:,-1]
    seq=points[np.argsort(d@axis)]
    k=count//2
    index=k*len(points)//count
    return separate(seq[:index],k)+separate(seq[index:],count-k)


def split(path,t):
    return tuple(along(line,t) for line in path)


def bent(origin,target,n,rng,curve,rough,oscillation):
    t=np.linspace(0.,1.,n)[:,None]
    delta=target-origin
    points=origin+t*delta+curve*np.sin(t*pi)
    ridges=rng.standard_normal((n,3))
    ripple=np.sin(t*1.7*pi)*oscillation
    points+=(ridges*rough+ripple)*np.sin(t*pi)
    points[0]=origin
    points[-1]=target
    return points


def shoot_anchor(surface,name,flip):
    """Locate the printed stem on the actual two-triangle patch at UV."""
    x,y=attachment(name)
    u=(.5-x if flip else .5+x)*2
    v=y*2
    i,j=int(u),int(v)
    u-=i
    v-=j
    k=i+3*j
    a,b,c,d=surface[[k,k+1,k+3,k+4],:]
    return (1-u-v)*a+u*b+v*c if u+v<=1 else (u+v-1)*d+(1-u)*c+(1-v)*b


def shape_light(sprite,centre,mix):
    # Larger boughs represent groups of small leaves. Their collective
    # irradiance varies across the enclosing lobe of the branch.
    p=sprite[:,:3]
    outward=unit(p-centre)
    sprite[:,3:6]=unit(lerp(sprite[:,3:6],outward,mix))


class Tree(Pair):
    def __init__(self,kind,variant,training=None):
        height,radius,foot,divide,count=DIMENSIONS[kind]
        divide,self.habit=training or HABITS[kind][variant]
        count=len(self.habit)
        if kind=='plane' and variant==0:foot=.366
        if kind=='pine':foot=.378
        if kind=='willow':foot=.446
        if training:foot=self.girth
        super().__init__(kind,variant,height,radius,foot)
        index=list(DIMENSIONS).index(kind)
        self.bark=index
        self.q=np.random.default_rng(649737+8841*index+9461*variant)
        self.rand=self.q.uniform
        self.form=divide
        self.heading=self.rand(.16,.61)+variant*.62
        if training:self.heading=0.
        self.flow=direction(self.heading)
        self.wind=self.flow*(.063 if variant else .036)*radius
        self.core=Bole(self.foot)
        path=self.trunk()
        for j in range(count):
            # The inner leader closes part of the central opening. Its
            # satellites are arranged in lobes rather than on a sphere.
            center=j==count-1
            low=.702 if kind=='pine' else .581
            self.vigour,self.hanging=self.habit[j][-2:]
            start=split(path,1. if center else low+(.957-low)*j/(count-2.))
            targets=self.targets(j,count,center)
            self.scaffold(j,start,targets,center)
        self.near.add(*self.core.surface(4510),self.bark)

    def trunk(self):
        r=self.foot
        h=self.form
        q=self.rand
        swing=self.flow*r*(.98+self.variant*.73)
        cross=direction(self.heading+pi*.5)*r
        # A slow change in direction above the root flare is common on the
        # streets. The alternate pine is bent farther by the exposed shore.
        heights=[-.34*r,.025,r*.62,r*1.58,h*.32,h*.59,h*.86,h*1.12,h*1.40]
        if self.species=='plane' and h<1.98:
            heights[2:4]=[r*.386,r*.735]
        turn=np.array([0.,0.,-.034,-.12,.02,.25,.47,.88,1.18])
        wave=np.array([0.,0.,.032,.055,.21,.11,-.22,-.04,.31])
        coarse=(np.array(heights)[:,None]*UP+swing*turn[:,None]+cross*wave[:,None])
        # Small displacements above the pruning line distinguish the
        # lower stems without moving the root or the pedestrian clearance.
        if self.species=='plane':
            coarse[-3:]+=np.outer([.21,.04,.83],cross)
        if self.species=='willow':
            coarse[-4:]+=np.outer([.12,.19,.74,.55],cross)
            coarse[-2:]+=np.outer([.15,.77],self.flow)
            if not self.variant:
                coarse[-4:]+=np.outer([.091,.47,.86,1.18],self.flow)
                coarse[-2:]-=np.outer([1.46,1.74],cross)
        # Preserve a kink where the exposed leader replaces a pruned trunk.
        if self.species=='pine':
            coarse[4:6]+=cross*r*1.5
            coarse[-2]+=self.flow*.33
        if self.species=='pear':
            coarse[-3]+=cross*.41
        factors=np.array([1.63,1.47,1.19,1.04,1.,.98,1.04,.87,.63])
        if self.species=='willow':
            factors[-5:]*=np.array([1.03,1.04,1.14,1.23,1.17])
        line=spline(coarse,3)
        radii=np.interp(np.linspace(0,8,len(line)),np.arange(9),factors)*r
        radii[4:-4]*=q(.973,1.028,len(radii)-8)
        self.core.append(line,radii,True)
        self.mid.stem(coarse,factors*r,self.bark,9,seed=.882,base=True)
        # Buttress roots terminate below ground. Each has its own tangent
        # and flared shoulder so the bark does not end in a flat cylinder.
        for i in range(8):
            a=i*tau/8+q(-.15,.17)
            d=direction(a)
            root=coarse[3]+d*r*.49
            outer=d*r*q(1.95,3.13)-UP*r*.47
            hook=direction(a+pi*.5)*r*q(-.26,.24)
            p=spline([root,d*r*.83+UP*r*.58,d*r*1.38+hook+UP*r*.125,outer],2)
            w=r*q(.29,.49)*np.array([1.,1.05,1.05,.96,.81,.52,.24])
            self.core.append(p,w)
            q(.0,2.)
        # A few closed pruning scars in the lower bole. Leave the first
        # two metres clear of live branches on the street trees.
        for i in range(3 if h>2 or self.species=='plane' else 2):
            a=i*2.4+self.heading+.7
            position=q(.43,.74)
            origin=along(line,position)
            d=direction(a)+UP*q(.28,1.12)
            size=r*q(.28,.55)
            tip=origin+d*r*q(1.07,1.27)
            p=np.array([origin,lerp(origin,tip,.71),lerp(origin,tip,.88),tip-.067*size*d,tip])
            self.core.append(p,size*np.array([1.41,1.22,1.08,.88,.72]))
            q(.0,3.)
        return line,coarse

    def targets(self,j,count,center):
        q=self.rand
        bearing,reach,base,spread,dy,_,_=self.habit[j]
        az=self.heading+bearing*pi/180
        axis=direction(az)
        right=direction(az+pi*.5)
        h=self.height
        r=self.radius
        centre=UP*base*h+self.wind+axis*r*reach
        # Four lobes grow from one scaffold. A few vigorous terminal
        # shoots extend beyond each lobe into its neighbouring light gap.
        t=np.arange(4)[:,None]*2.4+q(0.,tau)
        f=np.cos(t)*.59
        w=np.sin(t)*.63
        s=np.array([-.65,-.22,.37,.71])[:,None]
        phase=q(0.,tau)+np.arange(6)[None,:]*2.4
        horizontal=q(.21,.62,(4,6))
        rightward=horizontal*np.sin(phase)
        run=f+horizontal*np.cos(phase)
        lift=s+q(-.49,.48,(4,6))+.19*rightward
        # Encourage the outside branches down and away from the centre
        # while the leading shoots turn to the sky.
        if not center:lift-=run*(.33 if self.species=='pine' else .47)
        positions=(centre+
                   np.outer(run.ravel()*spread*r,axis)+
                   np.outer((w+rightward).ravel()*spread*r,right)+
                   np.outer(lift.ravel()*dy*h,UP))
        positions[:,1]=np.clip(positions[:,1],h*.33,h*.963)
        return positions

    def arm(self,start,end,r,width,depth):
        q=self.rand
        d=unit(end-start[0])
        size=length(end-start[0])
        side=unit(np.cross(UP,d))
        if length(side)<.001:side=FRONT
        # An ascending shoulder, a sweep under weight and a rising tip.
        sagittal=unit(UP-d*d[1])
        sag={0:.046,1:-.039,2:-.063,3:-.03}[depth]
        if self.species=='willow' and depth<2:sag+=.153
        if self.species=='pine' and depth>0:sag-=.057
        bow=size*(side*q(-.116,.10)+sagittal*(sag+q(-.05,.05)))
        if depth==0:
            bow*=.74
            bow+=size*side*q(-.054,.046)
        wiggle=size*(side*q(-.064,.066)+sagittal*q(-.045,.07))
        count=[7,6,4,3][depth]
        points=bent(start[0],end,count,self.q,bow,(.014 if depth==0 else .022)*size,wiggle)
        near=spline(points,2 if depth==0 else 1)
        seed=q(.1,4.)
        ratio=np.linspace(0,1,len(near))
        radii=lerp(r,width,ratio)
        radii*=1.+np.exp(-ratio*13)*.24+.054*np.sin(14*ratio+seed)
        sides=[12,7,5,4][depth]
        if depth==0:
            self.core.append(near,radii)
        else:
            # Tuck the inner ring inside the parent. The second ring meets
            # the outer bark before the young wood begins to taper.
            join=lerp(near[0],near[1],.24)
            tr=np.insert(radii,1,radii[0]*.908)
            tr[0]*=.39
            swept=np.insert(near,1,join,axis=0)
            self.near.stem(swept,tr,self.bark,sides,seed=seed,tint=1.04 if depth>1 else .96)
        if depth==3:return near,None
        intervals=[4,2,2][depth]
        mid=np.array([along(near,t) for t in np.linspace(0.,1.,intervals+1)])
        mid[0]=start[1]
        self.mid.stem(mid,np.linspace(r*1.18,width,len(mid)),self.bark,
                      [6,4,3][depth],seed=seed)
        return near,mid

    def scaffold(self,j,start,targets,center):
        q=self.rand
        r=self.foot
        kind=self.species
        centroid=targets.mean(0)
        target=lerp(start[0],centroid,.75 if center else .72)
        target+=UP*.011*self.height
        scale=q(.936,1.094)*(.79+.27*self.vigour)
        scaffold=(.628 if center else .509)*scale
        if kind=='willow':scaffold*=1.17
        primary=self.arm(start,target,r*scaffold,r*scaffold*.476,0)
        # One smaller, bare branch beneath a sunlit island reveals the
        # framework of the tree. Keep dead wood attached to its parent.
        if (j%2==0 or kind=='pine') and not center:
            origin=along(primary[0],.55)
            d=direction(j*1.217+.17)
            tip=origin+(d*.71+UP*q(.0,.3))*self.radius*q(.182,.31)
            path=bent(origin,tip,6,self.q,-UP*r*.49,.088*r,d*.077)
            self.near.stem(path,np.linspace(.136,.023,len(path))*r,self.bark,6,tint=.74)
            stub=np.array([path[3],path[3]+r*UP*.41,path[3]+r*(UP*.58+d*.69)])
            self.near.stem(stub,r*np.array([.087,.055,.018]),self.bark,5,tint=.71)
        # Each of the four nested shoot groups belongs to its own branch.
        branches=sorted(targets.reshape(4,6,3),key=lambda p:p[:,1].mean())
        for b,group in enumerate(branches):
            origin=split(primary,[.48,.67,.84,1.][b])
            point=lerp(origin[0],group.mean(0),.739)
            second=self.arm(origin,point,r*scaffold*.503,r*.106,1)
            for k,pair in enumerate(sorted(separate(group,3),key=lambda p:p[:,1].mean())):
                root=split(second,[.46,.74,1.][k])
                end=lerp(root[0],pair.mean(0),.806)
                branch=self.arm(root,end,r*.121,r*.040,2)
                if kind=='pear':self.spurs(branch)
                for i,dest in enumerate(pair):
                    origin=split(branch,.77+i*.23)
                    twig,_=self.arm(origin,dest,r*.054,r*.013,3)
                    self.tips(twig,branch[1][-1],dest,centroid,center)

    def spurs(self,branch):
        q=self.rand
        for k in range(3):
            a=q(.0,tau)
            origin=along(branch[0],q(.07,.93))
            d=unit(direction(a)+UP*q(.01,1.))
            tip=origin+d*q(.097,.26)
            tangent=direction(a+pi*.5)
            self.near.leaflet('blossom',origin,tip,tangent,q(.14,.22),d*.6+UP,
                              bow=.024,tilt=q(-.25,.29),flutter=.16,shade=q(.80,1.22))

    def tips(self,twig,midroot,dest,centroid,center):
        q=self.rand
        kind=self.species
        # Light-facing radial bias without erasing the orientation of each
        # terminal shoot. Differently lit sides stay legible from above.
        radial=unit(dest-centroid)
        tangent=unit(twig[-1]-twig[-2])
        outward=unit(radial*.54+UP*.45+tangent*.39)
        if kind=='willow':
            self.lashes(twig,midroot,dest,outward,center)
            return
        extent={'plane':1.31,'pine':1.49,'pear':.664}[kind]
        lift={'plane':.34,'pine':.63,'pear':.37}[kind]
        volume=q(.67,1.13)*extent*self.vigour
        start=q(.0,tau)
        near_count=getattr(self,'sprays',{'plane':10,'pine':12,'pear':10}[kind])
        for i in range(near_count):
            a=start+i*2.39
            d=direction(a)
            side=direction(a+pi*.5)
            bias=.20 if kind=='pine' else .425
            aim=unit(d*q(.52,1.13)+UP*(lift+q(-.66,.64))+tangent*.39+radial*bias)
            normal=unit(UP*q(.27,.68)+d*q(.1,.65)+side*q(-.71,.71)+outward*.44)
            anchor=along(twig,q(.39,1.)) if i>0 else dest
            reach=volume*q(.74,1.11)
            tip=anchor+aim*reach
            width=reach*q(.66,.99)
            roll=q(-1.17,1.17)
            transverse=side*cos(roll)+UP*sin(roll)
            shade=q(.79,1.23)*(.921 if center else 1.)
            tip_lift=q(-.035,.137) if kind!='pine' else q(-.16,.061)
            self.near.leaflet(kind+str(i%2),anchor,tip,transverse,width,normal,
                              bow=tip_lift*reach,tilt=q(-.207,.242),shade=shade,
                              flutter=q(.32,.72),flip=i%3==1,shade_tip=.116)
            detailed=self.near.positions[-1]
            shape_light(detailed,centroid,.30)
            if i<3:
                # A few buds escape the spray in a different plane. Use
                # the centreline and wind weight painted at that exact point.
                point=shoot_anchor(detailed,kind+str(i%2),i%3==1)
                stem=point[:3]
                n=unit(point[3:6]+side*(.61 if i%2 else -.47))
                extension=unit(aim*.61+n*.80+side*.33)
                size=reach*(.22 if kind=='pine' else .195)
                self.near.leaflet(kind+'Leaf' if kind!='pear' else 'blossom',stem,
                                  stem+extension*size,transverse*.58+UP*.55,size*.81,n,
                                  shade=shade+.093,rows=2,cols=2,fold=.0,flip=i%2>0,
                                  flutter_start=point[11],flutter=min(1.,point[11]+.16))
            if i<5:
                root=midroot if i==0 else lerp(midroot,anchor,.58+.14*sin(a))
                far_tip=tip+aim*reach*(.047 if i else .16)
                self.mid.leaflet(kind+'M',root,far_tip,transverse,width*1.38,
                                 normal,bow=.136*reach if kind=='pine' else .0,
                                 shade=shade*.85,shade_tip=.218,
                                 rows=3 if kind=='pine' and i in (1,3) else 2,cols=2,
                                 flutter=.41,flip=i%2==0,fold=.0)
                shape_light(self.mid.positions[-1],centroid,.60)
        # Low branches resolve into separate blades instead of an entirely
        # flat screen when inspected from below.
        if dest[1]<self.height*.77 or kind=='pear':
            for j in range(3):
                base=along(twig,q(.15,.83))
                a=start+j*2.23
                aim=unit(direction(a)+UP*q(-.42,.71))
                l=q(.117,.214) if kind!='pine' else q(.186,.301)
                self.near.leaflet(kind+'Leaf',base,base+l*aim,direction(a+pi*.5),
                                  l*(.61 if kind!='plane' else 1.),UP+.46*aim,
                                  bow=l*.21,tilt=.062,shade=q(.81,1.18),flutter=.21,flip=j%2>0)

    def lashes(self,twig,midroot,dest,outward,central):
        q=self.rand
        r=np.hypot(dest[0],dest[2])/self.radius
        base_angle=q(0,tau)
        for i in range(5):
            a=base_angle+2.399*i
            d=direction(a)
            side=direction(a+pi*.5)
            origin=along(twig,q(.31,1.)) if i else dest
            elbow=origin+d*q(.26,.87)+outward*.29+UP*q(.23,.66)
            if self.hanging<.4:
                elbow+=outward*.183
            # The top of the bough turns outward first. The lower shoots
            # hang along local gravity with only a slight lateral curl.
            self.near.leaflet('willowCap',origin,elbow,side,.48,outward,
                              bow=.12,shade=.99,flutter=.19,rows=3,cols=2)
            span=(q(1.19,3.72)+r*q(2.39,5.24))*self.hanging
            if central:span*=.62
            span=min(span,elbow[1]-q(.62,1.9))
            angle=q(.0,tau)
            face=direction(angle)
            orientation=direction(angle+pi*.5)
            shade=q(.82,1.17)
            sway=d*q(.17,.45)+self.flow*q(.01,.23)
            p=elbow
            for j in range(3):
                t=(j+1)/3
                point=elbow+sway*np.sin(t*1.55)-UP*span*t+side*(.067*np.sin(t*5.32))
                self.near.leaflet('willow'+str((i+j)%2),p,point,orientation+side*.42,
                                  q(.344,.565)*self.vigour*(1.15-.36*t),face,tilt=q(-.11,.12),
                                  bow=q(-.052,.066),shade=shade,rows=3,cols=2,
                                  flutter=.15 if j<2 else .92,flutter_start=.15 if j else .19,
                                  flip=j%2==0,fold=.022)
                p=point
            if i<3:
                self.mid.leaflet('willowM',midroot,p,orientation,.801*self.vigour,face,rows=2,cols=2,
                                 fold=0.,shade=shade,flutter=.56)
            if i<3:
                # A spray at the head of a hanging tuft fills the crown
                # seen by visitors looking down from the upper levels.
                cap=elbow+unit(d-UP*.45)*q(.65,1.31)
                self.near.leaflet('willowCap',origin,cap,side,.946*self.vigour,UP+outward,
                                  bow=.20,tilt=.162,shade=1.13,flutter=.44)
                if i<2:
                    self.mid.leaflet('willowCap',midroot,cap,side,1.364*self.vigour,UP+outward,
                                     rows=3,cols=2,fold=.032,bow=.24,shade=1.06)


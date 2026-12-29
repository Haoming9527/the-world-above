"""Open-grown avenue companions, their retained forks and cut-back laterals.

Directions are degrees from the arborist's local X towards Z. Unlike open
woodland each individual has a favoured side and an open passage beneath
the crown. Empty sectors preserve the light gap where a leader was lost.
"""
from math import pi, sin
import numpy as np

from geometry import Shape, UP, along, direction, unit
from trees import Tree, shape_light


# Diameter at the collar is greater on the old pollard. Trunk radius is
# measured before scaling the complete growth to its planting envelope.
STOCK = {
    ('plane',2):(.405,7,1.37,[
        ( 17,.714,.543,.298,.090,.68,0),
        (196,.676,.604,.264,.133,.55,0),
        (261,.512,.697,.246,.095,.69,0),
        (101,.476,.764,.197,.116,.48,0),
        (341,.321,.868,.279,.102,.71,0)]),
    ('plane',3):(.443,7,3.61,[
        (151,.736,.512,.287,.116,.76,0),
        ( 25,.712,.641,.288,.137,.88,0),
        (276,.482,.737,.311,.132,.65,0),
        (202,.373,.857,.218,.097,.57,0)]),
    ('pear',2):(.206,7,1.18,[
        (328,.655,.568,.260,.078,.64,0),
        (185,.686,.633,.264,.107,.59,0),
        ( 65,.399,.692,.257,.129,.55,0),
        (145,.218,.856,.209,.085,.61,0)]),
    # The first plane planted over the old quay cistern. Two generations
    # of pruning raised the river limb above the lamps. The lower scaffold
    # still has a long reach over the lawn and an upright successor.
    ('plane',4):(.452,8,3.19,[
        ( 10,.695,.527,.352,.099,1.13,0),
        ( 95,.589,.601,.438,.141,1.07,0),
        (189,.575,.657,.371,.117, .98,0),
        (278,.477,.742,.416,.156,1.03,0),
        ( 53,.203,.802,.405,.118,1.17,0)])
}


class Trained(Tree):
    """Use the full bark construction, with an independent third level.

    Beyond the footpath, a reduced sweep holds the same root-to-terminal
    forks and leaf envelopes. These few trees never use skyline proxies.
    """
    def __init__(self,kind,number):
        self.girth,self.sprays,division,history=STOCK[kind,number]
        self.stock=number
        self.young=np.random.default_rng(52631*number+len(kind))
        self.low=Shape(2)
        super().__init__(kind,number-2,(division,history))
        self.variant=number
        self.name=kind+str(number)
        # On irrigated sites the bark stays damp close to the soil. The
        # waterline breaks into strips down the outer root ridges.
        for surface in (self.near,self.mid,self.low):
            for region in surface.positions:
                if region[0,8]>=4:continue
                x,y,z=region[:,:3].T
                wet=np.maximum(0.,y+.054*np.sin(17*x+3*z)+.032*np.sin(24*z-4*x))
                region[:,9]*=1.-.37*np.exp(-wet*4.1)

    def trunk(self):
        detailed,coarse=super().trunk()
        self.low.stem(coarse[[0,2,5,7,8]],
                      self.foot*np.array([1.51,1.25,.99,.88,.62]),
                      self.bark,5,base=True,seed=.882)
        return detailed,coarse

    def export(self,cache):
        return {**super().export(cache),'trained':True}

    def targets(self,j,count,center):
        t=super().targets(j,count,center).reshape(4,6,3)
        # In late April the lower eyes along the older limbs are opening
        # while watershoots on top stand clear of the older canopy.
        axis=direction(self.habit[j][0]*pi/180.)
        if not center:
            reach=(.13 if self.stock==2 else .08)*self.radius
            t[0]-=axis*reach+UP*(.038*self.height)
            t[3]+=axis*reach*.63
        for shoots in t:
            runner=shoots[1]-shoots[3]
            shoots[3]+=.31*runner
            shoots[1]+=.022*self.height*UP
            shoots[2]+=axis*.043*self.radius
        if self.species=='pear':
            t[:,:,1]=np.maximum(t[:,:,1],.453*self.height)
        seq=sorted(t,key=lambda p:p[:,1].mean())
        self.lobes=iter(seq)
        self.center=t.mean(axis=(0,1))
        return t.reshape(-1,3)

    def arm(self,start,end,r,width,depth):
        near,mid=super().arm(start,end,r,width,depth)
        if depth<2 or depth==2 and self.stock==3:
            self.flush(near,mid,r,depth)
        if depth==0:
            self.low.stem(mid,np.linspace(1.19*r,width,len(mid)),self.bark,4)
        elif depth==1:
            self.low.stem(mid[[0,-1]],[r*1.19,width],self.bark,3)
            root=mid[-1]
            size=self.radius*self.vigour*.141
            for i,p in enumerate(next(self.lobes)):
                d=unit(p-root)
                tip=p+unit(.79*d+.56*UP)*size
                side=direction(2.4*i+root[2])+.53*sin(.87*i+root[0])*UP
                n=unit(.42*UP+.87*d)
                self.low.leaflet(self.species+'M',root,tip,side,size*2.45,n,
                                 shade=.79+.12*d[1],shade_tip=.21,
                                 rows=2,cols=2,flutter=.31,flip=i%2==1,fold=0.)
                shape_light(self.low.positions[-1],self.center,.63)
                # Narrow four-way leaders lose a pair of their outermost
                # tips edge-on. Retain the return sprays of the two rising
                # shoots in the plane perpendicular to the first flush.
                if len(self.habit)==4 and i in (1,4):
                    across=unit(np.cross(tip-root,side))
                    extension=tip+(.35*UP+across*.64)*size
                    self.low.leaflet(self.species+'M',root,extension,across,
                                     size*2.04,.73*n+across*.27,shade=.732,
                                     shade_tip=.24,rows=2,cols=2,flutter=.31,
                                     flip=i==4,fold=0.)
                    shape_light(self.low.positions[-1],self.center,.57)
        return near,mid

    def flush(self,near,mid,r,depth):
        # Young upright shoots at old pruning eyes and a few shaded
        # laterals carry spring growth between the terminal sprays.
        q=self.young.uniform
        number=[2,1,1][depth]
        for i in range(number):
            fraction=q(.41,.62)+.26*i
            foot=along(near,fraction)
            if foot[1]<self.height*(.402 if self.species=='pear' else .218):return
            theta=q(0.,2*pi)
            side=direction(theta)
            offset=direction(theta+pi*.5)
            run=self.radius*q(.074,.182)*(1.17-.17*depth)
            tangent=unit(near[-1]-near[0])
            tip=foot+(side*q(.56,1.18)+UP*q(.24,1.02)+tangent*.33)*run
            collar=self.foot*q(.024,.064)
            junction=foot+.52*(tip-foot)-UP*run*.095+offset*run*.055
            self.near.stem([foot,junction,tip],collar*np.array([1.16,.71,.28]),self.bark,3)
            factor=(1. if self.stock==3 else .82)*self.radius*.083
            for j in range(4 if self.stock==3 else 3):
                root=tip if not j else along(np.array([junction,tip]),q(.03,.96))
                shoot=unit(side*.38+direction(theta+j*2.4)+UP*q(-.2,.91))
                leaf=direction(theta+j*2.4+pi*.5)
                reach=factor*q(.62,1.18)
                self.near.leaflet(self.species+str(j%2),root,root+shoot*reach,leaf,
                                  reach*.87,shoot+UP,bow=.08*reach,
                                  rows=2,cols=3,shade=q(.72,1.19),flutter=.34)
            self.mid.leaflet(self.species+'M',along(mid,fraction),tip+UP*.41*factor,offset,
                             factor*1.78,UP+side,shade=.737,shade_tip=.26,
                             rows=2,cols=2,fold=0.)

"""Ground-level shrubs, woodland grass and cascading masonry vines."""
from math import pi, tau, cos, sin
import numpy as np

from geometry import (Pair, Shape, UP, FRONT, RIGHT, direction, unit, length,
                      along, lerp, meshgrid, faces, texcoords, spline)

SIZES={'shrub':(1.8,1.2,.069),'grass':(.92,.635,0.),'ivy':(2.2,.86,0.)}


class Border(Pair):
    def __init__(self,species,variant):
        super().__init__(species,variant,*SIZES[species])
        self.low=Shape(2)
        self.rng=np.random.default_rng(70371+127*list(SIZES).index(species)+variant*3921)
        self.rand=self.rng.uniform
        getattr(self,species)()

    def shrub(self):
        q=self.rand
        r=self.radius
        # A low woody framework, with many sheared shoots at the surface.
        for j in range(18):
            base_az=j*2.399963
            radial=direction(base_az)
            side=direction(base_az+pi*.5)
            root=radial*q(.0,.13)-UP*.062
            shoulder=root+UP*q(.18,.31)+radial*q(.027,.157)
            y=.74+(j%5)*.14
            extent=np.sqrt(1.-((y-.85)/.82)**2)
            knee=radial*extent*q(.31,.61)+UP*y*.58
            self.near.stem(spline([root,shoulder,knee]),
                           np.linspace(.037,.012,5),3,6,seed=base_az%1,tint=.79)
            if j%2:
                self.mid.stem([root,knee],[.037,.015],3,4,seed=base_az%1,tint=.81)
            for k in range(4):
                elev=q(*[(.31,.65),(.63,1.04),(.97,1.31),(1.31,1.57)][k])
                fraction=max(.035,(1.-((elev-.88)/.837)**2))**.57
                width=q(.68,.95)*fraction
                if k==3:width*=q(.16,.77)
                az=base_az+q(-.42,.48)
                outward=direction(az)
                hub=UP*elev+outward*width+RIGHT*.15*self.variant
                bend=lerp(knee,hub,.54)+side*q(-.061,.059)-UP*.061
                anchor=lerp(knee,shoulder,q(.0,.14))
                self.near.stem(np.stack([anchor,bend,hub]),[.016,.011,.005],
                               3,4,seed=q(.2,.9),tint=.89)
                normal=unit(outward*width+UP*(elev-.78))
                phase=q(.0,tau)
                # Lighter tips sit on the current year's flush.
                tone=.819+.336*elev/1.6+.08*self.variant
                # Shoots from the previous cut remain under the new flush.
                # They turn into gaps between neighbouring branches.
                for a in (-1,1):
                    turn=j*1.4+k*.83+a
                    old=lerp(bend,hub,.37+.24*cos(turn))
                    aim=unit(outward*.56+side*.65*a+UP*(.33+.48*sin(turn)))
                    oldTip=old+aim*(.448+.067*sin(1.64*turn))
                    cross=unit(UP*(.77+.37*cos(turn))+side*(.52+.49*sin(turn)))
                    face=unit(outward*.78+side*.34*a+UP*.25)
                    self.near.leaflet('shrubM',old,oldTip,cross,.381,face,
                                      bow=.055,tilt=.155*a,shade=tone*.78,flutter=.21)
                    if k==1 or k==2:
                        self.mid.leaflet('shrubM',old,oldTip,cross,.417,face,
                                         rows=2,cols=2,shade=tone*.73,flutter=.14,fold=0.)
                for leaf in range(7):
                    a=leaf*2.4+phase
                    d=direction(a)
                    lateral=direction(a+pi*.5)
                    aim=unit(normal*.32+UP*q(-.21,.69)+d*q(.45,.87))
                    base=lerp(bend,hub,q(.52,1.) if leaf>1 else .98)
                    span=q(.305,.449)
                    if self.variant==1:span*=q(.86,1.11)
                    tip=base+span*aim
                    align=unit(normal*.68+UP*.32+lateral*q(-.51,.46))
                    self.near.leaflet('shrub'+str(leaf%2),base,tip,lateral,
                                      span*q(.64,.93),align,bow=q(.015,.074),tilt=q(-.12,.14),
                                      shade=tone*q(.74,1.19),flutter=.34,shade_tip=.14)
                    if leaf<4:
                        self.mid.leaflet('shrubM',lerp(knee,hub,.48),tip,lateral,span*1.38,align,
                                         rows=2,cols=2,fold=.01,flutter=.29,shade=tone*1.02)
                    if leaf<2:
                        # Separate, waxy surface blades beyond the mass.
                        basal=hub-aim*.009
                        end=basal+unit(aim*.4+d*.7+UP*.12)*q(.08,.142)
                        self.near.leaflet('shrubLeaf',basal,end,lateral,.077,align,
                                          bow=.013,shade=tone*q(.88,1.19),flutter=.17)
                    if leaf==0 and (k+j)%2:
                        self.low.leaflet('shrubM',knee*.45,tip,lateral,1.08,align,
                                         shade=tone*.92,flutter=.22,fold=.0,rows=2,cols=2)

    def grass(self):
        q=self.rand
        count=422
        wind=direction(.77+self.variant*1.84)
        for j in range(count):
            # Outer blades bend down under their own weight. Young ones
            # remain inside the arch and have paler, more upright tips.
            a=j*2.399963+q(-.09,.09)
            d=direction(a)
            side=direction(a+pi*.5)
            radius=np.sqrt((j+.5)/count)
            root=d*radius*q(.12,.251)+side*q(-.051,.051)-UP*.023
            high=(.99-.49*radius)*q(.68,1.18)
            distance=(.065+.42*radius)*q(.66,1.16)
            curl=(.04+1.19*radius**2)*q(.69,1.34)
            spread=d*distance+wind*(.052+.066*self.variant)
            shear=q(-.095,.087)
            phase=q(-.55,.61)
            width=q(.013,.033)
            tint=q(.74,1.18)*(1.-.16*radius)
            def blade(level,name,rows,cols,span):
                x,t=meshgrid(rows,cols)
                angle=t*(pi*.44+curl)
                sidewind=side*shear*t*t
                p0=(root+UP*high*np.sin(angle)+spread*(1-np.cos(angle))*.78+sidewind)
                # Twist along the centre vein, with a broad arch across
                # each grass clump and a fine crease on individual blades.
                twist=t*(.33+phase)
                tangent=unit(UP*high*np.cos(angle)+spread*np.sin(angle)*.78)
                n=unit(np.cross(tangent,side+0.*t))
                if n[0]@d<0:n=-n
                u=unit(np.cross(n,tangent))
                across=u*np.cos(twist)+n*np.sin(twist)
                n=unit(n*np.cos(twist)-u*np.sin(twist)+UP*.10)
                pos=p0+across*x*span*.5+n*np.abs(x)*span*.052
                tip=np.clip(t[:,0]*1.52,0.,1.)
                uv=texcoords(name,rows,cols,j%2>0)
                level.add(pos,n,uv,faces(rows,cols),4,shade=tint*(.60+.50*tip),flutter=.52*tip)
            blade(self.near,'grass'+str(j%4),9,3 if j%6==1 else 2,width)
            if j%6==1:blade(self.mid,'grassM',7,2,q(.164,.247))
            if (j%18)==(j//18)%5:blade(self.low,'grassM',3,2,q(.34,.47))

    def ivy(self):
        q=self.rand
        count=16
        for j in range(count):
            x=(j/(count-1)-.5)*1.44
            # Start in the bed behind the edge. Turn over it, then settle
            # towards a free-hanging vertical line in front of the masonry.
            root=np.array([x,-.018,q(-.092,-.04)])
            length=q(.42,1.08)+(.89 if (j+self.variant)%4==0 else .16)
            if j==6+self.variant*5:length=1.95
            phase=q(.0,tau)
            depth=q(.098,.219)
            drift=q(-.126,.138)
            n=max(5,int(length/.098))
            t=np.linspace(0,1,n+1)
            slide=x+drift*t+.032*np.sin(t*5.5+phase)+.018*np.cos(t*13)
            front=depth+.037*np.sin(phase+t*7.82)
            fall=np.stack((slide,.074-length*t,front),axis=1)
            line=np.vstack([root,np.array([x,.076,-.024]),[x,.119,.048],fall])
            self.near.stem(line,np.linspace(.0062,.0017,len(line)),3,4,seed=q(.07,.99),tint=.93)
            self.mid.stem(line[np.r_[0,2,np.arange(3,len(line),3)]],.0041,3,3,seed=.51,tint=.94)
            lean=sin(2.26*j+self.variant*.78)
            lift=cos(4.12*j+self.variant*3.13)
            crest=line[2]+UP*(.227+.082*lift)+FRONT*.102+RIGHT*(.08*lean)
            self.mid.leaflet('ivyM',line[2]-UP*.195,line[2]+UP*.177+FRONT*.131+RIGHT*.069*lift,
                             RIGHT,.394,FRONT,rows=2,cols=2,fold=.0,flutter=.23,shade=.79+.073*lean)
            self.mid.leaflet('ivy'+str(j%2),line[2]-UP*.173,crest,RIGHT,
                             .334,FRONT,rows=2,cols=2,fold=0.,flutter=.31,shade=.79+.13*lift)
            for i in range(2,len(line)):
                base=line[i]
                sign=1 if (i+j)%2 else -1
                v=(i-2)/(len(line)-3)
                leafdir=unit(sign*RIGHT*q(.32,.96)-UP*q(.32,.82)+FRONT*q(.24,.68))
                normal=unit(FRONT*.96+RIGHT*q(-.45,.38)+UP*q(-.17,.68))
                side=unit(np.cross(leafdir,normal))
                span=q(.114,.184)*(1.-v*.37)
                shade=q(.84,1.29)*(1.07-.19*v)
                self.near.leaflet('ivyLeaf',base,base+leafdir*span,side,span*1.03,
                                  normal,bow=.022,tilt=q(-.20,.16),flutter=.26,shade=shade)
                if v<.86 and i%2==0:
                    arc=unit(-RIGHT*.46*sign-UP+FRONT*q(.15,.62))
                    tip=base+arc*q(.266,.48)
                    self.near.leaflet('ivy'+str(j%2),base,tip,RIGHT,.362,normal,bow=.046,
                                      tilt=.128,flutter=.31,shade=shade)
                if i<5:
                    # Short shoots growing upwards from the rim catch sun.
                    tip=base+UP*q(.106,.285)+RIGHT*sign*q(.087,.187)+FRONT*.095
                    self.near.leaflet('ivy1',base,tip,RIGHT,.281,normal,bow=.048,
                                      tilt=-.15,flutter=.41,shade=1.13)
                if (i%3==0 or i==len(line)-3) and i<len(line)-2:
                    end=base+leafdir*.202-UP*.168
                    end[1]=max(end[1],line[-1,1]-.067)
                    self.mid.leaflet('ivyM',base+UP*.033,end,
                                     RIGHT,.411,normal,bow=.034,flutter=.25,
                                     rows=2,cols=2,fold=0.,shade=shade)
            for k in range(2):
                start=along(fall,k*.48)
                end=along(fall,.51+k*.49)
                self.low.leaflet('ivyM',start,end-UP*.087+FRONT*.047,RIGHT,.524,FRONT,
                                 rows=2,cols=2,fold=0.,flutter=.18,shade=q(.71,.98))
            self.low.leaflet('ivyM',line[1]-UP*.20+FRONT*.10,crest,RIGHT,.397,FRONT,
                             rows=2,cols=2,fold=0.,flutter=.12,shade=.74+.11*lift)


"""Continuous root collars, stock/scion unions, pruning cuts and leaf optics."""
from functools import lru_cache
from math import cos,sin,pi,tau

import numpy as np
from bole import Bole
from geometry import Shape,unit,length,faces,fan,meshgrid
from skin import rect,ink_uv


class Graft:
    def __init__(self,centre,axis,u,radius,seed,closed=.5):
        self.p=np.asarray(centre)
        self.n=unit(axis)
        self.u=unit(u-self.n*np.dot(u,self.n))
        self.v=np.cross(self.n,self.u)
        self.r=radius
        self.phase=seed
        self.closed=closed


class Stock(Bole):
    """Voxel blend only where older bark has rolled across a junction."""
    def __init__(self,radius,hero):
        super().__init__(radius)
        self.cell=.0087 if hero else .0095
        self.radius=radius
        self.hero=hero
        self.cuts=[]
        self.scions=[]
        self.spine=None

    def _fill(self):
        f,lo=super()._fill()
        h=self.cell
        # A seam climbs around the irregular rootstock on a slight slant.
        # The root flare is continuous even where a toe emerges near the seam.
        reach=self.radius*1.9
        a=np.maximum(lo,np.floor(np.array([-reach,.09,-reach])/h).astype(int))
        b=np.minimum(lo+f.shape-1,np.ceil(np.array([reach,1.39,reach])/h).astype(int))
        ix=tuple(slice(int(i),int(j)+1) for i,j in zip(a-lo,b-lo))
        x,y,z=np.ogrid[tuple(slice(int(i),int(j)+1) for i,j in zip(a,b))]
        x,y,z=(c.astype('f')*h for c in (x,y,z))
        line=self.spine
        cx=np.interp(y,line[:,1],line[:,0])
        cz=np.interp(y,line[:,1],line[:,2])
        phi=np.arctan2(z-cz,x-cx)
        lift=y-.385+.046*np.cos(phi+.14)+.017*np.cos(4*phi+.51)+.006*np.sin(9*phi)
        lip=(.187+.063*np.cos(3*phi+.7))*np.exp(-(lift/.076)**2)+.075*np.exp(-((lift-.071)/.10)**2)
        lip-=.103*np.exp(-((lift+.005)/.013)**2)
        ridge=.022*np.sin(13*phi+.9+4.04*y)+.012*np.sin(21*phi-7.2*y)
        gall=.11*np.exp(-((phi-1.923)/.42)**2-((lift-.049)/.068)**2)
        split=.04*np.sin(17*phi+8.3*y)*np.exp(-((lift+.034)/.079)**2)
        f[ix]-=self.radius*(lip+gall+split+ridge*np.clip((1.36-y)*3.,0,1))
        # A pair of raised collars marks the scions. The narrower axis picks
        # up a gentle ring of thickened bark where the leader was headed back.
        for origin,axis,radius in self.scions:
            centre=origin+.139*axis
            span=radius*2.39
            a=np.maximum(lo,np.floor((centre-span)/h).astype(int))
            b=np.minimum(lo+f.shape-1,np.ceil((centre+span)/h).astype(int))
            ix=tuple(slice(int(i),int(j)+1) for i,j in zip(a-lo,b-lo))
            x,y,z=np.ogrid[tuple(slice(int(i),int(j)+1) for i,j in zip(a,b))]
            x,y,z=((c*h-offset).astype('f') for c,offset in zip((x,y,z),centre))
            along=(x*axis[0]+y*axis[1]+z*axis[2])/radius
            rho=np.sqrt(x*x+y*y+z*z)/radius
            age=.097*np.exp(-((along+.17)/.33)**2)+.036*np.exp(-((along-.39)/.17)**2)
            age-=.043*np.exp(-((along-.219)/.16)**2)
            f[ix]-=age*radius*np.clip((2.04-rho)*1.9,0,1)
        # Open the wound only inside the callus. The cut face and bark roll
        # close the cavity. The two trained axes remain welded to the stock.
        for cut in self.cuts:
            span=cut.r*1.56
            a=np.maximum(lo,np.floor((cut.p-span)/h).astype(int))
            b=np.minimum(lo+f.shape-1,np.ceil((cut.p+span)/h).astype(int))
            ix=tuple(slice(int(i),int(j)+1) for i,j in zip(a-lo,b-lo))
            x,y,z=np.ogrid[tuple(slice(int(i),int(j)+1) for i,j in zip(a,b))]
            x,y,z=((c*h-offset).astype('f') for c,offset in zip((x,y,z),cut.p))
            project=lambda e:(x*e[0]+y*e[1]+z*e[2])/cut.r
            u,v,d=project(cut.u),project(cut.v),project(cut.n)
            rho=np.hypot(u/.893,v/1.06)
            # A rounded inner wall avoids tangencies in lower resolution unions.
            cavity=np.minimum.reduce([d+.144,.756-rho-.11*d,1.12-d])*cut.r
            np.maximum(f[ix],cavity,out=f[ix])
        return f,lo


@lru_cache(maxsize=64)
def texcoords(name,rows,cols,flip):
    x,y=meshgrid(rows,cols)
    u,v,w,h=rect(name)
    return np.hstack((u+(.5+(-.5 if flip else .5)*x)*w,v+(1-y)*h))


class Wood(Shape):
    def __init__(self,level):
        super().__init__(level)
        self.bones=[]
        self.anchors=[]

    def twig(self,p,r,sides,kind=1,seed=0.,value=1.,base=False):
        # Preserve measured bark scale on short, rapidly tapering shoots. Tile
        # boundaries on the large bole are handled by the triplanar projection.
        if self.level==0:
            p=np.asarray(p)
            r=np.asarray(r)
            # The first ring lies inside the parent. New annual growth builds
            # a wider collar just outside, then tapers into the young bark.
            if kind>0 and p[0,1]<2.877 and r[0]>.0047:
                edge=p[1]-p[0]
                d=length(edge)
                if d>r[0]*2.48:
                    shoulder=p[0]+edge*min(.619,(1.62*r[0])/d)
                    p=np.vstack([p[0],shoulder,p[1:]])
                    r=np.r_[.66*r[0],1.154*r[0],r[1:]]
                else:
                    r=r.copy()
                    r[0]*=.75
                    r[1]*=1.11
            self.bones.append((p,r))
        first,block,cursor=len(self.positions),len(self.faces),self.v
        self.stem(p,r,kind,sides,seed,base=base,tint=value)
        if self.level==0 and (kind==2 or (kind==1 and max(r)<.03)) and hasattr(self,'unfold'):
            # The short annual shoots have little circumference but many
            # seams. Fold their bark sample across the far side and weld the
            # duplicate vertices without changing the geometry or normal.
            assert len(self.positions)==first+1
            grid=self.positions[first].reshape(-1,sides+1,12)
            assert np.max(np.abs(grid[:,0,:6]-grid[:,-1,:6]))<1.e-6
            col=np.arange(sides+1)
            s=np.minimum(col,sides-col)/float(sides)
            grid[:,:,6]=grid[:,0:1,6]+(grid[:,-1:,6]-grid[:,0:1,6])*s
            for j in range(block,len(self.faces)):
                row,column=np.divmod(self.faces[j]-cursor,sides+1)
                self.faces[j]=cursor+row*sides+column%sides
            self.positions[first]=grid[:,:-1].reshape(-1,12)
            self.v-=len(grid)
        for v in self.positions[first:]:
            v[:,6:8]*=np.array([[1.34,1.76],[2.57,2.21],[7.96,7.12]])[kind]
            v[:,6:8]-=np.floor(v[:,6:8].min(0))

    def leaf(self,name,root,tip,side,width,normal,rows=3,cols=3,
             tilt=.12,roll=.067,bow=.011,shade=1.,flutter=.21,flip=False):
        if name.startswith(('shoot','tuft')) and hasattr(self,'cuts'):
            centre=(root+tip)*.5
            for cut in self.cuts:
                limit=cut.r*.97+.105+width*.38
                if length(centre-cut.p)<limit:return
        if hasattr(self,'unfold') and name.startswith('tuft'):
            # The lowest horizontal training spur on the south scaffold.
            x,h,z=root
            if .4<x<.76 and h<1.923 and z>2.066:
                self.unfold(root,tip,normal)
                return
        self.sprigs+=1
        if name=='leaf':
            flip=bool(side[0]<0.)
            if hasattr(self,'unfold') and length(root-np.array([.73,1.85,2.427]))<.04:
                rows,cols=6,5
        if self.level==0:self.anchors.append(root)
        x,t=meshgrid(rows,cols)
        delta=tip-root
        d=unit(delta)
        side=unit(side-d*np.dot(side,d))
        if length(side)<.7:side=unit(np.cross(d,np.eye(3)[np.argmin(np.abs(d))]))
        face=np.cross(side,d)
        if np.dot(normal,face)<0:face,side=-face,-side
        h=width*(tilt*x*t-roll*np.abs(x)*t*(1.68-t))
        y=bow*4*t*(1.-t)
        p=root+delta*t+side*width*.5*x+face*(h+y)
        edge=.41*tilt*t-1.51*roll*x*t
        n=unit(normal*.59+face*.55-edge*side-1.73*bow/max(.001,length(delta))*(1-2*t)*d)
        self.add(p,n,texcoords(name,rows,cols,flip),faces(rows,cols),4,
                 shade=shade*(.92+.11*t[:,0]),flutter=flutter*t[:,0])

    def corolla(self,p,axis,side,radius,q,shade=1.,detailed=False):
        # Five petals have independent curl and azimuth. Their roots overlap
        # above a green calyx. A darker nectary remains visible at the centre.
        u=unit(side-axis*np.dot(axis,side))
        v=np.cross(axis,u)
        rows,cols=(7,6) if detailed else (3,3)
        x,t=meshgrid(rows,cols)
        phase=q.uniform(0.,1.26)
        spread=q.uniform(.146,.42)
        for i in range(5):
            a=phase+tau*i/5+q.uniform(-.079,.082)
            d=u*cos(a)+v*sin(a)
            cross=u*sin(a)-v*cos(a)
            l=radius*q.uniform(.899,1.066)
            half=q.uniform(.458,.604)
            curl=q.uniform(.049,.144)
            cant=q.uniform(-.103,.096)
            rise=spread+q.uniform(-.11,.14)
            lift=(.016*(i%2)+t*rise+t*(1.-t)*curl*4+t*x*cant+.11*x*x)
            if detailed:
                lift+=.078*t*x*x*np.sin(7*t+1.6*a)+.029*t*np.cos(8*x+2.41*t+a)
            pos=p+l*(t*d+x*cross*half+axis*lift)
            normal=unit(axis-d*(rise+4*curl*(1.-2*t)+cant*x)-cross*(.31*x+cant*t))
            if detailed:
                pos+=l*t*t*(.051*np.sin(4*a+5*t)*cross+.029*np.sin(5*x+3*a)*d)
                du,dv=np.gradient(pos.reshape(rows,cols,3),axis=(0,1))
                normal=unit(np.cross(dv,du)).reshape(-1,3)
            colour=shade*q.uniform(.89,.998)*(.611+.384*np.minimum(1.,t[:,0]*1.26))
            self.add(pos,normal,texcoords('bloom',rows,cols,i%2==1),faces(rows,cols),4,
                     shade=colour,flutter=.048*t[:,0])


    def stamen(self,p,head,across,stage,style=False):
        """A short triangular filament with two distinct pollen sacs."""
        axis=unit(head-p)
        u=unit(across-axis*np.dot(axis,across))
        v=np.cross(axis,u)
        self.anchors.append(p)
        phase=np.arange(3)*tau/3
        radial=u*np.cos(phase)[:,None]+v*np.sin(phase)[:,None]
        tip=radial*.000185+head
        root=radial*.000226+p
        stem=np.array([[0,1,3],[1,4,3],[1,2,4],[2,5,4],[2,0,5],[0,3,5]])
        ink='throat' if style else 'filament'
        self.add(np.vstack([root,tip]),np.tile(radial,(2,1)),ink_uv[ink],stem,4,
                 shade=np.r_[np.full(3,.69),np.full(3,1.137)])
        # The packed tree has a 171 µm step. The pollen sacs use two
        # staggered pentagons and two poles to hold the silhouette.
        x=unit(u+.271*v+.336*axis)
        y=unit(v-x*np.dot(v,x))
        z=np.cross(x,y)
        if style:
            normal=np.array([x,y,-x,-y,z,-z])
            shell=np.array([[4,0,1],[4,1,2],[4,2,3],[4,3,0],[5,1,0],[5,2,1],[5,3,2],[5,0,3]])
            self.add(head+normal*.000294,normal,ink_uv[stage],shell,4,shade=.946)
            return
        shell=[]
        for j in range(5):
            k=(j+1)%5
            shell.extend([[0,k+1,j+1],[j+1,k+1,j+6],[k+1,k+6,j+6],[11,j+6,k+6]])
        for sign in [-1,1]:
            centre=head+sign*(.000292*x+.000021*y)
            long=unit(y+sign*.136*x)
            short=unit(x-sign*.136*y)
            a=(np.arange(5)[:,None]+.197*sign)*tau/5
            lo=short*np.cos(a)-z*np.sin(a)
            hi=short*np.cos(a+.5*tau/5)-z*np.sin(a+.5*tau/5)
            points=np.vstack([-long*.677,lo*.296-long*.273,hi*.322+long*.241,long*.611])
            normals=unit(np.vstack([-long,lo-long*.276,hi+long*.279,long]))
            phase=np.array([.769]+[.91]*5+[1.139]*5+[.856])
            self.add(centre+points*.001,normals,ink_uv[stage],np.array(shell),4,shade=phase)

    def styles(self,p,axis,side,r):
        u=unit(np.cross(axis,side))
        v=np.cross(axis,u)
        angles=np.linspace(0,tau,11)
        rim=u*np.cos(angles)[:,None]+v*np.sin(angles)[:,None]
        nectary=np.vstack([p+.00034*axis,p+.00257*rim[:-1]-.00027*axis])
        normal=unit(np.vstack([axis,axis+.39*rim[:-1]]))
        tri=np.array([[0,k+1,(k+1)%10+1] for k in range(10)])
        self.add(nectary,normal,ink_uv['throat'],tri,4,shade=.669)
        for j in range(5):
            height=r*(.235+.073*cos(3.3*j))
            self.stamen(p+.00051*rim[j*2],p+height*axis+.00126*rim[j*2],rim[j*2],'throat',True)

    def wound(self,g,n):
        """Closed rolled rim and a dished section of exposed end grain."""
        # Profiles are listed outside-in so the rim casts a lip of shadow
        # onto the old saw cut as the light crosses the orchard.
        width=g.closed
        profile=np.array([[.58,-1.016],[.779,-.683],[.856,-.371],[.919,-.193],
                          [.922,-.129],[.957,-.097],[.947,-.065],[.979,-.028],
                          [.976,.043],[.949,.079],[.863,.126],[width+.098,.129],
                          [width+.038,.092],[width+.009,.026],[width,-.031]])
        k=len(profile)
        theta=np.linspace(0,tau,n+1)[None,:]
        u,v=np.cos(theta),np.sin(theta)
        c=g.phase
        radial=profile[:,0,None]*(1+.048*np.sin(3*theta+c)+.026*np.cos(7*theta-2*c)
                                  +.018*np.cos(13*theta+.14))
        ripple=.031*np.sin(4*theta+c)+.014*np.cos(11*theta+.61)
        z=profile[:,1,None]+ripple+(.115*np.power(u,6)+.033*np.sin(2*theta))*np.sin(np.linspace(0,pi,k)[:,None])
        if g.r>.1:
            # Differential callus growth thickens at both scion shoulders.
            # Narrower ribs travel across the lip from old bark to new.
            s=np.linspace(0.,1.,k)[:,None]
            lips=np.sin(pi*np.clip((s-.25)*1.342,0.,1.))**2
            rib=.009*np.sin(17.*theta+5.32*s+c)+.011*np.cos(21.*theta+3.61*s)
            rib+=.0069*np.cos(29*theta-2*s+2*c)
            radial+=rib*lips+.027*np.sin(9.*theta+2.4*s+c)*lips
            z+=rib*1.431*lips+.017*np.sin(6.*theta-c+.74*s)*lips
        x=radial*u*.93
        y=radial*v*1.02
        pos=g.p+g.r*(x[...,None]*g.u+y[...,None]*g.v+z[...,None]*g.n)
        az=np.roll(pos[:,:-1],-1,axis=1)-np.roll(pos[:,:-1],1,axis=1)
        dr=np.gradient(pos,axis=0)
        normals=unit(np.cross(np.concatenate((az,az[:,:1]),axis=1),dr))
        arc=np.r_[0.,np.cumsum(length(np.diff(profile,axis=0)))]
        uv=np.stack(np.broadcast_arrays(2.02*theta/tau,(.90-arc*.625)[:,None]),axis=-1)
        # Negative longitudinal repeats identify this growing collar.
        uv[...,1]-=4
        start=self.v
        self.add(pos.reshape(-1,3),normals.reshape(-1,3),uv.reshape(-1,2),
                 faces(k,n+1),1,shade=np.repeat([.51,.62,.72,.61,.64,.78,.63,.71,.86,.94,1.03,.99,.86,.66,.51],n+1))
        self.faces.append(fan(n,False)+start)
        self.tris[0]+=n-2
        # Duplicate the shared edge so the cut grain has a distinct normal.
        # A dry, slightly sunken face transitions into a deeper crevice
        # around the edge. The inner wall never crosses the carved stock.
        rings=11 if g.r>.129 else 4 if g.r>.1 else 1
        t=np.linspace(1.,0.,rings+1)[:-1,None]
        xi,yi=t*x[-1],t*y[-1]
        depth=-.063+.011*np.sin(11*xi+4*yi)+.006*np.sin(19*yi-6.6*xi)
        depth+=.005*np.cos(7*xi-2*yi)-.028*np.exp(-((t-.834)/.091)**2)
        depth+=(z[-1]+.061)*t**9
        plane=g.p+g.r*(xi[...,None]*g.u+yi[...,None]*g.v+depth[...,None]*g.n)
        plane[0]=pos[-1]
        plane[:,-1]=plane[:,0]
        coords=np.stack((xi,yi),axis=-1)*.636+.5
        centre=g.p-.058*g.r*g.n
        if rings>1:
            az=np.roll(plane[:,:-1],-1,axis=1)-np.roll(plane[:,:-1],1,axis=1)
            dr=np.gradient(plane,axis=0)
            normal=unit(np.cross(np.concatenate((az,az[:,:1]),axis=1),dr))
            idx=faces(rings,n+1)
            exposure=1.071-.559*t**5-.225*np.exp(-((t-.843)/.11)**2)
            self.add(plane.reshape(-1,3),normal.reshape(-1,3),coords.reshape(-1,2),idx,3,
                     shade=np.repeat(exposure,n+1))
        tri=np.array([(0,i+1,(i+1)%n+1) for i in range(n)])
        self.add(np.vstack([centre,plane[-1,:n]]),g.n,np.vstack([[.5,.5],coords[-1,:n]]),tri,3,
                 shade=np.r_[1.071,np.full(n,1.07 if rings>1 else .736)])

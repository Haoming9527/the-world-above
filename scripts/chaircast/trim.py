"""Finishing at the neck, cuffs and hem, plus a two-yarn repair at the elbow."""
import numpy as np
from math import pi,cos,sin
from pattern import EXTENT

def unit(v):
    return v/max(1e-12,np.linalg.norm(v))

def rolled(builder,p,n,f,where):
    boundary={}
    for q in f:
        for a,b in zip(q,np.roll(q,-1)):
            if (b,a) in boundary:del boundary[b,a]
            else:boundary[a,b]=True
    edges={a:b for a,b in boundary}
    verts,normals,uv,color,faces=builder
    while edges:
        row=[min(edges)]
        while row[-1] in edges:row.append(edges.pop(row[-1]))
        assert row[-1]==row[0]
        row=row[:-1]
        arc=0
        for k,item in enumerate(row+[row[0]]):
            before=row[k-1];after=row[(k+1)%len(row)]
            if k:arc+=np.linalg.norm(p[item]-p[before])
            start=len(verts)
            i,j,face=where[item]
            wrist=abs(i)==EXTENT
            shade=np.array([.381,.529,.584]) if not wrist else np.array([.359,.414,.432])
            normal=n[item];t=unit(p[after]-p[before]);out=unit(np.cross(t,normal))
            radius=min(.00133,.285*np.linalg.norm(p[after]-p[item]),.285*np.linalg.norm(p[before]-p[item]))
            if wrist:
                # The two sides meet more tightly at the linked seam.
                # Taper the roll as the edge turns, keeping the inside clear.
                cosine=unit(p[item]-p[before]) @ unit(p[after]-p[item])
                radius*=max(.32,.5+.5*cosine)
            if j==0 and not wrist and abs(i)==8:radius=0.
            for l in range(5):
                theta=l*pi*.237
                around=cos(theta)*normal+sin(theta)*out
                verts.append(p[item]+radius*(around-normal))
                normals.append(around)
                uv.append([arc,radius*theta])
                color.append(shade*(1-.07*l))
                if k and l:
                    z=start+l
                    if not np.array_equal(verts[z-6],verts[z-5]):faces.append([z-6,z-5,z])
                    if l and radius>0:faces.append([z-6,z,z-1])

def darning(builder,p,n,where,f):
    # The front right elbow was once caught on a branch. A dense weave
    # covers the thin place. Looser stitches pick up sound loops further out.
    pts,ns,coords,tints,tris=builder
    charts={tuple(ij):i for i,ij in enumerate(where)}
    rng=np.random.default_rng(3141)
    def point(u,v):
        i,j=int(u),int(v);x,y=u-i,v-j
        a,b,c,d=q=[charts[U,V,1] for U,V in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]]
        # Evaluate on the same triangles chosen for the finished sleeve.
        if np.linalg.norm(p[a]-p[c])<np.linalg.norm(p[b]-p[d]):
            w=[1-max(x,y),max(x-y,0),min(x,y),max(y-x,0)]
        else:w=[max(1-x-y,0),min(x,1-y),max(x+y-1,0),min(y,1-x)]
        return np.dot(w,p[q]),unit(np.dot(w,n[q]))
    def stitch(u,v,long,span,breadth,tone):
        # Each visible strand leaves and re-enters the knitted surface.
        along=.012*span
        for k in range(4):
            ratio=(k/3-.5)
            step=ratio*span
            u0=u+(step if long else .04*step)
            v0=v+(step if not long else .05*step)
            wp,normal=point(u0,v0)
            P=point(u0+.01*long,v0+.01*(1-long))[0]
            across=unit(np.cross(normal,P-wp))
            bend=1-ratio*ratio*3.7
            lift=.000245+bend*.00043
            for j in range(4):
                offset=(j/3-.5)*2.
                q=len(pts)
                pts.append(wp+normal*(lift*(1-.39*offset**2))+across*(breadth*offset*(.54+.46*bend)))
                ns.append(unit(normal+across*(offset*1.84)))
                coords.append((u*.014+along*ratio,v*.012+offset*.007))
                tints.append(tone*(.86+.14*bend))
                if k and j:tris.extend([[q-5,q-1,q],[q-5,q,q-4]])
    for i in range(-6,7):
        for j in range(-7,8):
            rr=(i/7)**2+(j/8)**2
            if rr>.76+rng.uniform(-.26,.29):continue
            u=38.81+.216*i+.021*sin(j*1.15)+rng.uniform(-.012,.012)
            v=8.43+.245*j+.025*cos(i*.72)+rng.uniform(-.009,.009)
            along=(i+j)%2
            if rr>.31 and along:continue
            shade=[.97,.846,.598] if not along else [.710,.857,.829]
            tint=np.array(shade)*rng.uniform(.87,1.04)
            stitch(u,v,along,.195 if along else .252,.00059,tint)

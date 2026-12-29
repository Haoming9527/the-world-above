"""Dense short curls over the CC0 scalp fitting with tapered edge and flyaways."""
import numpy as np
from scipy.spatial import cKDTree
import cv2
from PIL import Image
from anatomy import chart,normals,unit,rigid,Part,HAIR
from fabric import refine,smooth
from groom import locks,scalp,Surface,tuck

def material(side=640):
    rng=np.random.default_rng(37642)
    # Curved highlights cluster around the axis of each coil. Bake these
    # smaller than a millimetre, keeping silhouette curls in geometry.
    ink=np.zeros((side,side),np.float32)
    for i in range(4400):
        x,y=rng.uniform(0,side,2)
        a=rng.uniform(2.3,7.8)
        b=a*rng.uniform(.47,1.07)
        k=rng.uniform(0,np.pi)
        turn=np.array([[np.cos(k),np.sin(k)],[-np.sin(k),np.cos(k)]])
        t=np.linspace(0,6.7,28)+rng.uniform(0,6.3)
        t+=.09*np.cos(t*3.4)
        width=a*rng.uniform(.7,1.3)
        for j in range(5):
            scale=rng.uniform(.58,1.04)
            curve=np.column_stack((width*np.cos(t),b*np.sin(t)))*scale
            curve+=rng.normal(0,.33,curve.shape)
            points=curve@turn+[x,y]
            cv2.polylines(ink,[np.int32(points*4)],False,float(rng.uniform(-.29,.67)),1,shift=2)
    ink=cv2.GaussianBlur(ink,(3,3),.49)
    rough=ink+rng.normal(0,.086,ink.shape)
    tone=15.+rough*63
    tone+=cv2.resize(rng.normal(0,3.4,(42,42)),(side,side),interpolation=cv2.INTER_CUBIC)
    tone+=cv2.resize(rng.normal(0,3.5,(192,192)),(side,side),interpolation=cv2.INTER_CUBIC)
    rgb=np.clip(tone[:,:,None]*np.array([1,.875,.824]),7,108).astype(np.uint8)
    v,u=np.gradient(rough)
    n=unit(np.stack((-u*4.71,v*4.71,np.ones_like(u)),axis=-1))
    return Image.fromarray(rgb).convert('RGBA'),Image.fromarray(np.uint8(n*127.5+127.5)).convert('RGBA')

def boundaries(ix):
    edges=np.vstack([ix[:,[j,(j+1)%3]] for j in range(3)])
    _,pick,n=np.unique(np.sort(edges,1),axis=0,return_index=True,return_counts=True)
    return edges[pick[n==1]]

def coil_cut(person,cloth,selection):
    rng=np.random.default_rng(11271)
    pos,_=person.fit(cloth)
    # The first shell follows the actual hairline and ears of the scalp.
    # Use a continuous polar projection for the short coiled cut.
    faces=cloth.obj.faces[selection]
    v,ix=np.unique(faces,return_inverse=True)
    p=pos[v]
    ix=ix.reshape(-1,3)
    axis=person.joints['head']+np.array([0.,.06,-.007])
    direction=unit((p-axis)/np.array([.088,.118,.108]))
    delta=unit(direction[:,[0,2]])
    uv=.5+delta*np.arccos(direction[:,1:2])*.169
    root=Part('Curls',p,normals(p,ix),uv,ix,rigid(len(p),'head'),HAIR,
              ('generated','curl-albedo'),('generated','curl-normal'))
    refine(root);refine(root)
    rim=boundaries(root.ix)
    boundary=np.unique(rim)
    p=root.p
    towards=unit((p-axis)/np.array([.088,.118,.108])**2)
    # The same taper as the nape continues around each sideburn.
    h=smooth((p[:,1]-axis[1]+.047)/.116)
    margin=cKDTree(p[boundary]).query(p)[0]
    h*=smooth((margin+.008)/.029)
    # Uneven roots at the forehead before applying the taper.
    x,y,z=(p-axis).T
    rimfade=(1.-smooth(margin/.017))*smooth((z-.04)/.027)
    p[:,1]+=rimfade*(.00135*np.sin(x*269.)+.00082*np.cos(x*171.))
    wave=np.zeros(len(p))
    for radius,amplitude in [(.037,.0019),(.022,.0018),(.011,.0021)]:
        k=unit(rng.normal(size=(9,3)))*(2*np.pi/radius)
        wave+=np.mean(np.cos(p@k.T+rng.uniform(0,2*np.pi,len(k))),axis=1)*amplitude*3.6
    p+=towards*((.014+wave)*h-.002*(1.-h))[:,None]
    p[:,2]+=.006*h
    p[:,1]+=.004*h
    p[:,0]+=.004*h**2
    # Return the rim inside the scalp to make the silhouette continuous.
    inside=p[boundary]-.020*towards[boundary]
    remapped=len(p)+np.searchsorted(boundary,rim)
    side=np.vstack((np.column_stack((rim[:,1],rim[:,0],remapped[:,0])),
                    np.column_stack((remapped[:,0],remapped[:,1],rim[:,1]))))
    base=np.vstack((p,inside))
    rings=np.vstack((root.ix,side))
    uv=np.vstack((root.uv,root.uv[boundary]))
    out=Part('Curls',base,normals(base,rings),uv,rings,rigid(len(base),'head'),HAIR,
             root.image,root.detail)
    # Silhouette wisps. Keep the root below the surface of the hair mass
    # and taper the final turn to under 0.25 mm.
    P=[];IX=[];UV=[]
    n=11
    for id in rng.choice(np.where(h>.42)[0],193,replace=False):
        normal=towards[id]
        side=unit(np.cross(normal,rng.normal(size=3)))
        up=np.cross(normal,side)
        t=np.linspace(0,1,n)
        angle=t*rng.uniform(6.9,12.35)+rng.uniform(0,np.pi*2)
        curve=np.outer(np.sin(angle),side)+np.outer(np.cos(angle),up)
        curve*=rng.uniform(.0018,.0042)
        path=p[id]+curve+np.outer(t*rng.uniform(.007,.013)-.0035,normal)
        width=(.00062-.00054*t)[:,None]
        strip=unit(np.cross(np.gradient(path,axis=0),up))*width
        k=len(P)
        P.extend(np.vstack((path-strip,path+strip)))
        UV.extend(np.tile(root.uv[id],(2*n,1))+rng.uniform(-.013,.013,(2*n,2)))
        for j in range(k,k+n-1):
            IX.extend(((j,j+n,j+1),(j+1,j+n,j+n+1)))
    P,IX,UV=np.array(P),np.array(IX),np.array(UV)
    wisps=Part('Flyaways',P,normals(P,IX),UV,IX,rigid(len(P),'head'),HAIR,root.image,root.detail)
    return [out,wisps,locks(person,p,root.ix,rim,out,True)]

def style_hair(person,cloth,shell):
    key=person.spec['hair']
    if key=='afro01':
        return coil_cut(person,cloth,np.where(shell[cloth.obj.faces[:,0]]==0)[0])
    group={'short01':2,'ponytail01':38,'braid01':37}.get(key,0)
    p,_=person.fit(cloth)
    surface=cloth.obj.faces
    chosen=shell[surface[:,0]]==group
    v,ix=np.unique(surface[chosen],return_inverse=True)
    ix=ix.reshape(-1,3)
    rim=boundaries(ix)
    boundary=v[np.unique(rim)]
    pivot=person.joints['head']+np.array([0.,.038,-.024])
    fit=smooth((p[:,1]-pivot[1]+.074)/.092)
    fit*=dict(ponytail01=.89,braid01=.70,bob02=.57).get(key,.67)
    if person.spec['name']=='Mal':
        # Keep the hair over the temples slightly higher than the centre.
        x,y,z=(p-person.joints['head']).T
        sweep=np.exp(-((y-.098)/.043)**2)*smooth((z-.058)/.027)
        y0=-.0063*np.exp(-((x-.006)/.017)**2)+.0037*np.exp(-((np.abs(x)-.036)/.012)**2)
        p[:,1]+=sweep*(y0+.0013*np.sin(271.*x))
    if key not in ('bob02','braid01'):
        # The first row must meet the scalp at the roots. The greater
        # fullness at the crown begins several millimetres from the rim.
        distance=cKDTree(p[boundary]).query(p)[0]
        fit*=smooth(distance/.0145)
        root,n=scalp(person).project(p[boundary])
        d=np.sum((root-p[boundary])*n,1)
        p[boundary]+=np.clip(d+.00016,-.0017,.0025)[:,None]*n
    p+=(p-pivot)*np.array([.061,.086,.05])*fit[:,None]
    if person.spec.get('cap'):
        p[:,1]-=.022*smooth((p[:,1]-pivot[1]-.013)/.064)
    p=person.joints['head']+tuck(person.spec['name'],p-person.joints['head'])
    weights=rigid(len(p),'head')
    head=chart(key,cloth.obj,p,weights,HAIR,cloth.diffuse,selection=np.where(chosen)[0])
    if key in ('braid01','bob02','short04'):
        refine(head)
        # Preserve the rolled edge at the parting after subdividing the
        # original coarse crown. Re-evaluate smooth normals at UV seams.
        q,ix2=np.unique(np.round(head.p,7),axis=0,return_inverse=True)
        ix2=ix2.reshape(-1)
        head.n=normals(q,ix2[head.ix])[ix2]
    result=[head,locks(person,p[v],ix,rim,head)]
    if key=='braid01':
        # The lowest auxiliary ribbon follows the entire brow in one
        # unbroken line. Replace it with separately grown tapered tips.
        chosen|=shell[surface[:,0]]==1
    if not np.all(chosen):
        fringe=chart(key+' fringe',cloth.obj,p,weights,HAIR,cloth.diffuse,selection=np.where(~chosen)[0])
        if key in ('short01','short04','bob02'):
            # The original flyaway cards break into rigid plates when
            # seen in profile. Nest these near the real crown. The finer
            # independently rooted strands now control the outer edge.
            surface=Surface(head.p,head.n)
            base,n=surface.project(fringe.p)
            delta=np.einsum('ij,ij->i',fringe.p-base,n)
            gap=.0032 if key=='bob02' else .0021
            shift=np.clip(delta-gap,.0,.014)
            fringe.p-=shift[:,None]*n
            radial=unit(fringe.p-pivot)
            n=np.where(np.sum(radial*n,axis=1,keepdims=True)<.11,radial,n)
            # Preserve each ribbon's winding. Three flips the opposing
            # side after constructing the tangent frame.
            n*=np.where(np.sum(fringe.n*n,axis=1,keepdims=True)<0.,-1.,1.)
            fringe.n=unit(.56*fringe.n+.44*n)
        result.append(fringe)
    return result


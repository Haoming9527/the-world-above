"""Adult descriptions, wardrobe binding, shoe mechanics and portrait charts."""
import numpy as np
from scipy.sparse import csr_array
from scipy.sparse.csgraph import connected_components
from anatomy import (Anatomy,Part,chart,normals,rigid,BONES,LOOKUP,SKIN,EYES,HAIR,COAT,PANTS,
                      SHOE,FIXED,SPECTACLES,BAG,BROW,SCARF)
from library import ASSETS
from fabric import cut
from hair import style_hair
from lids import lashes
from accessories import articles,hinges
from apron import apron
from fit import overlap

PEOPLE=[
    dict(name='Nilo',sex='male',years=37,stature=1.77,mix=(.19,.72,.09),build=.27,mass=.22,
         features={'head/head-rectangular':.23,'chin/chin-bones-incr':.18,'nose/nose-scale-horiz-decr':.16,
            'cheek/l-cheek-volume-decr':.21,'cheek/r-cheek-volume-decr':.24,
            'eyes/l-eye-bag-incr':.14,'eyes/r-eye-bag-incr':.14,'mouth/mouth-laugh-lines-in':.22,
            'head/head-age-incr':.19},
         skin='middleage_asian_male',eyes='brown',hair='short01',smile=.235,
         complexion=(.832,.77,.756),beard_shadow=.54,
         outfit='male_casualsuit05',shoe='shoes02',stride=1.36,coat='6e7967',pants='434e59'),
    dict(name='Sena',sex='female',years=32,stature=1.669,mix=(.12,.08,.80),build=.12,mass=.22,
         features={'head/head-oval':.23,'chin/chin-height-decr':.12,'nose/nose-width2-incr':.12,
             'cheek/l-cheek-bones-incr':.28,'cheek/r-cheek-bones-incr':.25,'nose/nose-point-up':.16},
         skin='young_african_female',eyes='brown',hair='afro01',
         smile=.28,inner=.164,squint=.17,compression=.11,complexion=(1.04,1.02,1.018),freckles=.11,
         shirt='toigo_fisherman_sweater',lower='toigo_wool_pants',shoe='toigo_ankle_boots_female',
         cadence=1.007,arm=.88,gaze=-2.9,nod=2.1,stride=1.257,coat='bead8d',pants='394847'),
    dict(name='Arin',sex='male',years=64,stature=1.713,mix=(.51,.4,.09),build=-.14,mass=.34,
         features={'head/head-rectangular':.17,'nose/nose-curve-convex':.29,
             'cheek/l-cheek-volume-decr':.22,'cheek/r-cheek-volume-decr':.21,
             'chin/chin-prominent-incr':.18,'eyes/l-eye-bag-incr':.19,'eyes/r-eye-bag-incr':.18},
         skin='old_asian_male',eyes='brownlight',hair='short04',
         cap='jujube_newsboy_cap',glasses='kwnet_at_optical_glasses',
         smile=.125,squint=.10,complexion=(.86,.785,.768),beard_shadow=.22,freckles=.49,
         shirt='namuhekam_male_polo_shirt',lower='cortu_cargo_pants',shoe='shoes01',
         cadence=.917,arm=.77,gaze=3.8,nod=4.3,stride=1.244,coat='905541',pants='676357'),
    dict(name='Tali',sex='female',years=28,stature=1.716,mix=(.84,.1,.06),build=.07,mass=-.16,
         features={'head/head-diamond':.19,'chin/chin-width-decr':.16,'nose/nose-hump-incr':.14},
         skin='young_caucasian_female',eyes='brownlight',hair='ponytail01',
         smile=.305,inner=.132,squint=.17,complexion=(.839,.785,.77),freckles=.88,
         outfit='male_casualsuit03',shoe='shoes04',stride=1.293,coat='6e8387',pants='b19e81',
         cadence=1.023,nod=2.7,gaze=-.81,arm=.837),
    dict(name='Mal',sex='male',years=48,stature=1.853,mix=(.17,.15,.68),build=.55,mass=.33,
         features={'head/head-rectangular':.25,'chin/chin-width-incr':.13,'nose/nose-base-down':.11,
             'eyes/l-eye-bag-incr':.13,'eyes/r-eye-bag-incr':.12},
         skin='middleage_african_male',eyes='brown',hair='short04',
         smile=.12,complexion=(1.06,1.02,1.014),freckles=.22,beard_shadow=.54,
         outfit='male_worksuit01',shoe='shoes03',stride=1.44,coat='acaca4',pants='354654',
         cadence=.943,nod=1.97,gaze=2.43,arm=1.09),
    dict(name='Leena',sex='female',years=59,stature=1.60,mix=(.18,.72,.1),build=-.24,mass=.29,
         features={'head/head-round':.21,'nose/nose-curve-convex':.21,'chin/chin-height-incr':.1,
             'eyes/l-eye-bag-height-incr':.19,'eyes/r-eye-bag-height-incr':.16},
         skin='old_asian_female',eyes='brown',hair='bob02',
         glasses='kwnet_at_optical_glasses',smile=.24,complexion=(.947,.87,.867),freckles=.38,
         outfit='toigo_female_double-breasted_suit',shoe='shoes01',stride=1.175,coat='83534a',pants='444246',
         cadence=.964,nod=1.22,gaze=-4.0,arm=.844),
    dict(name='Ezra',sex='male',years=31,stature=1.818,mix=(.73,.18,.09),build=.2,mass=-.17,
         features={'head/head-oval':.14,'chin/chin-cleft-incr':.24,'nose/nose-scale-depth-incr':.23,
             'nose/nose-septumangle-decr':.17,'cheek/l-cheek-volume-decr':.09,'cheek/r-cheek-volume-decr':.086},
         skin='young_caucasian_male',eyes='brownlight',hair='short02',
         smile=.19,complexion=(.891,.815,.798),freckles=.66,beard_shadow=1.19,
         outfit='male_casualsuit01',shoe='shoes02',stride=1.413,coat='92745e',pants='393b3d',
         cadence=.981,nod=1.64,gaze=-3.16,arm=1.043),
    dict(name='Yara',sex='female',years=40,stature=1.683,mix=(.27,.51,.22),build=.17,mass=.025,
         features={'head/head-invertedtriangular':.19,'chin/chin-width-decr':.15,
             'nose/nose-scale-depth-incr':.16,'nose/nose-point-up':.18},
         skin='middleage_caucasian_female',eyes='brown',hair='braid01',
         smile=.263,complexion=(.843,.746,.69),freckles=.23,shirt='toigo_basic_tucked_t-shirt',
         lower='toigo_harem_pants',shoe='shoes06',stride=1.229,coat='bfb4a1',pants='825037',
         cadence=.971,nod=3.11,gaze=3.6,arm=.873)
]

def smooth(t):
    s=np.clip(t,0,1)
    return s*s*(3.-2.*s)

def shells(obj):
    ix=obj.faces
    shape=(len(obj.p),len(obj.p))
    graph=csr_array((np.ones(ix.size),(ix.ravel(),np.roll(ix,1,axis=1).ravel())),shape=shape)
    _,labels=connected_components(graph,directed=False)
    return labels

def rig_shoes(person,clothing):
    p,w=person.fit(clothing)
    # Keep the sock flexible above the welt. The leather shank stays rigid.
    # Weight the ball through a 50 mm band aligned to the toe bend.
    for sign,side in [(1,'l'),(-1,'r')]:
        ankle=person.joints['foot_'+side]
        ball=person.joints['ball_'+side]
        ix=p[:,0]*sign>0
        toes=smooth((p[ix,2]-ball[2]+.021)/.05)
        fixed=rigid(ix.sum(),'foot_'+side)*(1-toes[:,None])+rigid(ix.sum(),'ball_'+side)*toes[:,None]
        h=smooth((p[ix,1]-ankle[1]-.015)/.052)
        w[ix]=fixed*(1.-h[:,None])+w[ix]*h[:,None]
    part=chart(clothing.label,clothing.obj,p,w,SHOE,clothing.diffuse,clothing.normal)
    return part

def garment(person,clothing,styles):
    p,w=person.fit(clothing)
    obj=clothing.obj
    comp=shells(obj)[obj.faces[:,0]]
    if clothing.label=='male_casualsuit01':
        # The shirt and trousers share a belt seam but occupy separate
        # UV charts, unlike the disconnected shells of the other cuts.
        ix=obj.charts
        graph=csr_array((np.ones(ix.size),(ix.ravel(),np.roll(ix,1,axis=1).ravel())),
                        shape=(len(obj.uv),len(obj.uv)))
        _,islands=connected_components(graph,directed=False)
        comp=islands[ix[:,0]]
    sections=np.array([styles.get(int(j),COAT) for j in comp])
    n=normals(p,obj.faces)
    return [chart(clothing.label,obj,p,w,int(style),clothing.diffuse,clothing.normal,
                  selection=np.where(sections==style)[0],n=n) for style in np.unique(sections)]

def turn_rim(part,pivot):
    # Keep the curved outline of the helix, lobe and lower jaw from
    # breaking into straight chords. Split only edges shared by the two
    # incident faces in this chart, preserving every existing seam.
    f=part
    ix=f.ix
    e,inv,n=np.unique(np.sort(ix[:,[0,1,1,2,2,0]].reshape(-1,2),axis=1),
                      return_counts=True,return_inverse=True,axis=0)
    a,b=e.T
    q=.5*(f.p[a]+f.p[b])
    x,y,z=(q-pivot).T
    outer=(abs(x)>.054)&(abs(y-.023)<.059)&(abs(z)<.049)
    jaw=(abs(x)>.023)&(z>.01)&(y<-.008)
    moving=(f.mode>0)|(np.linalg.norm(f.blink,axis=1)>.0)
    normal=f.n[a]+f.n[b]
    chord=f.p[b]-f.p[a]
    denom=2.+np.sum(f.n[a]*f.n[b],axis=1)
    d=.25*np.einsum('ij,ij->i',chord,f.n[b]-f.n[a])/denom
    eligible=(n==2)&(outer|jaw)&~moving[a]&~moving[b]
    keep=(np.abs(d)>.00031)&(denom>1.46)&eligible
    if not np.any(keep):return
    u,v=e[keep].T
    lookup=np.full(len(e),-1,dtype=int)
    lookup[keep]=np.arange(len(u))+len(f.p)
    mid=lookup[inv.reshape(-1,3)]
    # A bounded correction towards the two tangent planes. Taper it
    # where a narrow fold is much sharper than its neighbours.
    shift=normal[keep]*np.clip(d[keep],-.00053,.00053)[:,None]
    base=np.vstack((f.p,q[keep]+shift))
    mask=np.any(mid>=0,axis=1)
    changed=[]
    for ids,edges in zip(ix[mask],mid[mask]):
        count=(edges>=0).sum()
        j=0 if count==3 else np.argmax(edges>=0) if count==1 else (np.argmin(edges)+1)%3
        a,b,c=np.roll(ids,-j)
        u1,u2,u3=np.roll(edges,-j)
        if count==1:
            changed.extend(([a,u1,c],[u1,b,c]))
        elif count==2:
            changed.extend(([a,u1,c],[u1,u2,c],[u1,b,u2]))
        else:
            changed.extend(([a,u1,u3],[u1,b,u2],[u3,u2,c],[u1,u2,u3]))
    f.p=base
    f.ix=np.vstack((ix[~mask],np.array(changed,dtype=np.int32).reshape(-1,3)))
    def append(x):return np.concatenate((x,.5*(x[u]+x[v])))
    f.n=append(f.n)
    f.n[-len(u):]/=np.maximum(np.linalg.norm(f.n[-len(u):],axis=1,keepdims=True),1.e-9)
    for field in ['weights','uv','ao','blink']:setattr(f,field,append(getattr(f,field)))
    f.mode=np.concatenate([f.mode,np.zeros(len(u),dtype=np.uint8)])
    a,b,c=f.p[f.ix].transpose(1,0,2)
    surface=np.cross(b-a,c-a)
    assert np.all(np.einsum('ij,ij->i',surface,f.n[f.ix].sum(1))>0),'Fold at the ear margin'

def visible_skin(person,mask):
    lib=person.lib
    key=person.spec['skin']
    lib.record(ASSETS,key)
    ref=lib.material(ASSETS,lib.first(ASSETS,'skins/'+key,'.mhmat'))[0]
    body=person.mesh
    p=person.skin
    faces=body.faces[person.body]
    center=p[faces].mean(1)
    x,y,z=center.T
    exposed=~np.isin(faces,mask).all(1)
    # Include only visible head, neckline and arm skin in the release mesh.
    neck=person.joints['neck_01'][1]
    waist=person.joints['pelvis'][1]
    exposed&=(y>neck-.182)|((np.abs(x)>person.arm_width+.025)&(y>waist-.17))
    if person.spec.get('shirt'):
        # Some supplementary tops have no delete_verts mask. Keep only
        # anatomy beyond their neck and sleeve openings.
        n=person.joints
        fore=person.spec['shirt']=='toigo_fisherman_sweater'
        # Trim on a plane perpendicular to the arm, not a horizontal
        # slice, so the inner seam cannot expose a gap under rotation.
        arm=np.zeros(len(y),bool)
        for s,sign in [('l',1),('r',-1)]:
            shoulder=n['upperarm_'+s]
            elbow=n['lowerarm_'+s]
            wrist=n['hand_'+s]
            v=(wrist-elbow) if fore else (elbow-shoulder)
            axis=v/np.linalg.norm(v)
            pivot=wrist-.028*axis if fore else shoulder+.085*axis
            arm|=((center-pivot)@axis>0)&(sign*x>person.arm_width+.023)
        placket=person.spec['shirt']=='namuhekam_male_polo_shirt'
        opening=.137 if placket else .077
        width=.13 if placket else .109
        exposed&=arm|((np.abs(x)<width)&(y>neck-opening))
    ids=person.body[exposed]
    norm=normals(p,faces)
    uv=body.uv[body.charts[ids]].mean(1)
    head=(uv[:,0]>.64)&(uv[:,1]>.147)&(uv[:,1]<.82)&(center[exposed,1]>neck-.04)
    front=head&(uv[:,0]>.742)&(abs(uv[:,1]-.5168)<.12)
    return [chart(label,body,p,person.weights,SKIN,ref,selection=ids[selection],
                 n=norm,lids=person.lids,expressions=person) for label,selection in [
                     ('Face',front),('Crown',head&~front),('Hands',~head)]]

def facewear(person):
    lib=person.lib
    spec=person.spec
    parts=[]
    eye=lib.cloth(ASSETS,'eyes/high-poly')
    p,_=person.fit(eye)
    lib.record(ASSETS,spec['eyes'])
    diffuse=lib.material(ASSETS,'eyes/materials/'+spec['eyes']+'.mhmat')[0]
    # Use a single wet specular response over the coloured sclera and iris.
    obj=eye.obj
    uv=obj.uv[obj.charts].mean(1)
    select=np.where((uv[:,1]>.125)|(uv[:,0]<.878))[0]
    eye_surface=chart('Iris',obj,p,rigid(len(p),'head'),EYES,diffuse,selection=select)
    # The fitted iris points are recessed beneath the original transparent
    # shell. Carry their pigment on a convex tear film for one opaque pass.
    for side in (-1,1):
        on=eye_surface.p[:,0]*side>0
        uv=eye_surface.uv[on]
        uv0=[.292,.704] if side==1 else [.708,.297]
        points=eye_surface.p[on]
        dist=np.linalg.norm(uv-uv0,axis=1)
        center=np.average(points,axis=0,weights=np.exp(-(dist/.023)**2))
        r=np.linalg.norm(points[:,:2]-center[:2],axis=1)
        sag=.0079
        z=np.median(points[(r>.0049)&(r<.0065),2])+.00182
        elevation=z-sag+np.sqrt(np.maximum(.0006**2,sag*sag-r*r))
        factor=1.-smooth((r-.00441)/.00235)
        points[:,2]+=factor*(elevation-points[:,2])
        eye_surface.p[on]=points
        center[2]=z-.0124
        eye_surface.blink[on]=points-center
    eye_surface.n=normals(eye_surface.p,eye_surface.ix)
    eye_surface.mode[:]=3
    parts.append(eye_surface)
    parts.append(lashes(person))
    cloth=lib.cloth(ASSETS,'hair/'+spec['hair'])
    hair=style_hair(person,cloth,shells(cloth.obj))
    parts+=hair
    parts+= [part.under for part in hair if hasattr(part,'under') and part.under is not None]
    for key,pack,style in [('glasses','glasses01',SPECTACLES),('cap','hats01',FIXED)]:
        if not spec.get(key):continue
        c=lib.cloth(pack,'clothes/'+spec[key])
        p,w=person.fit(c)
        selection=None
        if key=='cap':
            axis=person.joints['head']
            p[:,1]-=.021
            p[:,1]+=.016*smooth((p[:,1]-p[:,1].min()-.016)/.055)
            p[:,2]+=.005
            p[:,0]*=1.09
            p[:,2]=axis[2]+(p[:,2]-axis[2])*1.078
        if style==SPECTACLES:
            comp=shells(c.obj)[c.obj.faces[:,0]]
            # Each original optical insert gives 18 fitted pairs of points
            # on the rim. Carry those measurements to a curved, transparent
            # surface. Keep the metalwork in the main opaque batch.
            labels=shells(c.obj)
            pair=[]
            for j in [0,1]:
                lens=p[labels==j].reshape(-1,2,3)
                columns=lens[np.argsort(lens[:,:,0].mean(1))]
                assert np.all(columns[:,0,1]>columns[:,1,1]) and len(columns)==18
                pair.append(columns)
            person.lens=np.array(pair)
            parts.append(hinges(p,labels))
            selection=np.where(~np.isin(comp,[0,1]))[0]
        parts.append(chart(c.label,c.obj,p,rigid(len(p),'head'),style,c.diffuse,c.normal,selection=selection))
    return parts

def assemble(lib,spec):
    person=Anatomy(lib,spec)
    shoe=lib.cloth('shoes01' if spec['shoe'].startswith('toigo') else ASSETS,'clothes/'+spec['shoe'])
    sections={'male_casualsuit05':{2:FIXED,3:PANTS},'male_casualsuit03':{1:PANTS},
              'male_casualsuit06':{1:PANTS},'female_casualsuit01':{1:PANTS},
              'male_worksuit01':{0:COAT,1:FIXED,2:PANTS,3:FIXED,4:FIXED,5:FIXED},
              'male_casualsuit01':{2:PANTS,3:PANTS},
              'toigo_female_double-breasted_suit':{**{i:FIXED for i in range(17)},6:PANTS,11:COAT}}
    parts=[rig_shoes(person,shoe)]
    covered=[shoe.mask]
    if spec.get('shirt'):
        upper=lib.cloth('shirts01','clothes/'+spec['shirt'])
        lower=lib.cloth('pants01','clothes/'+spec['lower'])
        covered.extend([upper.mask,lower.mask])
        parts+=garment(person,upper,{})
        parts+=garment(person,lower,{0:PANTS})
        for f in parts:
            if f.style in (COAT,PANTS):f.scale=.66
    else:
        outfit=lib.cloth('suits01' if spec['outfit'].startswith('toigo') else ASSETS,'clothes/'+spec['outfit'])
        parts+=garment(person,outfit,sections.get(spec['outfit'],{}))
        covered.append(outfit.mask)
    for part in parts:
        overlap(part,person.joints,spec)
        cut(part,person.joints,spec['years']*.17)
    parts+=visible_skin(person,np.concatenate(covered))
    for f in parts:
        if f.label in ('Face','Crown'):turn_rim(f,person.joints['head'])
    parts+=facewear(person)
    # Translate the entire fitted skeleton and wardrobe onto the lowest tread.
    rise=-np.min(parts[0].p[:,1])
    person.roots[:,1]+=rise
    for part in parts:
        if part.label in ('Face','Crown'):part.roots=person.roots
        part.p[:,1]+=rise
        part.owner=spec
        if part.label=='jujube_newsboy_cap':part.scale=.42
    for bone in BONES:person.joints[bone][1]+=rise
    if hasattr(person,'lens'):
        person.lens[:,:,:,1]+=rise
        person.joints['lens']=person.lens
    extras=articles(person,parts,rise)
    if spec['name']=='Tali':
        for f in extras:f.mode[:]=4
    parts+=extras
    parts+=apron(person.joints,parts,spec['name'])
    return person.joints,parts


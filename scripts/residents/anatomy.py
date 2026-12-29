"""Fit adult anatomy, clothing and small fittings to the same armature in metres."""
from dataclasses import dataclass
import json
import math
import numpy as np
from scipy.spatial.transform import Rotation
from library import ASSETS,MPFB

# The same order is used when writing the pose palette and sampling it on the GPU.
BONES=['pelvis','spine_01','spine_02','spine_03','neck_01','head']+[
    f'{limb}_{side}' for side in ['l','r']
    for limb in ['clavicle','upperarm','lowerarm','hand','thigh','calf','foot','ball']]
LOOKUP={k:i for i,k in enumerate(BONES)}
SKIN,EYES,HAIR,COAT,PANTS,SHOE,FIXED,SPECTACLES,BAG,RESERVED,BROW,SCARF=range(12)
SIDES=['l','r']

def unit(p):
    return p/np.maximum(1.e-12,np.linalg.norm(p,axis=-1,keepdims=True))

def normals(p,ix):
    # Accumulate on the unsplit mesh so texture seams do not catch the light.
    a,b,c=[p[col] for col in ix.T]
    f=unit(np.cross(b-a,c-a))
    n=np.zeros_like(p)
    for j in range(3):
        v,w=[p[ix[:,(j+t)%3]]-p[ix[:,j]] for t in [1,2]]
        angle=np.arccos(np.clip(np.einsum('ij,ij->i',unit(v),unit(w)),-1.,1.))
        np.add.at(n,ix[:,j],f*angle[:,None])
    return unit(n)

def rigid(n,bone):
    w=np.zeros((n,len(BONES)))
    w[:,LOOKUP[bone]]=1.
    return w

def curl(v,anchors,tails,weights,close=0.,open_hand=False,bar=False):
    # Relax the fingers, with a little more flexion towards the outside
    # edge of each palm. Oppose the thumb and bring it toward the index.
    change=np.zeros_like(v)
    basis={}
    for hand,sign in zip(SIDES,[1,-1]):
        forward=unit(anchors['middle_01_'+hand]-anchors['hand_'+hand])
        across=unit(anchors['index_01_'+hand]-anchors['pinky_01_'+hand])
        inward=sign*unit(np.cross(forward,across))
        across=sign*np.cross(inward,forward)
        basis[hand]=np.stack((forward,across,sign*inward),axis=1)
        for finger,flex,splay in [
            ('index',(8,30,45),.012),('middle',(14,41,57),.016),
            ('ring',(19,49,66),.02),('pinky',(22,53,71),.03),('thumb',(0,0,0),0)]:
            if open_hand:
                flex={'index':(2,6,8),'middle':(0,4,6),'ring':(2,7,10),
                      'pinky':(4,9,14),'thumb':(0,0,0)}[finger]
                splay={'index':.155,'middle':.034,'ring':-.086,'pinky':-.244,'thumb':0.}[finger]
            if bar:
                flex={'index':(34,87,143),'middle':(61,126,182),
                      'ring':(65,127,179),'pinky':(59,106,158),'thumb':(0,0,0)}[finger]
                splay={'index':.039,'middle':.011,'ring':-.006,'pinky':-.04,'thumb':0.}[finger]
            point=anchors[finger+'_01_'+hand]
            splay+=close*{'index':-.056,'middle':-.015,'ring':.054,'pinky':.092,'thumb':0.}[finger]
            for i,deg in enumerate(flex):
                bone=f'{finger}_0{i+1}_{hand}'
                start=anchors[bone]
                segment=tails[bone]-start
                rad=math.radians(deg+close*[13.4,26.1,35.8][i])
                dst=unit(math.cos(rad)*forward+math.sin(rad)*inward+splay*across)
                if finger=='thumb':
                    thumb=np.array([(.79,.45,sign*.43),(.81,.39,sign*.37),(.94,.25,sign*.21)][i])
                    thumb+=close*np.array([-.08,-.19,sign*.12])
                    if open_hand:
                        thumb=np.array([(.749,.623,sign*.30),(.611,.701,sign*.24),(.813,.532,sign*.229)][i])
                    if bar:
                        thumb=np.array([(.29,.39,sign*.876),(.37,.074,sign*.926),(.85,-.478,sign*.02)][i])
                    dst=unit(basis[hand]@thumb)
                src=unit(segment)
                rot=Rotation.from_quat([*np.cross(src,dst),1+np.dot(src,dst)]).as_matrix()
                pair=np.asarray(weights[bone])
                ix=pair[:,0].astype(int)
                change[ix]+=pair[:,1:2]*((v[ix]-start)@rot.T+point-v[ix])
                point=point+dst*np.linalg.norm(segment)
    return v+change,basis

class Anatomy:
    def __init__(self,library,spec):
        self.lib=library
        self.spec=spec
        self.mesh=library.obj('mpfb',MPFB+'3dobjs/base.obj')
        self.p=self.mesh.p.copy()
        sex=spec['sex']
        old=np.clip((spec['years']-26)/56,0,.92)
        # The original source names the three topology basis sets below.
        # Blend them independently of both the wardrobe and the skin finish.
        curves=list(zip(['caucasian','asian','african'],spec['mix']))
        assert abs(sum(spec['mix'])-1)<.0001 and spec['years']>=25
        target=library.target
        def ends(k,name):
            d=abs(k)
            assert d<=1
            return [('average'+name,1-d),(('min' if k<0 else 'max')+name,d)]
        for age,f in [('young',1-old),('old',old)]:
            if f==0: continue
            for prefix,w in curves:
                self.p+=f*w*target(f'macrodetails/{prefix}-{sex}-{age}')
            for muscle,t in ends(spec['build'],'muscle'):
                for mass,u in ends(spec['mass'],'weight'):
                    self.p+=f*t*u*target(f'macrodetails/universal-{sex}-{age}-{muscle}-{mass}')
        for label,w in spec.get('features',{}).items():
            self.p+=w*target(label)
        eyelids=np.zeros_like(self.p)
        lifting=np.zeros_like(self.p)
        corners=np.zeros_like(self.p)
        # Natural differences between the two corners and between brows
        # persist when a smaller or larger expression is requested.
        left=np.tanh(self.p[:,0:1]*6.)
        bias=np.sin(2.797*sum(map(ord,spec['name'])))
        pull=1.+(.062+.092*bias)*left
        lift=1.-(.093-.116*bias)*left
        for prefix,w in curves:
            def expression(name):return target(f'expression/units/{prefix}/{name}')
            self.p+=w*pull*expression('mouth-corner-puller')*spec.get('smile',.12)
            self.p+=w*expression('mouth-compression')*spec.get('compression',.135)
            corners+=w*(.255*pull*expression('mouth-corner-puller')-.055*expression('mouth-compression')
                        +.032*expression('mouth-elevation'))
            for side in ['left','right']:
                self.p+=w*expression('eyebrows-'+side+'-up')*spec.get('brows',.044)
                self.p+=w*expression('eyebrows-'+side+'-inner-up')*spec.get('inner',.093)
                lifting+=w*lift*(.18*expression('eyebrows-'+side+'-up')+
                            .064*expression('eyebrows-'+side+'-extern-up'))
                self.p+=w*expression('eye-'+side+'-slit')*spec.get('squint',.13)
                eyelids+=w*expression('eye-'+side+'-closure')
        raw=json.loads(library.data('rigs/standard/rig.game_engine.json'))
        anchors={name:self.mesh.group_center(self.p,entry['head']['cube_name']) for name,entry in raw.items()}
        data=json.loads(library.data('rigs/standard/weights.game_engine.json'))
        assert data['license']=='CC0'
        tails={name:self.mesh.group_center(self.p,entry['tail']['cube_name']) for name,entry in raw.items() if 'cube_name' in entry['tail']}
        closed,_=curl(self.p,anchors,tails,data['weights'],1.)
        if spec['name']=='Yara':
            opened,_=curl(self.p,anchors,tails,data['weights'],open_hand=True)
        grip,_=curl(self.p,anchors,tails,data['weights'],bar=True)
        self.p,basis=curl(self.p,anchors,tails,data['weights'])
        self.body=self.mesh.groups['body']
        self.original=self.p[self.mesh.faces[self.body]].reshape((-1,3))
        self.scale=spec['stature']/np.ptp(self.original[:,1])
        self.offset=-anchors['pelvis']*self.scale
        self.offset[1]=-np.min(self.original[:,1])*self.scale
        self.lids=eyelids*self.scale
        self.closing=(closed-self.p)*self.scale
        self.grip=(grip-self.p)*self.scale
        if spec['name']=='Yara':
            self.unfold=(opened-self.p)*self.scale
        self.corners=corners*self.scale
        self.lifting=lifting*self.scale
        self.skin=self.p*self.scale+self.offset
        self.joints={k:anchors[k]*self.scale+self.offset for k in BONES}
        self.arm_width=abs(self.joints['upperarm_l'][0])
        self.joints['palms']=basis
        self.weights=np.zeros((len(self.p),len(BONES)))
        for bone,pairs in data['weights'].items():
            if not pairs:continue
            if bone not in BONES:
                bone='hand_'+bone[-1]
            pair=np.array(pairs)
            self.weights[pair[:,0].astype(int),LOOKUP[bone]]+=pair[:,1]
        self.weights/=np.maximum(1.e-8,self.weights.sum(axis=1,keepdims=True))
        assert np.min(np.sum(self.weights,axis=1))>.99

    def fit(self,cloth):
        p=cloth.shape(self.p)*self.scale+self.offset
        w=np.maximum(0,cloth.bind(self.weights))
        w/=np.maximum(1.e-8,w.sum(axis=1,keepdims=True))
        return p,w

@dataclass
class Part:
    label:str
    p:np.ndarray
    n:np.ndarray
    uv:np.ndarray
    ix:np.ndarray
    weights:np.ndarray
    style:int
    image:object=None
    detail:object=None
    blink:object=None
    ao:object=None
    scale:float=1.
    mode:object=None

    def __post_init__(self):
        if self.mode is None:self.mode=np.zeros(len(self.p),dtype=np.uint8)
        if self.blink is None: self.blink=np.zeros_like(self.p)
        if self.ao is None:self.ao=np.ones(len(self.p))

def chart(label,src,p,w,style,image,detail=None,selection=None,lids=None,n=None,expressions=None):
    # A face can refer to a different UV than its neighbour at the same point.
    faces=src.faces if selection is None else src.faces[selection]
    UV=src.charts if selection is None else src.charts[selection]
    tri=p[faces]
    valid=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)>1.e-11
    faces=faces[valid]
    UV=UV[valid]
    if n is None:n=normals(p,faces)
    ref=faces.astype(np.int64)*len(src.uv)+UV
    values,index=np.unique(ref,return_inverse=True)
    vertices=values//len(src.uv)
    uvs=src.uv[values%len(src.uv)]
    uv=uvs*np.array([1,-1])+np.array([0,1])
    blink=None if lids is None else lids[vertices]
    part=Part(label,p[vertices].copy(),n[vertices].copy(),uv,index.reshape(-1,3).astype(np.int32),
        w[vertices].copy(),style,image,detail,blink)
    if expressions is not None:
        # Brow elevation, lip corners and lid closure have disjoint supports.
        # Use a morph index at each vertex to keep all three in one stream.
        if label=='Hands':part.grip=expressions.grip[vertices]
        pivot=expressions.joints['head']
        x,y,z=(part.p-pivot).T
        for motion,delta,region in [
            (6,expressions.closing[vertices]*.5,np.abs(x)>.13),
            (1,expressions.corners[vertices],(y<.014)&(z>.015)),
            (2,expressions.lifting[vertices],(y>.036)&(z>.014))
        ]:
            take=(region&(np.linalg.norm(part.blink,axis=1)<.00015)&
                  (np.linalg.norm(delta,axis=1)>.00008))
            part.mode[take]=motion
            part.blink[take]=delta[take]
        # Mei opens her right hand to greet Lian. Existing poses still
        # use the same relaxed hand in their rest and walk clips.
        if hasattr(expressions,'unfold'):
            delta=expressions.unfold[vertices]/4.
            # The metacarpals pivot very little but their incoming light
            # changes substantially as the closed fingers open. Carry the
            # open normal and unoccluded response across the entire palm.
            palm=part.weights[:,LOOKUP['hand_r']]>.95
            take=((x<-.19)&(np.linalg.norm(delta,axis=1)>.000025))|palm
            part.mode[take]=12
            part.blink[take]=delta[take]
    return part


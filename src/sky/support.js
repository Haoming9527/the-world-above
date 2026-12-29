import * as T from 'three';
import {Y,Z,TAU,clamp} from '../base/space.js';
import {supportPlan,registerPads,taper,tube,sill} from './anchors.js';
import {primaryFinish} from './rivets.js';
import {access,inspectionWalk} from './access.js';
import {ringSplices,spliceLevel,splice} from './splice.js';
import {attachShade} from './umbra.js';

const color={
  stone:0xb0afa7,shell:0x868e8e,edge:0x9c9f9e,steel:0x444d50,
  web:0x646c6c,plate:0x384146,galv:0xbcbcb3,tension:0x606364,seat:0x2e3539
};

// The formwork, joint recess, coping, grout and bolted shoe are spun as one
// indexed profile. Keep hard edges where two different finishes meet.
function profile(n){
  const p=[],normal=[],uv=[],facing=[],index=[];
  const path=[
    // radius, height, finish of the segment ending here, reflectance, AO
    [.97,-73,1,1,1],
    [.97,-.56,1,1,1],
    [.957,-.48,1,.76,.7],
    [.957,-.38,1,.56,.67],
    [.979,-.31,1,.8,.6],
    [.979,-.095,1,1.08,1],
    [.975,0,1,1.03,1],
    [.852,0,0,.78,.86],
    [.852,.19,1,.91,.67],
    [.863,.21,3,.17,.61],
    [.863,.41,0,.24,.82],
    [.829,.41,3,.39,.83],
    [.829,.63,3,.24,.76],
    [.825,sill+.022,3,.45,.89],
    [.76,sill+.022,3,.245,.72]
  ];
  if(n<64)path.splice(2,3);
  if(n<64)path.splice(6,4);
  for(let j=1;j<path.length;j++){
    const [r0,y0]=path[j-1],[r1,y1,k,t,ao]=path[j];
    const dx=r1-r0,dy=y1-y0;
    for(let i=0;i<=n;i++){
      const u=i/n,a=u*TAU,s=Math.sin(a),c=Math.cos(a);
      const off=p.length/3;
      for(const [r,y] of [[r0,y0],[r1,y1]]){
        p.push(r*s,y,r*c);
        normal.push(dy*s,-dx,dy*c);
        uv.push(u,y);facing.push(k,ao,t);
      }
      if(i<n)index.push(off,off+2,off+1,off+1,off+2,off+3);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('facing',new T.Float32BufferAttribute(facing,3));
  g.setIndex(index);
  return g;
}

const basis=(a,b,c,point)=>new T.Matrix4().makeBasis(a,b,c).setPosition(point);
const scale=(m,x,y,z)=>m.scale(new T.Vector3(x,y,z));
function batch(){
  const kit={slot:0};
  const entries={plates:[],tubes:[],beams:[],round:[]};
  const add=(key,m,color,k=0,ao=1)=>{
    const j=entries[key].length;
    entries[key].push({m,color,k,ao,slot:kit.slot,salt:key==='beams'?0:1+(j*17%53)});
  };
  function box(pos,axes,w,h,d,col,k=0,ao=1){
    add('beams',scale(basis(...axes,pos),w,h,d),col,k,ao);
  }
  function rod(a,b,r,col,k=0,ao=1){
    const center=a.clone().lerp(b,.5),axis=b.clone().sub(a);
    const q=new T.Quaternion().setFromUnitVectors(Y,axis.clone().normalize());
    const m=new T.Matrix4().compose(center,q,new T.Vector3(r,axis.length(),r));
    add('round',m,col,k,ao);
  }
  function transverse(a,b,n,w,h,col,k=0,ao=1){
    const line=b.clone().sub(a),d=line.length();
    const forward=line.normalize(),x=n.clone().cross(forward).normalize();
    const y=forward.clone().cross(x).normalize();
    box(a.clone().lerp(b,.5),[x,y,forward],w,h,d,col,k,ao);
  }
  return Object.assign(kit,{entries,add,box,rod,transverse});
}

function makeNode(kit,n){
  const {pair,ring,node,r,spread,ties,up,across,split}=n;
  const axes=[across,up,Z];
  const {box,rod,add,transverse}=kit;
  const seat=split?5.72:9.17;
  const core=2*spread;
  const nose=ring.clone().addScaledVector(up,-13.65);
  // Grillage below the circular members. All diagonal hangers terminate
  // inside either this yoke or the two side plates at the adjacent nodes.
  box(nose,axes,32,13.2,33.7,color.steel);
  function at(center,w,h,d,c,offset=0,k=0,ao=1){
    box(center.clone().addScaledVector(up,offset),axes,w,h,d,c,k,ao);
  }
  at(nose,36.2,1.65,36,color.edge,-6.81);
  at(nose,29,17.84,26.1,color.web,7.83);
  at(ring,38.4,5.2,39,color.edge,4.35);
  at(node,core+6,seat,core*2+5,color.web);
  at(node,core+7.2,1.1,core*2+6,color.plate,-seat*.48);
  at(node,core+7.2,1.1,core*2+6,color.edge,seat*.48);
  // Diaphragm webs and projecting flange edges break up the broad girders.
  for(const side of [-1,1]){
    const from=nose.clone().addScaledVector(across,side*16.15);
    for(let j=-2;j<=2;j++)at(from.clone().addScaledVector(Z,7.04*j),1.3,12.54,.49,color.plate,-.21);
    const on=node.clone().addScaledVector(across,(core+6.14)*.5*side);
    for(let j=-1;j<=1;j++)at(on.clone().addScaledVector(Z,spread*1.46*j),.88,seat*.93,.422,color.steel);
  }
  for(const f of pair){
    const {slab,foot,head,sign,stay}=f;
    add('plates',scale(basis(f.across,f.up,Z,slab),r,1,r),color.stone,1);
    const center=foot.clone().lerp(head,.5);
    const beam=basis(f.across,head.clone().sub(foot),Z,center);
    add('tubes',scale(beam,tube*r,1,tube*r),color.shell,2);
    const aim=nose.clone().addScaledVector(Z,sign*8.3);
    rod(head,aim,spread-.75,color.edge,0,.87);
    if(stay){
      rod(stay.tail,stay.apex,1.86,color.tension,3);
      const clevis=stay.apex.clone().lerp(stay.tail,5.5/stay.tail.distanceTo(stay.apex));
      rod(stay.apex,clevis,3.03,color.plate);
      // Intersect the inclined cable with the tapered leg. A fixed-length
      // sleeve would remain hidden inside many of the thicker pylons.
      const direction=stay.apex.clone().sub(stay.tail).normalize();
      const axis=head.clone().sub(foot);
      const gain=f.up.dot(direction)/f.up.dot(axis);
      const slope=direction.clone().addScaledVector(axis,-gain).length();
      const run=tube*r*(1-.47*.347)/(slope+.47*tube*r*gain);
      const at=d=>stay.tail.clone().addScaledVector(direction,run+d);
      rod(at(-3.),at(5.7),2.68,color.steel);
      rod(at(4.47),at(5.08),3.02,color.edge);
    }
  }
  for(const {a,b,width} of ties){
    const h=clamp(width*.245,1.86,3.48);
    transverse(a,b,up,width*1.25,h,color.web);
    for(const sign of [-1,1]){
      const shift=up.clone().multiplyScalar(sign*h*.48);
      transverse(a.clone().add(shift),b.clone().add(shift),up,width*1.42,.46,color.plate);
    }
  }
}

function shapes(key,close){
  switch(key){
    case 'plates':return profile(close?160:24);
    case 'tubes':return new T.CylinderGeometry(taper,1,1,close?144:40,1,true);
    case 'beams':return new T.BoxGeometry();
    case 'spool':return new T.CylinderGeometry(1,1,1,56);
    case 'round':return new T.CylinderGeometry(1,1,1,close?12:10);
  }
}

function meshes(group,coat,key,size,close,shadows){
  const g=shapes(key,close);
  g.clearGroups();
  if(!g.attributes.facing){
    const n=g.attributes.position.count;
    const data=new Float32Array(3*n);
    for(let i=0;i<n;i++)data.set([-1,1,1],i*3);
    g.setAttribute('facing',new T.BufferAttribute(data,3));
  }
  const finish=new T.InstancedBufferAttribute(new Float32Array(size*4),4);
  g.setAttribute('finish',finish);
  const mesh=new T.InstancedMesh(g,coat,size);
  mesh.name=(close?'Maintenance • ':'Bearing • ')+key;
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(size*3),3);
  mesh.count=0;
  mesh.boundingSphere=new T.Sphere();
  mesh.visible=false;
  mesh.castShadow=close;
  group.add(mesh);
  // The shadow camera is independent of the observer. Keep its static
  // transforms intact when the eye crosses a sector visibility boundary.
  const caster=close?mesh:new T.InstancedMesh(g,coat,size);
  if(!close)caster.boundingSphere=new T.Sphere();
  shadows.add(caster,{side:T.DoubleSide});
  const tone=new T.Color();
  function cast(list){
    caster.count=list.length;
    for(let j=0;j<list.length;j++)caster.setMatrixAt(j,list[j].m);
    caster.computeBoundingSphere();
    caster.instanceMatrix.needsUpdate=true;
  }
  function show(list){
    if(list.length>size)throw Error('Exceeded support budget '+key);
    mesh.count=list.length;
    mesh.visible=mesh.count>0;
    if(!mesh.visible)return;
    for(let i=0;i<list.length;i++){
      const {m,color,k,ao,salt}=list[i];
      mesh.setMatrixAt(i,m);
      mesh.setColorAt(i,tone.set(color));
      finish.setXYZW(i,k,ao,salt,close&&key==='tubes'?2-i:0);
    }
    for(const attribute of [mesh.instanceMatrix,mesh.instanceColor,finish]){
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0,mesh.count*attribute.itemSize);
      attribute.needsUpdate=true;
    }
    mesh.computeBoundingSphere();
  }
  return {cast,show,caster,mesh};
}

export function primaryStructure(parent,survey,{ground,shadows,barriers,depot}){
  const plan=supportPlan(survey);
  registerPads(plan,barriers);
  attachShade(ground,plan);
  const group=new T.Group();
  group.name='Piers • inclined bearing seats and steelwork';
  parent.add(group);
  const coat=primaryFinish(ground,depot);
  const kit=batch();
  const entries=kit.entries,near={},far={},casters=[];
  const boxes=[];
  for(const node of plan){
    kit.slot=node.slot;
    makeNode(kit,node);
    const bounds=new T.Box3().expandByPoint(node.ring);
    for(const f of node.pair){
      bounds.expandByPoint(f.slab.clone().addScaledVector(f.up,-73));
      if(f.stay)bounds.expandByPoint(f.stay.apex);
    }
    boxes.push(bounds.expandByScalar(31));
  }
  const limits={plates:2,tubes:2,beams:1880,round:1480};
  for(const [key,list] of Object.entries(entries)){
    far[key]=meshes(group,coat,key,list.length,false,shadows);
    far[key].show(list);
    far[key].cast(list);
    casters.push(far[key].caster);
    near[key]=meshes(group,coat,key,limits[key],true,shadows);
  }
  const junctions=ringSplices(),levels=new Uint8Array(junctions.length);
  const sleeves=meshes(group,coat,'spool',64,true,shadows);
  const frustum=new T.Frustum(),vp=new T.Matrix4();
  const visible=new Uint8Array(plan.length).fill(1);
  const axis=new T.Vector3(),offset=new T.Vector3();
  let active=null,plinth=false;
  // Load the transport atlas and link the inspection finish on approach.
  // The opening, street walk and balcony camera all keep the original
  // programs. No additional geometry or shadow proxies are registered.
  let host=null,loading=false,local=null,details={};
  far.tubes.mesh.onBeforeRender=function(renderer,scene,camera){
    host={renderer,scene,camera,target:renderer.getRenderTarget()};
    delete this.onBeforeRender;
  };
  function approach(){
    loading=true;
    import('./service.js').then(async module=>{
      local=await module.condition({ground,depot,parent,host,group,coat,template:far.beams.mesh});
    }).catch(error=>console.warn('Keeping the long-range ring finish.',error));
  }
  function update(camera){
    if(!camera)return;
    if(host&&!loading&&Math.abs(camera.position.z)>2130)approach();
    let nearest=null,changed=false;
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp,camera.coordinateSystem,camera.reversedDepth);
    for(const n of plan){
      const inside=frustum.intersectsBox(boxes[n.slot])?1:0;
      if(inside!==visible[n.slot]){visible[n.slot]=inside;changed=true}
      for(const f of n.pair){
        axis.subVectors(f.head,f.foot);
        offset.subVectors(camera.position,f.foot);
        const t=clamp(offset.dot(axis)/axis.lengthSq(),0,1);
        if(offset.addScaledVector(axis,-t).lengthSq()<(n===active?425:362)**2)nearest=n;
      }
    }
    let renewal=false,spliceSite=null;
    for(const part of junctions){
      const i=part.index,lod=spliceLevel(part,camera.position,levels[i]);
      if(lod!==levels[i]){renewal=true;levels[i]=lod}
      if(lod&&(!spliceSite||part.center.distanceToSquared(camera.position)<spliceSite.center.distanceToSquared(camera.position)))spliceSite=part;
    }
    const lower=!!nearest&&nearest.pair.some(f=>f.foot.distanceToSquared(camera.position)<(plinth?296:258)**2);
    if(nearest!==active||renewal||lower!==plinth){
      const service=batch();
      details={entries:[],rails:[]};
      service.entry=(i,center,u,v)=>{details.entries[i]={center,u,v}};
      service.rail=(side,a,b,count,trim)=>{details.rails[side<0?0:1]={a,b,count,trim}};
      if(nearest){
        for(const [i,f] of nearest.pair.entries()){
          if(lower)access(service,f);
          coat.uniforms.facingFoot.value[i].set(...f.foot.toArray(),f.r*tube);
          coat.uniforms.facingHead.value[i].set(...f.head.toArray(),f.r*tube*taper);
        }
        if(lower)inspectionWalk(service,nearest);
      }
      plinth=lower;
      const collars=batch();
      const tools={box:service.box,rod:(a,b,r,...options)=>{
        (r>1?collars:service).rod(a,b,r,...options);
      }};
      for(const part of junctions)if(levels[part.index])splice(tools,part,levels[part.index]);
      sleeves.show(collars.entries.round);
      for(const key of ['plates','tubes']){
        far[key].cast(entries[key].filter(o=>o.slot!==nearest?.slot));
        near[key].show(entries[key].filter(o=>o.slot===nearest?.slot));
      }
      for(const key of ['beams','round'])near[key].show(service.entries[key]);
      active=nearest;
      changed=true;
      shadows.dirty();
    }
    local?.(active,spliceSite,details);
    if(changed){
      for(const [key,list] of Object.entries(entries)){
        const remove=key==='plates'||key==='tubes'?nearest?.slot:-1;
        far[key].show(list.filter(o=>visible[o.slot]&&o.slot!==remove));
      }
    }
  }
  return {plan,group,casters,update};
}


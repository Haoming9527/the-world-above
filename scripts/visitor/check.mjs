// Exercise the shipped rig and controller in metres at the balcony anchor.
// The supporting surface has a 79 mm depth and 12 mm rounded edges.
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {buildVisitorRig} from '../../src/visitor/rig.js';
import {decodeSkin} from '../../src/visitor/cache.js';
import {controller} from '../../src/visitor/index.js';
import {lightRig} from '../../src/base/day.js';
import {inEnd} from '../../src/visitor/path.js';

const light=lightRig();
const bytes=readFileSync(new URL('../../public/visitor/flight.bin',import.meta.url));
const cache=process.argv.includes('--source')?null:await decodeSkin(bytes);
const model=buildVisitorRig({loader:{load:()=>new T.Texture()}},light,true,cache);
const {body,mesh,travel,parts,bones,legs}=model;
const c=controller(model,light);
const attrs=mesh.geometry.attributes,n=attrs.position.count;
const note=console.log;
const checks=[];
const check=(condition,detail)=>{if(!condition)checks.push(detail);};
const decimal=x=>Number(x.toFixed(5));
const minmax=()=>[Infinity,-Infinity];
const extend=(a,v)=>{a[0]=Math.min(a[0],v);a[1]=Math.max(a[1],v);};
const size=readFileSync(new URL('../../public/visitor/plumage.webp',import.meta.url)).length+
 readFileSync(new URL('../../public/visitor/relief.webp',import.meta.url)).length;
note({vertices:n,triangles:mesh.geometry.index.count/3,bones:mesh.skeleton.bones.length,maps:size,geometryBytes:bytes.length,total:size+bytes.length});
check(size+bytes.length<=1300000,'Sparrow exceeds its transfer budget');
check(mesh.geometry.index.count/3<30000,'Over 30k triangles');

// A pigment floor keeps a shader finite even if a Three.js update changes
// a declaration. Check covered interpolation independently of that floor.
for(const [i,material] of mesh.material.slice(0,4).entries()){
  const shader={...T.ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader);
  const inputs=['vColor','vNormal','vViewPosition'];
  if(material.map)inputs.push('vMapUv','vNormalMapUv');
  if(i<2)inputs.push('vPlume');
  for(const stage of ['vertexShader','fragmentShader']){
    const declared=new Set(Array.from(shader[stage].matchAll(/centroid varying \w+ (\w+)/g),m=>m[1]));
    for(const input of inputs)check(declared.has(input),[material.name,stage,input,'needs centroid'].join(' '));
  }
}
// The integrated room supplies one live texture before preflight. A
// standalone visitor still runs with the sky and local rail return.
const grid={value:new T.Data3DTexture(null,17,36,21)};
c.setLightField({movingLight:grid});
for(const material of mesh.material.slice(0,4)){
  const shader={...T.ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader);
  check(shader.uniforms.birdField===grid&&shader.fragmentShader.includes('texture(birdField,'),
    'Directional light field missing on '+material.name);
}
const v=new T.Vector3(),w=new T.Vector3();
const weight=new T.Vector4();
const visited=new Set(mesh.geometry.index.array);
const partOf=[];
for(const part of parts)for(let i=part.start;i<part.end;i++)partOf[i]=part;
for(const [attr,a] of Object.entries(attrs))assert(a.array.every(Number.isFinite),'Invalid '+attr);
for(const i of visited) {
  weight.fromBufferAttribute(attrs.skinWeight,i);
  assert(Math.abs(weight.x+weight.y+weight.z+weight.w-1)<.000001,'Skin weight');
  assert(attrs.uv.getX(i)>=0&&attrs.uv.getX(i)<=1&&attrs.uv.getY(i)>=0&&attrs.uv.getY(i)<=1,'UV');
  const length=v.fromBufferAttribute(attrs.normal,i).length();
  if(Math.abs(length-1)>.00004)checks.push('Normal at '+i+' in '+partOf[i].name+' ='+length);
}
function pos(i,q=v){q.fromBufferAttribute(attrs.position,i);return mesh.applyBoneTransform(i,q);}
function extent(){
 const box=new T.Box3();
 for(let i=0;i<n;i++)box.expandByPoint(pos(i));
 return box;
}
model.pose({});
// Check winding before skinning. Single-sided contour fibres with an inward
// face silently vanish even if their lighting normals are correct.
const {index}=mesh.geometry;
const normal=new T.Vector3(),edge=new T.Vector3();
let contour=0,backwards=0;
for(let i=0;i<index.count;i+=3){
  const a=index.getX(i);
  if(partOf[a].mat!==0)continue;
  v.fromBufferAttribute(attrs.position,a);
  w.fromBufferAttribute(attrs.position,index.getX(i+1)).sub(v);
  edge.fromBufferAttribute(attrs.position,index.getX(i+2)).sub(v);
  if(w.cross(edge).dot(normal.fromBufferAttribute(attrs.normal,a))<0)backwards++;
  contour++;
}
note({contour,backwards});
check(backwards===0,'Reversed single-sided contour fibres');
// A vertex touching the wood is sufficient for a claw. Each fleshy pad
// needs a finite bearing surface. Include both heels and both halluces.
const pads=new Map(parts.filter(p=>/^(Heel pad|Digit )/.test(p.name)).map(p=>[p,0]));
for(let i=0;i<index.count;i+=3){
  const part=partOf[index.getX(i)];
  if(!pads.has(part))continue;
  pos(index.getX(i),v);pos(index.getX(i+1),w);pos(index.getX(i+2),edge);
  if(Math.max(v.y,w.y,edge.y)<.004)
    pads.set(part,pads.get(part)+.5*w.sub(v).cross(edge.sub(v)).length());
}
const contacts=[...pads.values()];
check(pads.size===10&&Math.min(...contacts)>0,'Missing flat pad');
const contact=model.ao.plane,u=contact.material.uniforms;
const {data,width}=u.digitMap.value.image;
let footprint=0,occlusion=0;
for(let i=0;i<data.length;i+=4){
  check(data[i]<=data[i+1],'Invalid thickness interval');
  footprint+=data[i+2];occlusion+=data[i+3];
}
const areaMM2=units=>decimal(units/255*(52/width)**2);
note({padAreasMM2:contacts.map(decimal),footprintMM2:areaMM2(footprint),occlusionMM2:areaMM2(occlusion)});
check(occlusion>0&&occlusion<=1.02*footprint,'Digit shadow integrated more than once');
// Keep bilinear sampling out of the atlas border. A clipped toe would
// otherwise drag its shadow to the edge of the plane.
for(let i=0;i<width;i++)for(const j of [i,width*(width-1)+i,width*i,width*(i+1)-1]){
  check(!data[4*j+2],'Digit clipped by contact field');
}
const perched=extent();
const beak=parts.find(p=>p.name==='Culmen');
// Measure from the feather line to the tip, excluding the hidden
// keratin inside the head. Intersect both sagittal profiles in the
// skull frame. The first sample of each bill row lies on the ridge.
const cap=parts.find(p=>p.name==='Crown and bib');
const raw=i=>new T.Vector2(attrs.position.getZ(i),attrs.position.getY(i));
let exposed=0;
for(let i=cap.start+24;i+49<cap.end;i+=49){
  const a=raw(i),u=raw(i+49).sub(a);
  for(let j=beak.start;j+31<beak.end;j+=31){
    const b=raw(j),d=raw(j+31).sub(b),r=b.clone().sub(a);
    const det=u.cross(d);
    if(Math.abs(det)<1e-9)continue;
    const f=r.cross(d)/det,g=r.cross(u)/det;
    if(f<0||f>1||g<0||g>1)continue;
    exposed=raw(beak.end-1).distanceTo(a.clone().addScaledVector(u,f));
  }
}
check(exposed>=9&&exposed<=13,'Exposed bill length');
for(const wing of model.wings)for(const name of ['Primary','Secondary']){
  const rows=wing.pens.filter(p=>p.bone.name.startsWith(name+' '));
  check(rows.length===9&&new Set(rows.map(p=>p.bone.name)).size===9,'Number of '+name+' feathers');
}
check(model.tail.tail.length===12,'Rectrix count');
let overall=0;
for(const part of parts.filter(p=>p.name==='Tail vane')){
  overall=Math.max(overall,pos(beak.end-1).distanceTo(pos(part.end-1,w)));
}
note({perchedExtentMM:perched.getSize(v).toArray().map(decimal),billToTailMM:decimal(overall),exposedBillMM:decimal(exposed)});
check(overall>=125&&overall<155,'Body length');
model.pose({spread:1,phase:Math.PI*.5,pitch:0,beat:0,tuck:1});
const span=extent().getSize(v).x;
note({extendedSpanMM:decimal(span)});
check(span>190&&span<242,'Span');
let flex=0;
for(const side of model.wings)for(const f of side.pens)if(f.bend) {
 const h=v.set(0,0,.62*f.L).applyMatrix4(f.bone.matrixWorld);
 const r=w.set(0,0,.62*f.L).applyMatrix4(f.bend.matrixWorld);
 flex=Math.max(flex,h.distanceTo(r));
}
check(flex<.00001,'Feather hinge drift');

// Verify ground contacts after the exact skinning matrices have been applied.
// Keep only vertices that can belong to each bone. Precompute the digit set.
const footIDs=new Set(legs.flatMap(x=>[...x.digits.ids]));
const toeParts=parts.filter(p=>footIDs.has(p.joint));
const minPad=toeParts.map(p=>{
 let index=p.start;
 for(let i=p.start+1;i<p.end;i++)if(attrs.position.getY(i)<attrs.position.getY(index))index=i;
 return index;
});
const matrices=mesh.skeleton.bones.map(b=>b.matrixWorld.elements);
const joint=attrs.skinIndex.array,wt=attrs.skinWeight.array,xyz=attrs.position.array;
const toes=partOf.map(p=>footIDs.has(p.joint));
const pen=partOf.map(p=>p.mat===1);
const chest=parts.find(p=>p.name==='Mantle and breast');
const neck=parts.find(p=>p.name==='Crown and bib');
let seam=0;
function joins(){
  for(let i=0;i<=48;i++){
    const counter=(72-i)%48;
    seam=Math.max(seam,pos(chest.end-49+counter).distanceTo(pos(neck.start+i,w)));
  }
  for(const wing of model.wings)for(const pen of wing.pens)if(pen.bend){
    const hinge=v.set(0,0,.62*pen.L).applyMatrix4(pen.bone.matrixWorld);
    const distal=w.set(0,0,.62*pen.L).applyMatrix4(pen.bend.matrixWorld);
    flex=Math.max(flex,hinge.distanceTo(distal));
  }
}
const inRoom=new T.Vector3(0,55.84,-1.4),onBalcony=new T.Vector3(-.6,55.74,-5.92);
body.position.set(-.6,55.094,-6.465);
let air=null,frames=0,closest={gap:Infinity},wings={gap:Infinity},bound=0,footSpan=0;
let maxPadGap=0,footDrift=0,flightRange=0,padFrames=0;
let shank=minmax(),tarsus=minmax(),hopHeight=0;
let t0,previous;
const sound=[];
const byStage={};
function evalPose(t,dt,viewer=null,forceAway=false,full=true) {
  const cue=c.update(t,dt,viewer,{forceAway});
  if(cue)sound.push([t,cue]);
  if(!body.visible)return;
  frames++;
  joins();
  for(const leg of legs){
    extend(shank,leg.K.distanceTo(leg.H));extend(tarsus,leg.H.distanceTo(leg.P));
  }
  const offset=travel.position;
  flightRange=Math.max(flightRange,offset.length());
  const grounded=offset.y===0&&offset.z===0;
  if(Math.abs(offset.z)<.012&&Math.abs(offset.y)<.008){
    check(contact.visible&&Math.abs(u.offsetMM.value-offset.z*1000)<.001,'Shadow detached from pad');
  }
  if(!grounded&&offset.z===0)hopHeight=Math.max(hopHeight,offset.y*1000);
  if(grounded){
    const pad=[];
    for(const index of minPad){
      const q=pos(index).applyQuaternion(travel.quaternion).addScaledVector(offset,1000);
      maxPadGap=Math.max(maxPadGap,Math.abs(q.y));
      footSpan=Math.max(footSpan,Math.abs(q.z));
      pad.push(q.x,q.z);
    }
    if(previous&&dt<.1){
      for(let i=0;i<pad.length;i++)footDrift=Math.max(footDrift,Math.abs(previous[i]-pad[i]));
    }
    padFrames++;
    previous=pad;
  }else previous=undefined;
  if(!full)return;
  const angle=travel.rotation.y,S=Math.sin(angle),C=Math.cos(angle);
  const Z=offset.z*1000,Y=offset.y*1000;
  if(Math.abs(Z)>197)return;
  const close=Y<115;
  const since=t-t0;
  for(let i=0;i<n;i++){
     const k=i*4,j=i*3,x=xyz[j],y=xyz[j+1],z=xyz[j+2];
     const a=matrices[joint[k]],b=matrices[joint[k+1]],u=wt[k+1];
     let px=a[0]*x+a[4]*y+a[8]*z+a[12];
     let py=a[1]*x+a[5]*y+a[9]*z+a[13];
     let pz=a[2]*x+a[6]*y+a[10]*z+a[14];
     if(u){
       px+=u*(b[0]*x+b[4]*y+b[8]*z+b[12]-px);
       py+=u*(b[1]*x+b[5]*y+b[9]*z+b[13]-py);
       pz+=u*(b[2]*x+b[6]*y+b[10]*z+b[14]-pz);
     }
     bound=Math.max(bound,px*px+(py-34)*(py-34)+pz*pz);
     if(!close)continue;
     const dz=Math.abs(Z+C*pz-S*px);
     if(grounded&&toes[i])footSpan=Math.max(footSpan,dz);
     if(dz>=39.5)continue;
     const gap=py+Y+(dz<27.5?0:12-Math.sqrt(12*12-(dz-27.5)**2));
     if(gap<4){const key=air+' '+(partOf[i].name==='Tail vane'?'tail':pen[i]?'wings':toes[i]?'feet':'body');if(!byStage[key]||byStage[key].gap>gap)byStage[key]={gap:decimal(gap),since:decimal(since),part:partOf[i].name,i};}
     if(gap<closest.gap)closest={gap,part:partOf[i].name,since,air};
     if(pen[i]&&gap<wings.gap)wings={gap,part:partOf[i].name,since,air};
  }
}

const rapid=process.argv.includes('--rapid');
const hz=rapid?30:120;
const fhz=rapid?90:360;
const loop=(start,seconds,rate,viewer=null,force=false)=>{
  for(let i=0;i<=Math.floor(seconds*rate);i++)evalPose(start+i/rate,1/rate,viewer,force);
};
t0=0;
air='perch';
loop(0,25,hz);
note({initialCalls:sound.map(s=>[decimal(s[0]),s[1]])});
check(sound.length===5&&sound.every(e=>e[1]==='call'),'Call count and timing');
air='depart';t0=25.01+.176;
loop(25.01,2.42,fhz,null,true);
check(!body.visible,'Should be away');
evalPose(149,.016,onBalcony);
check(!body.visible,'Do not return while watched');
evalPose(149.2,.016,new T.Vector3(-.6,4.22,-.6));
check(!body.visible,'Do not return while visitor is at street level');
air='return';t0=150+inEnd;
loop(150,inEnd+1.6,fhz,inRoom);
check(body.visible,'Should return indoors');
check(sound.filter(s=>s[1]==='fly').length===2,'Two flight sound cues');
air='approach';t0=154;
loop(154,4.1,fhz,onBalcony);
check(!body.visible,'Approach failed');
light.set(22.1);evalPose(300,.016,inRoom);
check(!body.visible,'No night visit');
light.set(6.3);
// Cover every possible launch yaw, including the moment immediately after
// a hop. Freeze the proximity timer for a separate alert posture sweep.
air='alert';t0=0;previous=undefined;
for(let i=0;i<=24*hz;i++)evalPose(i/hz,0,new T.Vector3(-.6,55.38,-6.229));
for(const instant of [.15,4.363,9.635,18.044,21.197]){
  air='push at '+instant;previous=undefined;
  c.update(0,0,null);
  t0=instant+.176;
  loop(instant,.373,fhz,null,true);
}
function glanceFrom(x,y){
  const player=body.position.clone().add(new T.Vector3(x,y,.402));
  const visitor=controller(model,light);
  visitor.update(0,0,player);
  return [bones.head.rotation.y,bones.head.rotation.x];
}
const left=glanceFrom(-.43,.16),right=glanceFrom(.43,.16);
const high=glanceFrom(0,.58),low=glanceFrom(0,.086);
check(right[0]-left[0]>.52&&high[1]-low[1]>.2,'Viewer-responsive head movement');
function girdle(m,t){
  m.update(t,0,null);
  return bones.trunk.position.clone().multiplyScalar(.001).applyQuaternion(travel.quaternion).add(travel.position);
}
function arrivalOrDeparture(instant,arrive=false){
  const playback=controller(model,light);
  playback.update(0,0,null);
  playback.update(instant,.016,null,{forceAway:true});
  let at=instant+.176;
  if(arrive){
    playback.update(instant+3,.016,null);
    playback.update(150,.016,null);
    at=150+inEnd;
  }
  return continuity(playback,at);
}
function continuity(m,t){
  const h=.000001;
  const a=girdle(m,t-h),b=girdle(m,t),d=girdle(m,t+h);
  const left=b.clone().sub(a).divideScalar(h),right=d.sub(b).divideScalar(h);
  return {error:left.distanceTo(right),speed:left.length()};
}
const launch=arrivalOrDeparture(.54),land=arrivalOrDeparture(.54,true);
const jog=controller(model,light);jog.update(0,0,null);
const hop=continuity(jog,4.19),settle=continuity(jog,4.314);
note({velocityChangeMS:[launch,land,hop,settle].map(x=>decimal(x.error)),
  toeOffMS:decimal(launch.speed),landingMS:decimal(land.speed),
  maxCollarGapMM:decimal(seam),maxRachisGapMM:decimal(flex)});
check(seam<=.004,'Neck boundary');
check(flex<.00001,'Rachis hinge');
check(launch.error<.01&&land.error<.045&&hop.error<.01&&settle.error<.01,'Velocity discontinuity');
note({frames,padFrames,hopApexMM:decimal(hopHeight),pathRadiusM:decimal(flightRange),
  maxVertexRadiusMM:decimal(Math.sqrt(bound)),shankMM:shank.map(decimal),tarsusMM:tarsus.map(decimal),
  toeDriftMM:decimal(footDrift),padContactErrorMM:decimal(maxPadGap),maxAbsToeZMM:decimal(footSpan),
  clearanceMM:closest,minVaneClearanceMM:wings});
check(Math.sqrt(bound)<145,'Frustum bound');
check(flightRange<8,'Flight distance');
check(footDrift<.005,'Foot sliding');
check(maxPadGap<.005,'Missing toe, claw or heel contact');
check(footSpan<27.5,'Foot support');
check(Math.abs(shank[0]-27)<.001&&Math.abs(shank[1]-27)<.001,'Tibiotarsus changed length');
check(Math.abs(tarsus[0]-17.8)<.001&&Math.abs(tarsus[1]-17.8)<.001,'Tarsometatarsus changed length');
check(closest.gap>=-.005,'Rail penetration');
check(wings.gap>.05,'Feathers touched rail');
if(checks.length){
  note(byStage);
  note('FAIL',checks.length,checks.slice(-16));
  process.exitCode=1;
}else note('Geometry, articulated motion, clearance and cue checks passed.');

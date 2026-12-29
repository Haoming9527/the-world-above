import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import assert from 'node:assert/strict';
import {createSurfaces} from '../../src/surfaces/index.js';
import {createScope} from '../../src/scope/index.js';
import {finishes} from '../../src/home/shell.js';
import {surfaceSet,layout} from '../../src/light/layout.js';
import {batchRoom} from '../../src/light/batch.js';
import {access,stat} from 'node:fs/promises';
import {etchings} from '../../src/scope/machine.js';
import {lightRig} from '../../src/base/day.js';
import {solar} from '../../src/light/solar.js';
import {HOME} from '../../src/base/space.js';

const maps=[];
const loader={load:(url)=>{maps.push(url);return new T.Texture()}};
const surface=createSurfaces(loader);
const m=finishes(surface);

const {room,ocular,objective,sockets}=await createScope({surface,loader},m);
for(const path of maps)await access('public'+path);
let bytes=0;for(const p of maps.filter(p=>p.startsWith('/scope/')))bytes+=(await stat('public'+p)).size;
assert(bytes<=650000);
const envelope=new T.Box3().setFromObject(room,true);
const eps=4e-7;
assert(envelope.min.x>=-.54-eps&&envelope.max.x<=.54+eps);
assert(envelope.min.z>=-.56-eps&&envelope.max.z<=.56+eps);
assert(Math.abs(envelope.min.y)<eps);
const direction=objective.clone().sub(ocular).normalize();
assert(Math.abs(direction.y-Math.sin(.29))<eps);
assert(Math.abs(ocular.y-1.385)<eps);
assert(Math.abs(ocular.distanceTo(objective)-.624)<eps);
const all=[],M=new T.Matrix4(),mats=new Set();
const p1=new T.Vector3(),p2=new T.Vector3(),p3=new T.Vector3();
let tris=0,inverted=0,degenerate=0;
let collisions=0,prints=0;
for(const assembly of room.children)assembly.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);
  g.computeBoundingBox();g.boundsTree=new MeshBVH(g);
  const bbox=g.boundingBox;
  const name=o.parent.name+' • '+o.name+' #'+all.length;
  const n={name,o,assembly,g,bbox,links:[],wall:bbox.min.y<eps};
  all.push(n);mats.add(o.material);
  const {position,normal,uv,color}=g.attributes;
  assert.equal(uv.count,position.count);
  if(o.material.map?.name==='Egret · marks-c'){
    // Check all four limits to catch a UV seam sampling a different label.
    const trim=Object.values(etchings).find(([x,y,w,h])=>{
      const ll=new T.Box2();const v=new T.Vector2();
      for(let j=0;j<uv.count;j++)ll.expandByPoint(v.set(uv.getX(j)*2048,(1-uv.getY(j))*896));
      return Math.max(Math.abs(ll.min.x-x),Math.abs(ll.min.y-y),Math.abs(ll.max.x-x-w),Math.abs(ll.max.y-y-h))<.001;
    });
    assert(trim,'Invalid print crop on '+name);prints++;

    if(o.name==='rule'){
      const d=p1.fromBufferAttribute(position,0).distanceTo(p2.fromBufferAttribute(position,1));
      assert(Math.abs(d-.250)<eps,'Graduated rule is not metric');
    }
  }
  if(o.material.vertexColors)assert.equal(color.count,position.count,name);
  for(const a of [position,uv,normal,color].filter(Boolean))assert(a.array.every(Number.isFinite),name);
  const len=g.index.count;
  tris+=len/3;
  for(let j=0;j<len;j+=3){
    const a=g.index.getX(j),b=g.index.getX(j+1),c=g.index.getX(j+2);
    p1.fromBufferAttribute(position,a);p2.fromBufferAttribute(position,b);p3.fromBufferAttribute(position,c);
    p2.sub(p1).cross(p3.sub(p1));
    if(p2.lengthSq()<1e-22){degenerate++;continue}
    const avg=p1.fromBufferAttribute(normal,a);
    avg.add(p3.fromBufferAttribute(normal,b)).add(p3.fromBufferAttribute(normal,c));
    if(avg.dot(p2)<-1e-14){inverted++;if(inverted<16)console.log('Reversed',name,j)}
  }
});
const pad=.00019;
const debug=process.argv.includes('--diagnostic');
function sequence(i,j,d){return [i.name,'and',j.name,'⟶',(1000*d).toFixed(3),'mm'].join(' ')}
const expanded=new T.Box3();
for(let i=0;i<all.length;i++){
  const a=all[i];expanded.copy(a.bbox).expandByScalar(.0012);
  for(let j=0;j<i;j++){
    const b=all[j];
    if(!expanded.intersectsBox(b.bbox))continue;
    // Coplanar cuts are common here. Query intersections explicitly first
    // because nearest-pair BVH traversal can prune a zero-width face.
    const pair=(a,b)=>a.g.boundsTree.closestPointToGeometry(b.g,M,{},null,0,.00135)?.distance??Infinity;
    const d=a.g.boundsTree.intersectsGeometry(b.g,M)?0:Math.min(pair(a,b),pair(b,a));
    if(d>pad)continue;
    a.links.push(b);b.links.push(a);

    if(a.assembly!==b.assembly){
      if(debug)console.log('Pivot contact',sequence(a,b,d));
      const face=a.bbox.clone().intersect(b.bbox);
      if(face.isEmpty()||Math.abs(face.getCenter(p1).x)<.057||face.min.y<1.44||face.max.y>1.51){
        console.log('Assembly clash',sequence(a,b,d));collisions++;
      }
    }
  }
}
const supported=new Set(all.filter(p=>p.wall));
for(const p of supported)for(const link of p.links)supported.add(link);
const absent=all.filter(p=>!supported.has(p));
const accounted=new Set();
for(const p of absent){
  if(accounted.has(p))continue;
  const graph=new Set([p]);for(const q of graph)for(const l of q.links)graph.add(l);
  let between=null,nearest=.012;
  for(const q of graph){
    accounted.add(q);expanded.copy(q.bbox).expandByScalar(nearest);
    for(const l of all){
      if(graph.has(l)||!expanded.intersectsBox(l.bbox))continue;
      const hit=q.g.boundsTree.closestPointToGeometry(l.g,M,{},null,0,nearest);
      if(hit&&hit.distance<nearest){nearest=hit.distance;between=sequence(q,l,nearest)}
    }
  }
  console.log('Detached',graph.size,p.name,between);
}

assert.equal(prints,6);
const floor=all.filter(n=>n.bbox.min.y<eps);
assert.equal(floor.length,3);
// Check each footprint against the caller's horizontal collision model.
const contacts=floor.map(n=>n.bbox.getCenter(new T.Vector3()).setY(0));
for(const [i,p] of contacts.entries()){
  assert(Math.hypot(p.x-sockets[i][0],p.z-sockets[i][1])<1e-6);
  const g=floor[i].g.attributes.position;
  const spots=[];
  for(let j=0;j<g.count;j++)if(Math.abs(g.getY(j))<eps){
    spots.push(new T.Vector3().fromBufferAttribute(g,j));
    assert(p.distanceTo(spots.at(-1))<=sockets[i][2]);
  }
  assert(spots.length>=24);
  assert(floor[i].o.name==='Ground pad');
}
// Geometric stability under balanced field assembly masses, and under
// each combination of ±20% component mass uncertainty. Assume a 5 N hand
// load at the eyecup. This is a plausibility check on the model.
const mass=[.77,.555,.348,.47,.058,1.727,1.727,1.727,.34,1.87];
const centers=room.children.flatMap(g=>g.children).map(g=>new T.Box3().setFromObject(g,true).getCenter(new T.Vector3()));
assert.equal(centers.length,mass.length);
const center=new T.Vector3(),reaction=new T.Vector3(),resultant=new T.Vector3();
const baseTriangle=new T.Triangle(...contacts);
let minReaction=Infinity,margin=Infinity;
for(let variation=0;variation<(1<<mass.length);variation++){
  let kg=0;
  center.setScalar(0);
  for(const [j,w] of mass.entries()){
    const actual=w*((variation>>j)&1?1.2:.8);
    center.addScaledVector(centers[j],actual);kg+=actual;
  }
  center.divideScalar(kg);
  const g=9.80665*(2560-54-center.y)/2560;
  const push=5*ocular.y/(kg*g);
  for(let h=0;h<24;h++){
    const a=h*Math.PI/12;
    resultant.set(center.x+Math.sin(a)*push,0,center.z+Math.cos(a)*push);
    baseTriangle.getBarycoord(resultant,reaction);
    const weakest=Math.min(...reaction.toArray());
    minReaction=Math.min(minReaction,weakest*kg*g);
    margin=Math.min(margin,weakest*.497*1.5);
  }
}
assert(minReaction>0&&margin>.09,'Center of pressure too close to an edge');
const tray=all.find(n=>n.o.name==='Spreader');
assert.equal(tray.links.filter(q=>q.o.parent.name.startsWith('Fork ')).reduce((s,q)=>s.add(q.o.parent.name),new Set()).size,3);
const cover=all.find(n=>n.o.parent.name==='Push-on dust cap');
assert(cover.links.includes(tray));
assert(Math.abs(tray.bbox.max.y-cover.bbox.min.y)<1e-6);
assert.equal(all.filter(n=>n.o.material.transparent).length,2);

// Ray tests use transformed world meshes and both sides of every shell.
// A centerline ray reaches both curved windows. The 84 mm entrance pupil
// clears the hood for the full field. A paraxial thin-lens cone must also
// traverse the baffles down to the nominal focal plane.
function ray(a,b){
  const segment=new T.Ray(a,b.clone().sub(a).normalize());
  const hits=[];
  for(const n of all){
    if(!segment.intersectsBox(n.bbox))continue;
    const h=n.g.boundsTree.raycastFirst(segment,T.DoubleSide,0,a.distanceTo(b));
    if(h)hits.push([n,h.distance]);
  }
  return hits.sort((a,b)=>a[1]-b[1]).map(([o])=>o);
}
const off=new T.Vector3(.00022,.00011,0);
assert.deepEqual(ray(ocular.clone().add(off),objective.clone().add(off)).map(n=>n.o.name),['Eye lens','Objective crown']);
const hub=room.children[0].position;
const front=hub.clone().addScaledVector(direction,.235);
const back=front.clone().addScaledVector(direction,-.480);
const v=new T.Vector3(0,-direction.z,direction.y);
const radial=t=>new T.Vector3(Math.cos(t),0,0).addScaledVector(v,Math.sin(t));
const f=Math.tan(2.5*Math.PI/180);
let traced=0,blocked=0;
for(let j=0;j<40;j++){
  const pupil=front.clone().addScaledVector(radial((j+.19)*2*Math.PI/40),.042);
  for(const a of [0,Math.PI*.5,Math.PI,Math.PI*1.5]){
    const angle=radial(j*2*Math.PI/40+a).multiplyScalar(f);
    const outer=pupil.clone().addScaledVector(direction,.140).addScaledVector(angle,.140);
    const focal=back.clone().addScaledVector(angle,-.480);
    for(const h of [ray(outer,pupil),ray(pupil,focal)]){
      traced++;
      const opaque=h.filter(n=>!n.o.material.transparent);
      if(opaque.length){
        if(blocked<5)console.log('Vignette',j,a,opaque.map(n=>n.name));
        blocked++;
      }
    }
  }
}
// In the installed position, verify that the barrel is clear of the rail
// and the highest point of the scope fits below the balcony overhang.
const yaw=-.32,location=new T.Vector3(2.33,HOME-.0095,-5.37);
const pose=new T.Matrix4().makeRotationY(yaw).setPosition(location);
const exit=objective.clone().applyMatrix4(pose);
const tangent=direction.clone().transformDirection(pose);
const toRail=(-6.465-exit.z)/tangent.z;
const centerHeight=exit.y-HOME+toRail*tangent.y;
const railMargin=centerHeight-.060-toRail*f-1.094;
assert(toRail>0&&railMargin>.48);
assert(envelope.max.y<2.84);

// Track projected corners across the entire day. This catches sharp false
// shadow boundaries when the sun map clips the near edge of the balcony.
const rig=lightRig();
const updateRig=solar(new T.Scene(),{shadowMap:{}},rig);
const light=updateRig.key;
const corners=[];
for(const x of [-4.41,4.41])for(const y of [HOME-.36,HOME+3.32])for(const z of [-6.661,4.39])
  corners.push(new T.Vector3(x,y,z));
let clearance=Infinity;
for(let minute=0;minute<=1440;minute++){
  rig.set(minute/60,0);updateRig.update();
  light.updateMatrixWorld();light.target.updateMatrixWorld();light.shadow.updateMatrices(light);
  const c=light.shadow.camera;
  for(const corner of corners){
    const point=p1.copy(corner).applyMatrix4(c.matrixWorldInverse);
    clearance=Math.min(clearance,point.x-c.left,c.right-point.x,point.y-c.bottom,c.top-point.y,-point.z-c.near,c.far+point.z);
  }
}
assert(clearance>.12,'Dwelling extends beyond the balcony shadow map');
console.log({minReactionN:minReaction,edgeMarginM:margin,traced,blocked,railMargin,shadowMarginM:clearance});
const rec=layout(surfaceSet(room),56);
const shared=new Set(Object.values(m)),custom=[...mats].filter(x=>!shared.has(x));
const before=tris;
const {group}=batchRoom(room,rec.records);
let after=0;room.traverse(x=>{if(x.isMesh)after+=(x.geometry.index?.count??x.geometry.attributes.position.count)/3});
assert.equal(before,after);
const status={parts:all.length,prints,bytes,supported:supported.size,triangles:tris,rigidBatches:group.children.length,newMaterials:custom.length,inverted,degenerate,collisions,hash:rec.hash,probes:rec.vertexCount};
console.log(status);
if(!debug){
  assert.equal(supported.size,all.length);
  assert.equal(inverted+degenerate+collisions+blocked,0);
  assert(tris<=45000&&custom.length<=12);
}

// Executable mechanical and navigation checks for the Quay wheel shop.
import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {fixture,definition,frame} from './fixture.js';
import {Barriers,BODY} from '../../src/controls/physics.js';
import {surfaceSet} from '../../src/light/layout.js';
import {batchRoom} from '../../src/light/batch.js';
import {center,contactAngle,runout} from '../../src/workshop/wheel.js';

const v=a=>new T.Vector3(...a);
const k=1e-6;
const zero=new T.Matrix4();
const bounds=o=>new T.Box3().setFromObject(o,true);
const cycleOcclusion=await readFile(new URL('../../public/cycles/indirect.bin',import.meta.url));
const {shop}=await fixture({cycleOcclusion});
const {room,blocks,distant,inspect,guest,staff}=shop;
const get=name=>{
  const o=room.getObjectByName(name);assert.ok(o,'Missing '+name);return o;
};
const all=o=>{
  const list=[];
  o.traverse(child=>{if(child.isMesh&&child.name!=='Time-integrated spokes')list.push(child)});
  return list;
};
const data=new WeakMap(),boxes=new WeakMap();
function box(o){if(!boxes.has(o))boxes.set(o,bounds(o));return boxes.get(o);}
function faces(mesh){
  if(!data.has(mesh)){
    const g=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    g.boundsTree=new MeshBVH(g,{maxLeafSize:8});
    data.set(mesh,g);
  }
  return data.get(mesh);
}

function gap(a,b) {
  const one=all(a),two=all(b);let best=Infinity;
  const p=new T.Vector3(),q=new T.Vector3();
  for(const u of one)for(const w of two) {
    if(u===w)continue;
    const l=box(u),r=box(w);
    l.clampPoint(r.getCenter(p),p);
    r.clampPoint(p,q);
    if(q.distanceTo(p)>best)continue;
    const found=faces(u).boundsTree.closestPointToGeometry(faces(w),zero,{}, {},1e-9,best);
    if(found)best=Math.min(best,found.distance);
    if(best===0)return 0;
  }
  return best;
}
function geometry(root) {
  let triangles=0,vertices=0,meshes=0,degenerate=0;
  const materials=new Set();
  const passage=new T.Box3(v([-1.23999,.014,-1]),v([1.23999,2.28,0]));
  const tri=new T.Triangle();
  const min=v([-2.99901,-.00006,-5.30001]),max=v([2.99901,4.09601,-.05799]);
  const outer=new T.Box3(min,max);
  for(const mesh of all(root)){
    const g=mesh.geometry,{position:p,color:c}=g.attributes;
    const b=box(mesh);
    assert.ok(outer.containsBox(b),'Envelope '+mesh.name+' of '+mesh.parent.name);
    for(const [id,a] of Object.entries(g.attributes)){
      assert.equal(a.count,p.count,id+' row count');
      assert.ok(a.array.every(Number.isFinite),'Nonfinite '+id+' in '+mesh.name);
    }
    if(mesh.material.vertexColors)assert.ok(c,'Undyed '+mesh.name);
    materials.add(mesh.material);meshes++;vertices+=p.count;
    const n=g.index?.count??p.count;
    const vertex=(j,target)=>target.fromBufferAttribute(p,g.index?g.index.getX(j):j).applyMatrix4(mesh.matrixWorld);
    for(let i=0;i<n;i+=3){
      vertex(i,tri.a);vertex(i+1,tri.b);vertex(i+2,tri.c);triangles++;
      if(tri.getArea()<1e-13)degenerate++;
      if(passage.intersectsBox(b))assert.ok(!passage.intersectsTriangle(tri),'Passage intruded by '+mesh.name);
      if(mesh.material.name==='LOOP · work lights'){
        const normal=tri.getNormal(new T.Vector3());
        assert.ok(normal.y<-.9,'Light emitting towards its casing');
      }
    }
  }
  console.log(root.name,{meshes,materials:materials.size,triangles,vertices,degenerate});
  assert.equal(degenerate,0);
}
geometry(room);
geometry(distant);
// Work in metres. Parts intended to seat on a fitting are checked at
// ten micrometres. Only the contact graph allows decal and lens separation.
const fits=[
  ['Courier 0263','Rubber lined jaws'],['Courier 0263','Service tag and brake spacer'],
  ['Courier 0263','Waxed tie'],['Job 0263','Waxed tie'],['Removed pannier','Luggage rail'],
  ['Tyre, rim, hub and disc','Feeler'],['Tyre, rim, hub and disc','Fixed axle and contact'],
  ['Bench truing stand','Wheel bench'],['Telescopic lift','Plaster and folded steel'],
];
for(const [u,w] of fits)assert.ok(gap(get(u),get(w))<.00001,u+' detached from '+w);
const gaps=[
  ['Tyre, rim, hub and disc','Bench truing stand',.025],['Tyre, rim, hub and disc','Bench lamp',.072],
  ['Truing spindle','Cotton wipe',.02],['Rim tape spindle','Cotton wipe',.037],
];
for(const [u,w,limit] of gaps){
  const measured=gap(get(u),get(w));
  assert.ok(measured>limit&&measured<.15,u+' / '+w);
  console.log(u,'/',w,Math.round(measured*1e6)*1e-3,'mm');
}

function supports(root,tolerance=.00056){
  const pieces=all(root).sort((a,b)=>box(a).min.x-box(b).min.x);
  const parent=Array.from(pieces,(_,i)=>i);
  const find=i=>i===parent[i]?i:parent[i]=find(parent[i]);
  for(let i=0;i<pieces.length;i++){
    const u=pieces[i],b=box(u).clone().expandByScalar(tolerance);
    for(let j=i+1;j<pieces.length;j++){
      const w=pieces[j],a=box(w);
      if(a.min.x>b.max.x)break;
      if(!b.intersectsBox(a)||find(i)===find(j))continue;
      if(gap(u,w)<=tolerance||gap(w,u)<=tolerance)parent[find(j)]=find(i);
    }
  }
  const groups=new Map();
  for(let i=0;i<pieces.length;i++){
    const id=find(i);
    if(!groups.has(id))groups.set(id,[]);groups.get(id).push(pieces[i]);
  }
  const sets=[...groups.values()].sort((a,b)=>b.length-a.length);
  const p=new T.Vector3();
  const f=v=>v.toArray().map(x=>x.toFixed(3)).join(',');
  for(const set of sets.slice(1)){
    const a=set[0],bounds=box(a).clone();for(const m of set)bounds.union(box(m));
    console.log('Floating?',set.length,a.name,a.parent.name,f(bounds.getCenter(p)),f(bounds.getSize(p)));
  }
  console.log('Contact graph',sets.length,sets[0].length+'/'+pieces.length);
  return sets;
}
assert.equal(supports(room).length,1,'An assembly has no physical support');
const clear=(parts)=>{
  for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
    const a=parts[i],b=parts[j];
    if(!box(a).intersectsBox(box(b)))continue;
    assert.ok(gap(a,b)>.0001,a.name+' overlaps '+b.name);
  }
};
for(const name of ['Validation bench','Countertop'])clear(get(name).children);
clear(get('Main worktop').children.filter(o=>o.isGroup));

function radial(){
  const geometry=faces(get('Tyre, rim, hub and disc'));
  const axis=v([-1,0,0]),start=new T.Vector3();
  let largest=0;
  for(let i=0;i<360;i++) {
    const a=contactAngle-i*Math.PI/180;
    start.set(center[0]+.033,center[1]+.3105*Math.cos(a),center[2]+.3105*Math.sin(a));
    const hit=geometry.boundsTree.raycastFirst(new T.Ray(start,axis),T.DoubleSide);
    assert.ok(hit);
    largest=Math.max(largest,Math.abs(hit.point.x-center[0]-.015-runout(a)));
  }
  assert.ok(largest<.000001,'Indicator and machined rim disagree');
  const tyre=box(get('Tyre, rim, hub and disc'));
  for(const y of [tyre.min.y,tyre.max.y])assert.ok(Math.abs(Math.abs(y-center[1])-.353)<k);
  assert.ok(Math.abs(box(get('Courier 0263')).min.y-.617)<k);
  console.log('Maximum indicated error',largest*1e6,'micrometres');
}
radial();

function opticalSweep(){
  const mesh=get('Time-integrated spokes'),{uv}=mesh.geometry.attributes;
  assert.equal(uv.count,7*9*32);
  for(const i of [0,35,62,113,879,uv.count-1]){
    const half=uv.getY(i);assert.ok(Number.isFinite(half)&&half>0);
    for(const omega of [.571,3.7,13.6]){
      const sweep=omega/120;
      const n=2000,step=2*(sweep+half)/n;
      let sum=0;
      for(let j=0;j<n;j++){
        const a=(j+.5)*step-(sweep+half);
        const time=Math.min(sweep,a+half)-Math.max(-sweep,a-half);
        sum+=Math.max(0,time)/(2*sweep)*step;
      }
      assert.ok(Math.abs(sum/(2*half)-1)<.00002,'Incorrect exposure integral');
    }
  }
}

function dynamics(){
  const {spin,running,update,state}=shop;
  const hand=get('Indicator hand'),feeler=get('Feeler'),spinGroup=get('Balanced front wheel');
  const wires=get('Thirty-two crossed spokes'),trail=get('Time-integrated spokes');
  const duration=Math.log1p(10.8*.118/.68)/.118;
  const turns=10.8/.118-.68*duration/.118;
  const full=Math.PI*2;
  const phases=[];
  for(const steps of [[1/30],[1/60],[1/120],[.019,.035,.073,.015,.016],[.25,.75,.01],[13]]){
    const phase=state.angle;
    assert.ok(!running());spin();
    assert.ok(running());assert.equal(state.omega,10.8);
    let step=0,t=0;
    while(running()){
      const dt=steps[step++%steps.length],previous=state.omega;
      t+=dt;update(dt);
      assert.ok(t<15);
      assert.ok(state.omega>=0&&state.omega<previous);
      const dtExact=Math.min(duration,t);
      const velocity=Math.max(0,(10.8+.68/.118)*Math.exp(-.118*dtExact)-.68/.118);
      const angular=(10.8-velocity-.68*dtExact)/.118;
      const angularError=state.angle-phase-angular;
      assert.ok(Math.abs(Math.atan2(Math.sin(angularError),Math.cos(angularError)))<1e-9);
      assert.ok(Math.abs(state.omega-velocity)<1e-9);
      assert.equal(spinGroup.rotation.x,state.angle);
      assert.equal(trail.visible,!wires.visible);
      assert.equal(trail.visible,state.omega>.57);
      const expected=runout(contactAngle-state.angle);
      assert.ok(Math.abs(expected)<.00010);
      assert.ok(Math.abs(feeler.position.x-expected)<1e-12);
      assert.ok(Math.abs(hand.rotation.x+full*expected/.0005)<1e-11);
    }
    assert.ok(t>=duration-k);
    const angle=state.angle;
    update(1/30);update(9);assert.equal(state.angle,angle);
    phases.push((angle-phase+full)%full);
  }
  for(const angle of phases)assert.ok(Math.abs(angle-turns%full)<1e-9);
  spin();update(.1);spin();assert.equal(state.omega,13.6);
  update(15);assert.equal(state.omega,0);
  console.log('Spin seconds',duration.toFixed(5),'turns',(turns/full).toFixed(6),
    'max phase delta',Math.max(...phases)-Math.min(...phases));
}

function access(){
  const barriers=new Barriers(),test=new T.Vector3();
  for(const [x,z,w,d,yaw=0] of blocks)barriers.box(x,z,w,d,-.05,2.31,yaw);
  for(const s of [-1,1])barriers.box(2.06*s,-.014,1.875,.086);
  const free=(x,z)=>{
    test.set(x,0,z);barriers.resolve(test);
    return Math.hypot(x-test.x,z-test.z)<k;
  };
  for(const [x,y,z] of [...staff,...guest,inspect.eye])assert.ok(free(x,z),'Blocked pose '+x+' '+z);
  for(const [x,,z] of [...staff,...guest])barriers.post(x,z,.238);
  const eye=v(inspect.eye),target=v(inspect.target);
  assert.ok(eye.distanceTo(target)<1.80);
  assert.deepEqual(shop.wheel,inspect.target);
  const width=137,depth=134,pitch=.04;
  const point=(i,j)=>[(i-68)*pitch,(j-121)*pitch];
  const id=(i,j)=>i+j*width;
  const visits=new Uint8Array(width*depth),q=[id(68,128)];
  visits[q[0]]=1;
  for(let k=0;k<q.length;k++){
    const i=q[k]%width,j=Math.floor(q[k]/width);
    for(const [a,b] of [[i+1,j],[i-1,j],[i,j-1],[i,j+1]]){
      if(a<0||a>=width||b<0||b>=depth||visits[id(a,b)])continue;
      if(!free(...point(a,b)))continue;
      visits[id(a,b)]=1;q.push(id(a,b));
    }
  }
  const destinations=[
    [eye.x,eye.z],[-1.691,-1.41],[-1.87,-3.236],[-1.368,-3.899],[-.663,-3.973],
    [1.171,-3.836],[2.181,-4.11],[1.459,-3.358],[.901,-.724],[0,-1.92],
  ];
  for(const [x,z] of destinations){
    const i=Math.round(x/pitch)+68,j=Math.round(z/pitch)+121;
    assert.ok(visits[id(i,j)],'Unreachable visitor destination '+x+' '+z);
  }
  const hit=new T.Raycaster(eye,target.clone().sub(eye).normalize(),0,1.8)
    .intersectObjects(all(room),false)[0];
  assert.ok(hit,'Action gaze misses the working wheel');
  assert.ok(hit.object.parent===get('Bench truing stand')||
    hit.object.parent===get('Truing spindle')||hit.object.parent===get('Balanced front wheel'));
  console.log('Body diameter',2*BODY,'m, connected floor',q.length*pitch*pitch,'m²');
}

opticalSweep();
dynamics();
access();

// The exact chart mapping must survive both texture sizes and the runtime
// merger. Only mobile children should keep their original materials.
frame.align(room);
const layout=definition([room],40),hash=layout.hash;
const small=(await fixture({compact:true,cycleOcclusion,local:false})).shop;
assert.equal(definition([small.room],40).hash,hash);
assert.ok(layout.vertexCount<180000);
const mobile=get('Balanced front wheel');
const rigid=surfaceSet(room);
for(const {m} of rigid)assert.ok(m.parent!==mobile);
const result=batchRoom(room);
const draws=result.group.children.filter(o=>!o.userData.depthOnly);
assert.ok(draws.length<=15,'Too many rigid draws');
shop.spin();shop.update(.45);room.updateMatrixWorld(true);
assert.ok(mobile.parent&&mobile.rotation.x>0);
const dir=new URL('../../public/workshop/',import.meta.url);
const files=await readdir(dir);
const size=(await Promise.all(files.map(async name=>(await stat(new URL(name,dir))).size))).reduce((a,b)=>a+b,0);
assert.ok(size<=1_000_000);
console.log({hash,rigid:draws.length,workshopAssetBytes:size});

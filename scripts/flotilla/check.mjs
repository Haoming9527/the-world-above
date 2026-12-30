// Node-only tests of the editable constructors, baked data and course.
import { MeshBVH } from 'three-mesh-bvh';
import {Matrix4,Vector3,Object3D} from 'three';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {navigation,express,tender,quay,boardingWalk,step,placeHull,stepAngle,doorwayTravel} from '../../src/flotilla/navigation.js';
import {toSHZ,WATER} from '../../src/base/space.js';
import {gannet,entry} from '../../src/flotilla/gannet.js';
import {plans,manifest} from '../../src/flotilla/models.js';
import {Yard,m,sides} from '../../src/flotilla/yard.js';
import {mooring} from '../../src/flotilla/oriole.js';
const assets=new URL('../../public/',import.meta.url);
const read=path=>readFileSync(new URL(path,assets));
const river=JSON.parse(read('geography/river.json'));
const routes=navigation(river);
const dump=process.argv.includes('--dump');
const log=(...a)=>{if(!dump)console.log(...a)};
const payload={};
for(const [name,path] of Object.entries(routes)){
  const data=[];
  const n=Math.ceil(path.duration/.05),dt=path.duration/n;
  let prev=null,accel=0,lat=0,velocity=0,angular=0;
  const states=[];
  for(let i=0;i<=n;i++){
    const p=path.sample(i*dt);
    assert(Number.isFinite(p.s+p.z+p.yaw+p.speed+p.distance+p.lateral));
    assert(p.speed>=0&&p.speed<12.41);
    assert(Math.abs(p.lateral)<.554,'Excess lateral acceleration: '+p.lateral);
    if(prev){
      const d=Math.hypot((p.s-prev.s)*1.0009765625,p.z-prev.z);
      const v=(p.speed+prev.speed)*.5;
      const da=p.yaw-prev.yaw;
      accel=Math.max(accel,Math.abs(p.speed-prev.speed)/dt);
      lat=Math.max(lat,Math.abs(p.lateral));
      velocity=Math.max(velocity,Math.abs(d/dt-v));
      angular=Math.max(angular,Math.abs(Math.atan2(Math.sin(da),Math.cos(da)))/dt);
    }
    if(states.at(-1)!==p.state)states.push(p.state);
    prev=p;
    data.push([p.s,p.z,p.yaw,p.speed]);
  }
  assert(accel<.55&&lat<.55&&velocity<.009&&angular<.20,[accel,lat,velocity,angular].join(' '));
  if(name==='ride'){
    assert.deepEqual(states,['closing','outbound','turning','inbound','opening','arrived']);
    assert(path.duration>=240&&path.duration<=420);
    assert(path.length>=3000&&path.length<=4000);
    assert.equal(prev.s,quay.s);assert.equal(prev.z,quay.z);
    for(const t of [0,1,.22*path.duration,.5*path.duration,path.duration-.1,path.duration]){
      const sample=path.sample(t);
      assert(sample.progress>=0&&sample.progress<=1);
      assert(sample.gate>=0&&sample.gate<=1&&sample.ramp>=0&&sample.ramp<=1);
    }
  }
  log(name,'m',path.length.toFixed(3),'s',path.duration.toFixed(3),'peak |a|, |v²/r|, |yaw rate|, speed error',
    [accel,lat,angular,velocity].map(v=>v.toFixed(5)));
  payload[name]=data;
}
if(dump){
  process.stdout.write(JSON.stringify(payload));
}else{
  // Sweep a passenger vertically through the actual open gate. Both
  // glazing and solid hardware are included. The BVH sees the same
  // double-leaf translation as the shader when the door is open.
  const model=gannet(0,true);
  const {gate,ramp}=entry();
  gate.translate(-1.696,0,0);
  const geometry=[model.solid,model.glass,gate,ramp];
  const trees=geometry.map(g=>{
    const {position,leaf}=g.attributes;
    for(let i=0;i<position.count;i++){
      const d=leaf.getX(i);
      if(Math.abs(d)===1)position.setXYZ(i,position.getX(i)+d*doorwayTravel.along,
        position.getY(i),position.getZ(i)+doorwayTravel.out);
    }
    return new MeshBVH(g);
  });
  let clearance=Infinity,worst=null;
  for(let i=0;i<=240;i++){
    const p=boardingWalk.getPointAt(i/240);
    for(let j=0;j<15;j++){
      p.y=1.345+j*.091;
      for(const tree of trees){
        const d=tree.closestPointToPoint(p,{},0,.8)?.distance??1;
        if(d<clearance){clearance=d;worst=p.toArray()}
      }
    }
  }
  console.log('Walking distance',boardingWalk.getLength().toFixed(3),'minimum capsule clearance',clearance.toFixed(4),'at',worst);
  assert(clearance>.254);
  // Bearing shoes, pier and gate. Sample the actual generated plate in
  // world coordinates during heave, departure, arrival and folding.
  const hull=new Object3D(),p=new Vector3(),mat=new Matrix4(),moving=new Matrix4();
  const hinge=new Matrix4().makeTranslation(0,step.h,step.z);
  const inverse=hinge.clone().invert();
  let worstTip=0,maxSlope=0;
  const {position}=ramp.attributes;
  for(let i=0;i<=4000;i++){
    const t=i/20;
    const elapsed=i<200?routes.ride.duration-10+t:Math.max(0,t-190);
    const v=routes.ride.sample(elapsed);
    placeHull(v,hull,t,0);
    const angle=stepAngle(hull.matrixWorld,v.ramp);
    mat.makeRotationX(-angle).premultiply(hinge).multiply(inverse);
    if(i<200||i>3800){
      if(v.speed>.0001)assert(v.gate===1&&v.ramp===1);
      // The open gate is shifted aft in the BVH above.
      moving.makeTranslation(-1.696*v.gate,0,0).multiply(mat);
      assert(!trees[2].intersectsGeometry(ramp,moving),'Gate and plate crossed');
    }
    mat.premultiply(hull.matrixWorld);
    let minimum=Infinity;
    for(let k=0;k<position.count;k++){
      p.fromBufferAttribute(position,k).applyMatrix4(mat);
      if(p.z>=quay.edge)minimum=Math.min(minimum,toSHZ(p,p).y-WATER-quay.deck);
    }
    assert(minimum>-.00005,'Boarding plate crossed pier');
    if(v.ramp===0){
      maxSlope=Math.max(maxSlope,Math.abs(angle));
      worstTip=Math.max(worstTip,Math.abs(minimum));
    }
  }
  assert(worstTip<.00005&&maxSlope<.06);
  console.log('Boarding contact mm', (worstTip*1000).toFixed(4),'peak slope deg',(maxSlope*180/Math.PI).toFixed(3));
  const bytes=gunzipSync(read('flotilla/transfer.bin'));
  let offset=0;
  function check(g,name){
    if(!g)return;
    const count=g.attributes.position.count;
    for(const key of ['position','normal','pigment','coat','uv','leaf']){
      const field=g.attributes[key];assert.equal(field.count,count);
      assert(field.array.every(Number.isFinite),name+' '+key);
    }
    for(let i=0;i<count;i++){
      const attr=g.attributes.normal;
      const length=Math.hypot(attr.getX(i),attr.getY(i),attr.getZ(i));
      assert(Math.abs(length-1)<.0001,name+' normal '+i+' '+length);
    }
    assert(g.index.array.every(i=>i<count));
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    if(name?.beam){
      assert(max.y<=name.airDraft+.002&&min.y>=-name.draft-.002);
      assert(Math.max(-min.x,max.x)<=name.length*.5+.002);
      assert(Math.max(-min.z,max.z)<=name.beam*.5+.002,[name.kind,min.z,max.z].join(' '));
    }
  }
  for(const [key,build] of Object.entries(plans)){
    const kind=manifest.find(v=>v.plan===key);
    for(const lod of [0,1,2]){
      const model=build(lod,true);
      check(model.solid,kind);check(model.glass,kind);
      const count=bytes.readUInt32LE(offset);
      assert.equal(count,model.solid.attributes.position.count);
      const crop=bytes.subarray(offset+4,offset+4+4*count);
      assert(crop.some(v=>v>0)&&crop.some(v=>v===0));
      offset+=4+count*4;
      log(key,'LOD',lod,'triangles',(model.solid.index.count+(model.glass?.index.count||0))/3);
    }
  }
  assert.equal(offset,bytes.length);
  // Side signs must wind outwards and read left to right when seen
  // from their own side of the vessel. Back faces are culled on solid parts.
  for(const side of sides){
    const y=new Yard();
    y.sign(m.ink,[0,0,0],1,.2,side,0);
    const g=y.finish().solid,{position,normal,uv}=g.attributes;
    const [a,b,c]=Array.from(g.index.array.slice(0,3),i=>new Vector3().fromBufferAttribute(position,i));
    assert.ok(b.sub(a).cross(c.sub(a)).z*side>0);
    assert.ok(normal.getZ(0)*side>.99);
    assert.ok((position.getX(1)-position.getX(0))*side>0&&uv.getX(1)>uv.getX(0));
  }
  for(const g of Object.values(entry()))check(g);
  check(mooring());
  console.info('Vertex counts, material data, unit normals, bounds, transport and docking verified.');
}

// Browser stem register, existing riparian reservations and the same
// metric footprints as the built works. Include canopy radii separately
// from root flares. Rectangles are measured in the tangent frame, even
// on the upper shelf and at the switchback in the viaduct cut.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {decodeGrove} from '../../../src/grove/decode.js';
import {Y,groundQuat,toXYZ} from '../../../src/base/space.js';
import {Frame,works} from '../../../src/quay/works.js';
import {Barriers} from '../../../src/controls/physics.js';
import {spillway} from '../../../src/land/estate/yards/strand/spillway.js';
import {frameClock} from '../../../src/land/estate/yards/strand/watchpost.js';
import {posts} from '../../../src/land/estate/yards/strand/pergola.js';
import {GROVE} from '../../../src/grove/index.js';
import {measure} from '../survey.mjs';
import {district,pathDistance} from '../../../src/land/estate/yards/strand/plan.js';
import {civicFootprints} from '../../../src/civic/sites.js';

const survey=measure({river:true}),plan=district(survey),work=plan.works;
const {plants,river}=JSON.parse(readFileSync(process.env.SITES));
assert.ok(plants.length>1000&&river.length>200,'Capture watch --inventory first');
const trees=plants.map(p=>{
  const spec=GROVE[p.species];
  const r=spec.radius*p.size;
  const root=spec.trunk>.1?Math.max(.2,p.r):r;
  return {...p,r,root,source:'inland'};
});
for(const p of river)trees.push({...p,root:p.r,species:p.id,source:'bank'});
const issues=[],overhang=new Set();
function footprint(name,f,w,d,round=0){
  const inverse=f.mat.clone().invert();
  let minimum=1e6,bank=1e6,stem;
  for(const p of trees){
    const {x,z}=toXYZ(p.s,p.h,p.z).applyMatrix4(inverse);
    const distance=Math.hypot(Math.max(0,Math.abs(x)-w*.5+round),
      Math.max(0,Math.abs(z)-d*.5+round))-round;
    const gap=distance-p.r;
    if(p.source==='bank')bank=Math.min(bank,gap);
    if(gap<minimum){minimum=gap;stem=p}
    if(gap<0&&p.root<p.r)overhang.add(p);
    if(distance-p.root<.03)issues.push([name,p.species,p.source,p.s,p.z,distance-p.root]);
  }
  console.log(name,'crown',minimum.toFixed(3),stem.species,stem.s.toFixed(2),stem.z.toFixed(2),'bank',bank.toFixed(3));
}
for(const [i,tent] of work.tents.entries()){
  const {s,z,yaw,w,d}=tent;
  footprint('pitch-'+i,new Frame(s,survey.height(s,z),z,yaw),w+.489,d+.489);
}
footprint('reading',work.shelter.f,7.363,3.163);
footprint('dial',work.clock.f,2.126,2.126);
footprint('hull',work.berth.offset(-.143,0,0),7.987,2.542);
footprint('sprit',work.berth.offset(3.937,0,0),1.21,.503);
footprint('tiller',work.berth.offset(-3.91,0,0),.596,.331);
for(const site of [work.shelter,work.clock]){
  for(const [s,z] of site.benches)footprint('bench',new Frame(s,survey.height(s,z),z,site.f.a),
    ...civicFootprints.bench.slice(0,2));
}
for(const [i,{frame,width,depth}] of work.winders.entries())footprint('jack-'+i,frame,width,depth);
footprint('header',work.cistern.f,8.794,8.794,4.397);
footprint('gate',work.shade.offset(0,0,-.876),5.223,2.486);
for(const x of posts)for(const z of [-.639,-3.186])
  footprint('pergola',work.shade.offset(x,0,z),.372,.416);
const shade=work.shade.mat.clone().invert();
let retained=0;
for(const p of trees){
  const q=toXYZ(p.s,p.h,p.z).applyMatrix4(shade);
  if(Math.abs(q.x-11.457)>8.829||Math.abs(q.z+1.908)>1.754)continue;
  assert.ok(q.y+GROVE[p.species].height*p.size<2,'Plant through the brace');
  assert.ok(plan.surface.some(row=>row.kind===4&&pathDistance(row,p.s,p.z)<-.32),'Lost root well');
  retained++;
}
assert.equal(retained,3);
for(const [i,r] of work.bypass.reserve.entries())
  footprint('spill-'+i,new Frame(r.s,survey.height(r.s,r.z),r.z,r.angle),r.width,r.depth);

// Only three broad marks overlap. The tall plane shelters a bench,
// and the crown of one pear overhangs the edge of the spillway. Test
// both high-resolution crown variants against the built fabric.
const m=new Proxy({}, {get:()=>new T.MeshStandardMaterial()});
const app={land:survey,scene:new T.Scene(),quay:{m},barriers:new Barriers(),settings:{tier:2}};
const grouped=works(app);
const faces=frameClock(app,grouped,work.clock);
for(const f of faces)grouped.set(f).box(m.steel,0,0,.956,1.478,1.478,.147);
spillway(app,grouped,work.bypass);
for(const [s,z] of work.clock.benches)
  grouped.set(new Frame(s,survey.height(s,z),z,work.clock.f.a)).box(m.oak,0,.481,0,1.966,.989,.757);
grouped.commit();
const position=[],index=[],matrix=new T.Matrix4(),point=new T.Vector3();
for(const {mesh} of grouped.parts){
  const g=mesh.geometry;
  for(let j=0;j<mesh.count;j++){
    mesh.getMatrixAt(j,matrix);
    const start=position.length/3;
    for(let i=0;i<g.attributes.position.count;i++){
      point.fromBufferAttribute(g.attributes.position,i).applyMatrix4(matrix);
      position.push(...point.toArray());
    }
    for(const k of g.index.array)index.push(start+k);
  }
}
const form=new T.BufferGeometry();
form.setAttribute('position',new T.Float32BufferAttribute(position,3));form.setIndex(index);
const tree=new MeshBVH(form);
const crowns=await decodeGrove(readFileSync('public/grove/grove.bin'));
let variants=0;
for(const p of overhang){
  const rot=groundQuat(p.s).multiply(new T.Quaternion().setFromAxisAngle(Y,p.theta));
  matrix.compose(toXYZ(p.s,p.h,p.z),rot,new T.Vector3().setScalar(p.size));
  for(let i=0;i<GROVE[p.species].variants;i++){
    const crown=crowns.get(p.species+i+'-0');
    crown.boundsTree??=new MeshBVH(crown);
    assert.ok(!tree.intersectsGeometry(crown,matrix),'Crown conflict at '+p.s+','+p.z+' form '+i);
    variants++;
  }
}

// Verify underfoot material and elevation variation on each
// approach. Seated feet and the windbreak stand on the same hardscape.
const stands=[...work.clock.benches,...work.shelter.benches];
let probes=0,worst=.0;
for(const q of [work.shelter,work.clock])for(const [s,z] of q.benches){
  const f=new Frame(s,survey.height(s,z),z,q.f.a);
  for(let i=-16;i<=16;i++)for(let j=-8;j<=8;j++){
    const p=f.intrinsic(i*.975/16,0,j*.37/8);
    const y=survey.height(p.x,p.z);
    worst=Math.max(worst,Math.abs(y-p.y));
    assert.ok(plan.surface.some(row=>row.kind<=3&&pathDistance(row,p.x,p.z)<0),'Unsupported seat');
    probes++;
  }
}
console.log({retained,overhang:overhang.size,variants,stems:plants.length,bank:river.length,seats:stands.length*2,probes,worst});
assert.ok(worst<.013,'Uneven seat pad');
assert.deepEqual(issues,[]);

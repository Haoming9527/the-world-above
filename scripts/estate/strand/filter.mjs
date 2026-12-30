// Run the real construction and water schedule outside the renderer.
// Only the canvas for the print is omitted. All surfaces, instancing,
// attachments and obstacles use the production dimensions and survey.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {measure} from '../survey.mjs';
import {createSurfaces} from '../../../src/surfaces/index.js';
import {createFieldSurfaces} from '../../../src/fieldmats/index.js';
import {architecture} from '../../../src/quay/finish.js';
import {works} from '../../../src/quay/works.js';
import {Barriers} from '../../../src/controls/physics.js';
import {pool,sight} from '../../../src/land/estate/yards/strand/pool.js';
import {buildConduit} from '../../../src/land/estate/yards/strand/sluices.js';
import {conduit,wellLane} from '../../../src/land/estate/yards/strand/conduit.js';
import {distribution} from '../../../src/land/estate/yards/strand/distribution.js';
import {sedges} from '../../../src/land/estate/yards/strand/sedges.js';
import {cutting} from '../../../src/land/estate/yards/strand/scarp.js';
import {district,pathDistance} from '../../../src/land/estate/yards/strand/plan.js';
import {conduitStairs} from '../../../src/land/estate/yards/strand/stair.js';
import {drainagePlan,occupied} from '../../../src/land/estate/yards/strand/drainage.js';
import {filters} from '../../../src/audio/district.js';

const loader={load:()=>new T.Texture()};
const field=createFieldSurfaces(loader);
const m=architecture({surface:createSurfaces(loader),field});
m.brick=field('brick',{color:0xe5d9d0});
const actions=new Map(),survey=measure({river:true});
const app={scene:new T.Scene(),land:survey,time:{hour:0},shadows:new Set(),
  quay:{m},camera:new T.PerspectiveCamera(),barriers:new Barriers(),settings:{tier:2},
  actions:{add(a){actions.set(a.id,a)}}};
const ctx=new Proxy({},{get:(t,k)=>t[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const kit=works(app);
const build=buildConduit(app,kit);
delete globalThis.document;
app.ward={access:{register(){}}};
const omit=build.exclude.concat(conduitStairs(app,kit));
const landings=district(survey).surface;
const under=occupied(landings,omit);
const complete=drainagePlan(survey.height).plates;
const retained=drainagePlan(survey.height,landings,omit).plates;
const keys=plates=>plates.filter(p=>p.kind==='key').length;
assert.equal(complete.length-retained.length,keys(complete)-keys(retained));
for(const {f,kind} of retained)if(kind==='key'){
  const p=f.intrinsic(0,0,0);
  assert.ok(!under(p.x,p.z));
}
console.log({pitching:keys(complete),retained:keys(retained),castings:retained.length});
kit.commit();
const {plans,instrument}=build;
assert.equal(plans.length,5);
assert.equal(plans.reduce((n,p)=>n+p.n,0),18);
const {datum,line,bob,liquid}=instrument,control=actions.get('night-store');
assert.ok(control);
const {point,inspect:{eye,target,up}}=control;
app.camera.position.copy(eye);
assert.ok(control.enabled());
app.camera.position.copy(datum.point(0,0,-.41));
assert.ok(!control.enabled());
app.camera.position.copy(eye);
assert.ok(target.distanceTo(point)<.03&&up.length()>.9999);
const pose=datum.intrinsic(0,0,1.64);
pose.y=survey.height(pose.x,pose.z);
assert.ok(app.barriers.resolve(pose.clone()).distanceTo(pose)<.00001);

// Integrate a solar day and check the fluid and glass independently
// at each point where the transfer regime changes.
let tank=sight(0).level,drawn=0,inflow=0,discrepancy=0;
for(let j=0;j<86400;j++){
  const {draw,fill}=sight((j+.5)/3600);
  assert.equal(draw*fill,0);
  drawn+=draw;inflow+=fill;
  tank+=(fill-draw)/pool.area;
  const spec=sight((j+1)/3600);
  discrepancy=Math.max(discrepancy,Math.abs(spec.level-tank));
  if(j%60!==59)continue;
  app.time.hour=(j+1)/3600;
  instrument.update(app.camera);
  assert.ok(Math.abs(line.position.y-tank+1.59)<1e-6);
  assert.ok(Math.abs(liquid.position.y+liquid.scale.y*.5-bob.position.y)<1e-7);
  assert.ok(Math.abs(liquid.position.y-liquid.scale.y*.5+.416)<1.e-7);
  assert.ok(Math.abs(bob.position.y)+.021<.405);
}
assert.ok(discrepancy<1e-7);
assert.ok(Math.abs(drawn-(pool.high-pool.low)*pool.area)<1e-5&&Math.abs(drawn-inflow)<1e-5);
assert.ok(drawn>90);
console.log({inflow,drawn,discrepancy});

const walls=plans.map(p=>{
  const centre=p.frame.intrinsic(0,0,-p.depth*.5);
  return {s:centre.x,z:centre.z,c:Math.cos(p.angle),si:Math.sin(p.angle),w:p.width,d:p.depth,r:0};
});
let cover=Infinity,bench=Infinity,front=Infinity;
for(const p of plans){
  const {frame,width,depth,bottom,h,style,span,spring,rise,sill}=p;
  const crown=style===2?.421:.304;
  assert.ok(spring+rise+crown<h-(style===4?.391:.29)&&span>2*rise);
  const pipe=distribution(p);
  if(pipe){
    assert.ok(pipe.y-pipe.r>spring+rise+crown);
    assert.ok(pipe.z-pipe.r*1.47>.276);
    assert.equal(pipe.bend*.36,pipe.r);
    if(style===3)for(const [i,a] of [-1,1].entries()){
      const point=frame.point(a*pipe.end,i?.651:.647,pipe.z);
      assert.ok(point.distanceTo(filters[i])<.00001);
    }
  }
  for(let j=0;j<=24;j++)for(let k=0;k<=90;k++){
    const u=(k/90-.5)*width,v=-j*depth/24;
    const foot=frame.intrinsic(u,bottom,v),roof=frame.intrinsic(u,h,v);
    cover=Math.min(cover,survey.height(foot.x,foot.z)-foot.y);
    bench=Math.min(bench,roof.y-survey.height(roof.x,roof.z));
    if(!j){
      const nose=frame.intrinsic(u,sill+.229,.29);
      front=Math.min(front,nose.y-survey.height(nose.x,nose.z));
    }
  }
}
console.log({cover,bench,front});
assert.ok(cover>.311&&bench>.114&&front>.113);
assert.ok(plans[3].width*plans[3].depth>pool.area);
const matrix=new T.Matrix4(),bounds=new T.Box3(),pip=[];
let count=0;
for(const {mesh} of kit.parts){
  if(!mesh.isInstancedMesh)continue;
  const g=mesh.geometry;
  if(!g.boundingBox)g.computeBoundingBox();
  const t=g.attributes.position;
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);
    bounds.copy(g.boundingBox).applyMatrix4(matrix);
    assert.ok(matrix.determinant()>0&&Number.isFinite(bounds.min.x+bounds.max.y+bounds.min.z));
    if(mesh.name.includes(' · elbow '))pip.push({matrix:matrix.clone(),t});
    count++;
  }
}
assert.equal(pip.length,4);
assert.equal(kit.count,count);
console.log({count,parts:kit.parts.length,obstacles:app.barriers.items.length});
const vertex=new T.Vector3();
let error=0;
const elbowPlans=plans.filter(p=>distribution(p));
for(const [q,{matrix,t}] of pip.entries()){
  const p=elbowPlans[q>>1],side=q&1?1:-1;
  const {r,end,z,bend,y}=distribution(p);
  for(let i=0;i<t.count;i++){
    const a=i%17;
    if(a!==0&&a!==16)continue;
    vertex.fromBufferAttribute(t,i).applyMatrix4(matrix).applyMatrix4(p.frame.mat.clone().invert());
    const u=side*vertex.x;
    const plane=a===0?vertex.y-y+bend:u-end+bend;
    const radius=Math.hypot(vertex.z-z,a===0?u-end:vertex.y-y);
    error=Math.max(error,Math.abs(radius-r),Math.abs(plane));
  }
}
console.log({joinErrorMM:error*1000});
assert.ok(error<.00005);

const {surface}=district(survey);
const pavement=surface.filter(p=>p.kind<=3);
let root=Infinity,edgeClearance=Infinity,tallest=0;
const tussocks=sedges(survey.height,surface,omit,(f,size)=>{
  const {x,y,z}=f.intrinsic(0,0,0);
  root=Math.min(root,survey.height(x,z)-y);
  tallest=Math.max(tallest,size.y*.92);
  for(const slab of pavement){
    const gap=pathDistance(slab,x,z)-.635*size.x;
    edgeClearance=Math.min(edgeClearance,gap);
  }
});
console.log({tussocks,edgeClearance,root,tallest});
assert.ok(root>.025&&edgeClearance>.064&&tallest<.595);
let visited=0;
const paths=[];
for(const lane of [conduit,wellLane]){
  let length=0,maxGrade=0,margin=1e3,edge=-1e3;
  for(let i=1;i<lane.length;i++){
    const [a,b]=lane[i-1],[c,d]=lane[i];
    const len=Math.hypot(c-a,d-b),n=Math.ceil(len/.049);
    length+=len;
    for(let j=0;j<=n;j++){
      const u=a+(c-a)*j/n,v=b+(d-b)*j/n;
      const [x,z]=cutting(u,v);
      const grade=(survey.height(...cutting(u+.07*(c-a)/len,v+.07*(d-b)/len))-
        survey.height(...cutting(u-.07*(c-a)/len,v-.07*(d-b)/len)))/.14;
      maxGrade=Math.max(maxGrade,Math.abs(grade));
      let dist=1e3;
      for(const p of pavement)dist=Math.min(dist,pathDistance(p,x,z));
      edge=Math.max(edge,dist);
      for(const p of walls)margin=Math.min(margin,pathDistance(p,x,z));
      for(const du of [-.43,0,.43]){
        const [s,t]=cutting(u+(d-b)*du/len,v-(c-a)*du/len);
        const pos=new T.Vector3(s,survey.height(s,t),t);
        assert.ok(app.barriers.resolve(pos.clone()).distanceTo(pos)<.00001);
        paths.push(pos);
      }
      visited++;
    }
  }
  console.log({length,margin,edge,maxGrade});
  assert.ok(maxGrade<.171&&margin>.96&&edge<-.96);
}
assert.ok(visited>3100);
if(process.env.SITES){
  const {solids,plants}=JSON.parse(readFileSync(process.env.SITES));
  const fixed=new Barriers();
  for(const obstacle of solids){
    const {x,z,r,a,b,c,s,low,high}=obstacle;
    if(r)fixed.post(x,z,r,low,high);
    else fixed.box(x,z,2*a,2*b,low,high,Math.atan2(s,c));
  }
  for(const p of paths)assert.ok(fixed.resolve(p.clone()).distanceTo(p)<.0001);
  const occupied=plants.filter(t=>t.species!=='grass'&&t.s>247&&t.s<434&&t.z< -285);
  let margin=Infinity;
  for(const t of occupied)for(const p of walls){
    margin=Math.min(margin,pathDistance(p,t.s,t.z)-t.size*(t.species==='shrub'?1.1:1.85));
  }
  console.log({walkSamples:paths.length,plants:occupied.length,margin});
  assert.ok(occupied.length>10&&margin>0);
}

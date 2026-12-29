// Exercise the production crossing shader independently of screen depth.
// The reference intersections use the actual triangles rendered in the
// long view, including the vertical edges of the deck and both ribs.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {launch} from '../../tests/browser.mjs';
import {fixture} from '../fold/fixture.mjs';
import {survey} from '../fold/survey.mjs';
import {S,Z,LENGTH,grade,arcStart,arcEnd} from '../../src/fold/route.js';
import {ribHeight,ribOffset} from '../../src/fold/span.js';
import {alignment} from '../../src/ways/alignment.js';
import {archForm} from '../../src/ways/arch.js';
import {structure} from '../../src/ways/crossing.js';
import {finishes} from '../../src/ways/surfaces.js';
import {WATER,toXYZ,toSHZ,upAt,tangentAt,rng} from '../../src/base/space.js';

const app=fixture(survey()),f=finishes(app);
const roads=JSON.parse(readFileSync('public/network/bridges.json'));
const spindle={
  id:'spindle',length:LENGTH,ds:0,dz:-1,S:(t,x=0)=>S+x,Z,radius:3.598,grade,
  from:(s,z)=>[Z(0)-z,s-S],
  arch:{start:arcStart,end:arcEnd,h:ribHeight,q:t=>ribOffset(ribHeight(t))},
  mesh:app.bridge.group.getObjectByName('Long span')
};
const crossings=[spindle];
for(const road of roads){
  const r=alignment(road,()=>-5.5);
  const a=archForm(r);
  if(a)r.arch={...a,h:t=>r.grade(t)+a.reach(t),q:t=>a.line(a.reach(t))};
  r.mesh=structure(app,app.scene,r,f).basic[0];
  crossings.push(r);
}
const seed=Number(process.env.RIVER_SEED||51843);
const rand=rng(seed);
const records=[],tests=[];
const target=new T.Vector3(),chart=new T.Vector3();
const beam=new T.Ray(),above=new T.Vector3(),arm=new T.Vector3();
function reference(r,p){
  toSHZ(p,chart);
  const [t,q]=r.from(chart.x,chart.z),y=r.grade(t),a=r.arch;
  if(a&&t>=a.start-.04&&t<=a.end+.04&&Math.abs(chart.y-a.h(t))<.56&&
    Math.abs(Math.abs(q)-a.q(t))<.72)return 'arch';
  if(chart.y-y>.86)return 'rail';
  return 'deck';
}
for(const r of crossings){
  const bvh=new MeshBVH(r.mesh.geometry);
  const hit=ray=>bvh.raycastFirst(ray,T.DoubleSide,.001,315);
  const {length:l,arch}=r;
  for(const mode of ['through','deck','arch','oblique','skip']){
    if(mode==='arch'&&!arch)continue;
    for(let j=0;j<1200;j++){
      const side=rand()<.5?-1:1;
      const t=mode==='arch' ? rand(arch.start+1,arch.end-1):rand(7,l-7);
      const q=mode==='arch'?side*arch.q(t):rand(-.93,.93)*r.radius;
      let h=r.grade(t)-(r===spindle ? .224 : 1.48);
      if(mode==='arch')h=arch.h(t);
      if(mode==='through'||mode==='oblique')h+=rand(-3.6,7.4);
      if(mode==='skip')h+=rand(4.5,12.5);
      toXYZ(r.S(t,q),h,r.Z(t,q),target);
      const dist=rand(6,96),skew=mode==='oblique'?rand(1.8,15.6):rand(.0,1.8);
      const cross=dist/Math.hypot(1,skew)*side;
      const station=t+(rand()<.5?-1:1)*cross*skew;
      const s=r.S(station,cross),z=r.Z(station,cross);
      toXYZ(s,WATER,z,beam.origin);
      beam.direction.subVectors(target,beam.origin).normalize();
      upAt(s,above);
      if(beam.direction.dot(above)<.021)continue;
      const truth=hit(beam);
      const kind=truth?reference(r,truth.point):'water';
      if(kind==='rail')continue;
      const distance=truth?truth.distance:315;
      const finite=[...beam.origin.toArray(),0,...beam.direction.toArray(),315];
      records.push(...finite);
      tests.push({name:r.id,mode,kind,distance});
      if(mode==='deck'&&truth&&j%8===0){
        finite[7]=.3*distance;
        records.push(...finite);
        tests.push({name:r.id,mode:'blocked',kind:'water',distance:315});
      }
      // Compare partial angular coverage with a deterministic integral of
      // the triangle visibility over a Gaussian distribution of facet slopes.
      if(j%16!==1||mode==='oblique'||mode==='skip')continue;
      const old=beam.direction.clone(),incidence=old.clone().reflect(above),normal=new T.Vector3();
      const sigma=rand(.009,.043),N=128;
      tangentAt(s,arm);
      let visible=0;
      for(let k=0;k<N;k++){
        const angle=k*2.399963229728653;
        const radius=sigma*Math.sqrt(-Math.log((k+.5)/N));
        normal.copy(above).addScaledVector(arm,Math.cos(angle)*radius);
        normal.z+=Math.sin(angle)*radius;
        beam.direction.copy(incidence).reflect(normal.normalize());
        const cross=hit(beam);
        if(cross&&reference(r,cross.point)!=='rail')visible++;
      }
      finite[7]=315;finite[3]=sigma;
      records.push(...finite);tests.push({name:r.id,mode:'rough',kind,distance,coverage:visible/N});
    }
  }
  // Distributed cosine-weighted sky rays over the hemisphere above the
  // water. Test near the ends, at the crown, under and beyond the edges.
  for(const a of [.092,.23,.434,.52,.76,.895])for(const across of [-2.2,-1,-.5,0,.33,.86,1.1,2.3]){
    const t=a*l,s=r.S(t,across*r.radius),z=r.Z(t,across*r.radius);
    toXYZ(s,WATER,z,beam.origin);upAt(s,above);tangentAt(s,arm);
    let blocked=0;
    const n=1536;
    for(let k=0;k<n;k++){
      const angle=k*2.399963229728653,radial=Math.sqrt((k+.5)/n);
      beam.direction.copy(above).multiplyScalar(Math.sqrt(1-radial*radial));
      beam.direction.addScaledVector(arm,radial*Math.cos(angle));
      beam.direction.z+=radial*Math.sin(angle);
      const cross=hit(beam);
      if(cross&&reference(r,cross.point)!=='rail')blocked++;
    }
    records.push(...beam.origin.toArray(),0,...above.toArray(),315);
    tests.push({name:r.id,mode:'sky',kind:'water',distance:315,coverage:blocked/n});
  }
}

const server=await createServer({server:{host:'127.0.0.1',port:0,strictPort:false,hmr:false},logLevel:'error'});
await server.listen();
const {page,browser,errors}=await launch({url:null,wait:false});
try{
  const base='http://127.0.0.1:'+server.httpServer.address().port+'/';
  await page.route('**/canal-probe',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8>'}));
  await page.route('**/rays.bin',r=>r.fulfill({contentType:'application/octet-stream',body:Buffer.from(new Float32Array(records).buffer)}));
  await page.goto(base+'canal-probe');
  const output=await page.evaluate(async()=>{
    const {evaluate}=await import('/scripts/river/measure.js');
    const fields=await evaluate();
    let binary='';
    const u=new Uint8Array(fields.buffer);
    for(let j=0;j<u.length;j+=49152)binary+=String.fromCharCode(...u.subarray(j,j+49152));
    return btoa(binary);
  });
  assert.deepEqual(errors,[]);
  const file=Buffer.from(output,'base64');
  const raw=new Float32Array(file.buffer,file.byteOffset,file.length/4);
  const group={};
  for(const [i,t] of tests.entries()){
    const cover=t.mode==='sky'?Math.max(0,(1-raw[4*i+2])/.945):raw[4*i],range=raw[4*i+1];
    assert(cover>=0&&cover<=1.001&&Number.isFinite(range)&&Number.isFinite(raw[4*i+2])&&Number.isFinite(raw[4*i+3]));
    const key=t.mode==='sky'||t.mode==='rough'||t.mode==='blocked'?t.mode:t.kind;
    const ok=t.kind==='water'?cover<.5:cover>=.5;
    for(const name of [t.name,'*']){
      const rows=group[name]??={};
      const row=rows[key]??={n:0,ok:0,near:0,error:0,deltas:[]};
      row.n++;row.ok+=ok;
      if(range<315&&t.kind!=='water'){
        const err=Math.abs(range-t.distance);
        row.near+=err<Math.max(1,t.distance*.10);
        row.deltas.push(err);
      }
      row.error+=Math.abs(cover-(t.coverage??Number(t.kind!=='water')));
    }
  }
  const percent=r=>r?+(100*r.ok/r.n).toFixed(2):'—';
  const mae=r=>+(r.error/r.n).toFixed(5);
  console.log('Visibility agreement in percent and mean absolute coverage error by bridge. Seed',seed);
  console.table(Object.entries(group).map(([name,s])=>({name,deck:percent(s.deck),arch:percent(s.arch),
    open:percent(s.water),occluder:percent(s.blocked),rough:mae(s.rough),sky:mae(s.sky)})));
  const all=group['*'];
  for(const [name,r] of Object.entries(all)){
    console.log(name,r.n,'tests');
    if(name!=='deck'&&name!=='arch')continue;
    const d=r.deltas.sort((a,b)=>a-b);
    console.log(name,'median absolute distance error',d[Math.floor(d.length/2)],'m');
    assert(r.near>.93*r.n);
  }
  assert.equal(Object.keys(group).length,11);
  assert.equal(all.blocked.ok,all.blocked.n);
  assert.equal(all.sky.n,480);
  assert(all.rough.n>1550&&all.arch.n>5700&&all.deck.n>20500&&all.water.n>19500);
  assert(percent(all.deck)>99&&percent(all.arch)>99&&percent(all.water)>98.5);
  assert(mae(all.rough)<.036&&mae(all.sky)<.017);
  for(const r of Object.values(group)){
    assert(percent(r.deck)>97.6&&percent(r.water)>97);
    assert(!r.arch||percent(r.arch)>97);
    assert(mae(r.rough)<.065&&mae(r.sky)<.029);
  }
}finally{await browser.close();await server.close()}

// Static hydrostatics for the shared catamaran. Clip the actual rendered
// plating to a horizontal waterline in vessel space and integrate vertical
// columns. The bridge deck and fittings must not count as displaced volume.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Object3D,Vector3} from 'three';
import {Yard} from '../../src/flotilla/yard.js';
import {WATER,toSHZ} from '../../src/base/space.js';
import {manifest} from '../../src/flotilla/models.js';
import {twin} from '../../src/flotilla/gannet.js';
import {express,navigation,placeHull} from '../../src/flotilla/navigation.js';

class Plating extends Yard {
  box(){}
  rod(){}
}

function submerged(points,h){
  const clipped=[];
  for(let i=0;i<3;i++){
    const p=points[i],q=points[(i+1)%3];
    if(p[1]<=h)clipped.push(p);
    if((p[1]<=h)===(q[1]<=h))continue;
    const t=(h-p[1])/(q[1]-p[1]);
    clipped.push([p[0]+(q[0]-p[0])*t,h,p[2]+(q[2]-p[2])*t]);
  }
  return clipped;
}

function measure(g,h){
  const xyz=g.attributes.position.array,ix=g.index.array;
  const point=i=>xyz.subarray(ix[i]*3,ix[i]*3+3);
  let waterplane=0,volume=0,momentX=0,momentZ=0,draft=0,port=0;
  for(let i=0;i<ix.length;i+=3){
    const hull=submerged([point(i),point(i+1),point(i+2)],h);
    for(let j=1;j+1<hull.length;j++){
      const a=hull[0],b=hull[j],c=hull[j+1];
      const area=.5*((b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]));
      const da=h-a[1],db=h-b[1],dc=h-c[1],d=da+db+dc;
      const displaced=area*d/3;
      const moment=k=>area*((a[k]+b[k]+c[k])*d+a[k]*da+b[k]*db+c[k]*dc)/12;
      draft=Math.max(draft,da,db,dc);
      waterplane+=area;
      volume+=displaced;
      if(a[2]<0)port+=displaced;
      momentX+=moment(0);
      momentZ+=moment(2);
    }
  }
  return {draft,volume,port,waterplane,x:momentX/volume,z:momentZ/volume};
}

const result=[];
let shell;
for(const lod of [0,1,2]){
  const yard=new Plating(lod);
  twin(yard);
  const g=yard.finish().solid;
  if(lod===0)shell=g;
  const h=.001,level=measure(g,0);
  const slope=(measure(g,h).volume-measure(g,-h).volume)/(2*h);
  assert.ok(level.volume>0&&level.waterplane>0);
  assert.ok(Math.abs(level.waterplane-slope)<.01);
  assert.ok(Math.abs(level.volume-2*level.port)<1e-5);
  assert.ok(Math.abs(level.z)<1e-5);
  assert.ok(Math.abs(level.draft-express.draft)<1e-5);
  result.push(level);
  console.log('LOD',lod,Object.fromEntries(Object.entries({...level,kgPerCm:level.waterplane*10})
    .map(([k,v])=>[k,Number(v.toFixed(5))])));
}
for(const level of result.slice(1)){
  assert.ok(Math.abs(level.volume/result[0].volume-1)<.01);
  assert.ok(Math.abs(level.waterplane/result[0].waterplane-1)<.01);
  assert.ok(Math.abs(level.x-result[0].x)<.01);
}

// Running trim against the actual cylindrical still-water surface.
// Use both edges of every planked deck station and the lowest point of
// every demi-hull station. The animated wake is outside this check.
const deck=new Map(),keel=new Map();
const {position,coat}=shell.attributes;
for(let i=0;i<position.count;i++){
  const p=new Vector3().fromBufferAttribute(position,i);
  if(p.z===0)continue;
  const key=p.x+':'+Math.sign(p.z);
  if(p.y<0&&(!keel.has(key)||p.y<keel.get(key).y))keel.set(key,p);
  if(Math.round(coat.getZ(i)*255)===5&&(!deck.has(key)||Math.abs(p.z)>Math.abs(deck.get(key).z))){
    deck.set(key,p);
  }
}
assert.ok(deck.size>=100&&keel.size>=90);
const routes=navigation(JSON.parse(readFileSync(new URL('../../public/geography/river.json',import.meta.url))));
const body=new Object3D(),point=new Vector3();
function height(p){
  point.copy(p).applyMatrix4(body.matrixWorld);
  return toSHZ(point,point).y-WATER;
}
for(const v of manifest.filter(ship=>ship.kind==='express')){
  const course=routes[v.loop||'ride'],n=Math.ceil(course.duration*10);
  let freeboard=Infinity,immersed=Infinity,deepest=0;
  for(let i=0;i<=n;i++){
    const t=i*course.duration/n;
    placeHull(course.sample(t+(v.offset||0)*course.duration),body,t,v.number);
    for(const p of deck.values())freeboard=Math.min(freeboard,height(p));
    for(const p of keel.values()){
      const depth=-height(p);
      immersed=Math.min(immersed,depth);
      deepest=Math.max(deepest,depth);
    }
  }
  assert.ok(freeboard>0&&immersed>0);
  console.log(v.name,n+1,'poses. Minimum deck clearance, keel immersion range (m)',
    [freeboard,immersed,deepest].map(x=>x.toFixed(5)).join(' '));
}

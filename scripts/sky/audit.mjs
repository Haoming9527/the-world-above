import assert from 'node:assert/strict';
import {Vector3,Box3} from 'three';
import {source} from '../tracks/survey.mjs';
import {plan,ground,forest,streets,sector,readBarriers,rect,segment} from './site-grid.mjs';
import {plot,species} from '../../src/forest/plan.js';
import {decodeGrove} from '../../src/grove/decode.js';
import {trees,species as gardens} from '../../src/land/estate/trees.js';
import {Barriers,BODY} from '../../src/controls/physics.js';

import {supportRings,registerPads,taper,tube} from '../../src/sky/anchors.js';
import {serviceTrails,access,inspectionWalk} from '../../src/sky/access.js';
import {C,TAU,R,L,wrap,toXYZ,toSHZ} from '../../src/base/space.js';
import {aperture} from '../../src/base/day.js';
import {streetAt} from '../../src/ways/survey.js';

const barriers=readBarriers(process.argv[2]);
const min={},count={};
function record(type,id,value){
  assert.ok(Number.isFinite(value),type+' nonfinite at '+id);
  if(!min[type]||min[type].value>value)min[type]={id,value};
}
const feet=plan.flatMap(n=>n.pair);
assert.equal(plan.length,48);
assert.equal(feet.length,96);
assert.equal(new Set(feet.map(f=>f.code)).size,96);
const post=new Barriers();
registerPads(plan,post);

// Test every direction, including the duplicated collision cells at the seam.
const runs=serviceTrails(plan),ways=streets(runs),old=streets([]);
function active(a){
  let n=0;
  for(let j=0;j<a.marks;j++){
    const i=(a.items+j)*4;if(a.xy[i+2]||a.xy[i+3])n++;
  }
  return n;
}
assert.equal(active(old),active(ways),'Changed amenity reservations');
assert.ok(ways.max<=255);
count.serviceSegments=runs.length;
count.activeAmenities=active(ways);
count.padSweeps=0;
const p=new Vector3();
for(const f of feet){
  for(let i=0;i<96;i++){
    const a=TAU*i/96,dx=Math.sin(a),dz=Math.cos(a);
    for(const distance of [f.r+.021,f.r-.162,f.r-1.04,.71,0.]){
      const x=wrap(f.x+dx*distance/(1-f.h/R),C),z=f.z+dz*distance;
      const h=ground(x,z);
      p.set(x,h,z);post.resolve(p);
      const edge=Math.hypot((R-h)*Math.sin((p.x-f.x)/R),p.z-f.z);
      record('walk',f.code,edge-.97*f.r-BODY*(1-f.level/R));
      assert.ok(edge>=.97*f.r+.15,f.code+' inside pad');
      count.padSweeps++;
    }
    const x=f.x+dx*(f.r+.32)/(1-f.h/R),z=f.z+dz*(f.r+.32);
    assert.ok(streetAt(ways,x,z)>=0,f.code+' incomplete apron');
  }
  const x=f.x+Math.sin(f.bearing)*(f.r+.1)/(1-f.h/R);
  const z=f.z+Math.cos(f.bearing)*(f.r+.1);
  assert.ok(streetAt(ways,x,z)>=0,f.code+' isolated access');
  assert.ok(f.level-f.high>1.9);
}

// Use both decoded crown variants at every LOD. The circumscribed radius
// covers all rotations. Bound every term in the wind animation independently.
const models=await decodeGrove(source('grove/grove.bin')),bounds={};
for(const [key,g] of models){
  const b=bounds[key.slice(0,-3)]??={radius:0,height:0};
  const a=g.attributes.position;
  for(let i=0;i<a.count;i++){
    b.radius=Math.max(b.radius,Math.hypot(a.getX(i),a.getZ(i)));
    b.height=Math.max(b.height,a.getY(i));
  }
}
const wind=.081*Math.hypot(.75,.64)*1.69+.021+.036;
const crowns=[];
const ringSoil=[],ringWood=[],ringHomes=[];
for(const [k,[z,r]] of supportRings.entries()){
  const h=R-r-17.79;
  let lo=Infinity,roof=Infinity;
  for(let j=-16384;j<16384;j++)for(let q=-15;q<=15;q++)lo=Math.min(lo,h-ground(j*C/32768,z+q));
  for(const b of barriers)if(Math.abs(b.z-z)<17+(b.r??Math.hypot(b.a,b.b)))roof=Math.min(roof,h-b.high);
  ringSoil.push(lo);ringHomes.push(roof);ringWood.push(Infinity);
}
function tree(x,z,name,w,h){
  const b=bounds[name],r=w*b.radius+wind;
  const y=ground(x,z),top=h*b.height+y+wind;
  for(const [k,[station,rad]] of supportRings.entries()){
    if(Math.abs(z-station)>17+r)continue;
    ringWood[k]=Math.min(ringWood[k],R-rad-17.79-top);
  }
  if(Math.abs(wrap(x,C/12))<275&&supportRings.some(([d])=>Math.abs(z-d)<136))
    crowns.push({x,z,y,h:top,r});
}
for(let i=0;i<forest.length;i++)if(forest[i]){
  const {s,z,w,h,kind}=plot(i,forest[i]);
  tree(s,z,species[kind],w,h);
}
for(let i=0;i<trees.byteLength;i+=6){
  const family=gardens[trees.getUint8(i+4)],scale=trees.getUint8(i+5)/159;
  tree(trees.getInt16(i,true)/3,trees.getInt16(i+2,true)/3,family,scale,scale);
}
assert.ok(Math.min(...ringSoil,...ringWood,...ringHomes)>25);
count.nearbyCrowns=crowns.length;

// Check the fixture graph for unsupported pieces before instancing. The
// conservative bounds include fasteners and their overlapping weld seats.
count.fixtures=0;
for(const f of feet){
  const parts=[];
  const register=(center,extents)=>{
    const bounds=new Box3().setFromCenterAndSize(center,extents.clone().multiplyScalar(2));
    const v=center.clone().sub(f.slab);
    const y=v.dot(f.up),half=Math.abs(f.up.x)*extents.x+Math.abs(f.up.y)*extents.y;
    const d=Math.hypot(v.dot(f.across),v.z)-extents.length();
    const attached=(y-half<=.001&&d<=.979*f.r)||(y-half<=.411&&d<=.864*f.r)||d<=tube*f.r;
    parts.push({bounds,attached});
  };
  access({
    box(center,axes,w,h,d){
      const half=new Vector3();
      for(const [i,size] of [w,h,d].entries()){
        const {x,y,z}=axes[i];
        half.addScaledVector(new Vector3(Math.abs(x),Math.abs(y),Math.abs(z)),size*.5);
      }
      register(center,half);
    },
    rod(a,b,r){
      const center=a.clone().lerp(b,.5);
      const {x,y,z}=a.clone().sub(center);
      register(center,new Vector3(Math.abs(x)+r,Math.abs(y)+r,Math.abs(z)+r));
    },
    transverse(a,b,n,w,h){
      const center=a.clone().lerp(b,.5);
      const {x,y,z}=a.clone().sub(center);
      register(center,new Vector3(Math.abs(x)+w,Math.abs(y)+h,Math.abs(z)+w));
    }
  },f);
  const queue=parts.filter(o=>o.attached);
  for(let j=0;j<queue.length;j++)for(const part of parts){
    if(!part.attached&&queue[j].bounds.intersectsBox(part.bounds)){
      part.attached=true;
      queue.push(part);
    }
  }
  assert.equal(queue.length,parts.length,f.code+' disconnected service hardware');
  count.fixtures+=parts.length;
}

// Endpoints of the highest guard rail and both toes must terminate inside
// the masts. Test each against the actual shear in its own local section.
count.crosswalk=0;
for(const site of plan){
  const check=(f,p)=>{
    const v=f.head.clone().sub(f.foot),q=p.clone().sub(f.foot);
    const t=q.dot(f.up)/v.dot(f.up);
    const inner=tube*f.r*(1+(taper-1)*t);
    const inset=inner-q.addScaledVector(v,-t).length();
    record('guardRailInset',f.code,inset);
    assert.ok(inset>0,f.code+' unsupported bridge handrail '+inset);
  };
  const across=(a,b)=>{
    check(site.pair[0],a);check(site.pair[1],b);
    count.crosswalk++;
  };
  inspectionWalk({
    box(){count.crosswalk++},
    rod(a,b){
      if(Math.abs(b.clone().sub(a).dot(site.up))<.01)across(a,b);
      else count.crosswalk++;
    },
    transverse:across
  },site);
}

// Compare each inclined cross section with street widths, real parcels,
// bridge envelopes and canopy support, from the drum to the clevis.
for(const site of plan){
  const zone=sector(site.s,site.z,236,barriers);
  const trees=crowns.filter(b=>Math.abs(wrap(b.x-site.s,C))<228&&Math.abs(b.z-site.z)<119);
  const [a,b]=site.pair;
  for(const beam of site.ties){
    const A=beam.a.clone().sub(a.foot),B=beam.b.clone().sub(b.foot);
    assert.ok(A.clone().cross(a.head.clone().sub(a.foot)).length()<.00001);
    assert.ok(B.clone().cross(b.head.clone().sub(b.foot)).length()<.00001);
    assert.ok(Math.abs(beam.a.clone().sub(beam.b).dot(site.up))<1e-6);
  }
  for(const f of site.pair){
    const metric=1-(f.h+3)/R;
    for(const line of zone.street)record('street',f.code,segment(f.x,f.z,line)*metric-f.r);
    for(const rail of zone.rail)record('rail',f.code,segment(f.x,f.z,rail)*metric-f.r);
    for(const parcel of zone.home)record('parcel',f.code,rect(f.x,f.z,parcel)*metric-f.r);
    const sample=(p,r,type)=>{
      const {x,y,z}=toSHZ(p);
      for(const t of trees){
        const gap=Math.hypot((R-Math.max(y,t.y))*Math.sin((x-t.x)/R),z-t.z)-r-t.r;
        record(type,f.code,Math.max(gap,y-t.h));
      }
      for(const b of zone.home){
        const d=rect(x,z,b)*(1-(y+r)/R)-r;
        record('solid',f.code,Math.max(d,y-b.high));
      }
      if(type==='stay'){
        record('cableToSoil',f.code,y-ground(x,z)-r);
      }
    };
    sample(f.slab,f.r,'wood');
    for(let t=0;t<=1;t+=.75/f.span)sample(f.at(t),f.r*tube*(1-(1-taper)*t),'wood');
    if(f.stay){
      const {tail,apex}=f.stay,span=apex.distanceTo(tail);
      for(let d=0;d<span;d+=.81)sample(tail.clone().lerp(apex,d/span),3.03,'stay');
      const q=toSHZ(apex);
      assert.ok(Math.abs(q.y-(site.elevation-15.3))<1e-6);
      assert.ok(Math.abs(q.z-site.z-f.sign*11.3)<1e-6);
    }
  }
}
for(const k of ['street','rail','parcel','solid','wood','stay','cableToSoil'])assert.ok(min[k].value>0,JSON.stringify(min[k]));

// Check the actual broad phase over the moving emitter trajectory. Cast a
// ray through each asymmetric support and out to the drum altitude. Rays
// beyond an endcap have no soil receiver and are deliberately omitted.
count.lightRays=0;
for(let step=0;step<=80;step++){
  const source=aperture(5.71+.1575*step);
  for(const site of plan)for(const f of site.pair)for(const t of [.04,.33,.79,.99]){
    const on=f.at(t),ray=on.clone().sub(source).normalize();
    const b=on.x*ray.x+(on.y-R)*ray.y;
    const c=on.x*on.x+(on.y-R)**2-(R-f.h)**2;
    const d=ray.x**2+ray.y**2;
    const hit=on.clone().addScaledVector(ray,(-b+Math.sqrt(b*b-c*d))/d);
    if(Math.abs(hit.z)>L*.5)continue;
    const v=hit.clone();v.y-=R;v.z=0;
    const towards=source.clone().sub(hit);towards.z=0;
    const delta=v.lengthSq()-1940**2,q=-v.dot(towards);
    const tip=delta/(q+Math.sqrt(Math.max(0,q*q-towards.lengthSq()*delta)));
    const exit=hit.clone().lerp(source,tip);
    const begin=toSHZ(hit).x/(C/12);
    const end=begin+wrap(toSHZ(exit).x/(C/12)-begin,12);
    const station=begin+wrap(site.station-begin,12);
    assert.ok(station>=Math.min(begin,end)-.109&&station<=Math.max(begin,end)+.109);
    assert.ok(site.z>=Math.min(hit.z,exit.z)-92&&site.z<=Math.max(hit.z,exit.z)+92);
    count.lightRays++;
  }
}
console.log(JSON.stringify({count,wind,ringSoil,ringWood,ringHomes,min},null,2));


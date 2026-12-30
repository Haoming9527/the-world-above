// Trace the openings from the loggia through both the built compounds
// and the separate table of solids used by their windows.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Matrix4,Vector3} from 'three';
import {measure} from './survey.mjs';
import {estate,cladding as F} from '../../src/land/estate/plans.js';
import {design} from '../../src/land/estate/near.js';
import {corePlans} from '../../src/land/estate/cores.js';
import {Blocks} from '../../src/land/estate/blocks.js';
import {highRise} from '../../src/land/estate/landmarks.js';

const storey=3.48;

// Pass capture directories as arguments to check the real first-hit masks.
// A narrow gallery can cover only two pixels in portrait. A centre ray
// alone may fall on the pier after rounding to a pixel centre.
function station(dir){
  const read=name=>JSON.parse(readFileSync(dir+'/'+name+'.json','utf8'));
  const view=read('view'),crop=read('diagnostic');
  const raw=gunzipSync(readFileSync(dir+'/diagnostic.f32.gz'));
  const eye=new Vector3().fromArray(view.eye);
  const ids=new Float32Array(raw.buffer,raw.byteOffset,4*crop.w*crop.h);
  const matrix=new Matrix4().fromArray(view.projection).multiply(new Matrix4().fromArray(view.camera).invert());
  return ({a,X,Y,s,c,origin},u,floor,radius)=>{
    const pixels=new Map();
    for(let j=-6;j<=6;j++)for(let k=-4;k<=4;k++){
      const offset=u+j*radius/6;
      const x=a.id===153?offset:0,z=a.id===153?0:offset;
      const y=storey*floor+k*.3,t=x*c+z*s;
      const p=origin.clone().add(new Vector3(t*X-y*Y,t*Y+y*X,z*c-x*s));
      const range=eye.distanceTo(p);
      p.applyMatrix4(matrix);
      const col=Math.floor((.5+.5*p.x)*view.w)-crop.x;
      const row=Math.floor((.5-.5*p.y)*view.h)-crop.y;
      assert.ok(col>=0&&col<crop.w&&row>=0&&row<crop.h,'Opening outside capture');
      pixels.set((crop.h-1-row)*crop.w+col,range);
    }
    // Zero range is a clear sky sample. Other foreground houses occlude
    // the aperture, even if the original tower has disappeared behind them.
    const clear=Array.from(pixels).filter(([i,d])=>ids[4*i]!==a.id&&(ids[4*i+3]===0||ids[4*i+3]>d));
    console.log(dir,a.id,'floor',floor,clear.length,'of',pixels.size,'rays pass through');
    assert.ok(clear.length>0,'No opening at '+a.id+' / '+floor);
  };
}
const captures=process.argv.slice(2).map(station);
const survey=measure(),parts=new Blocks();
const sites=[257,153,48,5527,14031].map(id=>{
  const a=estate(survey,id);
  parts.site(a.x,a.level,a.z,a.yaw,a.seed);
  highRise(parts,a);
  return a;
});
const {plans}=corePlans(parts,sites,survey.homeCount);
const loggia=[-.203,55.595,-4.729];
function sightlines({a,details,X,Y,s,c,origin}){
  const u=loggia[0]-origin.x,v=loggia[1]-origin.y,w=loggia[2]-origin.z;
  const eye=[(u*X+v*Y)*c-w*s,v*X-u*Y,(u*X+v*Y)*s+w*c];
  const surfaces=[
    details.filter(p=>p.level===0),details.filter(p=>p.level!==1),details,
    plans.get(a.id).runs.map(([x,mid,z,,w,h,d])=>({x,lift:mid-h,z,w:w*2,h:h*2,d:d*2}))
  ];
  // All the masses in the courts are rectangular. For the trim take
  // conservative boxes even around the rounded edges of metal parts.
  function hit(p,[dx,dy,dz]){
    const t=p.options?.turn||0,co=Math.cos(t),si=Math.sin(t);
    const x=eye[0]-p.x,z=eye[2]-p.z;
    let front=0,back=Infinity;
    for(const [from,ray,half] of [
      [x*co-z*si,dx*co-dz*si,p.w*.5],[eye[1]-p.lift-p.h*.5,dy,p.h*.5],
      [z*co+x*si,dz*co+dx*si,p.d*.5]
    ]){
      if(Math.abs(ray)<1e-9){
        if(Math.abs(from)>half)return false;
        continue;
      }
      const mid=-from/ray,r=half/Math.abs(ray);
      front=Math.max(front,mid-r);
      back=Math.min(back,mid+r);
      if(back<front)return false;
    }
    return true;
  }
  return (u,floor,expected)=>{
    const [x,y,z]=a.id===153?[u,storey*floor,0]:[0,storey*floor,u];
    const dir=[x-eye[0],y-eye[1],z-eye[2]];
    const seen=surfaces.map(row=>row.some(p=>hit(p,dir)));
    assert.ok(seen.every(v=>v===expected),[a.id,u,floor,expected,JSON.stringify(seen)].join(' '));
  };
}

// Conservative rectangular envelopes in lease coordinates. All five
// upper assemblies fit above the original commercial plinth. Fan discs
// and collector surfaces must be clear of tall posts and vertical ducts.
function checkPlant(a,details){
  const bounds=details.map(p=>{
    const t=p.options.turn||0,c=Math.abs(Math.cos(t)),s=Math.abs(Math.sin(t));
    const dx=.5*(c*p.w+s*p.d),dz=.5*(c*p.d+s*p.w);
    assert.ok(Math.abs(p.x)+dx<.5*a.sw+.459&&Math.abs(p.z)+dz<.5*a.sd+.416,
      'Outside the surveyed plinth at '+a.id);
    return {p,lo:[p.x-dx,p.lift,p.z-dz],hi:[p.x+dx,p.lift+p.h,p.z+dz]};
  });
  for(const panel of bounds){
    if(panel.p.lift<a.h||!(panel.p.kind===F.array||panel.p.kind===F.fan))continue;
    for(const post of bounds){
      if(post===panel||post.p.h<1.)continue;
      const clear=panel.hi.some((v,i)=>v<=post.lo[i]||post.hi[i]<=panel.lo[i]);
      assert.ok(clear,'Rooftop equipment obstructed at '+a.id);
    }
  }
}

for(const a of sites){
  const d=design(survey,a.id),ray=sightlines(d);
  checkPlant(a,d.details);
  // For each court, the survey spans a clear rectangle between the
  // refuge stair and the outer pier. Test the occupied floors either side.
  const courts=a.id===153?[[4,15,17],[1,35,39],[-3.6,57,60]]:
               a.id===48?[[7.9,24,28],[3.9,64,69]]:[];
  // A thin stone layer must cover the coincident ceiling and slab tops.
  const paved=a.id===257?[31,39]:courts.map(([,floor])=>floor);
  for(const floor of paved){
    assert.ok(d.details.some(p=>p.kind===F.cap&&p.options.tile===12&&!p.level&&
      p.lift<floor*storey&&Math.abs(p.lift+p.h-floor*storey-.022)<.001),
      'Finished floor at '+a.id+' / '+floor);
  }
  for(const [u,start,end] of courts){
    for(const project of captures)project(d,u,(start+end)*.5,3);
    for(const x of [u-3,u,u+3]){
      for(const h of [-.35,0,.35])ray(x,(start+end)*.5+h,false);
      ray(x,start-.5,true);
      ray(x,end+.5,true);
    }
  }
  if(a.id===257){
    for(const project of captures)project(d,8,41,1);
    ray(18,37,true);
    for(const u of [7,8,9])ray(u,41,false);
    ray(18,50,false);
    ray(0,50,true);
  }
  if(a.id===5527)ray(-6,29,true);
  if(a.id===14031)ray(-6.57,22.5,true);
  console.log(a.id,d.details.length,'components,',plans.get(a.id).runs.length,'indexed solids,',courts.length,'courts');
}

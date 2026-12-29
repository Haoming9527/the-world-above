import {measure} from './survey.mjs';
import {design} from '../../src/land/estate/near.js';
import {lots,LIP} from '../../src/land/estate/lots.js';
import {depth,pitch} from '../../src/land/estate/folds.js';
import {estate,wall,cladding as F} from '../../src/land/estate/plans.js';
import {R,toSHZ} from '../../src/base/space.js';
import {Vector3} from 'three';

const survey=measure(),plots=lots(survey.homeCount);
const record={},issue={};
const add=(k,x,id)=>{
  const out=record[k]??(record[k]=[]);
  out.push([x,id]);
};
const note=(k,id,detail={})=>{
  const out=issue[k]??(issue[k]=[]);
  out.push({id,...detail});
};
for(let i=0;i<survey.homeCount;i++){
  if(!survey.excludes.has(i))plots.add(estate(survey,i));
}
const parcel=plots.finish();
const worldPos=new Vector3(),loc=new Vector3();
const expand=(x,y)=>Math.min(1,Math.max(0,x-y));
function local(e,f,out,x,y=0){
  const {X,Y}=e;
  worldPos.copy(f.origin);
  const ds=out*f.sin+x*f.cos;
  worldPos.x+=X*ds-Y*y;
  worldPos.y+=Y*ds+X*y;
  worldPos.z+=out*f.cos-x*f.sin;
  return toSHZ(worldPos,loc);
}
function siteOffset(e,u,v,height){
  const {a,c,s}=e;
  const tangent=u*c+v*s;
  const arc=R*Math.atan2(tangent,R-height);
  return [Math.abs(u+(arc-tangent)*c)-a.w*.5,Math.abs(v+(arc-tangent)*s)-a.d*.5];
}
for(let i=0;i<survey.homeCount;i++){
  if(survey.excludes.has(i))continue;
  const e=design(survey,i),{a,facades,details}=e;
  if(!Number.isFinite(a.h*a.level*a.stone*a.radial)||Math.min(a.sw,a.sd)<.72)note('invalid building',i);
  add('level',a.level,i);add('width',a.sw,i);add('depth',a.sd,i);add('landing',a.landing,i);
  const found=facades.filter(f=>f.door);
  if(found.length!==1)note('entry count',i,{n:found.length});
  const f=found[0];
  const at=local(e,f,.31,0);
  const delta=at.y-survey.height(at.x,at.z);
  add('entry',delta,i);
  if(f.cols%2!==1||f.entry.width<.815||f.entry.height<2)note('entry clearance',i,{w:f.entry.width,h:f.entry.height,cols:f.cols});
  if(parcel.clearance(at.x,at.z)>0)note('missing threshold',i);
  let bottom=Infinity,landing=0;
  for(const z of [.154,.389])for(let k=0;k<=6;k++){
    const p=local(e,f,z,(f.entry.width+.20)*(k/6-.5));
    const d=p.y-survey.height(p.x,p.z);
    landing=Math.max(landing,d);bottom=Math.min(bottom,d);
  }
  if(bottom<-.005)note('buried tread',i,{bottom});
  if(landing>a.stone-.016)note('floating tread',i,{landing});
  add('minTread',bottom,i);
  if(!(parcel.clearance(a.x,a.z)<0))note('plot has no center',i);
  let worst=-Infinity,bad;
  for(const part of details){
    // The deep seal toe ends 53 mm below the tilted drum glazing.
    // Include the furthest point of that extrusion in the parcel test.
    const lip=part.kind===F.tower?.172+depth+.053*pitch:wall(part.kind)&&part.profile<=0?LIP:0.;
    const extrax=part.profile<0?.263:lip;
    const extraz=part.profile<0?.296:lip;
    if(!Number.isFinite(part.w*part.d*part.h)||Math.min(part.w,part.h,part.d)<=0)note('invalid slab',i);
    const y=a.level+part.lift+part.h+part.roof;
    const x0=part.w*.5+extrax,z0=part.d*.5+extraz;
    const angle=part.options?.turn??0;
    const c=Math.cos(angle),s=Math.sin(angle);
    for(const x of [-x0,x0])for(const z of [-z0,z0]){
      const u=part.x+x*c+z*s,v=part.z+z*c-x*s;
      let [dx,dz]=siteOffset(e,u,v,y);
      if(Math.max(dx,dz)>worst){
        worst=Math.max(dx,dz);
        bad={kind:part.kind,profile:part.profile,h:y,dx,dz,w:a.w,d:a.d};
      }
    }
  }
  add('excess',worst,i);
  if(worst>.001)note('projection outside lease',i,bad);
  let left=Infinity,bottomMargin=Infinity;
  for(const face of facades){
    const {opening:o}=face;
    left=Math.min(left,(face.unit-o.width)/2);
    if(face.foundation<.001)continue;
    const cols=face.cols;
    for(let j=0;j<=cols*2;j++){
      const p=local(e,face,.157,(j/(cols*2)-.5)*face.width);
      const d=survey.height(p.x,p.z)+face.foundation-p.y;
      bottomMargin=Math.min(d,bottomMargin);
    }
  }
  if(bottomMargin<0.)note('tangent footing above ground',i,{bottomMargin});
  add('footingBurial',bottomMargin,i);add('jamb',left,i);
}
for(const [key,items] of Object.entries(record)){
  items.sort((a,b)=>a[0]-b[0]);
  const at=v=>items[Math.floor(v*(items.length-1))];
  console.log(key,[0,.01,.5,.95,.99,1].map(v=>+at(v)[0].toFixed(4)).join(' '),'extremes',at(0)[1],at(1)[1]);
}
for(const [k,a] of Object.entries(issue))console.log(k,a.length,a.slice(0,2));
console.log('Checked',record.entry.length,'tangent frames, footprint index occupancy ≤',parcel.max);
if(Object.keys(issue).length)process.exitCode=1;


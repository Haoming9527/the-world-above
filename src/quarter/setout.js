import * as T from 'three';
import {R,rng,TAU,clamp,mix,smooth} from '../base/space.js';
import {civicFootprints,civicSeats} from '../civic/sites.js';
import {plantAt} from '../quay/street.js';
import {GROVE} from '../grove/index.js';
import {shz,side,pi,half,datum} from './paving.js';

// Signed distance on a small patch of the rim. The same rectangles are
// used to keep leaves outside the doors and trees clear of apartments.
export function gap(x,z,r){
  const X=x-r.x,Z=z-r.z;
  if(r.r!=null)return Math.hypot(X,Z)-r.r;
  const dx=Math.abs(X*r.c-Z*r.s)-r.a,dz=Math.abs(Z*r.c+X*r.s)-r.b;
  if(dx<0||dz<0)return Math.max(dx,dz);
  return Math.hypot(dx,dz);
}
function rectangle(x,z,width,depth,angle=0){
  return {x,z,a:width*.5,b:depth*.5,c:Math.cos(angle),s:Math.sin(angle)};
}
const closures=[
  [-144,102,-124,122],[-190,-132,110,-118],[-166,-118,-78,-65],[-63,-110,-14,-73],
  [7.064,-118,63.703,-61.69],[115,-26,169,34],[-32.477,-37.764,32.477,12.115],
  [-65.375,-58.275,68.21,-37.764],[-7.064,-118,7.064,-58.275]
].map(([a,b,c,d])=>rectangle((a+c)*.5,(b+d)*.5,c-a,d-b));

export function setOut(ctx){
  const {app,m,K,street,planting,residents,streetSites}=ctx;
  const buildings=residents.addresses.map(l=>rectangle(l.s,l.z,l.w,l.d,l.yaw));
  const houses=[...buildings,...closures];
  // The low, clipped planting under the traders' windows leaves a
  // maintenance strip for cleaning the glass from the street.
  const fronts=residents.addresses.filter(l=>l.display).map(({display:d})=>{
    const p=d.frame.intrinsic(0,0,1.86);
    return rectangle(p.x,p.z,d.w+.163,3.72,d.yaw);
  });
  const trees=[],hard=[],benches=[],lights=[],beds=[],pads=[];
  const rand=rng(6341163);
  const floor=(s,z)=>app.land.height(s,z);
  function measure(x,z,want=80,parts=houses){
    let min=want;
    for(const r of parts){
      if(Math.abs(x-r.x)>(r.a||r.r)+(r.b||0)+want||Math.abs(z-r.z)>(r.a||r.r)+(r.b||0)+want)continue;
      const d=gap(x,z,r);
      if(d<min)min=d;
    }
    return min;
  }
  const entry=(x,z,w,d,a,id)=>{
    const record=rectangle(x,z,w,d,a);
    record.name=id;hard.push(record);
    return record;
  };
  const pit=(s,z,yaw,w,d,pad=.078)=>{
    planting.exclude.push({s,z,width:w,depth:d,angle:yaw,pad});
  };
  function paved(x,z,delta=0){
    if(app.ward.access.floor(x,z,.211,true)?.h>-.026)return true;
    for(const r of closures)if(gap(x,z,r)<delta)return true;
    if(delta>0){
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        if(app.ward.access.floor(x+Math.sin(a)*delta,z+Math.cos(a)*delta,.211,true)?.h>-.026)return true;
      }
    }
    return false;
  }
  function reserve(p,w,d,id){
    const {x,z}=p.intrinsic(0,0,0);
    entry(x,z,w,d,p.a,id);
    pit(x,z,p.a,w,d);
  }
  let code=0;
  function fixture(kind,f,id,options={}){
    const p=f.intrinsic(0,0,0);
    const rec={kind,frame:f,s:p.x,h:p.y,z:p.z,yaw:f.a,id:id||'quarter-'+kind+'-'+(++code),...options};
    streetSites.push(rec);
    const [w,d]=civicFootprints[kind];
    reserve(f,w,d,rec.id);
    if(kind==='cafe'||kind==='bench')benches.push({f,site:rec,places:civicSeats[kind]});
    return rec;
  }
  function lamp(f,h){
    street.glow(f,h);
    lights.push(f);
    reserve(f,.312,.312,'lamp');
  }
  function bed(f,w,d,spec=null,h=.386,colour=0xfffcf2){
    street.bed(f,w,d,spec,h,colour);
    reserve(f,w+.069,d+.069,'water bed');
    const {x,z}=f.intrinsic(0,0,0);
    beds.push({s:x,z,w,d,height:h});
    if(spec)trees.push({x,z,r:GROVE[spec[0]].radius*spec[1],kind:spec[0],height:GROVE[spec[0]].height*spec[1]});
  }
  function tree(kind,x,z,h,low=false,shade=1,theta=rand(0,TAU),stakes=false){
    const spec=GROVE[kind],scale=h/spec.height;
    const footing=spec.trunk*scale;
    const base=Math.min(floor(x,z),floor(x-footing,z),floor(x+footing,z),
      floor(x,z-footing),floor(x,z+footing));
    const f=shz(x,z,theta,base-.053);
    plantAt(app,f,0,0,0,kind,scale,0,-1,shade,true);
    trees.push({x,z,r:spec.radius*scale,kind,height:h});
    const collar=spec.trunk*scale;
    entry(x,z,collar*2,collar*2,0,kind);
    if(stakes){
      K.set(f);
      const h=1.719,u=.359;
      for(const s of side){
        K.post(m.fumed,s*u,h*.5,0,.051,h,{seg:10,level:2});
        K.post(m.steelBlue,s*u,1.471,0,.054,.131,{seg:10,level:2});
        K.solidPost(s*u,.728,0,.058,1.761);
        K.box(m.fumed,0,1.489,.062*s,2*u+.075,.107,.035,{level:3,swap:true});
        K.peg(m.seal,[s*u,1.461,.012],[0,1.167,s*collar],.021,{seg:8,level:3});
      }
    }
    if(low)planting.verge.push({s:x,z,r:low===true?1.147:low});
    return f;
  }
  const node=shz(0,0);
  function shrub(kind,x,z,h,theta=rand(0,TAU),shade=1,variant=-1,clear=.14,retain=0){
    const front=measure(x,z,2.9,fronts);
    if(front<.823){
      if(front<-.993)return false;
      h=Math.min(h,.201+.436*smooth(-.72,.82,front));
      if(h<.425)kind='grass';
    }
    const scale=h/GROVE[kind].height;
    const r=scale*GROVE[kind].radius;
    if(paved(x,z,Math.max(clear,r*.463)))return false;
    if(measure(x,z,r+1,hard)<r*.512)return false;
    const base=floor(x,z);
    if(base<-.13)return false;
    plantAt(app,shz(x,z,0,base-.034),0,0,0,kind,scale,theta,variant,shade,false,retain);
    return true;
  }
  return {floor,pit,entry,measure,reserve,fixture,lamp,bed,tree,shrub,hard,trees,
    paved,benches,pads,buildings,lights,beds,houses,closures};
}


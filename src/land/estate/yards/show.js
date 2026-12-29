import * as T from 'three';
import {C,R,toSHZ,toXYZ} from '../../../base/space.js';
import {packet} from '../near.js';
import {instance,hedge,shoots} from './patterns.js';
import {fields,coating,gardenDepth} from './light.js';
import {numberPanels} from './transfer.js';
import {envelope,Course} from './course.js';
import {cladding as F} from '../plans.js';
import {edge} from './edge.js';
import {shelterWork} from './shelter.js';

const limits=[
  [415,73,21,5.4],
  [592,103,31,7.1],
  [808,137,41,9.4],
  [1068,183,57,12.4]
];
const sizes=[14784,17760,448,2272,54];
const labels=['Outer plots','Stone and carpentry','Hardware','Privet','Sprigs'];
const stride=16;

export function register(group,survey,ground,stats){
  const metal=coating(ground.uniforms);
  const shootsMat=coating(ground.uniforms,true);
  const depth=gardenDepth();
  const shapes=[new T.BoxGeometry(1,1,1),new T.BoxGeometry(1,1,1),
    new T.CylinderGeometry(.5,.5,1,16,1),hedge(),shoots()];
  const parts=shapes.map((base,k)=>{
    const mat=k===4?shootsMat.material:metal.material;
    const section=packet(group,labels[k],sizes[k],instance(base),mat,k===0||k===4?null:depth,fields);
    section.mesh.userData.depthOnly=k===2||k===4;
    section.mesh.renderOrder=-1;
    section.buffer=section.mesh.geometry.getAttribute('iCentre').data.array;
    return section;
  });
  const current=stats.landscape={};
  const last=new T.Vector3(Infinity,Infinity,0),loc=new T.Vector3();
  // The outer ring is drawn in the same instanced batch as near panels.
  // Keep it as a stable prefix and revisit it only after the observer has
  // crossed 27 m. The watch list includes that distance as a guard band.
  // Thus no plot can disappear between a geometry change and a ring shift.
  const step=27;
  const anchor=new T.Vector3(Infinity,0,0),distant=parts[0];
  const waiting=[],tips=[],cache=new Map();
  let grid,bounds,coarse,version=0,level=-1,lowest=Infinity,highest=-Infinity;
  let other=0,prefix=0,outside=0,held=0,clock=0;
  let stamps,priorRoofs=false;
  function init(data,depot){
    grid=data;metal.bind(depot);
    const {fields:v,count}=grid;
    const p=new T.Vector3();
    bounds=new Float32Array(4*count);coarse=Array(count);
    stamps=new Uint32Array(count);
    for(let id=0;id<count;id++){
      const i=id*8,j=id*4;
      const h=survey.height(v[i],v[i+1]);
      toXYZ(v[i],h,v[i+1],p);
      const r=Math.hypot(v[i+4],v[i+5],2.2);
      bounds[j]=p.x;bounds[j+1]=p.y;bounds[j+2]=p.z;bounds[j+3]=r;
      lowest=Math.min(lowest,h-r);highest=Math.max(highest,h+r);
    }
  }
  function append(section,page){
    const size=page.length/stride;
    if(section.n+size>section.capacity)return size;
    section.buffer.set(page,section.n*stride);
    section.n+=size;
    return 0;
  }
  function list(eye,range,mid){
    anchor.copy(eye);toSHZ(eye,loc);
    version++;waiting.length=0;distant.n=0;outside=0;other=0;
    const b=bounds,fringe=mid+step+.08;
    if(loc.y<range+highest&&loc.y>lowest-range){
      const atR=Math.max(1,R-loc.y);
      const scan=Math.min(C*.25,(range+28)*Math.sqrt(R/atR)*1.142);
      grid.visit(loc.x,loc.z,scan,id=>{
        const j=4*id;
        const x=eye.x-b[j],y=eye.y-b[j+1],z=eye.z-b[j+2],r=b[j+3];
        const sq=x*x+y*y+z*z;
        if(sq>(range+r)*(range+r))return;
        if(sq<(fringe+r)*(fringe+r)){
          let entry=cache.get(id);
          if(!entry){
            entry=envelope(grid,id,survey);cache.set(id,entry);
          }
          entry.stamp=version;
          waiting.push(entry);return;
        }
        outside++;
        let page=coarse[id];
        if(!page){
          const item=envelope(grid,id,survey);
          const build=item.kind<8?edge:shelterWork;
          page=coarse[id]=build(item,survey,0)[0]??new Float32Array();
          held++;
        }
        stamps[id]=version;
        other+=append(distant,page);
      });
    }
    prefix=distant.n;
    if(cache.size>556||version%5===1){
      for(const [id,rec] of cache)if(rec.stamp<version-4)cache.delete(id);
    }
    if(held>8000){
      // Expire remote geometry gradually to bound memory on long flights.
      for(let j=0;j<2800;j++){
        if(++clock===stamps.length)clock=0;
        if(stamps[clock]&&stamps[clock]<version-3){
          coarse[clock]=undefined;stamps[clock]=0;held--;
        }
      }
    }
  }
  // The same clipped stock is trained in shallow troughs above the roof.
  // Work in the building's tangent frame, including the step back from
  // the frontage. A roof at the edge of a long lease is not cylindrical.
  function deck(e){
    const {a}=e,group=new Course(survey,2,a.seed*255);
    for(const k of e.details){
      if(k.kind!==F.plants||!k.options.height)continue;
      const turn=k.options.turn??0;
      const c=Math.cos(turn),s=Math.sin(turn);
      group.pose(a.x,a.level,a.z,a.yaw+turn);
      const X=k.x*c-k.z*s,Z=k.x*s+k.z*c;
      const width=k.w+.191,h=k.options.height,d=k.d+.206;
      const count=Math.ceil(width/.879),step=width/count;
      const pigment=new T.Color().fromArray(k.rgb);
      for(let u=0;u<count;u++){
        const x=X+step*(u+.5-count*.5);
        group.crown(pigment,x,k.lift+h*.425,Z,step+.076,h,d,.923,x);
      }
    }
    return group.finish();
  }
  function update(camera,quality,roofs=[]){
    if(!grid)return;
    if(quality===level&&last.distanceToSquared(camera)<1.51*1.51)return;
    const reset=level!==quality||anchor.distanceToSquared(camera)>step*step;
    level=quality;last.copy(camera);
    const [range,mid,near,sprigs]=limits[quality];
    if(reset)list(camera,range,mid);
    if(!waiting.length&&!reset&&!roofs.length&&!priorRoofs)return;
    priorRoofs=!!roofs.length;
    tips.length=0;
    for(const part of parts)part.n=0;
    distant.n=prefix;
    let misses=other;
    function receive(pages,d){
      for(let k=0;k<pages.length;k++){
        const page=pages[k];if(!page)continue;
        if(k===4){
          if(d>sprigs+2.)continue;
          for(let j=0;j<page.length;j+=stride){
            const dx=page[j]-camera.x,dy=page[j+1]-camera.y,dz=page[j+2]-camera.z;
            const dist=dx*dx+dy*dy+dz*dz;
            if(dist<(sprigs+1.515)**2)tips.push({page,j,d:dist});
          }
          continue;
        }
        misses+=append(parts[k],page);
      }
    }
    for(const item of waiting){
      const d=Math.max(0,item.p.distanceTo(camera)-item.radius);
      const lod=d<near?2:d<mid?1:0;
      const build=item.kind<8?edge:shelterWork;
      const pages=item.plans[lod]??(item.plans[lod]=numberPanels(item,lod,build(item,survey,lod)));
      receive(pages,d);
    }
    if(roofs.length)toSHZ(camera,loc);
    for(const e of roofs){
      if(!e.a.deck&&!e.a.higher)continue;
      const y=loc.y-e.a.level;
      const dy=e.a.higher?Math.max(0,-y,y-e.a.h):y-e.a.eaves;
      const d=Math.sqrt(e.distance+dy*dy);
      if(d>mid*.709)continue;
      receive(e.greenery??(e.greenery=deck(e)),.0);
    }
    tips.sort((a,b)=>a.d-b.d);
    const leaves=parts[4];
    for(const {page,j} of tips){
      if(leaves.n===leaves.capacity)break;
      page[j+11]=sprigs;
      leaves.buffer.set(page.subarray(j,j+stride),leaves.n++*stride);
    }
    for(const part of parts){
      part.flush(!reset&&part===distant?prefix:0);
      current[part.name]=part.n;
    }
    current.sites=waiting.length+outside;
    current.held=cache.size+held;
    current.excess=misses;
    current.shootCandidates=tips.length;
  }
  return {init,update};
}

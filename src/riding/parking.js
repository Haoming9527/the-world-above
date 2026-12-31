import {Matrix4,Vector3} from 'three';
import {R,toSHZ,tangentAt} from '../base/space.js';
import {WHEELBASE} from '../cycles/wheels.js';
import {civicFrame} from '../civic/sites.js';

const registry=new WeakMap();

// Subdivide a former whole-rack blocker. The shoe remains inside the
// original footprint, so every occupied collision cell is still indexed.
// A vacant slot is walkable right up to its front axle coupler.
function rail(barrier,frame,axle){
  if(!barrier)return;
  const p=frame.intrinsic(0,.612,axle-.148);
  barrier.x=p.x;barrier.z=p.z;
  barrier.b=.314;
  barrier.high=p.y;
}

function register(app,all,mat,index,footprint,docked,load,release){
  // Both workshops align their asset origin with the front tyre. Measure
  // heading in the rim tangent, even on inclined roads across the axis.
  const p=toSHZ(new Vector3(0,0,WHEELBASE/2).applyMatrix4(mat));
  const rear=new Vector3().setFromMatrixColumn(mat,2);
  const yaw=Math.atan2(rear.dot(tangentAt(p.x)),rear.z);
  const rail=docked?footprint:null;
  let barrier=docked?null:footprint;
  if(!barrier&&app.barriers){
    const stretch=Math.max(0,p.y/(R-p.y));
    const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
    const extra=stretch*(.64*c+1.91*s);
    barrier=app.barriers.box(p.x,p.z,.64+extra*c,1.91+extra*s,p.y-.105,p.y+1.18,yaw);
  }
  const record={p,yaw,index,barrier,rail,docked,load,taken:false,take(){
    if(record.taken)return false;
    record.taken=true;
    if(barrier)app.barriers.remove(barrier);
    release();
    return true;
  }};
  all.push(record);
}

export function collectParking(app){
  if(registry.has(app))return registry.get(app);
  const all=[];
  // Market Avenue uses individually lit LODs under two shared rows.
  for(const {frame,bikes,barrier} of app.ward?.garden?.anchors??[]){
    rail(barrier,frame,0);
    for(const {bicycle,index,slot} of bikes){
      register(app,all,frame.offset(...slot).mat,index,barrier,true,false,()=>{
        bicycle.visible=false;
      });
    }
  }
  // The rest of the city uses streamed civic instances. Mutate the
  // source roster, not the visible page, or a return visit or a switch
  // to another detail tier would restore the original bike and imprint.
  const mat=new Matrix4();
  for(const [site,item] of app.civic?.parking??[]){
    const docked=site.kind==='rack';
    if(docked)rail(item.barrier,civicFrame(site),-.54);
    const bikes=item.parts.filter(p=>p.key.startsWith('bike'));
    const load=item.parts.some(p=>p.key==='load');
    let departures=0;
    for(const part of bikes){
      register(app,all,mat.fromArray(part.mat),Number(part.key.slice(4)),
        item.barrier,docked,load,()=>{
          // A freestanding courier takes its centre stand and parcel.
          item.parts=docked?item.parts.filter(other=>other!==part):[];
          site.setVacancy?.(++departures/bikes.length,app.land?.city?.parcel?.u.uLots.value);
          app.civic.invalidate();
        });
    }
  }
  registry.set(app,all);
  return all;
}

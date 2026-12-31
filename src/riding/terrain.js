import {Vector3} from 'three';
import {BODY,HEAD} from '../controls/physics.js';
import {C,L,R,WATER,wrap,clamp} from '../base/space.js';
import {HUB,WHEELBASE} from '../cycles/wheels.js';
import {makeSurface} from '../understory/habitat.js';

const half=WHEELBASE/2,lip=.17,drop=.224;
// Only create new bicycles outdoors. Once mounted, an open threshold
// is still passable if its physical clearance accommodates the vehicle.
const indoor=new Set(['Second Bloom','LOOP • Wheel Works','The Grafting Room',
  'Quay Archive','Swift House','Moon Room','Cistern • The old intake','Gallery 17']);
export const indoorTitle=title=>indoor.has(title)||!!title?.startsWith('East Lido • cabana');
const metric=y=>1-y/R;

// Each station is a horizontal slice through the swept tyre, pedal, rider or
// handlebar envelope. Narrow ends contact kerbs and posts at the rubber.
const stations=[
  [-.813,.126, .68,.105],[-.58,.175,1.04,.035],[-.308,.257,1.87,.136],
  [0,.269,1.91,.11],[.268,.334,1.49,.137],[.568,.238,1.11,.035],[.805,.126,.84,.105]
];

export function createTerrain({world,barriers,ward,land,woods,crowd}){
  const decks=ward?.access??world.places?.find(p=>p.floor);
  const overlays=(world.places??[]).filter(p=>p!==decks&&p.support);
  // The player can inspect a parked tyre from ground level. Mountain
  // elevations may differ by centimetres between survey and GPU storage.
  const read=land?.survey?.land?.half?makeSurface(land.survey):null;
  const sample=[0,0,0],probe=new Vector3();
  function soil(x,z){
    if(read){read(x,z,sample);return sample[0]}
    return world.height(x,z,-Infinity);
  }
  function floor(x,z,y,outdoor=false){
    if(Math.abs(z)>L/2-.4)return NaN;
    for(const place of overlays){
      probe.set(x,y,z);
      if(place.support(probe,y))return indoorTitle(place.describe?.(probe)?.title)?NaN:probe.y;
    }
    const rec=decks?.floor(x,z,y,true);
    let h;
    if(rec){
      if(outdoor&&indoorTitle(rec.title))return NaN;
      h=rec.h;
    }else if(decks)h=soil(x,z);
    else if(world.surface)h=world.surface(x,z,y);
    else if(world.height)h=soil(x,z);
    else{
      probe.set(x,y,z);
      if(!world.support(probe,x,y,z))return NaN;
      h=probe.y;
    }
    // Share the walking shoreline so a rider can always step off the
    // bicycle. A constructed pier can descend closer to the water.
    if(!rec&&h< -1.975)return NaN;
    return h>WATER+.03&&h<=y+lip?h:NaN;
  }
  function inLift(x,z,y){
    if(!world.wells)return false;
    for(const well of world.wells){
      const dx=x-well.x,dz=z-well.z;
      if(Math.abs(dx)>3||Math.abs(dz)>3||Math.abs(y-well.motor.h)>.31)continue;
      const c=Math.cos(well.yaw),s=Math.sin(well.yaw),d=dx*s+dz*c;
      if(d>-.1&&d<2.51&&Math.abs(dx*c-dz*s)<1.18)return true;
    }
    return false;
  }
  // Find support at the tread, including the rising arc of the tyre as it
  // rolls over a lip. Test the outer chords first so a level deck needs only
  // two extra reads. Refine the contact on discontinuous paving.
  function tread(x,z,y,fx,fz,slope,lift){
    // In flight the leading tyre can clear a step higher than the
    // normal kerb limit, but only if *this* end of the frame clears it.
    const h=floor(x,z,y+Math.max(0,lift-lip));
    if(!Number.isFinite(h)||y-h>drop)return NaN;
    let height=h;
    const reach=Math.min(h+drop-lip,Math.max(h,y+lift));
    for(let sign=-1;sign<=1;sign+=2){
      const dx=sign*fx,dz=sign*fz;
      const s=wrap(x+dx*.302,C),q=z+dz*.302,edge=floor(s,q,reach);
      if(!Number.isFinite(edge)&&world.height&&soil(s,q)>reach+lip+sign*.302*slope){
        // Meet a vertical bank with the front of the casing. Waiting
        // until the axle passes over the ledge embeds half the wheel.
        return NaN;
      }
      if(!(edge>h+.009+sign*.302*slope))continue;
      for(let i=1;i<=12;i++){
        const u=i*.025;
        const top=floor(wrap(x+dx*u,C),z+dz*u,reach);
        if(!Number.isFinite(top))continue;
        const rise=top-u*sign*slope-HUB+Math.sqrt(HUB*HUB-u*u);
        height=Math.max(height,Math.min(top,rise));
      }
    }
    return height;
  }
  // The midpoint and both contacts live in the local rim chart (s,h,z).
  // Project the fixed wheelbase into plan before measuring a new gradient.
  function support(x,z,y,yaw,pitch,out,airY=y,airPitch=pitch){
    if(!Number.isFinite(x+z+y+yaw+pitch)||y>R-1||inLift(x,z,y))return false;
    const fx=-Math.sin(yaw)/metric(y),fz=-Math.cos(yaw);
    const horizontal=half*Math.cos(pitch),vertical=half*Math.sin(pitch);
    const slope=vertical/horizontal;
    const rise=half*Math.sin(airPitch)-vertical;
    const front=tread(wrap(x+fx*horizontal,C),z+fz*horizontal,y+vertical,fx,fz,slope,airY-y+rise);
    const rear=tread(wrap(x-fx*horizontal,C),z-fz*horizontal,y-vertical,fx,fz,slope,airY-y-rise);
    if(!Number.isFinite(front+rear))return false;
    const h=(front+rear)*.5;
    if(!Number.isFinite(floor(x,z,h)))return false;
    out.y=h;
    out.pitch=Math.asin(clamp((front-rear)/WHEELBASE,-1,1));
    return Math.abs(out.pitch)<.61;
  }

  // Collect nearby prisms once for a frame's entire sweep. The huge list
  // contains moving leaves and gates, so it must be sampled afresh.
  const list=[],unique=new Set(),trees=[];
  let treeCount=0,px,pz,radius,hidden;
  function add(o){
    if(!o||o===hidden||o===hidden?.barrier||hidden?.barriers?.includes(o)||unique.has(o))return;
    const reach=radius+(o.r??(o.a+o.b));
    if(Math.abs(o.z-pz)>reach||Math.abs(wrap(o.x-px,C))>reach||o.active&&!o.active())return;
    unique.add(o);list.push(o);
  }
  function trunk(id,x,z,r,height){
    const obj=trees[treeCount]??(trees[treeCount]={});
    treeCount++;
    obj.x=x;obj.z=z;obj.r=r;
    obj.low=soil(x,z)-.25;obj.high=obj.low+.25+height*.65;
    add(obj);
  }
  function collect(p,range,ignore){
    px=p.x;pz=p.z;radius=range/Math.min(1,metric(p.y));hidden=ignore;
    list.length=treeCount=0;unique.clear();
    const grid=barriers.grid;
    if(grid){
      const lo=Math.floor((p.z-radius)/8),hi=Math.floor((p.z+radius)/8);
      const bins=x=>{
        const right=Math.floor((x+radius)/8);
        for(let i=Math.floor((x-radius)/8);i<=right;i++){
          for(let j=lo;j<=hi;j++){
            const bin=grid.get(i*65536+j);
            if(bin)for(const o of bin)add(o);
          }
        }
      };
      bins(px);
      if(px+radius>C/2)bins(px-C);
      if(px-radius< -C/2)bins(px+C);
      for(const o of barriers.huge)add(o);
    }else for(const o of barriers.items)add(o);
    if(woods?.forest?.query)woods.forest.query(px,pz,radius,trunk);
    if(crowd){
      for(const o of crowd.bodies)add(o);
      for(const o of crowd.traffic)add(o);
    }
    if(!woods||!crowd)for(const o of world.obstacles?.(p)??[])add(o);
  }

  // Largest separation vector for a disc against upright prisms. Keep
  // the normal even for a probe inside the core, where clamping alone
  // would give a zero vector.
  const hit={depth:0,x:0,z:0};
  function disc(x,y,z,r,height,base=y,clearance=.165,flight){
    for(const o of list){
      if(base+.165>=o.high||y+height<=o.low)continue;
      if(y+clearance>=o.high&&!flight?.deflected&&!flight?.blocked.has(o))continue;
      const dx=wrap(x-o.x,C),dz=z-o.z;
      let nx,nz,depth;
      if(o.r!==undefined){
        const m=r+o.r,d2=dx*dx+dz*dz;
        if(d2>=m*m)continue;
        const d=Math.sqrt(d2);
        depth=m-d;nx=d?dx/d:1;nz=d?dz/d:0;
      }else{
        const u=dx*o.c-dz*o.s,v=dx*o.s+dz*o.c;
        if(Math.abs(u)>=o.a+r||Math.abs(v)>=o.b+r)continue;
        let a=u-clamp(u,-o.a,o.a),b=v-clamp(v,-o.b,o.b);
        const d2=a*a+b*b;
        if(d2>=r*r)continue;
        if(d2>1e-14){
          const d=Math.sqrt(d2);depth=r-d;a/=d;b/=d;
        }else if(o.a-Math.abs(u)<o.b-Math.abs(v)){
          depth=o.a-Math.abs(u)+r;a=u<0?-1:1;b=0;
        }else{
          depth=o.b-Math.abs(v)+r;a=0;b=v<0?-1:1;
        }
        nx=a*o.c+b*o.s;nz=b*o.c-a*o.s;
      }
      if(flight?.mark)flight.blocked.add(o);
      if(depth>hit.depth){hit.depth=depth;hit.x=nx;hit.z=nz}
    }
  }
  function collision(x,y,z,yaw,pitch,lean=0,flight){
    hit.depth=0;
    if(!list.length)return hit;
    const fx=-Math.sin(yaw),fz=-Math.cos(yaw),k=metric(y);
    const h=Math.sin(pitch);
    const d=flight?Math.max(Math.cos(pitch),Math.sqrt(1-flight.slope**2)):Math.cos(pitch);
    for(const [s,r,height,clearance] of stations){
      const bottom=flight?flight.y+s*flight.slope:y+s*h;
      disc(x+fx*d*s/k,y+s*h,z+fz*d*s,r,height,bottom,clearance,flight);
    }
    if(Math.abs(lean)>.02){
      // The outside grip clears the bollard before the inside one does.
      // Only include elevated shoulders and hands where their own height
      // intersects a wall. A low kerb can still pass underneath a lean.
      const side=Math.sin(lean);
      disc(x+(fx*.268+fz*side*1.06)/k,y+.69,z+fz*.268-fx*side*1.06,.325, .56);
      disc(x+fz*side*1.41/k,y+1.01,z-fx*side*1.41,.224,.73);
    }
    return hit;
  }
  function clear(p){
    const h=floor(p.x,p.z,p.y);
    if(!Number.isFinite(h)||Math.abs(h-p.y)>.215||inLift(p.x,p.z,h))return false;
    hit.depth=0;disc(p.x,h,p.z,BODY,HEAD);
    if(hit.depth>.0001)return false;
    p.y=h;return true;
  }
  function free(p,ignore){
    if(!Number.isFinite(p.x+p.y+p.z)||p.y>R-1)return false;
    collect(p,.4,ignore);
    return clear(p);
  }
  function pathFree(from,to,ignore){
    const dx=wrap(to.x-from.x,C),dz=to.z-from.z,d=Math.hypot(dx,dz);
    if(!Number.isFinite(d+from.y+to.y)||from.y>R-1||d>12)return false;
    collect(from,d+.44,ignore);
    const n=Math.max(1,Math.ceil(d/.146));
    const p=new Vector3().copy(from);
    for(let i=0;i<=n;i++){
      p.x=wrap(from.x+dx*i/n,C);p.z=from.z+dz*i/n;
      if(!clear(p))return false;
    }
    return Math.abs(p.y-to.y)<.21;
  }
  function placement(p,yaw,ignore){
    if(!Number.isFinite(p.x+p.y+p.z+yaw)||p.y>R-1)return null;
    const outdoor=ignore?.p!==p;
    const {x,z}=p,h=floor(x,z,p.y,outdoor);
    if(!Number.isFinite(h)||Math.abs(h-p.y)>.215)return null;
    // Build a gradient estimate along a steep hillside before asking
    // a wheel to find its own contact. Each short probe can step a kerb.
    const fx=-Math.sin(yaw)/metric(h),fz=-Math.cos(yaw);
    let f=h,b=h;
    for(let i=1;i<=4;i++){
      const a=i*half/4;
      f=floor(wrap(x+fx*a,C),z+fz*a,f,outdoor);
      b=floor(wrap(x-fx*a,C),z-fz*a,b,outdoor);
      if(!Number.isFinite(f+b)||Math.abs(f-h)>.17+a*.53||Math.abs(b-h)>.17+a*.53)return null;
    }
    const track={};
    if(!support(x,z,h,yaw,Math.atan2(f-b,WHEELBASE),track))return null;
    const {y,pitch}=track;
    if(Math.abs(y-h)>.11)return null;
    collect(p,1.26,ignore);
    if(collision(x,y,z,yaw,pitch,.133).depth>.0001)return null;
    return {p:new Vector3(x,y,z),yaw,pitch};
  }
  function nearestPlacement(p,yaw,ignore){
    if(!Number.isFinite(p.x+p.y+p.z+yaw)||!Number.isFinite(floor(p.x,p.z,p.y,true))||
       !free(new Vector3().copy(p),ignore))return null;
    const s=Math.sin(yaw),c=Math.cos(yaw),k=metric(p.y);
    for(const distance of [1.63,1.34,2.01,2.38,2.73]){
      for(const offset of [0,.53,-.53,1.1,-1.1]){
        if(Math.abs(offset)>distance*.72)continue;
        const x=wrap(p.x+(offset*c-distance*s)/k,C),z=p.z-offset*s-distance*c;
        const target=new Vector3(x,p.y,z);
        // Trace from the rider's shoes, not a sight ray from eye level.
        // A hedge, shutter, glass door or water gap can block the route.
        const steps=Math.ceil(distance/.19);
        for(let i=1;i<=steps;i++){
          target.y=floor(wrap(p.x+wrap(x-p.x,C)*i/steps,C),p.z+(z-p.z)*i/steps,target.y);
          if(!Number.isFinite(target.y))break;
        }
        if(!Number.isFinite(target.y)||!pathFree(p,target,ignore))continue;
        for(const angle of [0,Math.PI/2,-Math.PI/2]){
          const site=placement(target,yaw+angle,ignore);
          if(site)return site;
        }
      }
    }
    return null;
  }
  return {placement,free,pathFree,nearestPlacement,collect,collision,support};
}

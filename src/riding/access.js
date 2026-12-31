import {Vector3,Raycaster} from 'three';
import {R,C,wrap,toXYZ} from '../base/space.js';
import {BODY} from '../controls/physics.js';

const key=(i,j)=>i*65536+j;
const reach=3.02;
const metric=p=>1-p.y/R;
// Positive forward points along the fork. Measurements in the bicycle's
// tangent plane remain metres even in the high forests on the rim.
function offset({p,yaw,pitch=0},along,side){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return new Vector3(wrap(p.x+(side*c-along*s)/metric(p),C),
    p.y+along*Math.sin(pitch),p.z-side*s-along*c);
}

// The grip can be reached over a charging shoe. Do not let the same
// gesture reach through a wall, closed door, railing or another bicycle.
function reachable(barriers,from,b){
  const {p}=b;
  const dx=wrap(p.x-from.x,C),dz=p.z-from.z;
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.064));
  function blocked(x,y,z,list){
    if(!list)return false;
    for(const o of list){
      if(y>o.high||y<o.low||o===b.barrier||b.barriers?.includes(o))continue;
      const u=wrap(x-o.x,C),v=z-o.z;
      if(o.r!==undefined?u*u+v*v>(o.r+.035)**2:
        Math.abs(u*o.c-v*o.s)>o.a+.035||Math.abs(u*o.s+v*o.c)>o.b+.035)continue;
      if(!o.active||o.active())return true;
    }
    return false;
  }
  for(let i=1;i<n;i++){
    const t=i/n,x=wrap(from.x+t*dx,C),z=from.z+t*dz;
    const y=from.y+1.36+(p.y-from.y-.43)*t;
    if(blocked(x,y,z,barriers.grid.get(key(Math.floor(x/8),Math.floor(z/8))))||
       blocked(x,y,z,barriers.huge))return false;
  }
  return true;
}

// Use a local index rather than walking every rack on the cylinder.
// Only the selected bicycle changes bins, on taking it or putting it down.
export function bikeAccess({barriers,user,camera},parked){
  const bins=new Map(),ray=new Raycaster(),point=new Vector3();
  const cell=p=>key(Math.floor(p.x/8),Math.floor(p.z/8));
  function add(b){
    const k=cell(b.p);
    if(!bins.has(k))bins.set(k,new Set());
    bins.get(k).add(b);
  }
  for(const b of parked)add(b);
  function remove(b){
    const k=cell(b.p),bin=bins.get(k);
    if(bin){bin.delete(b);if(!bin.size)bins.delete(k)}
    if(b.barriers){
      for(const box of b.barriers)barriers.remove(box);
      b.barriers=null;
    }
  }
  function park(b){
    add(b);
    const prism=(along,width,length,h)=>{
      const p=offset(b,along,0);
      return barriers.box(p.x,p.z,width,length,p.y-.17,p.y+h,b.yaw);
    };
    b.barriers=[prism(0,.164,1.83,.78),prism(-.13,b.load?.482:.38,1.01,1.06),prism(.34,.654,.18,1.13)];
  }
  function find(x,y){
    const touch=x!==undefined;
    if(touch)ray.setFromCamera({x:2*x/innerWidth-1,y:1-2*y/innerHeight},camera);
    let best=null,score=Infinity;
    const p=user.p,r=reach/metric(p),s=Math.sin(user.yaw),c=Math.cos(user.yaw);
    function consider(b){
      const dx=wrap(b.p.x-p.x,C)*metric(p),dz=b.p.z-p.z;
      const d=Math.hypot(dx,dz),dy=b.p.y-p.y;
      if(d>reach||Math.abs(dy)>.35+d*.53)return;
      let loss;
      if(touch){
        // The silhouette is long and low. Several local targets let the
        // visitor tap either tyre as well as the saddle or handlebar.
        let min=Infinity;
        for(const [a,h] of [[-.57,.4],[-.33,.875],[0,.52],[.34,1.02],[.57,.39]]){
          const t=offset(b,a,0);
          toXYZ(t.x,t.y+h,t.z,point);
          min=Math.min(min,ray.ray.distanceSqToPoint(point));
        }
        if(min>(.285+.035*d)**2)return;
        loss=Math.sqrt(min)+d*.058;
      }else{
        const dot=-(dx*s+dz*c)/Math.max(d,.01);
        if(dot<-.24&&d>1.38)return;
        loss=d+1.36*(1-dot);
      }
      if(loss>=score||!reachable(barriers,p,b))return;
      score=loss;best=b;
    }
    function scan(center){
      for(let i=Math.floor((center-r)/8);i<=Math.floor((center+r)/8);i++){
        for(let j=Math.floor((p.z-reach)/8);j<=Math.floor((p.z+reach)/8);j++){
          const bin=bins.get(key(i,j));
          if(bin)for(const b of bin)consider(b);
        }
      }
    }
    scan(p.x);
    if(p.x+r>C/2)scan(p.x-C);
    if(p.x-r< -C/2)scan(p.x+C);
    return best;
  }
  return {remove,park,find,reachable:b=>reachable(barriers,user.p,b)};
}

export function pullOut(b,user,motion){
  const dock=b.docked&&!b.taken;
  if(!dock){
    const here=motion.placement(b.p,b.yaw,b);
    if(here)return here;
  }
  // In a row, start on the visitor's side of the rail with the front
  // wheel facing the street. No teleport to the other side of a wall.
  const a=b.yaw,s=Math.sin(a),c=Math.cos(a);
  const dx=wrap(user.p.x-b.p.x,C)*metric(b.p),dz=user.p.z-b.p.z;
  const front=-(dx*s+dz*c)>0;
  const first=front?1:-1;
  // The bike can be lifted out of its own charging shoe. Both the
  // visitor and the bicycle still require a clear route to the exit.
  const lifting=dock&&b.rail?{barrier:b.barrier,barriers:[b.rail]}:b;
  function tryExit(center,heading,ignore){
    for(const turn of [0,Math.PI/2,-Math.PI/2]){
      const site=motion.placement(center,heading+turn,b);
      if(!site)continue;
      if(motion.pathFree(b.p,site.p,ignore)&&motion.pathFree(user.p,site.p,b))return site;
    }
    return null;
  }
  for(const sign of [first,-first]){
    const straight=a+(sign===1?0:Math.PI);
    for(const distance of (dock?[1.31,1.64,1.98,2.29,2.56]:[.35,.73,1.12,1.55])){
      const site=tryExit(offset(b,distance*sign,0),straight,lifting);
      if(site)return site;
    }
  }
  // At sheltered racks, a wall can run close behind the rear wheel.
  // Ease back from the shoe and turn out through an empty adjacent bay.
  if(dock){
    const side=dx*c-dz*s<0?-1:1;
    let fallback=null;
    for(const sign of [side,-side])for(const distance of [1.18,1.54,1.84]){
      const center=offset(b,-.42,sign*distance);
      for(const angle of [0,.35,-.35,.54]){
        const site=tryExit(center,a-sign*(Math.PI/2+angle),b);
        if(!site)continue;
        // Prefer enough room to get moving before the first steering
        // input, especially beside the mill's fruit stand.
        fallback??=site;
        if(motion.placement(offset(site,1.12,0),site.yaw,b)&&
           motion.placement(offset(site,2.24,0),site.yaw,b))return site;
      }
    }
    return fallback;
  }
  return null;
}

export function stepOff(b,motion){
  // Stand beside the pedal first. Keep a full walking radius outside
  // the parked frame even on a narrow landing or between two bollards.
  for(const side of [-.735,.735,-.575,.575]){
    for(const along of [0,-.29,.42,-.57,.72]){
      const foot=offset(b,along,side);
      if(motion.free(foot)&&motion.pathFree(b.p,foot))return foot;
    }
  }
  for(const along of [-1.01-BODY,1.01+BODY]){
    const foot=offset(b,along,0);
    if(motion.free(foot)&&motion.pathFree(b.p,foot))return foot;
  }
  return null;
}

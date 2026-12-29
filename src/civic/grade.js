import {Vector3} from 'three';
import {C,wrap} from '../base/space.js';
import {makeSurface} from '../understory/habitat.js';
import {yieldTask} from '../cycles/assembly.js';
import {civicFrame,installation} from './sites.js';

// Eased corners of the masonry and steel base plates, rubber feet, tyre
// centre lines and stand soles in the local XZ frame. Avoid sampling the
// empty space between the feet or underneath a carrier's overhang.
const pair=(x,z)=>[[-x,z],[x,z]];
const plate=(x,a,b)=>[...pair(x,a),...pair(x,b)];
const front=[[-.6245,0],[-.585,0],[-.5455,0],[.5155,0],[.555,0],[.5945,0],
  [.1236,-.21],[.1684,-.21],[.1236,.21],[.1684,.21],[.146,-.178],[.146,.178]];
const rim=Array.from({length:18},(_,i)=>[.106*Math.sin(i*Math.PI/9),.106*Math.cos(i*Math.PI/9)]);
const mounts={
  bicycle:front,
  reverse:front.map(([x,z])=>[-x,-z]),
  rack:[...plate(1.1545,-.995,-.887),...plate(.3345,-.995,-.887),
    ...plate(.82,-.54,.60),[0,-.54],[0,.60],...pair(.82,-.379)],
  cart:[...plate(.21,-.1076,-.0804),...plate(.238,-.1076,-.0804),...pair(.0955,.168),...pair(.1165,.192)],
  fountain:plate(.3325,-.3885,-.0395),
  recycle:plate(.7525,-.304,.282),
  parcel:plate(.838,-.2835,.2615),
  bench:[...plate(.813,-.235,.245),...plate(.675,-.235,.245)],
  bollard:rim,
  cafe:[...plate(.221,-.221,.221),...plate(.496,-.17,.17),...plate(.916,-.148,.148)]
};
const scratch=new Vector3(),reading=[0,0,0],support=new Float64Array(3*Math.max(...Object.values(mounts).map(a=>a.length)));

// Fit a rigid plane to the actual supports. A height raster may differ by
// several centimetres between its original survey and the R16F samples
// in the terrain mesh, especially far above the valley floor.
// Use the same half-precision triangles as the plants rooted in that mesh.
export function footing(site,frame,read){
  const {kind,s,z,h=0,slopeX=0,slopeZ=0}=site;
  const points=mounts[kind==='bicycle'&&site.direction===1?'reverse':kind];
  const n=points.length;
  let x=0,y=0,w=0,xx=0,xw=0,ww=0,xy=0,wy=0;
  for(let j=0,i=0;j<n;j++){
    const p=frame.intrinsic(points[j][0],0,points[j][1],scratch);
    read(p.x,p.z,reading);
    const a=wrap(p.x-s,C),b=p.z-z,c=reading[0]-p.y;
    support[i++]=a;support[i++]=b;support[i++]=c;
    x+=a;w+=b;y+=c;xx+=a*a;xw+=a*b;ww+=b*b;xy+=a*c;wy+=b*c;
  }
  // Eliminate the intercept from the normal equations. The two
  // coefficients are changes in height per metre of arc and axis.
  xx-=x*x/n;ww-=w*w/n;xw-=x*w/n;xy-=x*y/n;wy-=w*y/n;
  const d=xx*ww-xw*xw;
  const ds=(xy*ww-wy*xw)/d,dz=(wy*xx-xy*xw)/d;
  let base=Infinity,top=-Infinity;
  for(let i=0;i<n*3;i+=3){
    const t=support[i+2]-ds*support[i]-dz*support[i+1];
    base=Math.min(base,t);
    top=Math.max(top,t);
  }
  // A steel base is bedded into the paving. Rollers and rubber supports
  // absorb a small variation in tread compression on an uneven surface.
  // A 0.29 mm bedding allowance covers Float32 instance offsets.
  // Lift the projected contact map just enough to clear the substrate.
  return {h:h+base-.00029,slopeX:slopeX+ds,slopeZ:slopeZ+dz,shim:Math.max(0,top-base-.0025)};
}

// Preserve original survey and barrier heights. Rendering, jet dynamics
// and seated eye positions all read the same installation frame. Local
// decks, paving and hand-placed garden props have their own floor datum.
export async function seatSites(land,sites){
  const estate=land?.city?.amenities;
  if(!estate?.length||!land.survey?.land?.map)return;
  const read=makeSurface(land.survey),managed=new Set(estate);
  let start=performance.now();
  for(const site of sites)if(!site.frame&&managed.has(site)){
    installation.delete(site);
    installation.set(site,footing(site,civicFrame(site),read));
    if(performance.now()-start>4){await yieldTask();start=performance.now();}
  }
}

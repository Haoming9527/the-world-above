// A horizontal, eye-height light meter. Read the cosine-integrated sky
// lobe from the same field guiding a wall or paving stone. A small spatial
// footprint ignores pencil-thin obstructions like tree trunks and railings.
import {R,clamp,mix,smooth} from '../base/space.js';
import {charts,air} from './layout.js';

const fields=air.map(id=>charts.find(c=>c.name===id));
const taps=[
  [0,0,4],[-.83,0,2],[.83,0,2],[0,-.83,2],[0,.83,2],
  [-.82,-.82,1],[.82,-.82,1],[-.82,.82,1],[.82,.82,1]
];

function edge(c,s,z){
  const b=c.bounds;
  return Math.min(s-b[0],b[1]-s,z-b[2],b[3]-z);
}

function tap(data,start,stride,width,height,x,z){
  const u=clamp(x,0,width-1),v=clamp(z,0,height-1);
  const a=Math.min(width-2,Math.floor(u)),b=Math.min(height-2,Math.floor(v));
  const off=4*(start+a+b*stride);
  const lo=mix(data[off],data[off+4],u-a);
  const hi=mix(data[off+4*stride],data[off+4*stride+4],u-a);
  const d=mix(lo,hi,v-b)/255;
  return d*d*1.08;
}

export function readMeter(texture,yard){
  const {data,width}=texture.image,scale=width/2048;
  const square=yard?.u?.uYardA?.value?.image;
  function districtSlice(c,level,s,z){
    const index=6*level+1; // upward lobe
    const start=scale*(c.x+(index%c.cols)*c.w+width*(c.y+Math.floor(index/c.cols)*c.h));
    const b=c.bounds;
    const x=scale*((s-b[0])*(c.w-1)/(b[1]-b[0])+.5)-.5;
    const v=scale*((z-b[2])*(c.h-1)/(b[3]-b[2])+.5)-.5;
    return tap(data,start,width,c.w*scale,c.h*scale,x,v);
  }
  function spatial(s,h,z){
    let c=fields[0];
    for(let i=1;i<fields.length;i++)if(edge(fields[i],s,z)>0)c=fields[i];
    const levels=c.levels;
    let k=0;
    while(k<levels.length-2&&h>levels[k+1])k++;
    const t=clamp((h-levels[k])/(levels[k+1]-levels[k]),0,1);
    const a=districtSlice(c,k,s,z),b=districtSlice(c,k+1,s,z);
    const value=mix(a,b,t);
    if(!square)return value;
    // Use the finer square volume across shop thresholds. Its indexing
    // stores the six faces consecutively, with height inside each face.
    const x=(R-h)*Math.sin(s/R),blend=smooth(0,4,Math.min(35-Math.abs(x),40-Math.abs(z+24)));
    if(!blend)return value;
    const W=square.width,H=square.height,D=square.depth/6;
    const u=(x+35)*(W-1)/70,v=(z+64)*(H-1)/80;
    const tier=h-.311;
    const layer=clamp(Math.min(tier/.6,7)+Math.max(0,tier-4.2)/1.2,0,D-1);
    const lower=Math.min(D-2,Math.floor(layer));
    const base=(D+lower)*W*H;
    const first=tap(square.data,base,W,W,H,u,v);
    const second=tap(square.data,base+W*H,W,W,H,u,v);
    return mix(value,mix(first,second,layer-lower),blend);
  }
  function exposure(position,solar=1){
    const {x,y,z}=position;
    if(y>18||y< -1.94||Math.abs(x+25)>205||Math.abs(z-3)>151)return 0;
    const h=R-Math.hypot(x,R-y);
    if(h>6.7||h< -1.8)return 0;
    const s=R*Math.atan2(x,R-y);
    const limit=smooth(0,6,edge(fields[0],s,z))*smooth(-1.8,-1.34,h)*(1-smooth(4.42,6.7,h));
    if(limit<=0)return 0;
    let energy=0;
    for(const [dx,dz,w] of taps){
      const a=spatial(s+dx,h,z+dz);
      energy+=w*a*a;
    }
    const visibility=Math.sqrt(energy/16);
    const weather=.64+.36*smooth(.12,.92,solar);
    // Deeply screened work areas can receive less than a tenth of the
    // outdoor sky. Give the eye a second, narrower adaptation range here.
    const shelter=1.1*(1-smooth(.104,.679,visibility));
    const deep=.76*(1-smooth(.057,.229,visibility));
    return (shelter+deep)*limit*weather;
  }
  return {exposure,spatial};
}

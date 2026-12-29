// Sample the rendered surface through a radial ray. Near a rail, bench or
// sill the terrain elevation alone would put receivers inside the pavement.
import {R,clamp} from '../../src/base/space.js';
import {stair,ramp,FLOOR,BANK,INBOARD} from '../../src/harbour/plan.js';
import {brow} from '../../src/harbour/ramp.js';
import {COURT} from '../../src/quay/address.js';
import {charts} from '../../src/peninsula/layout.js';

const span=brow();
export function dockHeight(s,z){
  if(z>=BANK)return COURT;
  if(z<=INBOARD)return FLOOR;
  if(s>=ramp.f&&s<=ramp.e) {
    if(s<=ramp.a)return FLOOR;
    if(s<ramp.b)return span.cross(s);
    return COURT;
  }
  if(s>=stair.a&&s<=stair.b){
    if(z>=stair.z0)return COURT;
    const n=clamp(Math.floor(stair.n*(stair.z0-z)/(stair.z0-stair.z1)),0,stair.n-1);
    return COURT-(n+.5)*(COURT-FLOOR)/stair.n;
  }
  return z>-132.58?COURT:FLOOR;
}
const directions=[[1,0,0],[0,1,0],[0,0,1],[-1,0,0],[0,-1,0],[0,0,-1]];

function grid(info,app,divisor){
  const {name,bounds:[s0,s1,z0,z1],levels}=info;
  const w=Math.max(2,Math.round(info.w/divisor)),h=Math.max(2,Math.round(info.h/divisor));
  const count=levels?levels.length*6:1;
  const dx=(s1-s0)/(w-1),dz=(z1-z0)/(h-1);
  const c=new Float64Array(w),sn=c.slice();
  const data=new Float32Array(h*w*6*count);
  const expected=levels?null:new Float32Array(h*w);
  const assigned=levels?null:new Float32Array(h*w).fill(-1e5);
  for(let i=0;i<w;i++){
    const s=s0+i*dx;
    c[i]=Math.cos(s/R);sn[i]=Math.sin(s/R);
    for(let j=0;j<h;j++){
      const z=z0+j*dz,t=j*w+i;
      if(levels){
        for(let l=0;l<levels.length;l++){
          const r=R-levels[l];
          for(let k=0;k<6;k++){
            const [x,y,f]=directions[k],u=6*(t+w*h*(6*l+k));
            data[u]=sn[i]*r;data[u+1]=R-r*c[i];data[u+2]=z;
            data[u+3]=c[i]*x-sn[i]*y;data[u+4]=sn[i]*x+c[i]*y;data[u+5]=f;
          }
        }
        continue;
      }
      let floor=app.land.survey.height(s,z);
      if(z<BANK&&s>-7&&s<48)floor=dockHeight(s,z);
      else {
        const paved=app.ward.access.floor(s,z,Math.max(.18,floor+.14),true);
        floor=paved?.h??floor;
      }
      const height=Math.max(-2.5,floor);
      const r=R-height,u=6*t;
      expected[t]=height;
      data[u]=sn[i]*r;data[u+1]=R-r*c[i];data[u+2]=z;
      data[u+3]=-sn[i];data[u+4]=c[i];
    }
  }

  function raster(p,nx,ny,nz){
    // Projection to [s,z] is monotonic on each edge of a triangle.
    const a=R*Math.atan2(p[0],R-p[1]),b=R*Math.atan2(p[3],R-p[4]),d=R*Math.atan2(p[6],R-p[7]);
    const col0=Math.max(0,Math.ceil((Math.min(a,b,d)-s0)/dx));
    const col1=Math.min(w-1,Math.floor((Math.max(a,b,d)-s0)/dx));
    if(col0>col1)return;
    const row0=Math.max(0,Math.ceil((Math.min(p[2],p[5],p[8])-z0)/dz));
    const row1=Math.min(h-1,Math.floor((Math.max(p[2],p[5],p[8])-z0)/dz));
    if(row0>row1)return;
    for(let i=col0;i<=col1;i++){
      const cos=c[i],sin=sn[i];
      const az=p[5]-p[2],bz=p[8]-p[2];
      const x=cos*p[0]+sin*(p[1]-R);
      const ax=cos*(p[3]-p[0])+sin*(p[4]-p[1]);
      const bx=cos*(p[6]-p[0])+sin*(p[7]-p[1]);
      const det=ax*bz-az*bx;
      if(Math.abs(det)<1e-12)continue;
      for(let j=row0;j<=row1;j++){
        const t=j*w+i,u=6*t;
        const z=data[u+2]-p[2];
        const v=(-x*bz-z*bx)/det,m=(ax*z+x*az)/det;
        if(v<-.00003||m<-.00003||v+m>1.00003)continue;
        const px=p[0]+v*(p[3]-p[0])+m*(p[6]-p[0]);
        const py=p[1]+v*(p[4]-p[1])+m*(p[7]-p[1]);
        const y=R-(R-py)*cos-px*sin;
        const limit=name==='pear'?.184:name==='works'?.088:.028;
        if(y<=assigned[t]||y<expected[t]-.021||y>expected[t]+limit)continue;
        assigned[t]=y;
        data[u]=px;data[u+1]=py;
        data[u+3]=nx;data[u+4]=ny;data[u+5]=nz;
      }
    }
  }
  function finish(){
    if(levels)return null;
    let measured=0;
    for(let i=0;i<h*w;i++){
      const j=6*i;
      const hit=assigned[i]>-1e4;
      if(hit)measured++;
      for(let k=0;k<3;k++)data[j+k]+=(hit?.0014:.0047)*data[j+3+k];
    }
    return measured;
  }
  return {data,raster,finish,meta:{...info,w,h,count:w*h*count}};
}

export function receivers(app,divisor=1,square=false){
  const cells=charts.map(c=>grid(c,app,divisor));
  const walks=cells.filter(c=>!c.meta.levels);
  // The square's existing shader has an independent 10 cm paving chart.
  // Project its own surface sites into the same scene, outside the packed
  // peninsula charts so their addresses and resolution remain unchanged.
  const yard=square?grid({name:'square',bounds:[-35,35,-64,16],w:701,h:801},app,1):null;
  if(yard)walks.push(yard);
  const hit=p=>{
    if(Math.min(p[1],p[4],p[7])>13||Math.max(p[1],p[4],p[7])< -2.6)return;
    const x=p[3]-p[0],y=p[4]-p[1],z=p[5]-p[2];
    const dx=p[6]-p[0],dy=p[7]-p[1],dz=p[8]-p[2];
    const nx=y*dz-z*dy,ny=z*dx-x*dz,nz=x*dy-y*dx;
    const l=Math.sqrt(nx*nx+ny*ny+nz*nz);
    if(l<1e-10||ny<.88*l)return;
    const z0=Math.min(p[2],p[5],p[8]),z1=Math.max(p[2],p[5],p[8]);
    const x0=Math.min(p[0],p[3],p[6]),x1=Math.max(p[0],p[3],p[6]);
    for(const r of walks){
      const [w,e,n,s]=r.meta.bounds;
      if(z1<n||z0>s||x1<w-1||x0>e+1)continue;
      r.raster(p,nx/l,ny/l,nz/l);
    }
  };
  function finalize(){
    let count=0;
    for(const r of cells){
      r.meta.measured=r.finish();r.meta.first=count;
      count+=r.meta.count;
    }
    const points=new Float32Array(6*count);
    for(const r of cells)points.set(r.data,r.meta.first*6);
    if(yard)yard.meta.measured=yard.finish();
    return {points,layout:cells.map(r=>r.meta),yard};
  }
  return {hit,finalize};
}

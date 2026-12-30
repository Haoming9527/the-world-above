// Export one position and one normal per occupied texel. All calculations
// are in the actual world frame of the bent shell, including sloping roofs.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {chartLayout} from '../../../src/peninsula/boxes.js';

const root=resolve(process.argv[2]);
const parts=JSON.parse(readFileSync(join(root,'world.json'))).houses;
const data=readFileSync(join(root,'houses.bin'));
const matrices=new Float32Array(data.buffer,data.byteOffset,data.length/4);
for(const p of parts)p.matrices=matrices.subarray(16*p.first,16*(p.first+p.count));
const axis=new Float64Array(3);
const offset=.0014;
const local=(i,n)=>(i+.25)/(n-.5)-.5;
// Exact 1D integral of the hat function with the clamped filter at a
// chart boundary. Interpolation halfway from the edge starts at t=.25.
const weight=(i,n)=>n===1?1:(i===0||i===n-1?.75:1)/(n-.5);

// Slight overlaps at the edges of an inset lamp are intentional in the
// mesh. Locate the actual contacting surfaces and resolve the millimetres
// between the diffuser and metal trim, leaving unrelated fittings coarse.
const lamps=[],refine=[],neighbours=new Map();
for(const p of parts)if(p.lamp&&!p.tube){
  for(let i=p.first;i<p.first+p.count;i++){
    const l=16*i;
    const direction=[l,l+4,l+8].map(k=>{
      const x=matrices[k],y=matrices[k+1],z=matrices[k+2],h=Math.hypot(x,y,z);
      return [x/h,y/h,z/h,h*.5];
    });
    lamps.push({l,dir:direction});
  }
}
function inEmitter(x,y,z,{l,dir},margin){
  x-=matrices[l+12];y-=matrices[l+13];z-=matrices[l+14];
  return dir.every(([a,b,c,r])=>Math.abs(a*x+b*y+c*z)<r+margin);
}
for(const part of parts)if(!part.lamp&&!part.sheet){
  for(let i=part.first;i<part.first+part.count;i++){
    const m=16*i;
    const a=matrices[m+12],b=matrices[m+13],c=matrices[m+14];
    for(const lamp of lamps){
      const l=lamp.l;
      if(Math.abs(a-matrices[l+12])>.50||Math.abs(b-matrices[l+13])>.50||Math.abs(c-matrices[l+14])>.50)continue;
      const r=.5*Math.hypot(...matrices.subarray(m,m+12));
      if(r>.47||!inEmitter(a,b,c,lamp,r))continue;
      if(!neighbours.has(i)){if(!part.tube)refine.push(i);neighbours.set(i,[])}
      neighbours.get(i).push(lamp);
    }
  }
}
console.log(lamps.length,'lamps,',refine.length,'fine fittings');

for(const compact of parts.some(p=>p.sheet)?[false]:[false,true]){
  const layout=chartLayout(parts,compact,refine);
  const {charts,width,height,samples,count}=layout;
  const points=new Float32Array(samples*6),location=new Uint32Array(samples);
  const area=new Float32Array(samples);
  const faces=new Uint32Array(samples),taken=new Uint8Array(width*height);
  const seams=[],buried=[];
  let at=0,maxSkew=0,low=1000,high=0,partIndex=0;
  function face(origin,m,normal,column,row,x,y,w,h,side,faceIndex){
    const nx=matrices[m+4*normal],ny=matrices[m+4*normal+1],nz=matrices[m+4*normal+2];
    const sc=side/Math.hypot(nx,ny,nz);
    const length=i=>Math.hypot(matrices[m+i*4],matrices[m+i*4+1],matrices[m+i*4+2]);
    const sqm=length(column)*length(row);
    axis[normal]=.5*side+offset*sc;
    for(let j=0;j<h;j++){
      axis[row]=local(j,h);
      for(let i=0;i<w;i++){
        axis[column]=local(i,w);
        const a=axis[0],b=axis[1],c=axis[2],k=6*at;
        for(let r=0;r<3;r++)points[k+r]=a*matrices[m+r]+b*matrices[m+r+4]+c*matrices[m+r+8]+matrices[m+r+12];
        points[k+3]=nx*sc;points[k+4]=ny*sc;points[k+5]=nz*sc;
        area[at]=sqm*weight(i,w)*weight(j,h);
        const p=origin+(y+j)*width+x+i;
        if(taken[p]||p<0||p>=taken.length)throw Error('Overlapping or off-atlas chart');
        taken[p]=1;location[at]=p;faces[at]=faceIndex;at++;
      }
    }
  }
  function fitting(m,lengths,origin,w,h,cap,tube,faceIndex){
    const {taper,sides}=tube;
    // Follow CylinderGeometry's two triangles on each chord. Its diagonal
    // connects the lower left to the upper right in UV space. The same
    // barycentric weights work on the sloped sides of planters and tanks.
    const step=Math.PI*2/sides,rim=Math.cos(step*.5);
    const base=lengths[0]*.5,apex=base*taper;
    const slant=Math.hypot(lengths[1],(apex-base)*rim);
    const sideArea=(base+apex)*sides*Math.sin(.5*step)*slant;
    function emit(x,y,z,nx,ny,nz,p,id){
      nx/=lengths[0]**2;ny/=lengths[1]**2;nz/=lengths[2]**2;
      const normalScale=1/Math.hypot(nx*lengths[0],ny*lengths[1],nz*lengths[2]);
      for(let r=0;r<3;r++){
        const a=matrices[m+r],b=matrices[m+r+4],c=matrices[m+r+8];
        const n=(nx*a+ny*b+nz*c)*normalScale;
        points[at*6+r]=x*a+y*b+z*c+matrices[m+r+12]+offset*n;
        points[at*6+r+3]=n;
      }
      if(taken[p]||p<0||p>=taken.length)throw Error('Overlapping fitting chart');
      taken[p]=1;location[at]=p;faces[at]=id;at++;
    }
    for(let j=0;j<h;j++){
      const y=local(j,h),v=y+.5;
      seams.push(at,at+w-1);
      for(let i=0;i<w;i++){
        const u=sides*i/(w-1),sector=Math.min(sides-1,Math.floor(u)),t=u-sector;
        const a=step*sector,b=a+step;
        const x0=Math.sin(a),z0=Math.cos(a),x1=Math.sin(b),z1=Math.cos(b);
        const left=.5*((1-t)+(taper-1)*Math.max(v-t,0));
        const right=.5*(t+(taper-1)*Math.min(t,v));
        const x=left*x0+right*x1,z=left*z0+right*z1;
        const band=2*(1+(taper-1)*v)/(1+taper);
        area[at]=sideArea*band*weight(j,h)*(i===0||i===w-1?.5:1)/(w-1);
        emit(x,y,z,x0*(1-t)+x1*t,.5*(1-taper),z0*(1-t)+z1*t,origin+j*width+i,faceIndex);
      }
    }
    for(let side=0;side<2;side++){
      const sign=side?1:-1,t=side?taper:1;
      for(let j=0;j<cap;j++)for(let i=0;i<cap;i++){
        const x=local(j,cap)*sign,z=local(i,cap);
        const k=t/Math.max(1,Math.hypot(x,z)*2/rim);
        area[at]=.5*sides*Math.sin(step)*(base*t)**2/(cap*cap);
        emit(x*k,sign*.5,z*k,0,sign,0,origin+(h+j)*width+cap*side+i,faceIndex+side+1);
      }
    }
  }
  // Each spandrel is four points, split along the exact diagonal
  // written by the stonemason. Transform the receiver with the same
  // barycentric coordinates the GPU uses to interpolate its chart.
  function planar(m,origin,w,h,faceIndex){
    const v=[0,1,2,3].map(q=>matrices.slice(m+4*q,m+4*q+3));
    const s=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
    const e=s(v[1],v[0]),f=s(v[3],v[0]),k=s(v[2],v[0]);
    const diff=s(s(k,e),f);
    const cross=(a,b)=>{
      const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
      const d=Math.hypot(...n);
      if(d<1.e-10)throw Error('Collapsed architectural panel');
      return {n:n.map(t=>t/d),d};
    };
    const lo=cross(e,k),hi=cross(k,f);
    const edge=(i,n)=>Math.max(0,Math.min(1,(i-.25)/(n-.5)));
    const integral=x=>.5*Math.max(0,x)**2;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const a=local(i,w)+.5,b=local(j,h)+.5;
      const n=(a>=b?lo:hi).n;
      const x=edge(i,w),y=edge(j,h),u=edge(i+1,w),z=edge(j+1,h);
      const below=integral(u-y)-integral(u-z)-integral(x-y)+integral(x-z);
      area[at]=below*lo.d+((u-x)*(z-y)-below)*hi.d;
      for(let r=0;r<3;r++){
        points[6*at+r]=matrices[m+r]+a*e[r]+b*f[r]+Math.min(a,b)*diff[r]+offset*n[r];
        points[6*at+3+r]=n[r];
      }
      const p=origin+j*width+i;
      if(taken[p]||p<0||p>=taken.length)throw Error('Overlapping facing chart');
      taken[p]=1;location[at]=p;faces[at]=faceIndex;at++;
    }
  }
  for(let i=0;i<count;i++){
    const n=i*4,m=i*16,d=charts[n+2],k=charts[n+3];
    const a=d&127,b=d>>7,c=k&127,ix=(k>>7)%3,iy=((k>>7)-ix)/3,iz=3-ix-iy;
    while(parts[partIndex].first+parts[partIndex].count<=i)partIndex++;
    if(parts[partIndex].sheet){
      planar(m,charts[n]+width*charts[n+1],d,c,6*i);
      continue;
    }
    const lengths=[];
    for(let j=0;j<3;j++){
      const t=m+4*j;
      const length=Math.hypot(matrices[t],matrices[t+1],matrices[t+2]);
      high=Math.max(high,length);low=Math.min(low,length);lengths.push(length);
      for(let v=0;v<j;v++){
        const l=m+4*v;
        const dot=matrices[t]*matrices[l]+matrices[t+1]*matrices[l+1]+matrices[t+2]*matrices[l+2];
        maxSkew=Math.max(maxSkew,Math.abs(dot/(length*lengths[v])));
      }
    }
    const origin=charts[n]+width*charts[n+1],start=at;
    if(k&32768){
      fitting(m,lengths,origin,d,c,(k>>7)&127,parts[partIndex].tube,6*i);
    }else{
      if(lengths[ix]>lengths[iy]+.00011||lengths[iy]>lengths[iz]+.00011)throw Error('Incorrect axis order');
      for(let side=0;side<2;side++){
        face(origin,m,ix,iy,iz,b*side,0,b,c,2*side-1,6*i+side);
        face(origin,m,iy,ix,iz,2*b+a*side,0,a,c,2*side-1,6*i+2+side);
        face(origin,m,iz,iy,ix,b*side,c,b,a,2*side-1,6*i+4+side);
      }
    }
    const fixtures=neighbours.get(i);
    if(fixtures)for(let k=start;k<at;k++){
      if(fixtures.some(l=>inEmitter(points[k*6],points[k*6+1],points[k*6+2],l,.0001)))buried.push(k);
    }
  }
  for(const id of buried)area[id]=0;
  assert.equal(samples,at);assert.ok(maxSkew<1e-5&&low>0);
  const target=join(root,compact?'compact':'full');
  mkdirSync(target,{recursive:true});
  const {charts:_,...description}=layout;
  description.offset=offset;description.mostTilt=maxSkew;
  console.log(target,description,{smallest:low,largest:high});
  description.refine=refine;description.buried=buried.length;
  console.log(buried.length,'buried sites');
  writeFileSync(join(target,'layout.json'),JSON.stringify(description));
  for(const [key,array] of Object.entries({points,location,faces,charts,area,seams:Uint32Array.from(seams),buried:Uint32Array.from(buried)}))
    writeFileSync(join(target,key+'.bin'),array);
}

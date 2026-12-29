import {nurseryEnds} from './nursery.js';
import {C,L,wrap,clamp} from '../base/space.js';

// A cell stores the offset of its first segment reference and an 8-bit count.
// A reference packs 4 bits of class, 8 of width in decimetres, 20 of index.
// Each texel carries four address words or one stroke's IEEE-754 data.
// The same arrays serve the terrain pass and the player's acoustic query.
export const cols=512,rows=640;
const cellCount=cols*rows,pad=.78;
const east=x=>Math.floor((x/C+.5)*cols);
const south=z=>clamp(Math.floor((z/L+.5)*rows),0,rows-1);
const flat=(i,j)=>(i&(cols-1))+cols*j;

export function apronEdges(routes){
  const list=[];
  for(const r of routes){
    if(r.east)continue;
    if(r.id==='nursery'){
      for(const rows of nurseryEnds()){
        for(let k=1;k<rows.length;k++)list.push([...rows[k-1],...rows[k],103,1]);
      }
    }
    for(const u of r.ramp?[r.length]:[0,r.length]){
      const width=r.width+.22;
      const v=u+(u>0?-1:1)*.25;
      list.push([r.S(u),r.Z(u),r.S(v),r.Z(v),Math.round(10*width),4]);
    }
  }
  return list;
}

export function indexStreets(buffer,aprons=[],connectors=null,sites=[]){
  const d=new DataView(buffer);
  const steps=connectors?new DataView(connectors):null;
  if(steps&&steps.byteLength%10)throw Error('Truncated door path');
  const entrances=steps?steps.byteLength/10:0;
  let count=0,strips=0,ptr=0;
  while(ptr<d.byteLength){
    if(ptr+4>d.byteLength)throw Error('Truncated street header');
    const n=d.getUint16(ptr,true);
    if(n<2||!d.getUint8(ptr+2)||d.getUint8(ptr+3)>3)throw Error('Invalid street data');
    ptr+=n*6+4;count+=n-1;strips++;
  }
  const marks=sites.length/4;
  if(ptr!==d.byteLength||count+aprons.length+entrances+marks>1048576)throw Error('Invalid street payload');
  const cap=Math.ceil((count+aprons.length+entrances+marks)/cols)*cols;
  const xy=new Float32Array(cap*4),kinds=new Uint16Array(cap),counts=new Uint16Array(cellCount);
  let n=0,total=0;
  const segment=(x,z,endX,endZ,width,kind)=>{
    const i=4*n;
    xy[i]=x;xy[i+1]=z;xy[i+2]=endX-x;xy[i+3]=endZ-z;
    if(xy[i+2]===0&&xy[i+3]===0)throw Error('Zero-length street');
    kinds[n++]=width|(kind<<8);
  };
  ptr=0;
  while(ptr<d.byteLength){
    const len=d.getUint16(ptr,true),width=d.getUint8(ptr+2),kind=d.getUint8(ptr+3);
    ptr+=4;
    let lastX,lastZ;
    for(let j=0;j<len;j++){
      const x=d.getInt16(ptr,true)/3,z=d.getInt16(ptr+2,true)/3;
      if(j)segment(lastX,lastZ,x,z,width,kind);
      lastX=x;lastZ=z;
      ptr+=6;
    }
  }
  for(const apron of aprons)segment(...apron);
  for(let j=0;j<entrances*10;j+=10){
    const kind=steps.getUint8(j),width=steps.getUint8(j+1);
    if((kind!==5&&kind!==6)||!width)throw Error('Invalid door path');
    segment(steps.getInt16(j+2,true)/3,steps.getInt16(j+4,true)/3,
      steps.getInt16(j+6,true)/3,steps.getInt16(j+8,true)/3,width,kind);
  }
  // Lamps share the index so the fragment shader can evaluate just the
  // spill incident at this point. The last two numbers are a unit heading.
  const items=n;
  for(let j=0;j<sites.length;j+=4){
    const type=sites[j+3],yaw=sites[j+2]*Math.PI/128;
    const i=4*n;
    xy[i]=sites[j]*.25;xy[i+1]=sites[j+1]*.25;
    xy[i+2]=-Math.sin(yaw);xy[i+3]=-Math.cos(yaw);
    kinds[n++]=[124,217,16,51,82,31][type]|((type+7)<<8);
  }
  function cover(out){
    for(let i=0;i<n;i++){
      const x=xy[4*i],z=xy[4*i+1],bx=i<items?x+xy[4*i+2]:x,bz=i<items?z+xy[4*i+3]:z;
      const half=(kinds[i]&255)*.05+((kinds[i]>>8)<=3?3.5:pad);
      const x0=east(Math.min(x,bx)-half),x1=east(Math.max(x,bx)+half);
      const z0=south(Math.min(z,bz)-half),z1=south(Math.max(z,bz)+half);
      const ref=(kinds[i]<<20)|i;
      for(let v=z0;v<=z1;v++){
        for(let u=x0;u<=x1;u++){
          const j=flat(u,v);
          if(out)out[(out[j]&0xffffff)+(--counts[j])]=ref;
          else {counts[j]++;total++}
        }
      }
    }
  }
  cover(null);
  const words=Math.ceil((cellCount+total)/(4*cols))*4*cols;
  const storage=new ArrayBuffer((words+xy.length)*4);
  const addresses=new Uint32Array(storage,0,words);
  const strokes=new Float32Array(storage,words*4);
  strokes.set(xy);
  let start=cellCount,max=0;
  for(let i=0;i<cellCount;i++){
    const n=counts[i];
    addresses[i]=(n<<24)|start;
    start+=n;max=Math.max(n,max);
  }
  if(max>255||start>0xffffff)throw Error('Street bucket overflow');
  cover(addresses);
  const map={xy:strokes,addresses,max,count,strips,entrances,items,marks};
  for(let i=items*4;i<n*4;i+=4){
    const kind=sites[i-items*4+3];
    if(streetAt(map,xy[i],xy[i+1],kind<3?.24:.73)>=0)strokes[i+2]=strokes[i+3]=0;
  }
  return map;
}

export function streetAt({xy,addresses},s,z,margin=0){
  const address=addresses[flat(east(s),south(z))];
  const n=address>>>24,start=address&0xffffff;
  let best=-Infinity,kind=-1;
  for(let j=0;j<n;j++){
    const ref=addresses[start+j],i=(ref&1048575)*4;
    if((ref>>>28)>=7)continue;
    const dx=wrap(s-xy[i],C),dz=z-xy[i+1];
    const ax=xy[i+2],az=xy[i+3];
    const t=clamp((dx*ax+dz*az)/(ax*ax+az*az),0,1);
    const fit=((ref>>>20)&255)*.05-Math.hypot(dx-t*ax,dz-t*az);
    if(fit>best){best=fit;kind=ref>>>28}
  }
  return best>=-Math.min(pad,margin)?kind:-1;
}

// Cull against both the compressed grid and the actual capsule around
// each stroke. A tile near the viewer can measure only a metre across.
// A bounding sphere on this projected tile is conservative on every slope.
export function touches({xy,addresses},x,z,w,wide=false,rural=false){
  const x0=Math.floor(x*cols),x1=Math.floor((x+w-1e-8)*cols);
  const z0=Math.floor(z*rows),z1=Math.floor((z+w-1e-8)*rows);
  const centreX=(x+w*.5-.5)*C,centreZ=(z+w*.5-.5)*L;
  // Include the sub-pixel fringe where fine gravel meets the grass.
  const radius=w*13023+.746;
  for(let v=z0;v<=z1;v++)for(let u=x0;u<=x1;u++){
    const cell=addresses[flat(u,v)];
    const n=cell>>>24,start=cell&0xffffff;
    for(let k=start;k<start+n;k++){
      const ref=addresses[k],i=(ref&1048575)*4;
      if(rural&&(ref>>>28)>3)continue;
      if((ref>>>28)>=7){
        if(xy[i+2]===0&&xy[i+3]===0)continue;
        const dx=wrap(centreX-xy[i],C),dz=centreZ-xy[i+1];
        if(dx*dx+dz*dz<(((ref>>>20)&255)*.05+radius)**2)return true;
        continue;
      }
      const dx=wrap(centreX-xy[i],C),dz=centreZ-xy[i+1];
      const ax=xy[i+2],az=xy[i+3];
      const t=clamp((dx*ax+dz*az)/(ax*ax+az*az),0,1);
      const test=((ref>>>20)&255)*.05+radius+(wide&&(ref>>>28)<=3?3.5-.746:0);
      if((dx-t*ax)**2+(dz-t*az)**2<=test*test)return true;
    }
  }
  return false;
}


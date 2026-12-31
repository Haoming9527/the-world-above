import * as T from 'three';
import {C,L,R} from '../../../base/space.js';
import {civicFootprints} from '../../../civic/sites.js';

const NX=512,NZ=640,headers=NX*NZ;
export const edgeDepth=[.34,.31,.78,.927,.27,.384,.263,.837];
export const family=['bicycle','rack','cart','fountain','recycle','parcel','bench','bollard','cafe'];
const rowFor=z=>Math.floor((z/L+.5)*NZ);
const colFor=s=>Math.floor((s/C+.5)*NX);

// Quantized lines belonging to the same property share exact endpoints.
// A masonry butt joint lets the long grain continue through the corner.
// Terminate the return at its inside face to avoid doubled coping slabs.
function joints(file,count){
  const trim=new Float32Array(count*2);
  const held=new Map();
  const at=i=>file.getInt16(i,true);
  for(let i=0;i<count;i++){
    const base=16+12*i;
    for(let tip=0;tip<2;tip++){
      const x=at(base+4*tip),z=at(base+4*tip+2);
      const key=(x+32768)*65536+z+32768;
      const j=held.get(key);
      if(j===undefined){held.set(key,i*2+tip);continue}
      const other=16+12*(j>>1);
      if(file.getUint16(other+10)!==file.getUint16(base+10))continue;
      const dx=at(base+4)-at(base),dz=at(base+6)-at(base+2);
      const sx=at(other+4)-at(other),sz=at(other+6)-at(other+2);
      if(Math.abs(dx*sx+dz*sz)>.192*Math.hypot(dx,dz)*Math.hypot(sx,sz))continue;
      const leaf=edgeDepth[file.getUint8(base+8)]*.5;
      const core=edgeDepth[file.getUint8(other+8)]*.5;
      trim[j]=leaf;
      trim[i*2+tip]=-core;
      held.delete(key);
    }
  }
  return trim;
}

// One directory serves collision, vegetation exclusion, streaming and the
// actual substrate. Extend the existing float texture with a second set of
// addresses, preserving the original offsets and sampler count.
export function readSites(bytes,survey,parcel,barriers,locations,annex=null){
  const file=new DataView(bytes);
  if(file.getUint32(0)!==0x41575031)throw Error('Unknown court survey');
  const edgeCount=file.getUint32(4,true),padCount=file.getUint32(8,true),itemCount=file.getUint32(12,true);
  const total=edgeCount+padCount+itemCount;
  if(bytes.byteLength!==16+12*(edgeCount+padCount)+8*itemCount)throw Error('Short court register');
  const trim=joints(file,edgeCount);
  const cells=new Array(headers);
  const old=parcel.u.uLots.value;
  const head=old.image.data.length,table=head+headers,list=table+total*8;
  const fields=new Float32Array(8*total),tones=new Uint8Array(2*total);
  let max=0,references=0;
  const height=survey.height;
  const at=i=>file.getInt16(i,true),byte=i=>file.getUint8(i);
  for(let n=0,j=16;n<total;n++){
    let x=at(j)/3,z=at(j+2)/3;
    let w,d,c,s,kind,tone,info;
    if(n<edgeCount){
      const dx=at(j+4)/3-x,dz=at(j+6)/3-z;
      w=Math.hypot(dx,dz);c=dx/w;s=-dz/w;
      x+=dx*.5;z+=dz*.5;
      kind=byte(j+8);d=edgeDepth[kind];
      tone=byte(j+10);info=byte(j+11);
      const rise=byte(j+9)*.01;
      fields[8*n+7]=rise;
      j+=12;
      if(barriers){
        const start=height(x-dx*.5,z-dz*.5),end=height(x+dx*.5,z+dz*.5);
        const mid=height(x,z);
        const low=Math.min(start,mid,end)-.422,high=Math.max(start,mid,end)+rise+.178;
        const begin=trim[n*2],finish=trim[n*2+1];
        const centre=.5*(finish-begin);
        barriers.box(x+c*centre,z-s*centre,w+begin+finish+.062,d+.024,low,high,Math.atan2(s,c));
      }
    }else{
      const yaw=at(j+4)*Math.PI/32768;
      c=Math.cos(yaw);s=Math.sin(yaw);
      const h=height(x,z);
      if(n<edgeCount+padCount){
        kind=8+byte(j+6);w=byte(j+7)*.1;d=byte(j+8)*.1;tone=byte(j+9);info=byte(j+11);
        fields[8*n+7]=byte(j+10);
        j+=12;
        if(barriers){
          if(kind===8||kind===9){
            for(const a of [-1,1])for(const b of [-1,1]){
              const u=a*(w*.5-.221),v=b*(d*.5-.217);
              const sx=x+(c*u+s*v)/(1-h/R),sz=z+c*v-s*u;
              barriers.post(sx,sz,.129,h-.347,h+2.54);
            }
            if(kind===8){
              const offset=-d*.5+.437;
              barriers.box(x+s*offset/(1-h/R),z+c*offset,w-.92,.594,h-.251,h+.864,yaw);
            }else if(fields[8*n+7]===0){
              const offset=-d*.5+.317;
              barriers.box(x+s*offset/(1-h/R),z+c*offset,w-.957,.483,h-.261,h+1.34,yaw);
            }
          }else if((kind===10||kind===12)&&fields[8*n+7]===0){
            const offset=-d*.5+.393;
            barriers.box(x+s*offset/(1-h/R),z+c*offset,kind===10?3.667:2.417,.594,h-.251,h+.864,yaw);
          }else if(kind===11){
            // The gap through the raised planting beds remains traversable.
            for(const side of [-1,1]){
              const offset=side*w*.283;
              barriers.box(x+c*offset/(1-h/R),z-s*offset,w*.318+.036,d-.384,h-.319,h+.56,yaw);
            }
          }
        }
      }else{
        const index=byte(j+6),name=family[index];
        const [width,depth,rise]=civicFootprints[name];
        kind=16+index;tone=0;info=byte(j+7);
        const slopeX=(height(x+.234,z)-height(x-.234,z))/.468;
        const slopeZ=(height(x,z+.234)-height(x,z-.234))/.468;
        const site={kind:name,s:x,z,h,yaw,seed:info,slopeX,slopeZ,managed:true};
        locations.push(site);
        if(barriers){
          if(name==='bollard')barriers.post(x,z,width*.5,h-.09,h+rise);
          else{
            const m=1/(1-h/R)-1;
            const W=width+Math.abs(m)*(width*c*c+depth*Math.abs(s*c));
            const D=depth+Math.abs(m)*(depth*s*s+width*Math.abs(s*c));
            const obstacle=barriers.box(x,z,W,D,h-.103,h+rise,yaw);
            if(name==='bicycle'||name==='rack'){
              site.parkingBarrier=obstacle;
              // The unused height component on a furniture record carries
              // its vacancy. Refresh just this one RGBA texel on collection.
              const slot=table+8*n+4;
              site.setVacancy=fraction=>{
                const map=parcel.u.uLots.value;
                map.image.data[slot+3]=fraction;
                map.addUpdateRange(slot,4);
                map.needsUpdate=true;
              };
            }
          }
        }
        w=width+.721;d=depth+1.237;
        j+=8;
      }
    }
    if(!(w>0&&d>0))throw Error('Non-positive garden footprint');
    const k=8*n;
    fields[k]=x;fields[k+1]=z;fields[k+2]=c;fields[k+3]=s;
    fields[k+4]=w*.5;fields[k+5]=d*.5;fields[k+6]=kind;
    tones[n*2]=tone;tones[n*2+1]=info;
    const left=(Math.abs(c)*w+Math.abs(s)*d)*.5+2.71;
    const top=(Math.abs(s)*w+Math.abs(c)*d)*.5+2.71;
    const first=colFor(x-left),last=colFor(x+left);
    const begin=Math.max(0,rowFor(z-top)),end=Math.min(NZ-1,rowFor(z+top));
    for(let r=begin;r<=end;r++)for(let u=first;u<=last;u++){
      const key=(u&511)+r*NX;
      const slots=cells[key]??(cells[key]=[]);
      slots.push(n);
      max=Math.max(max,slots.length);references++;
    }
  }
  if(max>=64||references>=262144)throw Error('Court cell exceeds the index size');
  const rows=Math.ceil((list+references+(annex?.memory??0))/4096);
  const data=new Float32Array(rows*4096);
  data.set(old.image.data,0);
  data.set(fields,table);
  let next=list;
  for(let j=0;j<headers;j++){
    const ids=cells[j];
    if(!ids)continue;
    data[head+j]=(next-list)*64+ids.length;
    for(const n of ids)data[next++]=n;
  }
  annex?.pack(data,next);
  const map=new T.DataTexture(data,1024,rows,T.RGBAFormat,T.FloatType);
  map.name='Parcels · leases, planting, courts';map.needsUpdate=true;
  parcel.u.uLots.value=map;old.dispose();
  const prior=parcel.clearance;
  function clearance(x,z){
    const row=rowFor(z);
    if(row<0||row>=NZ)return Infinity;
    const bits=data[head+(colFor(x)&511)+row*NX];
    const at=list+(bits>>6),stop=at+(bits&63);
    let result=Infinity;
    for(let j=at;j<stop;j++){
      const i=table+data[j]*8;
      const ds=x-data[i],dz=z-data[i+1],c=data[i+2],s=data[i+3];
      const u=Math.abs(ds*c-dz*s)-data[i+4];
      const kind=data[i+6];
      const apron=kind<8?0:kind<16?.351:.07;
      const v=Math.abs(ds*s+dz*c-apron)-data[i+5]-apron;
      const margin=kind<8?(kind===2||kind===3||kind===7?.181:.068):.105;
      result=Math.min(result,Math.max(u,v)-margin);
    }
    return result;
  }
  parcel.clearance=(s,z)=>Math.min(prior(s,z),clearance(s,z));
  const seen=new Uint32Array(total);
  let pass=0;
  function visit(s,z,limit,callback){
    const begin=Math.max(0,rowFor(z-limit)),end=Math.min(NZ-1,rowFor(z+limit));
    const first=colFor(s-limit),last=colFor(s+limit);
    if(++pass>=4294967296){seen.fill(0);pass=1}
    for(let y=begin;y<=end;y++)for(let x=first;x<=last;x++){
      const bits=data[head+(x&511)+y*NX];
      const start=list+(bits>>6),stop=start+(bits&63);
      for(let j=start;j<stop;j++){
        const i=data[j];
        if(seen[i]===pass||i>=edgeCount+padCount)continue;
        seen[i]=pass;callback(i);
      }
    }
  }
  return {visit,clearance,fields:data.subarray(table,list),tones,head,table,list,trim,
    count:edgeCount+padCount,stats:{max,references,edgeCount,padCount,itemCount,
      bytes:bytes.byteLength,textureBytes:data.byteLength}};
}


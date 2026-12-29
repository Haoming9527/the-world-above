import * as T from 'three';
import {unpack} from '../base/unpack.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

// One immutable vertex stream serves all four detail levels of a figure.
const STRIDE=24;
function decodeVertices(header,entry,encoded){
  const n=entry.count;
  const pos=new Float32Array(n*3),norm=new Float32Array(n*3),uv=new Uint16Array(n*2);
  const ids=new Uint8Array(n*4),weights=new Uint8Array(n*4);
  const eyelids=new Int8Array(n*3),finish=new Uint8Array(n*2);
  const data=new Uint8Array(STRIDE*n);
  MeshoptDecoder.decodeVertexBuffer(data,n,STRIDE,encoded);
  const view=new DataView(data.buffer);
  // In the eye charts the three displacement bytes point from the
  // rotation centre to the surface. Recover both centres from all
  // samples so quantization cannot choose an off-axis focus point.
  const centre=[new T.Vector3(),new T.Vector3()],seen=[0,0];
  for(let i=0,o=0;i<n;i++,o+=STRIDE){
    for(let v=0;v<3;v++){
      pos[3*i+v]=view.getInt16(o+2*v,true)/header.scale;
      eyelids[3*i+v]=view.getInt8(o+20+v);
      weights[4*i+v]=data[o+16+v];
    }
    uv[i*2]=view.getUint16(o+6,true);
    uv[i*2+1]=view.getUint16(o+8,true);
    let x=view.getInt8(o+10)/127,y=view.getInt8(o+11)/127;
    const z=1-Math.abs(x)-Math.abs(y),t=Math.max(-z,0);
    x+=x>=0?-t:t;y+=y>=0?-t:t;
    const s=1/Math.sqrt(x*x+y*y+z*z);
    norm[3*i]=x*s;norm[3*i+1]=y*s;norm[3*i+2]=z*s;
    ids[4*i]=data[o+12];ids[4*i+1]=data[o+13];ids[4*i+2]=data[o+14];ids[4*i+3]=data[o+15];
    weights[4*i+3]=255-data[o+16]-data[o+17]-data[o+18];
    finish[2*i]=data[o+23];finish[2*i+1]=data[o+19];
    if(finish[2*i]===3*16+1){
      const side=pos[i*3]>0?1:0,j=i*3;
      centre[side].x+=pos[j]-eyelids[j]/header.lids;
      centre[side].y+=pos[j+1]-eyelids[j+1]/header.lids;
      centre[side].z+=pos[j+2]-eyelids[j+2]/header.lids;
      seen[side]++;
    }
  }
  for(let k=0;k<2;k++){
    if(!seen[k])throw Error('Resident missing eye chart');
    centre[k].multiplyScalar(1/seen[k]);
  }
  entry.eyes=centre;
  return {
    position:new T.BufferAttribute(pos,3),normal:new T.BufferAttribute(norm,3),
    uv:new T.BufferAttribute(uv,2,true),ids:new T.BufferAttribute(ids,4),
    blend:new T.BufferAttribute(weights,4,true),lids:new T.BufferAttribute(eyelids,3),
    finish:new T.BufferAttribute(finish,2)
  };
}

export async function decodeResidents(file){
  await MeshoptDecoder.ready;
  const data=await unpack(file);
  let pos=4;
  function chunk(size){const start=pos;pos+=size;return data.subarray(start,pos)}
  const header=JSON.parse(new TextDecoder().decode(chunk(new DataView(data.buffer).getUint32(0,true))));
  if(header.version!==1)throw Error('Unexpected resident asset');
  const n=header.bones*8+8,rows=header.walk+header.idle+header.rise+1+header.rest;
  for(const entry of header.models){
    entry.attributes=decodeVertices(header,entry,chunk(entry.vertices));
    entry.indices=entry.levels.map(([count,size])=>{
      const index=new Uint16Array(count);
      MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer),count,2,chunk(size));
      return new T.BufferAttribute(index,1);
    });
    const extras=[...Object.values(entry.cues??{}),...Object.values(entry.ride?.motion??{})]
      .reduce((s,v)=>s+v[1],0);
    const raw=new Int16Array(chunk(n*(rows+extras)*2).slice().buffer);
    entry.motion=new Float32Array(n*(rows+extras));
    for(let i=0;i<raw.length;i++){
      if(i>=n)raw[i]+=raw[i-n];
      entry.motion[i]=raw[i]/32767;
    }
    if(entry.ride){
      const [base,size]=entry.ride.hands;
      const src=chunk(8*size);
      // The two hands occupy one contiguous range of fewer than 4096
      // vertices. The low 12 bits address the seated grip shape directly.
      entry.grip=new Uint8Array(8*4096);
      for(let j=0;j<size;j++){
        const dest=8*((base+j)%4096);
        entry.grip.set(src.subarray(j*8,j*8+8),dest);
      }
    }
  }
  if(pos!==data.length)throw Error('Incomplete resident asset');
  return header;
}

export async function residentsData(depot){
  const loader=new T.FileLoader(depot.manager).setResponseType('arraybuffer');
  const [header,albedo,weave]=await Promise.all([
    loader.loadAsync('/residents/quay.bin').then(decodeResidents),
    depot.loader.loadAsync(depot.compact?'/residents/compact/cloth.webp':'/residents/cloth.webp'),
    depot.loader.loadAsync(depot.compact?'/residents/compact/weave.jpg':'/residents/weave.webp')
  ]);
  // Keep all silhouettes, rig weights and expression targets. Quantizing
  // unit normals to SNORM8 costs under half a degree and trims 1.6 MiB.
  if(depot.compact)for(const model of header.models){
    const values=model.attributes.normal.array;
    model.attributes.normal=new T.BufferAttribute(Int8Array.from(values,v=>Math.round(127*v)),3,true);
  }
  albedo.colorSpace=T.SRGBColorSpace;
  for(const t of [albedo,weave]){
    t.anisotropy=depot.compact?2:4;
    t.flipY=false;
  }
  return {header,albedo,weave};
}

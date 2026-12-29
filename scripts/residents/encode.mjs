// Build progressive index sets over one quantized vertex buffer per wardrobe.
import {MeshoptDecoder as check} from 'three/addons/libs/meshopt_decoder.module.js';
import {readFile,writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {join} from 'node:path';
import {MeshoptEncoder as encoder,MeshoptSimplifier as simplifier} from 'meshoptimizer';

const [, ,dir,out]=process.argv;
const header=JSON.parse(await readFile(join(dir,'layout.json'),'utf8'));
const RAW=21,STRIDE=24,VERTEX_SCALE=15000,LID_SCALE=5800;
const bytes=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
async function read(name,type){
  const buf=await readFile(join(dir,name));
  return new type(buf.buffer,buf.byteOffset,buf.length/type.BYTES_PER_ELEMENT);
}
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const byte=x=>clamp(Math.round(x*255),0,255);
function oct(a,b,c){
  const s=1/(Math.abs(a)+Math.abs(b)+Math.abs(c)||1);
  a*=s;b*=s;
  return c<0?[(1-Math.abs(b))*(a>=0?1:-1),(1-Math.abs(a))*(b>=0?1:-1)]:[a,b];
}
function quantize(parts,remap,count){
  const result=new Uint8Array(count*STRIDE);
  const view=new DataView(result.buffer);
  let source=0;
  for(const {raw,style,morph,face} of parts){
    for(let i=0;i<raw.length;i+=RAW){
      const idx=remap[source++];
      // The remap ends at the largest referenced index. Skip any unused tail.
      if(idx===undefined||idx>=count)continue;
      const o=STRIDE*idx;
      for(let k=0;k<3;k++){
        if(Math.abs(raw[i+k])>=32767/VERTEX_SCALE)throw Error('position range');
        view.setInt16(o+2*k,Math.round(raw[i+k]*VERTEX_SCALE),true);
        view.setInt8(o+20+k,clamp(Math.round(raw[i+17+k]*LID_SCALE),-127,127));
      }
      for(let k=0;k<2;k++)view.setUint16(o+6+2*k,Math.round(raw[i+6+k]*65535),true);
      const n=oct(...raw.subarray(i+3,i+6));
      view.setInt8(o+10,Math.round(n[0]*127));
      view.setInt8(o+11,Math.round(n[1]*127));
      const weight=Array.from(raw.subarray(i+12,i+16),byte);
      // Give any rounding correction to the largest joint.
      weight[0]+=255-weight.reduce((a,b)=>a+b,0);
      for(let k=0;k<4;k++){
        result[o+12+k]=weight[k]?raw[i+8+k]:0;
        if(k<3)result[o+16+k]=weight[k];
      }
      // A rigid fingertip has three unused joint slots. Store the
      // normal and ambient occlusion of the alternate hand shape in
      // them. Only a full first weight can enter this path.
      if(morph&&weight[0]===255&&(raw[i+20]===6||raw[i+20]===12)){
        const j=4*i/RAW,normal=oct(morph[j],morph[j+1],morph[j+2]);
        result[o+13]=127+Math.round(127*normal[0]);
        result[o+14]=127+Math.round(127*normal[1]);
        result[o+15]=byte(morph[j+3]);
      }
      if(face&&weight[0]===255&&result[o+12]===5){
        const j=4*i/RAW;
        if(face[j]||face[j+1]||face[j+2]){
          const normal=oct(face[j],face[j+1],face[j+2]);
          result[o+13]=127+Math.round(127*normal[0]);
          result[o+14]=127+Math.round(127*normal[1]);
        }
        result[o+15]=face[j+3];
      }
      result[o+19]=byte(raw[i+16]);
      result[o+23]=style+16*raw[i+20];
    }
  }
  return result;
}
const targets={
  'Sun hat':[1820,450,115,53],'Pencil':[510,94,0,0],'Sweatband':[256,100,0,0],
  braid01:[1780,610,186,50],bob02:[2040,736,186,50],short04:[960,584,172,50],
  'Twilled strap':[1410,510,130,0],'Dispatcher bag':[1190,335,93,36],
  Hinge:[224,58,0,0],Clasp:[118,40,0,0],Hoops:[508,135,0,0],Pearls:[168,26,0,0],
  Watch:[296,90,0,0],Watchband:[680,180,0,0],
  'Bib and skirt':[2740,774,186,69],'Waist tape':[331,88,0,0],
  'Shoulder tape':[360,88,0,0],'Apron snaps':[182,55,0,0],'Apron pocket':[325,93,0,0],
  'Service cloth':[1450,310,68,23],'Trade patch':[160,50,12,0],
  'Lid margins':[740,90,0,0],
  'Combed edge':[1810,0,0,0],'Fine roots':[1024,0,0,0],
  Curls:[4500,900,254,96],Flyaways:[1960,0,0,0],
  'braid01 fringe':[3700,930,258,80],'ponytail01 fringe':[2630,690,181,42],
  'short01 fringe':[1050,140,0,0],'bob02 fringe':[823,130,0,0],
  'short04 fringe':[520,90,0,0],
  Face:[4980,840,166,64],Crown:[1940,240,82,38],Hands:[6900,860,160,48],Iris:[1090,162,0,0],
  short01:[1920,690,186,50],short02:[2770,690,186,50],
  2:[1260,690,186,50], // Hair
  3:[6800,1760,410,124],4:[4600,1100,320,148],5:[2380,620,136,48],
  6:[1300,270,80,28],7:[1480,240,0,0],8:[1200,310,80,30],
  9:[780,370,114,0],10:[260,90,0,0],11:[900,220,100,36]
};
async function chartLODs({style,name,file,morph,face}){
  const [raw,ix]=await Promise.all([read(file+'.raw',Float32Array),read(file+'.ix',Uint32Array)]);
  const attrWeights=[.58,.58,.58,3.4,3.4,.32,...new Array(header.bones).fill(.30)];
  const k=attrWeights.length;
  const attrs=new Float32Array(k*raw.length/RAW);
  for(let i=0,j=0;i<raw.length;i+=RAW,j+=k){
    attrs.set(raw.subarray(i+3,i+8),j);
    attrs[j+5]=raw[i+16];
    for(let h=0;h<4;h++)attrs[j+6+raw[i+8+h]]=raw[i+12+h];
  }
  let selected=ix;
  const lists=(targets[name]??targets[style]).map((goal,lod)=>{
    if(goal===0)return new Uint32Array();
    if(goal*3>=selected.length)return selected;
    const flags=lod<1?['RegularizeLight']:['Permissive','RegularizeLight','Prune'];
    let locks=null;
    if(style===5&&lod<=1){
      // Preserve the bearing plane under the heel and metatarsals.
      locks=new Uint8Array(raw.length/RAW);
      for(let i=0;i<locks.length;i++)if(raw[i*RAW+1]<.0025)locks[i]=1;
    }
    const [small]=simplifier.simplifyWithAttributes(selected,raw,RAW,attrs,k,attrWeights,locks,
      goal*3,1.0,flags);
    if(small.length)selected=small;
    return selected;
  });
  if(process.env.CHECK)console.log(name,style,...lists.map(l=>l.length/3));
  return {lists,raw,style,face:face?await read(file+'.face',Float32Array):null,
    morph:morph?await read(file+'.morph',Float32Array):null,
    grip:morph?await read(file+'.bar',Float32Array):null};
}
// Across the three knuckles a curl can exceed 80 mm. Ten signed
// bits per component keep finger contact accurate to a quarter millimetre.
function knuckles(parts,remap,count){
  const data=new Uint8Array(8*count);
  const buf=new DataView(data.buffer);
  let lo=count,hi=-1,source=0;
  for(const {raw,grip} of parts){
    for(let i=0;i<raw.length;i+=RAW){
      const target=remap[source++];
      if(!grip||target===undefined||target>=count||![9,17].includes(raw[i+8]))continue;
      const j=i/RAW*7,offset=8*target;
      if(Math.hypot(grip[j],grip[j+1],grip[j+2])<.0001)continue;
      const n=oct(grip[j+3],grip[j+4],grip[j+5]);
      let bits=0;
      for(let a=0;a<3;a++){
        const d=Math.round(grip[j+a]*4096)+512;
        if(d<0||d>1023)throw Error('Grip outside encoded range');
        bits|=d<<(10*a);
      }
      buf.setUint32(offset,bits,true);
      data[offset+4]=127+2*Math.round(63*n[0]);
      data[offset+5]=127+2*Math.round(63*n[1]);
      data[offset+6]=Math.round(grip[j+6]*31)*8;
      lo=Math.min(lo,target);hi=Math.max(hi,target);
    }
  }
  const size=hi+1-lo;
  if(size<1024||size>=4096)throw Error('Handle chart overflow');
  return {start:lo,size,bytes:data.subarray(8*lo,8*(hi+1))};
}
function motion(frames){
  const out=new Int16Array(frames.length);
  const row=header.bones*8+8;
  const prev=new Int16Array(row);
  for(let i=0;i<frames.length;i++){
    const q=Math.round(frames[i]*32767);
    if(Math.abs(q)>32767)throw Error('pose range');
    out[i]=q-prev[i%row];
    prev[i%row]=q;
  }
  return bytes(out);
}
await Promise.all([check.ready,encoder.ready,simplifier.ready]);
const payload=[];
Object.assign(header,{version:1,scale:VERTEX_SCALE,lids:LID_SCALE});
for(const [id,model] of header.models.entries()){
  const parts=await Promise.all(model.parts.map(chartLODs));
  delete model.parts;
  const ix=[0,1,2,3].map(level=>{
    const index=new Uint32Array(parts.reduce((n,p)=>n+p.lists[level].length,0));
    let v=0,k=0;
    for(const part of parts){
      for(const i of part.lists[level])index[k++]=v+i;
      v+=part.raw.length/RAW;
    }
    return index;
  });
  const [remap,count]=encoder.reorderMesh(ix[0],true,true);
  if(count>=65536)throw Error('Too many vertices');
  for(const lod of ix.slice(1)){
    for(let i=0;i<lod.length;i++){
      const v=remap[lod[i]];
      if(v>=count)throw Error('Coarse LOD outside vertex set');
      lod[i]=v;
    }
  }
  const vertices=quantize(parts,remap,count);
  const encoded=encoder.encodeVertexBufferLevel(vertices,count,STRIDE,3);
  const tested=new Uint8Array(vertices.length);
  check.decodeVertexBuffer(tested,count,STRIDE,encoded);
  if(!tested.every((byte,i)=>byte===vertices[i])){
    console.log('roundtrip failure',vertices.slice(0,24),tested.slice(0,24),tested.reduce((sum,x,i)=>sum+(x!==vertices[i]),0));
    throw Error('Vertex stream mismatch');
  }
  const levels=ix.map(elements=>encoder.encodeIndexBuffer(bytes(elements),elements.length,4));
  const clip=motion(await read('pose'+id,Float32Array));
  Object.assign(model,{count,vertices:encoded.length,levels:ix.map((e,i)=>[e.length,levels[i].length])});
  const bars=knuckles(parts,remap,count);
  model.ride.hands=[bars.start,bars.size];
  payload.push(encoded,...levels,clip,bars.bytes);
  console.log(model.style,count,'vertices',ix.map(a=>a.length/3).join(' / '),'triangles');
}
const start=Buffer.from(JSON.stringify(header),'utf8');
const len=Buffer.alloc(4);len.writeUInt32LE(start.length);
const data=gzipSync(Buffer.concat([len,start,...payload]),{level:9});
await writeFile(join(out,'quay.bin'),data);
console.log(data.length,'bytes of people and motion');


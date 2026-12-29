import * as T from 'three';
import {spawnSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {samples,stamp,packet} from '../../src/transit/transfer.js';
import {createLibrary,placeCar} from '../../src/transit/library.js';

const [solver='../private/transport/rt',dir='../private/transit/bake',spp='2048']=process.argv.slice(2);
mkdirSync(dir,{recursive:true});
const {levels,parts}=createLibrary();
const records=samples(parts);
const size=4+packet*records.reduce((n,r)=>n+r.item.geo.attributes.position.count,0);
const raw=Buffer.alloc(size);
raw.writeUInt32LE(stamp(records),0);
let offset=4;
for(const r of records){
  r.offset=offset;
  offset+=r.item.geo.attributes.position.count*packet;
}

const v=new T.Vector3(),n=new T.Vector3(),col=new T.Color();
function scene(line){
  const mats=new Map();
  const tris=[];
  const current={matrix:new T.Matrix4(),end:-1,lead:-1,line};
  const next={matrix:new T.Matrix4().makeTranslation(0,0,18),end:0};
  // Approximate the diffuse albedo of each donor at room scale. Metallic
  // reflections and moving specular highlights are evaluated in the shader.
  const emit=(level,key,matrix)=>{
    for(const part of levels[level][key]){
      if(part.glass)continue;
      if(!mats.has(part))mats.set(part,[]);
      mats.get(part).push(matrix.clone());
      const {position,dye,coat}=part.geo.attributes;
      const indices=part.geo.index.array;
      for(let j=0;j<indices.length;j+=3){
        // Lettering is printed directly onto its substrate. Counting this
        // second sheet as an occluder would shade the same finish twice.
        const texel=indices[j]*4;
        if(dye.array[texel+3]===9&&coat.array[texel+2]!==9)continue;
        for(let k=0;k<3;k++){
          v.fromBufferAttribute(position,indices[j+k]).applyMatrix4(matrix);
          tris.push(v.x,v.y,v.z);
        }
        const a=indices[j]*4;
        col.setRGB(dye.array[a]/255,dye.array[a+1]/255,dye.array[a+2]/255,T.SRGBColorSpace);
        const tile=dye.array[a+3],mode=coat.array[a+2];
        if(mode===1&&line==='local')col.set(0x367063);
        if(tile===9)col.set(0x908169);
        const albedo=([.902,.617,.884,.723,.733,.84,.631,.458,.784,1][tile])*(1-coat.array[a+1]/255);
        col.multiplyScalar(albedo);
        const watts=mode===5?5.3:mode===9?.39:mode===7?1.4:mode===8?.41:0;
        tris.push(col.r,col.g,col.b,watts,watts*.754,watts*.497);
      }
    }
  };
  placeCar(current,next,0,emit);
  // Seal the volume at the far end with a half-reflectance continuation.
  tris.push(-.69,1.06,9.36,.69,1.06,9.36,.69,3.22,9.36,.2,.18,.16,0,0,0,
    -.69,1.06,9.36,.69,3.22,9.36,-.69,3.22,9.36,.2,.18,.16,0,0,0);
  const pts=[];
  const selected=records.filter(r=>r.line===line);
  for(const r of selected){
    const {item}=r;
    const list=mats.get(item);
    const index=item.key==='express'?1:item.key==='local'?2:item.key==='loop'?1:0;
    const matrix=list[index];
    const normal=new T.Matrix3().getNormalMatrix(matrix);
    const attrs=item.geo.attributes;
    for(let i=0;i<attrs.position.count;i++){
      v.fromBufferAttribute(attrs.position,i).applyMatrix4(matrix);
      n.fromBufferAttribute(attrs.normal,i).applyMatrix3(normal).normalize();
      pts.push(v.x,v.y,v.z,n.x,n.y,n.z);
    }
  }
  const geometry=join(dir,line+'-geometry.bin'),receivers=join(dir,line+'-receivers.bin'),output=join(dir,line+'-lighting.bin');
  writeFileSync(geometry,new Float32Array(tris));writeFileSync(receivers,new Float32Array(pts));
  const cp=spawnSync(solver,[geometry,receivers,output,'--spp',spp,'--bounces','4',
    '--sky','.47','.756','1','--sun','0','1','0','--sun','0','.298','-1',
    '--sun','.933','.259','-.317','--sun','-1','.269','.415'],{stdio:'inherit'});
  if(cp.status!==0)throw Error('Transport solver failed on '+line);
  const file=readFileSync(output);
  const result=new Float32Array(file.buffer,file.byteOffset,file.length/4);
  if(result.length!==pts.length/6*18)throw Error('Unexpected solver output');
  let j=0;
  for(const {item,offset} of selected){
    const count=item.geo.attributes.position.count;
    let sky=0,lamps=0;
    const mean=k=>result[j+k]*.213+result[j+k+1]*.715+result[j+k+2]*.072;
    const encode=(v,levels)=>Math.round(Math.min(1,Math.sqrt(Math.max(v,0)))*levels);
    for(let i=0;i<count;i++,j+=18){
      const o=offset+packet*i;
      for(let c=0;c<3;c++)raw[o+c]=encode(result[j+c],127)*2;
      raw[o+3]=encode(mean(6)/.38,127)*2;
      raw[o+4]=16*encode(mean(3)/.16,15)+encode((mean(9)+mean(12)+mean(15))/.48,15);
      sky+=mean(0)/count;lamps+=mean(6)/count;
    }
    console.log(line,item.key,count,sky.toFixed(4),lamps.toFixed(4));
  }
}
scene('express');scene('local');
const gz=gzipSync(raw,{level:9});
writeFileSync('public/transit/light.bin',gz);
console.log('Lighting',raw.length,'B compressed to',gz.length,'B.');

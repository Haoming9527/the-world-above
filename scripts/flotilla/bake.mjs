// Geometry and vertex ordering come from exactly the runtime constructors.
// Render-time variant colours share the neutral marine paint transfer.
import {gzipSync} from 'node:zlib';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {plans} from '../../src/flotilla/models.js';
const samples=Number(process.argv[2]||256);
const tmp=mkdtempSync(join(tmpdir(),'reed-line-')),exe=join(tmp,'bake');
const gen=new URL('../../public/flotilla/transfer.bin',import.meta.url);
try{
  execFileSync('g++',['-std=c++17','-O3','-ffast-math','-fopenmp',
    fileURLToPath(new URL('transfer.cpp',import.meta.url)),'-o',exe]);
  const blocks=[];
  for(const make of Object.values(plans))for(const lod of [0,1,2]){
    const {solid,glass}=make(lod,true);
    const p=solid.attributes.position.count;
    const total=p+(glass?.attributes.position.count||0);
    const faces=solid.index.count+(glass?.index.count||0);
    const header=new Uint32Array([p,total,faces/3]);
    const v=new Float32Array(total*9),ix=new Uint32Array(faces);
    let j=0,offset=0;
    for(const g of [solid,glass]){
      if(!g)continue;
      const {position,normal,pigment,coat}=g.attributes;
      for(let i=0;i<position.count;i++){
        const code=Math.round(coat.getZ(i)*255);
        const transmission=coat.getW(i)<.99?coat.getW(i):.587;
        for(let k=0;k<3;k++){
          v[j+k]=position.getComponent(i,k);v[j+k+3]=normal.getComponent(i,k);
          const a=pigment.getComponent(i,k)**2;
          v[j+k+6]=code===8?-transmission:code===13?-2:a*(1-.63*coat.getY(i));
        }
        j+=9;
      }
      for(const x of g.index.array)ix[offset++]=x+(g===glass?p:0);
    }
    const start=performance.now();
    const bytes=execFileSync(exe,[String(Math.max(16,Math.floor(samples/(1<<lod))))],{
      input:Buffer.concat([header,v,ix].map(v=>Buffer.from(v.buffer))),
      env:{...process.env,OMP_NUM_THREADS:process.env.OMP_NUM_THREADS||'6'},
      maxBuffer:16*1024*1024
    });
    if(bytes.length!==p*4)throw Error('Unexpected transfer length');
    console.info(p,'vertices',faces/3,'triangles',Math.round(performance.now()-start),'ms');
    blocks.push(Buffer.from(new Uint32Array([p]).buffer),bytes);
  }
  const packed=gzipSync(Buffer.concat(blocks),{level:9,mtime:0});
  writeFileSync(gen,packed);
  console.info('transfer.bin',packed.length,'bytes');
}finally{rmSync(tmp,{recursive:true,force:true})}

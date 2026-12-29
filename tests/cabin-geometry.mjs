import * as T from 'three';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {liftDrive} from '../src/controls/drive.js';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// Canvas lettering has its own browser test. Here the mock canvas simply
// allows real geometric batches, fittings and motion to be built in Node.

globalThis.document={createElement(){const canvas={};const g=new Proxy({canvas,measureText:x=>({width:x.length*66})},{get:(o,k)=>o[k]??(()=>{})});canvas.getContext=()=>g;return canvas}};
function finish(){
 const m={};
 return new Proxy(m,{get:(o,k)=>o[k]??=new T.MeshStandardMaterial({name:k,transparent:k==='glass'})});
}
async function sample(src){
 const {cabins}=await import(pathToFileURL(resolve(src,'src/quay/lift.js')));
 const m=finish(),scene=new T.Group(),cases=[],bytes=new Set();
 for(let k=0;k<5;k++){
   const motor=liftDrive([.119,[54,10.1,10.1,31.18,8.83][k]],0);
   const options=k?{titles:[k<3?'Quay':'Street','Platform '+(k%2+1)],levels:['G',String(k%2+1)],place:k<3?'TAMARIND':'NORTH TERMINUS'}:{keep:true};
   const t=performance.now();
   const shaft=cabins(scene,m,motor,options);
   const duration=performance.now()-t;
   cases.push({motor,shaft,duration});
 }
 const hashes=[];
 for(const {motor,shaft} of cases){
   const geo=createHash('sha256');let vertex=0,tris=0;
   shaft.group.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry;vertex+=g.attributes.position.count;tris+=(g.index?.count||g.attributes.position.count)/3;
      geo.update(o.name);geo.update(o.material.name);
      for(const [k,b] of Object.entries({...g.attributes,index:g.index})){
        if(!b)continue;
        bytes.add(b.array.buffer);
        geo.update(k);geo.update(b.array);
      }
   });
   hashes.push({geo:geo.digest('hex'),vertex,tris});
 }
 const transform=createHash('sha256');
 for(let step=0;step<221;step++){
   for(const [k,{motor,shaft}] of cases.entries()){
     if(step===k)motor.request(0);
     if(step===18+k)motor.request(1);
     motor.advance(.1);
     shaft.update();
   }
   scene.updateMatrixWorld(true);
   scene.traverse(o=>{if(o.isMesh)transform.update(new Float64Array(o.matrixWorld.elements))});
 }
 const duration=cases.map(c=>+c.duration.toFixed(1));
 const size=[...bytes].reduce((v,b)=>v+b.byteLength,0);
 console.log(src,duration,size,hashes.map(v=>v.tris));
 return {size,hashes,motion:transform.digest('hex')};
}
const current=await sample('.');
if(process.argv[2]){
 const original=await sample(process.argv[2]);
 assert.deepEqual(current.hashes,original.hashes);
 assert.deepEqual(current.motion,original.motion);
 assert.ok(current.size<=original.size);

 // Cover radius clipping and every face's chart and texture options. A
 // different geometry constructor is fine if every produced datum matches.
 const {boxGeo}=await import('../src/base/form.js');
 const {boxGeo:before}=await import(pathToFileURL(resolve(process.argv[2],'src/base/form.js')));
 for(let i=0;i<240;i++){
   const size=[.02+(i%11)*.147,.053+(i%17)*.041,.024+(i%13)*.016];
   const radius=[0,.0004,.008,.022][i%4];
   const options={u:i*.342,v:-.907*i,normalised:i%19===0,swap:[false,true,'x','z'][i%4],detail:i%5};
   const a=boxGeo(size,radius,options),b=before(size,radius,options);
   assert.deepEqual(a.userData,b.userData);
   assert.deepEqual(a.groups,b.groups);
   assert.deepEqual(a.index?.array,b.index?.array);
   assert.deepEqual(Object.keys(a.attributes),Object.keys(b.attributes));
   for(const [k,v] of Object.entries(a.attributes))assert.deepEqual(v.array,b.attributes[k].array);
 }
 console.log('All 240 rounded and straight boxes agree.');
 console.log('Five lifts, exact meshes and 221 motion samples agree, bytes saved',original.size-current.size);
}else{
 console.log(JSON.stringify(current,null,2));
}

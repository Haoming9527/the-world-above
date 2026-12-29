// Capture the unmodified physical assembly, in chair coordinates, before batching.
import * as T from 'three';
import {writeFileSync} from 'node:fs';
import {buildChair} from '../../src/breakfast/furniture.js';
const shell = buildChair({ash:new T.MeshBasicMaterial(),cloth:new T.MeshBasicMaterial(),stitches:new T.MeshBasicMaterial()});
shell.updateMatrixWorld();
const tris=[], labels=[];
shell.traverse(m=>{
 if(!m.isMesh)return;
 const g=m.geometry.index ? m.geometry.toNonIndexed():m.geometry.clone();
 g.applyMatrix4(m.matrixWorld);
 const p=g.attributes.position.array;
 for(let i=0;i<p.length;i+=9){
   const a=new T.Vector3().fromArray(p,i),b=new T.Vector3().fromArray(p,i+3),c=new T.Vector3().fromArray(p,i+6);
   if(Math.max(a.y,b.y,c.y)<.05) continue;
   if(b.sub(a).cross(c.sub(a)).length()<=.000000002)continue;
   tris.push([...p.subarray(i,i+9)]);labels.push(m.name);
 }
});
writeFileSync(process.argv[2],JSON.stringify({tris,labels}));

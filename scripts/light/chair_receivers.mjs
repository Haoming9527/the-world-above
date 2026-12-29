// Identify the actual furniture receiver stream from the captured points.
// The chair has separate upholstery, timber and stitch batches. Never infer
// a receiver range from an absolute offset in one version of the apartment.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as T from 'three';
import {buildChair} from '../../src/breakfast/furniture.js';
import {combine} from '../../src/breakfast/workshop.js';

export function chairReceivers(points){
  const mats=Object.fromEntries(['ash','cloth','stitches'].map(name=>[name,new T.MeshStandardMaterial({name})]));
  const chair=combine(buildChair(mats));
  chair.rotation.y=-.75;chair.position.set(2.336,.0095,-2.2);chair.updateMatrix();
  const p=new T.Vector3(),n=new T.Vector3(),v=new T.Vector3();
  const direction=new T.Matrix3().getNormalMatrix(chair.matrix);
  const first=chair.children[0].geometry.attributes.position;
  p.fromBufferAttribute(first,0).applyMatrix4(chair.matrix);
  const candidates=[];
  for(let i=0;i<points.length;i+=6){
    if(Math.abs(p.x-points[i])<2e-6&&p.distanceTo(v.fromArray(points,i))<2e-6)candidates.push(i/6);
  }
  for(const start of candidates){
    let k=start, fabric, matches=true;
    for(const mesh of chair.children){
      const {position,normal}=mesh.geometry.attributes;
      if(mesh.material===mats.cloth)fabric={start:k,count:position.count};
      for(let j=0;j<position.count;j++,k++){
        p.fromBufferAttribute(position,j).applyMatrix4(chair.matrix);
        n.fromBufferAttribute(normal,j).applyNormalMatrix(direction);
        if(n.lengthSq()<.25)n.set(0,1,0);
        if(k>=points.length/6||p.distanceTo(v.fromArray(points,6*k))>=2e-6||
           n.distanceTo(v.fromArray(points,6*k+3))>=2e-6){
          matches=false;break;
        }
      }
      if(!matches)break;
    }
    if(matches){
      assert.ok(fabric?.count,'Missing wool pads');
      return {chair,start,end:k,fabric};
    }
  }
  throw Error('Chair transform or geometry differs from the captured light receivers');
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const path=name=>resolve(process.argv[2],name);
  const b=readFileSync(path('pts.bin'));
  const {fabric}=chairReceivers(new Float32Array(b.buffer,b.byteOffset,b.byteLength/4));
  writeFileSync(path('chair-fabric.json'),JSON.stringify(fabric));
  console.log('Cushion and piping receivers',fabric);
}

// Trace eye directions against the opaque cap, fringe, glasses and
// outside of the hat. Treat even the transparent tips as obstructions.
import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {decodeResidents} from '../../src/residents/load.js';

const data=await decodeResidents(await readFile(process.argv[2]||'public/residents/quay.bin'));
const steps=10;
function inspect(model,side){
  const {position,finish,ids,lids}=model.attributes;
  const at=i=>new T.Vector3().fromBufferAttribute(position,i);
  const kind=i=>finish.getX(i)%16;
  const origin=new T.Vector3();
  let count=0;
  for(let i=0;i<position.count;i++){
    if(kind(i)!==1||position.getX(i)*side<0)continue;
    origin.add(at(i)).addScaledVector(atLid(i),-1/data.lids);
    count++;
  }
  function atLid(i){return new T.Vector3().fromBufferAttribute(lids,i)}
  origin.multiplyScalar(1/count);
  const out={name:model.style,side,rays:(steps*2+1)**2,blocked:0,centre:0};
  assert(origin.x*side>.022&&origin.x*side<.039);
  const ray=new T.Ray(origin),hit=new T.Vector3();
  const ix=model.indices[0].array;
  for(let j=0;j<ix.length;j+=3){
    const k=ix[j];
    if(![2,6,7,11,12].includes(kind(k))||ids.getX(k)!==5)continue;
    const a=at(k),b=at(ix[j+1]),c=at(ix[j+2]);
    if(Math.max(a.z,b.z,c.z)<origin.z+.009)continue;
    if(Math.max(a.x,b.x,c.x)<origin.x-.04||Math.min(a.x,b.x,c.x)>origin.x+.04)continue;
    if(Math.max(a.y,b.y,c.y)<origin.y-.04||Math.min(a.y,b.y,c.y)>origin.y+.04)continue;
    for(let h=-steps;h<=steps;h++)for(let v=-steps;v<=steps;v++){
      ray.direction.set(.110*h/steps,(v<0?.164:.068)*v/steps,1).normalize();
      if(!ray.intersectTriangle(a,b,c,false,hit))continue;
      out.blocked++;
      if(h===0&&v===0)out.centre++;

    }
  }
  return out;
}
const results=data.models.flatMap(model=>[-1,1].map(side=>inspect(model,side)));
console.table(results);
for(const r of results)assert.equal(r.blocked,0,'Obstructed field of view for '+r.name);

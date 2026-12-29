import * as T from 'three';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {aperture} from '../../src/base/day.js';
import {point as here} from '../../src/flowers/site.js';
import {assemble} from './fixture.mjs';
const directory=resolve(process.argv[2]||'../private/flowers/light');
await mkdir(directory,{recursive:true});
const {kit}=assemble();
let nTriangles=0,nVertices=0;
for(const {mesh} of kit.parts){
  nTriangles+=mesh.geometry.index.count/3;nVertices+=mesh.geometry.attributes.position.count;
}
const tri=new Float32Array((nTriangles+2048)*15),points=new Float32Array(nVertices*6);
let pos=0,sample=0;
const N=new T.Vector3(),V=new T.Vector3(),V0=new T.Vector3(),V1=new T.Vector3(),V2=new T.Vector3();
const A=new T.Color(),B=new T.Color(),C=new T.Color(),light=new T.Color(),shade=new T.Color();
const bounds=[];
for(const {mesh,level} of kit.parts){
  const g=mesh.geometry,m=mesh.material,index=g.index.array;
  const {position:p,normal:n,patina:f,color:c}=g.attributes;
  const sum=new Float32Array(p.count*3),weight=new Float32Array(p.count);
  const source=m.userData.albedo||[1,1,1];
  light.copy(m.emissive).multiplyScalar(m.userData.bakePower??m.emissiveIntensity);
  for(let j=0;j<index.length;j+=3){
    const i=index[j],q=index[j+1],r=index[j+2];
    V0.fromBufferAttribute(p,i);V1.fromBufferAttribute(p,q);V2.fromBufferAttribute(p,r);
    V.copy(V0).add(V1).add(V2).multiplyScalar(1/3);
    for(const k of [i,q,r]){
      const a=k*3;
      sum[a]+=V.x;sum[a+1]+=V.y;sum[a+2]+=V.z;weight[k]++;
    }
    if(m.transparent)continue;
    V0.toArray(tri,pos);V1.toArray(tri,pos+3);V2.toArray(tri,pos+6);
    A.fromBufferAttribute(c,i);B.fromBufferAttribute(c,q);C.fromBufferAttribute(c,r);
    shade.fromArray(source).multiply(A.add(B).add(C)).multiplyScalar((1-f.getY(i))/3);
    shade.r=Math.min(.917,shade.r);shade.g=Math.min(.917,shade.g);shade.b=Math.min(.917,shade.b);
    shade.toArray(tri,pos+9);light.toArray(tri,pos+12);pos+=15;
  }
  const begin=sample;
  for(let i=0;i<p.count;i++){
    V.fromBufferAttribute(p,i);N.fromBufferAttribute(n,i);
    if(weight[i]){
      // Move exposed corner receivers just inside the face to avoid
      // ambiguity at a shared edge. The offset never crosses the plane.
      V0.fromArray(sum,i*3).multiplyScalar(1/weight[i]).sub(V);
      V0.addScaledVector(N,-N.dot(V0));
      V.addScaledVector(V0,Math.min(.117,.014/(V0.length()+1e-8)));
    }
    V.toArray(points,sample);N.toArray(points,sample+3);sample+=6;
  }
  bounds.push({label:mesh.name,first:begin/6,count:(sample-begin)/6});
}
function quad(a,b,c,d,tint){
  for(const P of [[a,b,c],[a,c,d]]){
    for(const p of P){here(...p).toArray(tri,pos);pos+=3}
    tri.set(tint,pos);pos+=6;
  }
}
// A coarse skirt beyond the flower court, including canal water. Nearby
// flowering stock and openable vents remain outside this fixed solve.
for(let i=-29;i<29;i++){
  const a=i*3,b=a+3;
  quad([a,-.125,-40],[b,-.125,-40],[b,-.125,80],[a,-.125,80],[.159,.162,.106]);
  quad([a,-2.62,-40],[b,-2.62,-40],[b,-2.62,-95],[a,-2.62,-95],[.034,.073,.091]);
}
const suns=[6.3,7.93,11.8,17.7].map(h=>aperture(h).sub(here(0,3,0)).normalize().toArray());
const meta={suns,count:pos/15,vertices:sample/6,bounds};
// Shared format consumed by scripts/intake/solve.py.
await writeFile(directory+'/intake.json',JSON.stringify(meta));
await writeFile(directory+'/tri.bin',Buffer.from(tri.buffer,0,pos*4));
await writeFile(directory+'/points.bin',Buffer.from(points.buffer));
console.log(meta.count,'faces',meta.vertices,'samples');

import * as T from 'three';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {aperture} from '../../src/base/day.js';
import {here} from '../../src/intake/works.js';
import {GROVE} from '../../src/grove/index.js';
import {rng,TAU} from '../../src/base/space.js';
import {assemble} from './fixture.mjs';
const directory=resolve(process.argv[2]||'../private/intake/light');
await mkdir(directory,{recursive:true});
const {kit}=assemble();
let nTriangles=0,nVertices=0;
for(const {mesh} of kit.parts){
  nTriangles+=mesh.geometry.index.count/3;nVertices+=mesh.geometry.attributes.position.count;
}
const tri=new Float32Array((nTriangles+8192)*15),points=new Float32Array(nVertices*6);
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
function triangle(a,b,c,tint){
  for(const p of [a,b,c]){here(...p).toArray(tri,pos);pos+=3}
  tri.set(tint,pos);pos+=6;
}
function quad(a,b,c,d,tint){
  triangle(a,b,c,tint);triangle(a,c,d,tint);
}
quad([-6.16,.224,-6.786],[6.16,.224,-6.786],[6.16,.224,6.786],[-6.16,.224,6.786],[.023,.075,.084]);
for(let i=-30;i<30;i++){
  const a=i*3,b=a+3;
  quad([a,-.158,-37],[b,-.158,-37],[b,-.158,74],[a,-.158,74],[.161,.178,.102]);
  quad([a,-2.62,-37],[b,-2.62,-37],[b,-2.62,-90],[a,-2.62,-90],[.034,.073,.091]);
}
// Keep the measured leaf coverage diffuse. The real-time sun sees the
// actual grove. These porous blockers affect only low-frequency transport.
const sampleLeaf=rng(59360514),bark=[.139,.097,.071],foliage=[.087,.131,.049];
for(const {id,x,y,z,size} of kit.trees){
  const species=GROVE[id],width=species.radius*size,height=species.height*size;
  const at=(p,y,r)=>[x+Math.cos(p)*r,y,z+Math.sin(p)*r];
  for(let i=0;i<7;i++){
    const a=TAU*i/7,b=TAU*(i+1)/7,r=species.trunk*size,h=y+.694*height;
    quad(at(a,y,r),at(b,y,r),at(b,h,.52*r),at(a,h,.52*r),bark);
  }
  for(let i=0;i<19;i++){
    const t=i/19,theta=(i*2.39996)+sampleLeaf(-.31,.31);
    const h=y+height*(.592+.238*(1-t)+sampleLeaf(-.121,.058));
    const [cx,cy,cz]=at(theta,h,width*.763*Math.sqrt(t));
    const wx=sampleLeaf(.19,.359)*width,wz=sampleLeaf(.19,.361)*width;
    const wy=sampleLeaf(.119,.194)*height;
    const crown=[[cx-wx,cy,cz],[cx,cy,cz+wz],[cx+wx,cy,cz],[cx,cy,cz-wz]];
    for(let j=0;j<4;j++)for(const s of [-1,1])
      triangle([cx,cy+s*wy,cz],crown[j],crown[(j+1)%4],foliage);
  }
}
const suns=[6.3,7.93,11.8,17.7].map(h=>aperture(h).sub(here(0,3,0)).normalize().toArray());
const meta={suns,count:pos/15,vertices:sample/6,bounds};
await writeFile(directory+'/intake.json',JSON.stringify(meta));
await writeFile(directory+'/tri.bin',Buffer.from(tri.buffer,0,pos*4));
await writeFile(directory+'/points.bin',Buffer.from(points.buffer));
console.log(meta.count,'faces',meta.vertices,'samples');

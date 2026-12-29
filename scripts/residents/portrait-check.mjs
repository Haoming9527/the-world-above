// Recompute angle-weighted normals from the compressed animated skin.
// Compare both normal fields against the actual displaced triangles.
import * as T from 'three';
import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {decodeResidents} from '../../src/residents/load.js';

const data=await decodeResidents(await readFile(process.argv[2]||'public/residents/quay.bin'));
const round=x=>+x.toFixed(3);
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
function inspect(m){
  const {position:pos,normal,finish,ids,blend,lids}=m.attributes;
  const ix=m.indices[0].array;
  const skin=new Map();
  let lo=1,hi=0;
  const curvature=new Set();
  for(const i of new Set(ix)){
    if(finish.getX(i)%16!==0||ids.getX(i)!==5||blend.getX(i)!==1||!ids.getW(i))continue;
    const q=ids.getW(i)%16,k=Math.floor(ids.getW(i)/16);
    assert.ok(q>0);
    const rough=((.309+.018*q)**4+.0109)**.25;
    lo=Math.min(lo,rough);hi=Math.max(hi,rough);
    curvature.add(k);
    const p=new T.Vector3().fromBufferAttribute(pos,i);
    const n=new T.Vector3().fromBufferAttribute(normal,i);
    const sum=new T.Vector3();
    let alt=null;
    if(ids.getY(i)+ids.getZ(i)>0){
      let x=ids.getY(i)/127-1,y=ids.getZ(i)/127-1;
      const z=1-Math.abs(x)-Math.abs(y);
      x+=Math.min(0,z)*(x<0?-1:1);
      y+=Math.min(0,z)*(y<0?-1:1);
      alt=new T.Vector3(x,y,z).normalize();
      assert.ok(dot(n,alt)>-.99);
    }
    if(finish.getX(i)<48)p.addScaledVector(new T.Vector3().fromBufferAttribute(lids,i),1/data.lids);
    skin.set(i,{p,n,alt,sum});
  }
  const v=new T.Vector3(),w=new T.Vector3(),axis=new T.Vector3();
  for(let j=0;j<ix.length;j+=3){
    const a=skin.get(ix[j]),b=skin.get(ix[j+1]),c=skin.get(ix[j+2]);
    if(!a||!b||!c)continue;
    v.subVectors(b.p,a.p);w.subVectors(c.p,a.p);
    axis.crossVectors(v,w).normalize();
    const sa=v.angleTo(w);
    const sb=v.negate().angleTo(w.subVectors(c.p,b.p));
    a.sum.addScaledVector(axis,sa);
    b.sum.addScaledVector(axis,sb);
    c.sum.addScaledVector(axis,Math.PI-sa-sb);
  }
  let before=0,after=0,count=0;
  for(const {n,alt,sum} of skin.values())if(alt&&sum.lengthSq()>0){
    before+=n.angleTo(sum);
    after+=alt.angleTo(sum);count++;
  }
  const deg=x=>round(x*180/Math.PI/count);
  return {model:m.style,samples:skin.size,moving:count,zones:curvature.size,
    roughness:[round(lo),round(hi)].join('–'),restError:deg(before),posedError:deg(after)};
}
const rows=data.models.map(inspect);
console.table(rows);
for(const r of rows){
  assert.ok(r.samples>1700&&r.moving>320&&r.zones>=14);
  assert.ok(r.posedError<.62*r.restError);
}

// Uniform incident radiance. Integrate each channel over the whole
// sphere at every packed curvature and compare with a Lambert surface.
let worst=0;
const n=65536;
for(let k=0;k<=15;k++)for(const radius of [.00286,.00129,.00082]){
  const w=T.MathUtils.clamp((.001+k*k*200/225)*radius,.0001,.46);
  let sum=0;
  for(let i=0;i<n;i++){
    const t=(i+.5)*2/n-1;
    const x=Math.max(0,w-Math.abs(t));
    const energy=(Math.max(0,t)+x*x/(4*w))/(1+w*w/3);
    assert.ok(Number.isFinite(energy)&&energy>=0);
    sum+=energy;
  }
  worst=Math.max(worst,Math.abs(4*sum/n-1));
}
console.log('Maximum relative energy error',worst);
assert.ok(worst<1e-7);


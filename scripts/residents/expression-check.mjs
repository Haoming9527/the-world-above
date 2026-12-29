// Test the final quantized portrait and motion buffer, not an uncompressed
// rig. Rays normal to the fitted face give a repeatable lid aperture in mm.
import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {decodeResidents} from '../../src/residents/load.js';

const data=await decodeResidents(await readFile(process.argv[2]||'public/residents/quay.bin'));
const rounded=n=>Number(n.toFixed(2));
function inspect(model){
  const {position,lids,finish}=model.attributes;
  const n=position.count;
  const ix=model.indices[0].array;
  const P=[],D=[],mask=new Uint8Array(n),kind=new Uint8Array(n);
  const eye=[[],[]];
  for(let i=0;i<n;i++){
    P.push([position.getX(i),position.getY(i),position.getZ(i)]);
    D.push([lids.getX(i)/data.lids,lids.getY(i)/data.lids,lids.getZ(i)/data.lids]);
    mask[i]=Math.floor(finish.getX(i)/16);
    kind[i]=finish.getX(i)%16;
    if(kind[i]===1)eye[+(P[i][0]>0)].push(P[i].map((x,k)=>x-D[i][k]));
  }
  const centres=eye.map(vertices=>[0,1,2].map(k=>vertices.reduce((a,p)=>a+p[k],0)/vertices.length));
  const report={person:model.style};
  for(const [which,[ox,oy,oz]] of centres.entries()){
    assert(Number.isFinite(ox)&&Math.abs(ox)>.022&&Math.abs(ox)<.039,'eye centre');
    let high=0,covered=0;
    // Include book reading, a moving bicycle and the extremes of the
    // social gaze. Blink closure must eclipse a rotated cornea as well.
    const fixations=[[0,0],[-.108,-.156],[.108,-.156],[.095,-.061],[-.108,.067],[.108,.067]];
    for(const [horizontal,vertical] of fixations)for(const closed of [0,1]){
      const ax=-vertical*.5,ay=horizontal*.5,w=Math.sqrt(1-ax*ax-ay*ay);
      const shifted=P.map((p,i)=>{
        if(mask[i]===0&&closed)return p.map((x,k)=>x+D[i][k]);
        if(mask[i]!==3)return p;
        const [x,y,z]=D[i];
        const u=ay*z+w*x,v=w*y-ax*z,q=ax*y-ay*x+w*z;
        return [p[0]+2*ay*q,p[1]-2*ax*q,p[2]+2*(ax*v-ay*u)];
      });
      const triangles=[];
      for(let i=0;i<ix.length;i+=3){
        if(kind[ix[i]]>1)continue;
        const p=shifted[ix[i]],q=shifted[ix[i+1]],r=shifted[ix[i+2]];
        if(Math.max(p[2],q[2],r[2])<oz-.007||Math.max(p[1],q[1],r[1])<oy-.011||
           Math.min(p[1],q[1],r[1])>oy+.011||Math.min(p[0],q[0],r[0])>ox+.012||
           Math.max(p[0],q[0],r[0])<ox-.012)continue;
        const u=q.map((x,k)=>x-p[k]),v=r.map((x,k)=>x-p[k]);
        const det=u[0]*v[1]-u[1]*v[0];
        if(Math.abs(det)>1e-12)triangles.push([p,u,v,1/det,kind[ix[i]]]);
      }
      for(const mm of [-9,-6,-3,0,3,6,9]){
        const x=ox+mm*.001;
        const zSkin=new Float64Array(421).fill(-10),zEye=zSkin.slice();
        for(const [p,u,v,inv,isEye] of triangles){
          const dx=x-p[0];
          const z=isEye?zEye:zSkin;
          for(let j=0;j<z.length;j++){
            const dy=oy+(j-210)*.00005-p[1];
            const a=inv*(dx*v[1]-dy*v[0]),b=inv*(dy*u[0]-dx*u[1]);
            if(a>=0&&b>=0&&a+b<=1)z[j]=Math.max(z[j],p[2]+a*u[2]+b*v[2]);
          }
        }
        const aperture=zEye.reduce((a,v,i)=>a+Number(v>zSkin[i])*.05,0);
        if(closed)covered=Math.max(covered,aperture);
        else high=Math.max(high,aperture);
      }
    }
    report['open'+which]=rounded(high);
    report['closed'+which]=rounded(covered);
  }
  return report;
}
const results=data.models.map(inspect);
console.table(results);
for(const row of results){
  for(const side of [0,1]){
    assert(row['open'+side]>4.7&&row['open'+side]<9.6,row.person+' aperture');
    assert(row['closed'+side]<.22,row.person+' closure');
  }
}


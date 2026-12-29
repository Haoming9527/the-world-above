import * as T from 'three';
import {TAU,mix,rng,toXYZ} from '../base/space.js';

// Intersect the two offset centre lines at each corner. The common
// elliptical cut is shared by both logs, even at the sharp returns into
// the masonry. The stake bears against the outside of that actual cut.
export function joints(edges){
  const normals=[];
  for(let i=1;i<edges.length;i++){
    const a=edges[i-1],b=edges[i];
    const len=Math.hypot(b.s-a.s,b.z-a.z);
    normals.push({s:(a.z-b.z)/len,z:(b.s-a.s)/len});
  }
  return edges.map(({s,z},i)=>{
    const a=normals[Math.max(0,i-1)],b=normals[Math.min(i,normals.length-1)];
    const w=1/(1+a.s*b.s+a.z*b.z);
    return {s,z,e:(a.s+b.s)*w,n:(a.z+b.z)*w};
  });
}

export const bevel=.965;

export function wales(runs,oak){
  const vertices=[],colour=[],uv=[],index=[];
  const v=new T.Vector3();
  const cast=rng(821911);
  for(const {a,b,h,r,tone} of runs){
    const length=Math.hypot(b.s-a.s,b.z-a.z);
    const count=h< -2.65?12:20;
    const rings=count===12?[0,1]:[0,.019/length,1-.019/length,1];
    const x=cast(0,1.83),y=cast(0,1.83),phase=cast(0,TAU);
    for(let row=0;row<rings.length;row++){
      const t=rings[row],end=t===0||t===1;
      const gain=tone*(end?.54:1);
      for(let i=0;i<=count;i++){
        const a0=i*TAU/count;
        const roll=end?bevel:1.+.019*Math.sin(3*a0+phase)+.012*Math.sin(8*a0+phase);
        const u=Math.cos(a0)*r*roll;
        const s=mix(a.s+u*a.e,b.s+u*b.e,t);
        const z=mix(a.z+u*a.n,b.z+u*b.n,t);
        toXYZ(s,h+r*roll*Math.sin(a0),z,v);
        const k=vertices.length/3;
        vertices.push(v.x,v.y,v.z);
        colour.push(gain,gain,gain);
        uv.push(x+a0*r,y+t*length);
        const old=k-count-1;
        if(i&&row)index.push(old-1,k-1,k,old-1,k,old);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colour,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  const material=oak.clone();
  material.vertexColors=true;
  const obj=new T.Mesh(geometry,material);
  obj.matrixAutoUpdate=false;
  obj.receiveShadow=true;
  obj.name='Reed Line • fitted returns';
  return obj;
}


// Local geometry tools. Y points up. All coordinates and unfinished wood UVs are in metres.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const tau = Math.PI * 2;
export const mix = (a,b,t) => a+(b-a)*t;
export const clamp = x => Math.min(1, Math.max(0,x));
export const rgb = hex => new T.Color(hex).toArray();
export function group(parent, name, x=0, y=0, z=0, yaw=0) {
  const g = new T.Group();
  g.name = name;
  g.position.set(x,y,z);
  g.rotation.y = yaw;
  parent?.add(g);
  return g;
}
export function put(parent,name,geometry,material,x=0,y=0,z=0) {
  const mesh = new T.Mesh(geometry,material);
  mesh.name = name;
  mesh.position.set(x,y,z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// A parametric patch with split UVs at the seam. Weight normals by corner angle to
// avoid a long flat face dominating a millimetre-wide eased edge.
export function patch(cols,rows,point,{flip=false,wrap=false,loop=false}={}) {
  const width = cols+1, size = width*(rows+1), indices = [];
  const p = new Float32Array(size*3), n = new Float32Array(size*3);
  const uv = new Float32Array(size*2), c = new Float32Array(size*3);
  const welded = new Uint32Array(size);
  for (let j=0; j<=rows; ++j) {
    for (let i=0; i<=cols; ++i) {
      const k=j*width+i;
      const [x,y,z,a,b,tint=1] = point(i/cols,j/rows,i,j);
      p[k*3]=x; p[k*3+1]=y; p[k*3+2]=z;
      uv[k*2]=a; uv[k*2+1]=b;
      if (typeof tint==='number') c.fill(tint,k*3,k*3+3);
      else c.set(tint,k*3);
      let master=(j===rows && loop ? 0 : j)*width+(i===cols && wrap ? 0 : i);
      // Coincident vertices shared by a pole are one point for shading only.
      if(i && p[k*3]===p[k*3-3] && p[k*3+1]===p[k*3-2] && p[k*3+2]===p[k*3-1]) master=welded[k-1];
      welded[k]=master;
    }
  }
  const a=new T.Vector3(), b=new T.Vector3(), d=new T.Vector3();
  const normal=new T.Vector3(), tangent=new T.Vector3();
  function face(i,j,k) {
    a.fromArray(p,i*3); b.fromArray(p,j*3); d.fromArray(p,k*3);
    b.sub(a); d.sub(a);
    normal.crossVectors(b,d);
    if (normal.lengthSq()<1e-26) return;
    normal.normalize();
    if(flip) {
      indices.push(k,j,i);
      normal.negate();
    } else indices.push(i,j,k);
    const ai=b.angleTo(d);
    tangent.subVectors(b,d);
    const aj=tangent.angleTo(b);
    accumulate(welded[i],ai);
    accumulate(welded[j],aj);
    accumulate(welded[k],Math.PI-ai-aj);
  }
  function accumulate(k,v) {
    n[k*3]+=normal.x*v;
    n[k*3+1]+=normal.y*v;
    n[k*3+2]+=normal.z*v;
  }
  for(let j=0;j<rows;++j) for(let i=0;i<cols;++i){
    const k=j*width+i;
    face(k,k+1,k+width);
    face(k+width,k+1,k+width+1);
  }
  for(let k=0;k<size;++k){
    normal.fromArray(n,welded[k]*3).normalize().toArray(n,k*3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(p,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setAttribute('normal',new T.BufferAttribute(n,3));
  g.setAttribute('color',new T.BufferAttribute(c,3));
  g.setIndex(indices);
  return g;
}

export function pathLengths(rows, distance = (a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])) {
  const result = [0];
  for(let j=1;j<rows.length;j++) result.push(result[j-1]+distance(rows[j],rows[j-1]));
  return result;
}

// A closed circle in a plane perpendicular to a smooth curve. Cross sections
// keep their orientation via parallel transport, including around an elbow.
export function sweep(path,radii,sides=8,{loop=false,color=1,offset=0}={}) {
  const vectors=path.map(v=>new T.Vector3(...v));
  const count=vectors.length, n=count-1;
  const axes=[];
  const len=pathLengths(vectors,(a,b)=>a.distanceTo(b));
  const t=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
  for(let j=0;j<count;++j) {
    t.subVectors(vectors[j===n?loop?1:n:j+1],vectors[j===0?loop?n-1:0:j-1]).normalize();
    if(j===0)u.set(0,Number(Math.abs(t.y)<0.9),Number(Math.abs(t.y)>=0.9));
    if(j===n && loop) {axes[j]=axes[0]; break;}
    v.crossVectors(u,t).normalize();
    u.crossVectors(t,v);
    axes[j]=[u.clone(),v.clone()];
  }
  return patch(sides,n,(a,b,i,j)=>{
    const angle=a*tau, r=typeof radii==='number'?radii:radii[j];
    const p=vectors[j].clone().addScaledVector(axes[j][0],r*Math.cos(angle))
      .addScaledVector(axes[j][1],r*Math.sin(angle));
    return [p.x,p.y,p.z,offset+a*tau*r,len[j],color];
  },{wrap:true,loop,flip:true});
}

// The high-level hierarchy is useful for contact tests and editing. Runtime
// meshes are batched by finish and retain indexed UVs, normals and tint.
export function combine(root) {
  const grouped=new Map(),separate=[];
  root.updateMatrixWorld(true);
  const inverse=root.matrixWorld.clone().invert();
  root.traverse(obj=>{
    if(!obj.isMesh) return;
    if(obj.geometry.userData.lmTop) {separate.push(obj);return;}
    if(!grouped.has(obj.material)) grouped.set(obj.material,[]);
    const g=obj.geometry;
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,obj.matrixWorld));
    grouped.get(obj.material).push(g);
  });
  root.clear();
  for(const obj of separate) root.add(obj);
  for(const [mat,parts] of grouped) {
    const g=parts.length===1?parts[0]:mergeGeometries(parts,false);
    put(root, root.name+' / '+mat.name, g, mat);
  }
  return root;
}

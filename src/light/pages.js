import {Box3,Sphere,BufferGeometry,BufferAttribute,Vector3,Mesh,MeshBasicMaterial} from 'three';
import {mergeAttributes} from 'three/addons/utils/BufferGeometryUtils.js';

// The colour pass keeps each finish and its culling sphere. Only finishes
// with the same later packing policy can share one vertex stream.
export function packable(material,vertices){
  return vertices>=96&&!!material?.isMeshStandardMaterial&&!material.transparent&&!material.transmission&&
    !/glass|glaz|window|mirror|lens/i.test(material.name);
}

function mergePage({parts,size,count}){
  const pieces=parts.flatMap(p=>p.pieces);
  const fields={};
  for(const key of Object.keys(pieces[0].attributes))
    fields[key]=mergeAttributes(pieces.map(g=>g.attributes[key]));
  const positions=fields.position.array;
  const indices=size<=65535?new Uint16Array(count):new Uint32Array(count);
  const index=new BufferAttribute(indices,1);
  let base=0,start=0;
  for(const part of parts){
    const g=part.mesh.geometry;
    // Compute the original bounds on the finish's slice before attaching
    // the full shared attributes. A draw range limits only the indices.
    const end=base+part.size;
    g.setAttribute('position',new BufferAttribute(positions.subarray(3*base,3*end),3));
    g.computeBoundingSphere();
    g.userData.sourceVertices=part.size;
    for(const [key,a] of Object.entries(fields))g.setAttribute(key,a);
    g.setIndex(index);
    g.setDrawRange(start,part.count);
    part.mesh.castShadow=false;
    for(const piece of part.pieces){
      const src=piece.index.array;
      for(let i=0;i<src.length;i++)indices[start++]=src[i]+base;
      base+=piece.attributes.position.count;
    }
  }
  const shape=new BufferGeometry();
  shape.setAttribute('position',fields.position);
  shape.setIndex(index);
  return shape;
}

// geometryFor supplies fixed, typed fields and corrected winding. Assemble
// those pieces just once. The light needs only the positions and indices.
export function shareDepthPages(group,side,meshes,streams,layer){
  const pages=[];
  for(const mesh of meshes){
    const pieces=streams.get(mesh);
    streams.delete(mesh);
    let size=0,count=0;
    for(const g of pieces){size+=g.attributes.position.count;count+=g.index.count}
    const key=Object.keys(pieces[0].attributes).join('/')+packable(mesh.material,size);
    // WebGL2 reserves 0xffff for restart. A single larger finish gets
    // its own 32-bit page and retains its complete triangle order.
    let page=pages.find(p=>p.key===key&&p.size+size<=65535);
    if(!page){
      page={key,size:0,count:0,parts:[]};
      pages.push(page);
    }
    page.parts.push({mesh,pieces,size,count});
    page.size+=size;page.count+=count;
  }
  // Keep the original light-camera culling decision for the entire side.
  const box=new Box3(),point=new Vector3(),sphere=new Sphere();
  for(const page of pages){
    const g=page.shape=mergePage(page);
    g.computeBoundingBox();
    box.union(g.boundingBox);
  }
  box.getCenter(sphere.center);
  let radiusSq=0;
  for(const {shape} of pages){
    const {position}=shape.attributes;
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i);
      radiusSq=Math.max(radiusSq,sphere.center.distanceToSquared(point));
    }
  }
  sphere.radius=Math.sqrt(radiusSq);
  const depth=new MeshBasicMaterial({side});
  for(const {shape,parts} of pages){
    shape.boundingSphere=sphere.clone();
    const proxy=new Mesh(shape,depth);
    proxy.layers.set(layer);proxy.castShadow=true;proxy.matrixAutoUpdate=false;
    proxy.name='Light · '+parts.length+(parts.length===1?' finish':' finishes');
    proxy.userData.depthOnly=true;
    group.add(proxy);
  }
}

// Verification against the distributed geometry. Decode both levels with
// the same Meshopt decoder used by GLTFLoader. No DOM or GPU required.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {strict as assert} from 'node:assert';
import {
  Box3, BufferAttribute, BufferGeometry, Group, Line3, Matrix4, Mesh,
  MeshStandardMaterial, SRGBColorSpace, Texture, Vector3,
} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createSurfaces} from '../../src/surfaces/index.js';
import {createBed} from '../../src/bed/index.js';

const location=process.argv[2] || fileURLToPath(new URL('../../public/bed/sleep.glb',import.meta.url));
const transform=new Matrix4();
await MeshoptDecoder.ready;

function dimensions(bytes) {
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  switch (bytes.toString('ascii',12,16)) {
    case 'VP8L': {
      const bits=bytes.readUInt32LE(21);
      return [(bits&16383)+1, ((bits>>>14)&16383)+1];
    }
    case 'VP8 ': return [bytes.readUInt16LE(26)&16383,bytes.readUInt16LE(28)&16383];
    case 'VP8X': return [bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1];
    default: throw new Error('Unsupported WebP header');
  }
}

function payload(path) {
  const file=readFileSync(path);
  assert.equal(file.readUInt32LE(0),0x46546c67);
  assert.equal(file.readUInt32LE(4),2);
  assert.equal(file.readUInt32LE(8),file.length);
  const n=file.readUInt32LE(12);
  const spec=JSON.parse(file.subarray(20,20+n));
  const bin=file.subarray(28+n);
  const bytes=v=>bin.subarray(v.byteOffset,v.byteOffset+v.byteLength);
  const images=spec.images.map(image=>dimensions(bytes(spec.bufferViews[image.bufferView])));
  let texels=0;
  for (let [w,h] of images) {
    assert.ok(w>0 && h>0);
    while (true) {
      texels+=w*h;
      if (w===1 && h===1) break;
      w=Math.max(w>>1,1);
      h=Math.max(h>>1,1);
    }
  }
  console.log(path.split('/').at(-1),file.length,'B, estimated RGBA8 with mipmaps',
              (texels*4/2**20).toFixed(2),'MiB');
  function attribute(id) {
    const acc=spec.accessors[id];
    const src=spec.bufferViews[acc.bufferView].extensions.EXT_meshopt_compression;
    const dst=new Uint8Array(src.count*src.byteStride);
    MeshoptDecoder.decodeGltfBuffer(dst,src.count,src.byteStride,bytes(src),src.mode,src.filter);
    const values=src.mode==='TRIANGLES' ? new Uint16Array(dst.buffer) : new Float32Array(dst.buffer);
    assert.ok(values.every(Number.isFinite));
    return new BufferAttribute(values,values.length/src.count);
  }
  const group=new Group();
  for (const specMesh of spec.meshes) {
    const p=specMesh.primitives[0];
    const material=spec.materials[p.material];
    const geo=new BufferGeometry();
    geo.setAttribute('position',attribute(p.attributes.POSITION));
    geo.setAttribute('normal',attribute(p.attributes.NORMAL));
    geo.setAttribute('uv',attribute(p.attributes.TEXCOORD_0));
    geo.setIndex(attribute(p.indices));
    geo.computeBoundingBox();
    const bounds=spec.accessors[p.attributes.POSITION];
    assert.deepEqual(geo.boundingBox.min.toArray(),bounds.min);
    assert.deepEqual(geo.boundingBox.max.toArray(),bounds.max);

    // Stub just the images for the material wiring check. The browser
    // loads the real WebPs and uses the same createBed() function.
    const mat=new MeshStandardMaterial({name:material.name});
    mat.userData=material.extras;
    const [x,y,w,d]=material.extras.panel;
    function texture(info) {
      const {scale,offset}=info.extensions.KHR_texture_transform;
      assert.deepEqual(scale,[1/w,1/d]);
      assert.deepEqual(offset,[-x/w||0,-y/d||0]);
      return new Texture();
    }
    mat.normalMap=texture(material.normalTexture);
    if (material.pbrMetallicRoughness.baseColorTexture) {
      mat.map=texture(material.pbrMetallicRoughness.baseColorTexture);
      mat.map.colorSpace=SRGBColorSpace;
    }
    const mesh=new Mesh(geo,mat);
    mesh.name=specMesh.name;
    group.add(mesh);
  }
  return {size:file.length,group,images};
}

const full=payload(location);
const compact=payload(location.replace(/\.glb$/,'-compact.glb'));
assert.ok(full.size+compact.size<=5_000_000);
assert.deepEqual(compact.images,full.images.map(([w,h])=>[w/2,h/2]));
assert.equal(full.group.children.length,6);
for (const [i,mesh] of full.group.children.entries()) {
  const other=compact.group.children[i];
  assert.equal(mesh.name,other.name);
  assert.deepEqual(mesh.geometry.index.array,other.geometry.index.array);
  for (const [name,attr] of Object.entries(mesh.geometry.attributes)) {
    assert.deepEqual(attr.array,other.geometry.attributes[name].array);
  }
}

const parts=[];
let total=0;
for (const mesh of full.group.children) {
  const geo=mesh.geometry;
  const pos=geo.attributes.position;
  const faces=geo.index.array, edges=new Map();
  total+=faces.length/3;
  let minArea=Infinity, volume=0, inverted=0;
  const a=new Vector3(), b=new Vector3(), c=new Vector3(), geometric=new Vector3();
  const v=new Vector3(), sum=new Vector3();
  for (let i=0;i<faces.length;i+=3) {
    a.fromBufferAttribute(pos,faces[i]);
    b.fromBufferAttribute(pos,faces[i+1]);
    c.fromBufferAttribute(pos,faces[i+2]);
    volume+=a.dot(geometric.crossVectors(b,c))/6;
    geometric.crossVectors(a.sub(c),b.sub(c));
    minArea=Math.min(minArea,geometric.length()*.5);
    sum.set(0,0,0);
    for (let j=0;j<3;j++) {
      const u=faces[i+j], w=faces[i+(j+1)%3];
      assert.ok(u<pos.count);
      v.fromBufferAttribute(geo.attributes.normal,u);
      assert.ok(Math.abs(v.length()-1)<.001);
      sum.add(v);
      const key=Math.min(u,w)*65536+Math.max(u,w);
      const edge=edges.get(key)||{winding:0,count:0};
      edge.winding+=u<w?1:-1;
      edge.count++;
      edges.set(key,edge);
    }
    if (geometric.dot(sum)<=0) inverted++;
  }
  for (const edge of edges.values()) {
    assert.equal(edge.count,2);
    assert.equal(edge.winding,0);
  }
  assert.equal(pos.count-edges.size+faces.length/3,2);
  assert.ok(volume>0 && minArea>1e-12);
  assert.equal(inverted,0);
  const bvh=new MeshBVH(geo,{maxLeafSize:6,indirect:true});
  geo.boundsTree=bvh;
  parts.push({tag:mesh.name,geo,bvh,faces});
  console.log(mesh.name,faces.length/3,'tri, minimum area',+(minArea*1e6).toFixed(3),
              'mm², volume',+(volume*1000).toFixed(3),'L, reversed mean normals',inverted);
}

// Test all disjoint triangles, including non-neighboring faces of each
// individual sewn shell. Pairs sharing a vertex intentionally meet there.
const seg=new Line3();
for (const [i,a] of parts.entries()) {
  for (const b of parts.slice(i)) {
    const hit=a.bvh.bvhcast(b.bvh,transform,{
      intersectsTriangles(triA,triB,ia,ib) {
        if (a===b) {
          if (ia>=ib) return false;
          for (let u=0;u<3;u++) for (let v=0;v<3;v++) {
            if (a.faces[ia*3+u]===a.faces[ib*3+v]) return false;
          }
        }
        return triA.intersectsTriangle(triB,seg,true);
      },
    });
    assert.ok(!hit,`${a.tag} intersects ${b.tag} at ${seg.start.toArray()}`);
  }
}

const assembly=async (compactMode,group)=>{
  const surface=createSurfaces({load:()=>new Texture()},{compact:compactMode});
  const loadGLB=async url=>{
    assert.equal(url,compactMode?'/bed/sleep-compact.glb':'/bed/sleep.glb');
    return group;
  };
  const root=await createBed({surface,loadGLB,compact:compactMode});
  let calls=0;
  root.traverse(o=>{
    if (!o.isMesh) return;
    calls++;
    const m=o.material;
    assert.ok(o.castShadow && o.receiveShadow);
    assert.ok(m.map && m.roughnessMap && m.normalMap && m.metalness===0);
    assert.ok(m.userData.albedo.every(c=>c>0 && c<=1));
  });
  assert.equal(calls,9);
  return root;
};
const root=await assembly(false,full.group);
await assembly(true,compact.group);
const boards=[];

// Validate the oak and ash after batching. Require each board or peg to
// be joined to a load path reaching the floor, with no overlapping stock.
const stock=[];
root.traverse(o=>{
  if (!o.geometry?.userData.pieces) return;
  const geo=o.geometry;
  const p=geo.attributes.position;
  assert.equal(geo.index,null);
  total+=p.count/3;
  let i=0;
  for (const count of geo.userData.pieces) {
    const box=new Box3();
    const end=i+count;
    const point=new Vector3();
    for (;i<end;i++) box.expandByPoint(point.fromBufferAttribute(p,i));
    stock.push(box);
  }
  assert.equal(i,p.count);
  geo.computeBoundingBox();
  geo.boundsTree=new MeshBVH(geo,{indirect:true});
  boards.push(geo);
  for (const part of parts) {
    assert.ok(!part.bvh.intersectsGeometry(geo,transform),part.tag+' penetrates '+o.name);
  }
});
const joints=stock.map(()=>[]);
const supported=new Set();
for (const [i,a] of stock.entries()) {
  if (Math.abs(a.min.y)<1e-6) supported.add(i);
  for (let j=0;j<i;j++) {
    const b=stock[j];
    const overlap=a.max.clone().min(b.max).sub(a.min.clone().max(b.min));
    const reach=Math.min(...overlap.toArray());
    assert.ok(reach<=1e-6,'Stock intersection '+i+' / '+j);
    if (reach>=-1e-6) {
      joints[i].push(j);
      joints[j].push(i);
    }
  }
}
assert.equal(supported.size,5);
for (const index of supported) joints[index].forEach(i=>supported.add(i));
assert.equal(supported.size,stock.length);
const bounds=new Box3().setFromObject(root,true);
assert.ok(bounds.min.y>=-1e-6 && bounds.max.y<1);
assert.ok(bounds.min.x>=-.925 && bounds.max.x<=.925);
assert.ok(bounds.min.z>=-1.125 && bounds.max.z<=1.125);
assert.ok(total<=110000);
console.log(stock.length,'pieces of timber, total',total,'triangles, bounds',
            bounds.min.toArray().map(v=>+v.toFixed(5)),bounds.max.toArray().map(v=>+v.toFixed(5)));

function contact(above,below,toleranceMM) {
  const upper=parts.find(a=>a.tag===above);
  const surfaces=below==='oak' ? boards : [parts.find(a=>a.tag===below).geo];
  const mm=1000*Math.min(...surfaces.map(g=>upper.bvh.closestPointToGeometry(g,transform).distance));
  console.log(above,'to',below,+mm.toFixed(4),'mm');
  assert.ok(mm<toleranceMM,above+' is unsupported');
}
contact('sheet','oak',.01);
contact('left','oak',.4);
for (const tag of ['left','right','accent','duvet']) contact(tag,'sheet',.3);
contact('throw','duvet',1.8);

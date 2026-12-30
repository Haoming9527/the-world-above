// Pack in GLB so the same indexed data and physical UVs reach the baker and runtime.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MeshoptEncoder as encoder, MeshoptDecoder as decoder } from 'meshoptimizer';

await Promise.all([encoder.ready,decoder.ready]);
const [folder, target, tier] = process.argv.slice(2);
const items = JSON.parse(readFileSync(join(folder, 'manifest.json')));
const ext = 'EXT_meshopt_compression';
const asset = {
  asset: { version: '2.0', generator: 'The World Above / Linens' },
  extensionsUsed: [ext,'KHR_texture_transform'], extensionsRequired: [ext],
  samplers:[{wrapS:33071,wrapT:33071},{wrapS:10497,wrapT:10497}],
  scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [],
  bufferViews: [], accessors: [],
};
const chunks = [];
let binaryLength = 0, fallbackLength = 0;
function append(bytes) {
  const p = binaryLength;
  const pad = (-bytes.byteLength) & 3;
  chunks.push(bytes, Buffer.alloc(pad));
  binaryLength += bytes.byteLength + pad;
  return p;
}

function attribute(values, size, name) {
  const count = values.length / size;
  const index = name === 'indices';
  const stride = index ? 2 : 4 * size;
  const mode = index ? 'TRIANGLES' : 'ATTRIBUTES';
  const filter = index ? 'NONE' : 'EXPONENTIAL';
  const bits = name === 'normal' ? 12 : name === 'uv' ? 16 : 19;
  const quantized = index
    ? new Uint8Array(Uint16Array.from(values).buffer)
    : encoder.encodeFilterExp(values, count, stride, bits, 'SharedComponent');
  const data = encoder.encodeGltfBuffer(quantized, count, stride, mode);
  const bufferView = asset.bufferViews.length;
  asset.bufferViews.push({
    buffer: 1, byteLength: stride * count, byteOffset: fallbackLength, target: index ? 34963 : 34962,
    extensions: { [ext]: { buffer: 0, byteOffset: append(data), byteLength: data.length, count, byteStride: stride, mode, filter } },
  });
  fallbackLength += (stride * count + 3) & ~3;
  const accessor = { bufferView, componentType: index ? 5123 : 5126, type: index ? 'SCALAR' : 'VEC' + size, count };
  if (name === 'position') {
    accessor.min = [Infinity,Infinity,Infinity]; accessor.max = [-Infinity,-Infinity,-Infinity];
    const decoded = new Float32Array(values.length);
    decoder.decodeGltfBuffer(new Uint8Array(decoded.buffer),count,stride,data,mode,filter);
    for (let i=0; i<decoded.length; i++) {
      accessor.min[i%3] = Math.min(accessor.min[i%3], decoded[i]);
      accessor.max[i%3] = Math.max(accessor.max[i%3], decoded[i]);
    }
  }
  return asset.accessors.push(accessor)-1;
}

for (const item of items) {
  const read = name => {
    const b = readFileSync(join(folder, item.attr[name]));
    return new (name==='indices' ? Uint32Array : Float32Array)(b.buffer, b.byteOffset, b.byteLength/4);
  };
  const indices = read('indices');
  const [remap, used] = encoder.reorderMesh(indices, true, false);
  if (used > 65535) throw new Error('Split before packing');
  const attributes = {};
  for (const [name, key, size] of [['position','POSITION',3],['normal','NORMAL',3],['uv','TEXCOORD_0',2],['color','COLOR_0',3]]) {
    if (!item.attr[name]) continue;
    const values = read(name);
    const ordered = new Float32Array(used*size);
    for (let i=0; i<item.n; i++) if (remap[i]!==0xffffffff) {
      for (let j=0; j<size; j++) ordered[remap[i]*size+j]=values[i*size+j];
    }
    attributes[key] = attribute(ordered,size,name);
  }
  const mat = { name: item.tag, pbrMetallicRoughness: {metallicFactor:0, roughnessFactor:.86} };
  const load = (name,tile=null)=>{
    if (!item[name]) return undefined;
    if (!asset.textures) {
      asset.textures = []; asset.images=[];
      asset.extensionsUsed.push('EXT_texture_webp'); asset.extensionsRequired.push('EXT_texture_webp');
    }
    const bytes = readFileSync(join(folder, (tier==='compact' ? 'compact-' : '')+item[name]));
    const view = asset.bufferViews.push({buffer:0, byteOffset:append(bytes), byteLength:bytes.length})-1;
    const source = asset.images.push({bufferView:view, mimeType:'image/webp'})-1;
    const index = asset.textures.push({sampler:tile?1:0, extensions:{EXT_texture_webp:{source}}})-1;
    const [x,y,w,d] = tile?[0,0,...tile]:item.panel;
    return {index, extensions:{KHR_texture_transform:{scale:[1/w,1/d],offset:[-x/w,-y/d]}}};
  };
  mat.normalTexture = load('normalmap');
  mat.pbrMetallicRoughness.baseColorTexture = load('colormap');
  if(item.yarnmap){
    mat.pbrMetallicRoughness.metallicRoughnessTexture = load('yarnmap',item.repeat);
    mat.pbrMetallicRoughness.roughnessFactor = 1;
  }
  mat.extras = {panel:item.panel, albedo:item.albedo, repeat:item.repeat};
  const material = asset.materials.push(mat)-1;
  const primitive = {attributes, indices:attribute(indices,1,'indices'), material};
  const mesh = asset.meshes.push({name:item.tag, primitives:[primitive]})-1;
  const id = asset.nodes.push({mesh, name:item.tag})-1;
  asset.scenes[0].nodes.push(id);
}

asset.buffers=[{byteLength:binaryLength},{byteLength:fallbackLength,extensions:{[ext]:{fallback:true}}}];
const json = Buffer.from(JSON.stringify(asset));
const pad = Buffer.alloc((-json.length)&3, 32);
const jsonLength = json.length+pad.length;
const glbLength = 12+8+jsonLength+8+binaryLength;
const words = (...x) => Buffer.from(Uint32Array.from(x).buffer);
writeFileSync(target, Buffer.concat([words(0x46546c67,2,glbLength,jsonLength,0x4e4f534a),json,pad,words(binaryLength,0x004e4942),...chunks]));

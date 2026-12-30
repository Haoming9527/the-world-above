// Decode and bind actual room records independently of the capture
// process. Check fallback atomicity with a changed anchor and a short upload.
import * as T from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {decodePlants} from '../../../src/botany/index.js';
import {anchorGardens} from '../../../src/light/vessels.js';

const root=resolve(process.argv[2]),folder=resolve(process.argv[3]||root+'/finished');
await MeshoptDecoder.ready;
const data=readFileSync('public/botany/botany.bin');
const plants=decodePlants(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
const geometry=JSON.parse(readFileSync(root+'/meta.json'));
const records=JSON.parse(readFileSync(folder+'/index.json'));
const values=gunzipSync(readFileSync(folder+'/details.bin'));
const room=new T.Group();
room.position.y=54;
for(const f of geometry.fixtures){
  const mat=new T.MeshStandardMaterial();
  mat.defines.LEAF_SHEET=1;
  const m=new T.Mesh(plants.get(f.id).geometry,mat);
  m.userData.botanical=true;
  m.applyMatrix4(new T.Matrix4().fromArray(f.matrix));
  room.add(m);
}
const last=room.children.at(-1);
const gallery=geometry.section==='gallery',flag=gallery?'GALLERY_LIGHTS':'ANCHOR_LIGHTS';
const sorted=Object.entries(records.anchors.table).sort(([,a],[,b])=>a.offset-b.offset);
assert.equal(sorted.length,room.children.length);
function untouched(){
  for(const m of room.children){
    assert.equal(m.material.defines[flag],undefined);
    assert.equal(m.geometry.attributes.gardenGI0,undefined);
  }
}
const warn=console.warn;
const diagnostic=[];
console.warn=message=>diagnostic.push(message);
try{
  last.position.z+=.001;
  assert.equal(anchorGardens(room,values,records,gallery),null);untouched();
  last.position.z-=.001;
  assert.equal(anchorGardens(room,values.subarray(0,-12),records,gallery),null);untouched();
  const broken=structuredClone(records);
  broken.anchors.table[sorted.at(-1)[0]].offset=0;
  assert.equal(anchorGardens(room,values,broken,gallery),null);untouched();
  assert.equal(anchorGardens(room,values,{},gallery),null);untouched();
  assert.equal(diagnostic.length,3);
}finally{console.warn=warn}
const binding=anchorGardens(room,values,records,gallery);
let count=0,checked=0;
for(const m of room.children){
  assert.equal(m.material.defines[flag],1);
  const {attributes:a}=m.geometry;
  const e=sorted[room.children.indexOf(m)][1];
  if(gallery){
    const master=plants.get(m.geometry.name).geometry;
    assert.equal(master.attributes.gardenGI0,undefined);
    assert.equal(a.position,master.attributes.position);
    assert.equal(m.material.defines.ANCHOR_LIGHTS,undefined);
    assert.equal(room.children.filter(o=>o.geometry===m.geometry).length,1);
  }
  let off=records.anchors.start+12*e.offset;
  for(let i=0;i<a.garden.count;i++){
    const fixed=a.garden.getX(i)===0&&a.garden.getY(i)===0&&a.garden.getZ(i)===0;
    for(let j=0;j<12;j++){
      const coefficient=Math.round(255*a['gardenGI'+(j>>2)].getComponent(i,j%4));
      assert.equal(coefficient,fixed?values[off++]:0);
      checked++;
    }
    if(fixed)count++;
  }
  assert.equal(off,records.anchors.start+12*(e.offset+e.count));
}
assert.deepEqual(binding,{count,bytes:checked});
console.log('All rigid data, moving vertices and fallback checks passed',binding);

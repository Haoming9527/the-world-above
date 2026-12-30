// Compare every occupied channel interpreted by the browser with the
// independent Python decoder, using the actual exported instance matrices.
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chartLayout} from '../../../src/peninsula/boxes.js';
import {unpackHousing} from '../../../src/peninsula/houses.js';

const root=resolve(process.argv[2]),source=resolve(process.argv[3]);
const report=JSON.parse(readFileSync(join(root,'housing-validation.json')));
const parts=JSON.parse(readFileSync(join(root,'world.json'))).houses;
const file=readFileSync(join(root,'houses.bin'));
const matrices=new Float32Array(file.buffer,file.byteOffset,file.byteLength/4);
for(const row of parts)row.matrices=matrices.subarray(row.first*16,(row.first+row.count)*16);
for(const tier of parts.some(p=>p.sheet)?['full']:['full','compact']){
  const meta=JSON.parse(readFileSync(join(source,tier,'sun.json')));
  const layout=chartLayout(parts,tier==='compact',meta.refine);
  for(const key of ['count','width','height','samples','signature'])assert.equal(layout[key],meta[key],key);
  const pixelData=unpackHousing(gunzipSync(readFileSync(join(source,tier,'sun.bin'))),meta,layout.charts);
  const order=readFileSync(join(root,tier,'location.bin'));
  const slots=new Uint32Array(order.buffer,order.byteOffset,order.byteLength/4);
  assert.equal(slots.length,meta.samples);
  const pixels=new Uint32Array(pixelData.buffer),values=new Uint32Array(meta.samples);
  for(let i=0;i<slots.length;i++)values[i]=pixels[slots[i]];
  const hash=createHash('sha256').update(new Uint8Array(values.buffer)).digest('hex');
  assert.equal(hash,report[tier].pointBytes,'Codec mismatch');
  console.log(tier,meta.samples,'positions and',values.byteLength,'decoded bytes agree');
}

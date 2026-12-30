// Probe the former line of wall 27685 in the baked diffuse field.
// This runs directly against the binary. Decode each corner *before*
// interpolation, as strandRecord does in the ground shader.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {reach} from '../../../src/land/estate/yards/strand/boundary.js';
import {attachBasin} from '../../../src/land/estate/yards/strand/basin.js';
import {leases} from '../../../src/land/estate/yards/strand/traces.js';

const {u,v,width,height,step}=reach;
const source=process.argv.slice(2).find(s=>!s.startsWith('--'))||'public/estate/basin.bin';
const atlas={memory:0,basin:{value:0},pack(){}};
const packed=attachBasin(atlas,gunzipSync(readFileSync(source)));
const data=new Float32Array(packed.memory);
packed.pack(data,0);

function sky(s,z){
  const x=((s-289+z+417)*Math.SQRT1_2-u)/step;
  const y=((z+417-s+289)*Math.SQRT1_2-v)/step;
  const i=Math.floor(x),j=Math.floor(y);
  assert.ok(i>=0&&j>=0&&i+1<width&&j+1<height);
  let value=0;
  for(const a of [i,i+1])for(const b of [j,j+1]){
    const r=(data[4*atlas.basin.value+2*(b*width+a)]&255)/255;
    value+=(1-Math.abs(x-a))*(1-Math.abs(y-b))*r*r;
  }
  return value;
}

const [x0,z0,x1,z1]=leases[27685].map(k=>k/3);
const samples=[];
for(let i=-13;i<=13;i++){
  const s=169.477+i*.098,z=z0+(s-x0)*(z1-z0)/(x1-x0);
  const inner=sky(s,z-.831),outer=sky(s,z+.831),centre=sky(s,z);
  samples.push({s,z,inner,centre,outer,ratio:2*centre/(inner+outer)});
}
const ordered=samples.map(p=>p.ratio).sort((a,b)=>a-b);
const median=ordered[ordered.length>>1],worst=ordered[0];
const low=samples.find(p=>p.ratio===worst);
if(process.argv.includes('--profile'))console.table(samples);
console.log({source,median,worst,atGate:samples[13],low});
if(process.argv.includes('--check')){
  // Only flag a sustained deficit across the clear opening. The gate
  // is 3.7 m across, and both open leaves and their posts lie beyond
  // the central 2.55 m transect. The old full wall gives 0.278 here.
  assert.ok(median>.5,'Former wall still attenuates the garden path');
}

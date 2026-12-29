// The fixture samples the same 1 m quay survey as the viewer. Decode only
// the current lossless RGB8 layout. No browser, image library or GL is needed.
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {sample} from '../../src/land/survey.js';

function predictor(a,b,c){
  const p=a+b-c;
  const A=Math.abs(p-a),B=Math.abs(p-b),C=Math.abs(p-c);
  return A<=B&&A<=C?a:B<=C?b:c;
}

export function survey(){
  const dir=new URL('../../public/geography/',import.meta.url);
  const src=readFileSync(new URL('quay.png',dir));
  const w=src.readUInt32BE(16),h=src.readUInt32BE(20);
  assert.deepEqual([w,h,src[24],src[25],src[28]],[1537,1537,8,2,0]);
  const bytes=[];
  for(let p=8;p<src.length;){
    const len=src.readUInt32BE(p);
    if(src.toString('ascii',p+4,p+8)==='IDAT')bytes.push(src.subarray(p+8,p+8+len));
    p+=len+12;
  }
  const data=inflateSync(Buffer.concat(bytes)),stride=3*w;
  const pixels=new Uint8Array(w*h*3),height=new Float32Array(w*h);
  for(let j=0;j<h;j++){
    const filter=data[j*(1+stride)];
    assert.ok(filter<=4);
    for(let x=0;x<stride;x++){
      const i=x+j*stride;
      const a=x>=3?pixels[i-3]:0;
      const b=j>0?pixels[i-stride]:0;
      const c=x>=3&&j>0?pixels[i-stride-3]:0;
      const prior=filter===0?0:filter===1?a:filter===2?b:filter===3?(a+b)>>1:predictor(a,b,c);
      pixels[i]=data[i+j+1]+prior;
    }
  }
  for(let i=0;i<height.length;i++)height[i]=(pixels[i*3]*256+pixels[i*3+1]-128)*.1;
  const river=JSON.parse(readFileSync(new URL('river.json',dir)));
  return {height:(s,z)=>sample(height,w,s+768,z+768),river};
}


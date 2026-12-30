import assert from 'node:assert/strict';
import {test} from 'node:test';
import {insertHorizon} from '../src/land/solar-plate.js';

test('The horizon fits beside the crop survey with a continuous periodic meridian',()=>{
  const n=1025,size=2*n-1;
  const sky=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=4*(y*n+x),s=x%(n-1);
    sky[k]=y===0?0:(s+3*y)%161;
    sky[k+1]=y===n-1?0:(13*s+5*y)%159;
    sky[k+2]=(s*17+y*127)%219;
    sky[k+3]=255;
  }
  const cover=new Uint8Array(size*size*4);
  for(let i=0;i<cover.length;i++)cover[i]=(i*17)%251;
  insertHorizon(cover,sky,n);
  for(let i=0;i<cover.length;i+=4)for(let k=i;k<i+3;k++){
    if(cover[k]!==k*17%251)assert.fail('Changed the crop index at byte '+k);
  }
  const read=(x,y)=>cover[(x+y*size)*4+3];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=4*(y*n+x);
    if(read(x,y+n-1)!==sky[k]||read(x,y)!==sky[k+1]||read(n+x%(n-1),y)!==sky[k+2])
      assert.fail('Horizon mismatch at '+x+', '+y);
  }
});

test('Packing refuses partial and wrongly scaled survey data',()=>{
  assert.throws(()=>insertHorizon(new Uint8Array(4),new Uint8Array(4),1),/resolution/);
  assert.throws(()=>insertHorizon(new Uint8Array(4),new Uint8Array(4),1025),/resolution/);
});

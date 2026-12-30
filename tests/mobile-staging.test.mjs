import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Triangles,VertexStream,clearStaging} from '../src/intake/staging.js';
import {profile} from '../src/view/performance.js';

test('Civic vertex pages retain full precision and triangle order across boundaries',()=>{
  const position=new VertexStream(3),uv=new VertexStream(2),skin=new VertexStream(3,Uint8Array);
  const indices=new Triangles(),expected=[];
  for(let k=0;k<2050;k++){
    position.push(k,k%2,0);uv.push(.01*k,-k);skin.push(255,k&255,12);
    if(k>1){indices.push(k-2,k-1,k,k,k,k);expected.push(k-2,k-1,k)}
  }
  assert.deepEqual([...indices.tail(6)],[2047,2048,2049,2049,2049,2049]);
  const p=position.finish();
  assert.equal(p.count,2050);
  assert.equal(uv.finish().getX(1024),Math.fround(10.24));
  assert.equal(skin.finish().getY(2049),1/255);
  assert.deepEqual(indices.finish(p,1e-19).array,new Uint16Array(expected));
  clearStaging();
});

test('A phone changes simultaneous work independently of a requested graphics tier',t=>{
  const old=globalThis.matchMedia;
  globalThis.matchMedia=query=>({matches:query.includes('coarse')||query.includes('max-width')});
  t.after(()=>{if(old)globalThis.matchMedia=old;else delete globalThis.matchMedia});
  const regular=profile(new URLSearchParams('q=2'));
  t.mock.getter(globalThis,'navigator',()=>({deviceMemory:4}));
  const limited=profile(new URLSearchParams('q=2'));
  assert.equal(regular.tier,2);assert.equal(regular.stream,true);
  assert.equal(limited.tier,2);assert.equal(limited.parallel,2);
  assert.ok(regular.parallel>=limited.parallel);
});

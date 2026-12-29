import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {unpack} from '../src/base/unpack.js';

for(const file of ['light/details','visitor/flight','residents/quay','peninsula/houses/full/sun','peninsula/houses/compact/sun']){
  test(file+' • decode native and no-Streams to identical byte-aligned storage',async()=>{
    const gzip=await readFile(new URL('../public/'+file+'.bin',import.meta.url));
    const answer=gunzipSync(gzip);
    const native=await unpack(new Response(gzip));
    const saved=globalThis.DecompressionStream;
    let fallback;
    try{
      globalThis.DecompressionStream=undefined;
      fallback=await unpack(gzip);
    }finally{globalThis.DecompressionStream=saved}
    for(const bytes of [native,fallback]){
      assert.equal(bytes.byteOffset,0);
      assert.equal(bytes.buffer.byteLength,answer.byteLength);
      assert.ok(answer.equals(bytes));
    }
  });
}

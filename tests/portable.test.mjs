import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {LoadingManager,TextureLoader} from 'three';
import {mipChain,plates} from '../src/base/loader.js';

const textures={
  'geography/cover':[2049,2049,0],
  'civic/c':[1024,1024,1], 'civic/n':[1024,1024,0], 'civic/rm':[1024,1024,0],
  'cycles/c':[1024,1024,1], 'lido/faience-c':[1024,1024,1], 'lido/faience-n':[1024,1024,0],
  'residents/compact/weave':[768,720,0], 'botany/compact/garden-nr':[1024,768,0],
  'pear/compact/orchard-nr':[640,640,0], 'grove/compact/wood-nr':[640,640,0]
};
test('Every portable block packet carries complete mip levels, including the last 1×1 tile',async()=>{
  for(const [name,[w,h,srgb]] of Object.entries(textures)){
    const data=gunzipSync(await readFile(new URL('../public/blocks/'+name+'.bin',import.meta.url)));
    assert.equal(data[10],srgb);
    const {image,mipmaps}=mipChain(data);
    assert.deepEqual(image,{width:w,height:h});
    assert.equal(mipmaps.length,1+Math.floor(Math.log2(Math.max(w,h))));
    for(const [index,level] of mipmaps.entries()){
      assert.equal(level.width,Math.max(1,w>>index));
      assert.equal(level.height,Math.max(1,h>>index));
      assert.equal(level.data.length,Math.ceil(level.width/6)*Math.ceil(level.height/6)*16);
    }
    assert.equal(mipmaps.at(-1).data.length,16);
    assert.throws(()=>mipChain(data.subarray(0,-1)),/Incomplete/);
    const header=data.slice(0,12);
    header[8]=5;
    assert.throws(()=>mipChain(header),/Invalid/);
  }
});
test('Only compact contexts with native LDR support request alternate textures',()=>{
  const manager=new LoadingManager();
  const withSupport=profiles=>({extensions:{has:name=>name==='WEBGL_compressed_texture_astc',
    get:()=>({getSupportedProfiles:()=>profiles})}});
  assert.equal(plates(manager,true).constructor,TextureLoader);
  assert.equal(plates(manager,false,withSupport(['ldr'])).constructor,TextureLoader);
  assert.equal(plates(manager,true,withSupport(['hdr'])).constructor,TextureLoader);
  assert.notEqual(plates(manager,true,withSupport(['ldr'])).constructor,TextureLoader);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateSync} from 'three/addons/libs/fflate.module.js';
import {BufferAttribute} from 'three';
import {stageField} from '../src/view/dormant.js';

test('Waiting for a dormant building preserves exact vertex bytes, element type and draw counts',()=>{
  for(const Type of [Float32Array,Int16Array,Uint8Array,Uint16Array,Uint32Array]){
    const source=new Type(30000);
    const bytes=new Uint8Array(source.buffer);
    for(let i=0;i<bytes.length;i++)bytes[i]=i*2%147;
    const field=new BufferAttribute(source,3,true);
    const finish=stageField(field);
    finish(deflateSync(bytes,{level:1,mem:5}));
    assert.equal(typeof Object.getOwnPropertyDescriptor(field,'array').get,'function');
    const next=field.array;
    assert.notEqual(next,source);
    assert.equal(next.constructor,Type);
    assert.deepEqual(new Uint8Array(next.buffer),bytes);
    assert.equal(field.array,next);
    assert.equal(field.count,10000);
  }
});
test('Touching a pending field or failing to pack it preserves the live array',()=>{
  for(const action of ['read','replace','fail']){
    const src=new Uint32Array(4000);
    const field=new BufferAttribute(src,1);
    const finish=stageField(field);
    const packet=deflateSync(new Uint8Array(src.buffer));
    let expected=src;
    if(action==='read')field.array[5]=7;
    if(action==='replace')field.array=expected=src.slice();
    finish(action==='fail'?null:packet);
    assert.equal(field.array,expected);
    if(action==='read')assert.equal(field.array[5],7);
  }
});

import assert from 'node:assert/strict';
import {traveller} from './traveller.mjs';

const {walk,snap,advance,face,use,state,close,touch}=await traveller('hall');
try{
  await snap('bed');
  await walk(.23,1.636);
  await walk(.23,3.055);
  await face(Math.PI,-.122);
  await snap('leaving');
  await use('entrance');await advance(1.17);
  await walk(.23,5.62);await face(Math.PI);
  await snap('call');
  await use('tamarind-call-1');await advance(2);
  await walk(.23,9.705);await face(Math.PI,-.182);
  await snap('cabin');
  await use('tamarind-ride');
  await advance(9.96);
  const p=await snap('descent');
  assert.equal(p.ride,'moving');
  assert.ok(p.y>26&&p.y<31);
  await advance(10.715);
  assert.ok(Math.abs((await state()).y-.119)<.001);
  await face(0,-.12);
  await snap('quay');
  await walk(.23,3.22);
  assert.equal((await state()).zone,'street');
  await snap('atrium');
  await walk(.23,9.683);await face(0,-.151);
  await snap('inside');
  await use('tamarind-ride');
  await advance(20.82);
  const a=await snap('upstairs');
  assert.equal(a.y,54);
  await walk(.23,1.598);await face(0,-.036);
  await snap('returned');assert.equal((await state()).zone,'home');
  console.log('Complete walk and return',touch?'touch':'desktop');
}finally{await close()}

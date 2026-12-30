import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handheld} from '../src/base/device.js';

const coarse=q=>({matches:q.includes('coarse')});
const phone={width:390,height:844};
test('The desktop-only entry recognizes phones and tablets even with a mouse or desktop layout',()=>{
  for(const userAgent of ['iPhone OS 18_6','Android 13','iPad','Mobile Safari','Kindle','Silk/99'])
    assert.equal(handheld({userAgent}),true);
  assert.equal(handheld({userAgent:'Macintosh',maxTouchPoints:5}),true);
  assert.equal(handheld({platform:'MacIntel',maxTouchPoints:5}),true);
  assert.equal(handheld({userAgentData:{platform:'Android'}}),true);
  assert.equal(handheld({userAgentData:{mobile:true}}),true);
  assert.equal(handheld({maxTouchPoints:5},phone,coarse),true);
});
test('Window size alone never blocks a desktop',()=>{
  assert.equal(handheld({userAgent:'Macintosh',maxTouchPoints:0},phone,coarse),false);
  assert.equal(handheld({userAgent:'Windows NT 10.0',maxTouchPoints:10},phone,coarse),false);
  assert.equal(handheld({userAgent:'Linux x86_64',maxTouchPoints:10},phone,()=>({matches:true})),false);
});

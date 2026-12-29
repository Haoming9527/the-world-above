import test from 'node:test';
import assert from 'node:assert/strict';
import {display} from '../src/view/performance.js';

function simulate(options={}){
  const sizes=[],tiers=[];
  const camera={updateProjectionMatrix(){}};
  const settings={tier:2,mobile:false,adaptive:true,freeze:false,...options};
  const env=settings.mobile?{innerWidth:390,innerHeight:844,devicePixelRatio:2}:{innerWidth:1920,innerHeight:1080,devicePixelRatio:1};
  Object.assign(globalThis,env,{document:{hidden:false},addEventListener(){}});
  const view={resize:(w,h)=>sizes.push([w,h])};
  const renderer={capabilities:{maxTextureSize:8192}};
  const d=display(settings,camera,view,renderer,[{setQuality:t=>tiers.push(t)}]);
  function advance(n,dt=1/60,deny=false){
    for(let i=0;i<n;i++)d.account(typeof dt==='function'?dt(i):dt,deny);
  }
  return {d,camera,sizes,advance,tiers};
}

test('persistent single missed refreshes trim the image once and recover deliberately',()=>{
  const {advance,d,sizes}=simulate();
  advance(160);
  advance(118,i=>i%9===0?2/60:1/60);
  assert.equal(d.transitions.length,1);
  assert.deepEqual(sizes,[[1920,1080],[1801,1013]]);
  advance(17*60);
  assert.equal(d.transitions.length,1);
  advance(5*60);
  assert.equal(d.transitions.length,2);
  assert.equal(d.ratio,1);
  assert.deepEqual(sizes.at(-1),sizes[0]);
});

test('a single pipeline stall, suspended tabs and editing the sun leave native resolution alone',()=>{
  const {advance,d}=simulate();
  advance(90);
  advance(500,i=>i%95===60?.188:1/60);
  advance(120,.3);
  document.hidden=true;advance(140,1/20);document.hidden=false;
  advance(310,1/22,true);
  advance(500,1/120);
  assert.equal(d.reallocations,1);
});

test('the desktop floor protects legibility through prolonged overload and settings reset adaptation',()=>{
  const {advance,d,sizes,tiers}=simulate();
  advance(300,1/25);
  assert.equal(d.transitions[0].to,.815);
  assert.equal(d.ratio,.604);
  d.toggleAdaptive(false);
  advance(300,1/15);
  assert.equal(d.ratio,1);
  d.toggleAdaptive(true);
  advance(300,1/25);
  assert.equal(d.ratio,.604);
  d.setTier(1);
  assert.deepEqual(tiers,[1]);
  assert.equal(d.maxRatio,d.ratio);
  assert.deepEqual(sizes.at(-1),[1736,977]);
});

test('compact targets 30 Hz independently and frozen captures bypass density scaling',()=>{
  const {advance,d,sizes}=simulate({tier:0,mobile:true});
  advance(360,1/30);
  assert.deepEqual(sizes,[[499,1080]]);
  advance(110,i=>i%7===0?2/30:1/30);
  assert.ok(d.ratio<1.28);
  const freeze=simulate({mobile:true,tier:0,freeze:true});
  freeze.advance(240,1/14);
  assert.deepEqual(freeze.sizes,[[390,844]]);
});

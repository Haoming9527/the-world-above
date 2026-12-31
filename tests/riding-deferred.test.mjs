import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {setImmediate as tick,setTimeout as wait} from 'node:timers/promises';
import {PerspectiveCamera,Scene,Texture} from 'three';
import {Barriers,Player} from '../src/controls/physics.js';
import {createCycles} from '../src/cycles/index.js';
import {decodeResidents} from '../src/residents/load.js';
import {tailor,cancelFitting} from '../src/riding/tailor.js';
import {cycling} from '../src/riding/index.js';

const depot={loader:{load:()=>new Texture()}};
const cycles=await createCycles(depot);
function visit(){
  const barriers=new Barriers(),camera=new PerspectiveCamera(),user=new Player(camera,barriers);
  user.pose([0,0,3],0,-.22);
  const state={ready:false,lost:false,links:0,disposed:0,target:'reflection'};
  const gl={flush(){},isContextLost:()=>state.lost};
  const renderer={
    getContext:()=>gl,getRenderTarget:()=>state.target,getActiveCubeFace:()=>2,getActiveMipmapLevel:()=>1,
    setRenderTarget(target,face,level){Object.assign(state,{target,face,level})},
    properties:{get:()=>({currentProgram:{isReady:()=>state.ready}})},
    compile(root){
      assert.equal(state.target,'world');
      state.links++;
      root.getObjectByProperty('isSkinnedMesh',true).material.addEventListener('dispose',()=>state.disposed++);
      if(state.fail)throw Error('Driver unavailable');
      return new Set([{}]);
    }
  };
  const app={renderer,view:{target:'world'},user,barriers,camera,scene:new Scene(),depot,ward:{garden:{cycles}},
    world:{surface:()=>0,describe:()=>({zone:'street',title:'Tamarind Quay'})},
    rig:{uniforms:{uNight:{value:0}}},quay:{light:{decorate(){}}},
    crowd:{bodies:[],traffic:[],people:{prepareCyclist(){},setCyclist(){}}},actions:{reset(){},notice(){}},
    settings:{compact:true,tier:0},ui:{busy:false},trip:{active:false}};
  return {...app,b:cycling(app),state};
}

test('Lite links on demand, keeps the old target and queues one E without a phantom bike',async()=>{
  const {b,state,scene,barriers}=visit();
  b.refresh();await tick();
  assert.equal(state.links,0);
  assert.ok(b.summon()&&!b.summon()&&b.summoning);
  assert.ok(b.use()&&b.use());
  await tick();
  assert.equal(state.links,1);
  assert.deepEqual([state.target,state.face,state.level],['reflection',2,1]);
  assert.ok(!b.near&&!b.personal&&!b.active);
  assert.equal(barriers.items.length+scene.children.length,0);
  state.ready=true;await wait(25);
  assert.ok(b.active&&b.active===b.personal&&!b.summoning);
  assert.equal(b.moved.length,1);
  b.use();b.summon();
  assert.equal(state.links,1);
});

test('A reset, lost context or failed link releases a pending mesh and permits a retry',async t=>{
  t.mock.method(console,'error',()=>{});
  for(const cause of ['reset','lost','fail']){
    const {b,state,scene,barriers}=visit();
    state.fail=cause==='fail';
    b.summon();b.use();await tick();
    if(cause==='reset')b.reset();
    if(cause==='lost')state.lost=true;
    await wait(25);
    assert.ok(!b.active&&!b.personal&&!b.near&&!b.summoning);
    assert.equal(barriers.items.length+scene.children.length,0);
    assert.equal(state.disposed,1,cause);
    state.fail=state.lost=false;state.ready=true;
    assert.ok(b.summon());await tick();
    assert.ok(b.personal&&!b.active);
  }
});

test('Interrupted fitting is resumable and cannot change the synchronous rider or hand poses',async()=>{
  const {models:[model]}=await decodeResidents(await readFile(new URL('../public/residents/quay.bin',import.meta.url)));
  const full=tailor({...model});
  assert.equal(tailor(model,0),undefined);
  cancelFitting(model);
  let staged;
  for(let i=0;i<512&&!staged;i++)staged=tailor(model,0);
  assert.ok(staged&&staged===tailor(model));
  const other={...model};
  assert.equal(tailor(other,0),undefined);
  const sync=tailor(other);
  assert.equal(sync,tailor(other,0));
  for(const [reach,turn,brake] of [[0,0,0],[1,-.6,.74],[.58,0,.33]]){
    for(const fit of [full,staged,sync])fit.thumb({reach,turn},brake);
    for(const fit of [staged,sync]){
      assert.deepEqual(fit.indices[0].array,full.indices[0].array);
      for(const key in full.attributes)assert.deepEqual(fit.attributes[key].array,full.attributes[key].array);
    }
  }
});

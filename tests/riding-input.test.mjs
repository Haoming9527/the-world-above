import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inputs} from '../src/controls/input.js';

// Exercise the browser handlers including combinations, key repeats and
// multiple pointer ids, without a WebGL context or simulated game ticks.
function fixture(t){
  const events=new EventTarget(),doc=new EventTarget(),canvas=new EventTarget();
  const calls=[],mark=name=>()=>calls.push(name);
  Object.assign(canvas,{focus(){},classList:{toggle(){},remove(){},add(){}},setPointerCapture(){}});
  const env={innerWidth:390,innerHeight:844,document:doc,addEventListener:events.addEventListener.bind(events)};
  for(const [key,val] of Object.entries(env)){
    const original=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value:val,configurable:true});
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key]});
  }
  const bikes={
    near:null,active:null,summon:mark('summon'),hop:mark('hop'),toggleCamera:mark('view'),ring:mark('bell'),
    look(){if(!bikes.active)return false;calls.push('free look');return true},
    use(record){calls.push(record?.id??(bikes.summoning?'queued':'dismount'))},
    aimed(x,y){return x===220&&y===320?bikes.near:null}
  };
  const ui={vertical:[],home:mark('home'),open:mark('open'),interact(){},stick(){},touch(){},wakePointer(){},locked(){}};
  const trip={active:false,act:mark('travel')};
  const actions={look:mark('look'),gaze:()=>null,projected:()=>null,use:mark('action')};
  const input=inputs({canvas,actions,ui,settings:{},trip,bikes,user:{}});
  const send=(to,type,data)=>to.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data));
  const key=(code,type='keydown',repeat=false)=>send(events,type,{code,repeat});
  const pointer=(event,id,x,y,extra)=>send(canvas,event,{pointerType:'touch',pointerId:id,clientX:x,clientY:y,...extra});
  return {key,pointer,calls,bikes,actions,ui,trip,input,canvas,events,doc,poll:()=>input.poll(1/60)};
}

test('B summons one bicycle per press and E respects other interactions',t=>{
  const {key,bikes,trip,actions,calls}=fixture(t);
  key('KeyB');key('KeyB','keydown',true);key('KeyB','keyup');
  bikes.summoning=true;key('KeyE');bikes.summoning=false;
  bikes.near={id:'courier'};key('KeyE');
  actions.gaze=()=>({id:'drinking-tap'});key('KeyE');
  trip.active=true;key('KeyE');
  assert.deepEqual(calls,['summon','queued','courier','action','travel']);
});

test('Bike controls have distinct key edges and leave home, flight and walk intact',t=>{
  const {key,bikes,calls,poll,ui}=fixture(t);
  bikes.active={};
  for(const code of ['KeyC','Space','KeyR']){
    key(code);key(code,'keydown',true);
    assert.equal(poll().vertical,0);key(code,'keyup');
  }
  key('KeyW');key('KeyA');key('ShiftLeft');
  assert.deepEqual([poll().x,poll().z,poll().run],[-1,-1,true]);
  key('KeyS');assert.equal(poll().z,1,'brake overrides a held pedal');
  key('KeyW','keyup');key('KeyA','keyup');key('ArrowRight');
  assert.deepEqual([poll().x,poll().z],[1,1]);
  key('ArrowRight','keyup');key('KeyE');
  bikes.active=null;key('KeyR');key('Space');assert.equal(poll().vertical,1);
  key('Space','keyup');key('KeyC');assert.equal(poll().vertical,-1);
  ui.busy=true;key('KeyB');key('KeyE');
  assert.deepEqual([poll().x,poll().z,poll().vertical],[0,0,0]);
  assert.deepEqual(calls,['view','hop','bell','dismount','home']);
});

test('Touch selects a parked bicycle, then steers and free-looks independently',t=>{
  const {pointer,bikes,calls,poll,events,key}=fixture(t);
  bikes.near={id:'market'};
  pointer('pointerdown',4,220,320);pointer('pointerup',4,220,320);
  bikes.active={};
  pointer('pointerdown',5,80,420);pointer('pointermove',5,110,317);
  pointer('pointerdown',6,260,360);pointer('pointermove',6,280,380);
  const moving=poll();assert.ok(moving.z<-.8&&moving.run&&moving.x>0);
  pointer('pointerup',6,280,380);
  pointer('pointermove',5,80,470);assert.equal(poll().z,1);
  pointer('pointercancel',5,80,470);assert.equal(poll().z,0);
  key('KeyW');events.dispatchEvent(new Event('blur'));assert.equal(poll().z,0);
  assert.deepEqual(calls,['market','free look']);
});

test('Pointer lock routes mouse deltas to the rider without click-dismount',t=>{
  const {pointer,bikes,calls,canvas,doc}=fixture(t);
  doc.pointerLockElement=canvas;bikes.active={};
  pointer('pointerdown',2,220,320,{pointerType:'mouse'});
  pointer('pointermove',2,220,320,{pointerType:'mouse',movementX:8,movementY:4});
  bikes.active=null;
  pointer('pointermove',2,220,320,{pointerType:'mouse',movementX:8,movementY:4});
  assert.deepEqual(calls,['free look','look']);
});

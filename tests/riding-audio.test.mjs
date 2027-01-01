import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3, Euler } from 'three'
import { at } from '../src/audio/sites.js'
import { frame, RIM } from '../src/audio/acoustics.js'
import { bellPoint, createRidingAudio } from '../src/audio/riding.js'
import { createField } from '../src/audio/field.js'
import { listening } from '../src/controls/walk.js'
import { bellGesture, touch, trip, rearm } from '../src/riding/bell.js'
import { mechanism } from '../src/civic/articulation.js'
import { FRONT, PITCH, REAR } from '../src/cycles/drive.js'
import { HUB, WHEELBASE } from '../src/cycles/wheels.js'
import { groundQuat, toXYZ } from '../src/base/space.js'

const tau=2*Math.PI
const bike=()=>({p:new Vector3(0,.119,6),yaw:0,pitch:0,lean:0,steer:0,spin:0,crank:0,
  grounded:true,speed:0,pedalling:false,cadence:0,braking:false,impact:0,bell:0,strikes:0})
const near=(a,b,eps=1e-7)=>assert(Math.abs(a-b)<eps,`${a} should be near ${b}`)

function capture() {
  const updates=[],shots=[],samples={},clips={}
  const ctx={currentTime:0,state:'running',createBuffer(channels,length,hz){
    assert.equal(channels,1)
    const pcm=new Float32Array(length)
    return {duration:length/hz,getChannelData:()=>pcm}
  }}
  const mix={
    install(bank){
      for(const [id,clip] of Object.entries(bank)){
        assert(!samples[id],'Cues must be shared on remount')
        samples[id]=clip.buffer.getChannelData(0)
        clips[id]=clip
      }
    },
    ready:key=>!!clips[key],
    once(view,name,gain,options){shots.push({name,gain,...options})},
    set(t,name,role,gain,rel,cutoff,rate){
      assert(Number.isFinite(gain)&&gain>=0)
      if(gain>0&&name.startsWith('cycle'))assert(rate>0&&Number.isFinite(rate))
      updates.push({t,name,role,gain,rel,cutoff,rate})
    },
    openView(){},poll(){}
  }
  const moving=()=>updates.filter(({name})=>name.startsWith('cycle'))
  const last=key=>updates.findLast(({name})=>name==='cycle'+key)
  const ride=createRidingAudio(ctx,mix)
  const run=(b,surface='concrete',p=at(0,1.72,6),place='')=>{
    const state={position:p,bike:b,surface,place,zone:'street'}
    ride.update(frame(state),state,ctx.currentTime)
    ctx.currentTime+=.03
  }
  return {ctx,mix,ride,run,moving,last,shots,samples,clips}
}

test('The bell follows the steered mesh through sloped turns and across the habitat seam',()=>{
  const b=bike(),{skeleton,drive}=mechanism(false,false)
  const stem=skeleton.bones.find(bone=>bone.name==='steer')
  for(const s of [-Math.PI*RIM,-423,0,824,Math.PI*RIM])for(const steer of [-.78,0,.44]) {
    b.p.set(s,3.294,-127)
    Object.assign(b,{lean:.227,pitch:-.18,yaw:.976,steer})
    drive({steer})
    const position=new Vector3(-.133,1.085,.167).applyMatrix4(stem.matrixWorld)
    position.z-=WHEELBASE*.5
    position.applyEuler(new Euler(b.pitch,b.yaw,b.lean,'YXZ'))
      .applyQuaternion(groundQuat(s)).add(toXYZ(...b.p.toArray()))
    const sound=bellPoint(b)
    near(position.distanceTo(sound),0)
  }
  skeleton.dispose()
})

test('Riding switches between a 50-tooth chain drive and a freewheeling hub at vehicle speed',()=>{
  const {run,last,moving}=capture(), b=bike()
  run(null)
  run(b)
  assert.equal(moving().length,0)
  for(const v of [1,1.92,2.82,3.4,5.12,9.3,13.6]){
    b.speed=v
    b.cadence=v/HUB*REAR/FRONT
    b.pedalling=true
    run(b)
    near(last('Chain').rate*60,b.cadence*FRONT/PITCH)
    assert(last('Chain').gain>0)
    assert.equal(last('Pawl').gain+last('Creep').gain,0)
    b.pedalling=false
    run(b)
    assert.equal(last('Chain').gain,0)
    assert(last('Pawl').gain+last('Creep').gain>0)
    near(last('Creep').rate*16,v/HUB*24/tau)
    near(last('Pawl').rate*64,v/HUB*24/tau)
  }
  assert(last('Tyre').gain>0)
  b.grounded=false
  run(b)
  assert.equal(last('Tyre').gain+last('Grit').gain,0)
  assert(last('Left').gain>0)
  b.grounded=true
  b.braking=true
  run(b)
  assert(last('Brake').gain>0)
  b.speed=0
  run(b)
  assert(moving().slice(-9).every(x=>x.gain===0))
  b.speed=4
  run(b)
  run(null)
  assert(moving().slice(-9).every(x=>x.gain===0))
})

test('Tyre texture follows the rolling contact while the camera orbits and wind grows with speed',()=>{
  const {run,last}=capture(), b=bike()
  b.speed=5
  run(b,'grass')
  const muffled=last('Tyre').cutoff
  run(b,'concrete')
  const grit=last('Grit').gain
  assert(last('Tyre').cutoff>muffled*2)
  run(b,'gravel')
  assert(last('Grit').gain>grit*10)
  b.p.set(30.414,.119,-78)
  run(b,'concrete',at(32.8,1.7,-78),'Old Seed Garden')
  const fines=last('Grit').gain
  assert(last('Tyre').rel.side<-.6)
  run(b,'gravel',at(32.8,1.7,-78))
  near(last('Grit').gain,fines)
  run(b,'gravel',at(28,1.7,-78))
  assert(last('Tyre').rel.side>.6)
  run(b,'deck',at(28,1.7,-78))
  assert(last('Joint').gain>0)
  near(last('Joint').rate*24,5/.19)
  const atFive=last('Left').gain
  b.speed=10
  run(b,'gravel',at(28,1.7,-78))
  assert(last('Left').gain>atFive*3)
  assert(last('Left').rel<0&&last('Right').rel>0)
})

test('The complete listening path keeps one-frame rings and landings even between ambient ticks',()=>{
  for(const fps of [17,30,60,144])for(const queued of [false,true]){
    const {ctx,mix,shots}=capture()
    const field=createField(ctx,mix,()=>.213),b=bike()
    const gesture=bellGesture()
    b.riding=true
    const app={bikes:{active:b}},cam=new PerspectiveCamera()
    const user={p:b.p,phase:0,distance:.036,speed:2}
    cam.position.copy(toXYZ(0,1.66,6))
    const world={describe:()=>({zone:'street',surface:'concrete',title:'Tamarind Quay'}),height:()=>.119}
    const home={kitchen:{drawer:{z:0}},state:{slide:0,front:0,bath:0}}
    const time={elapsed:0,hour:10}
    const scene=listening(field,world,user,cam,{},home,{},time,app)
    const frames=[trip,trip+(queued?rearm-touch/2:1)].map(t=>Math.ceil(t*fps))
    for(let i=0;i<2*fps;i++){
      ctx.currentTime=time.elapsed=i/fps
      user.phase=i*.21
      b.speed=4
      b.p.z=6-4*time.elapsed
      cam.position.z=b.p.z
      if(i===1||i===(queued?2:fps+1))b.bell++
      gesture.update(b,1/fps,time.elapsed)
      b.impact=i===fps+2?2.56:0
      scene.update()
      assert.equal(b.strikes,frames.filter(t=>i>=t).length)
      assert.equal(shots.filter(s=>s.name==='cycleBell').length,b.strikes,'Strike must sound on the same frame')
    }
    const rings=shots.filter(s=>s.name==='cycleBell')
    assert.equal(rings.length,2)
    assert.equal(shots.filter(s=>s.name==='cycleLand').length,1)
    assert.equal(shots.filter(s=>s.name.startsWith('concrete')).length,0)
    for(const [i,ring] of rings.entries()){
      const p={...ring.position}
      ring.move(p)
      near(ring.position.z-p.z,4*(time.elapsed-frames[i]/fps))
    }
    app.bikes.active=null
    for(let i=1;i<36;i++){
      ctx.currentTime=time.elapsed=2+i/fps
      user.phase+=.24
      scene.update()
    }
    assert(shots.some(s=>s.name.startsWith('concrete')))
  }
})

test('Generated bike cues are finite, cached, bounded at their seams and allocated only on use',()=>{
  const {run,ride,samples,clips}=capture(), b=bike()
  run(b)
  assert.deepEqual(samples,{})
  for(let i=0;i<2;i++){
    for(const v of [1.1,4.77,10]){
      b.speed=v
      b.pedalling=false
      run(b)
      b.pedalling=true
      b.cadence=8
      b.braking=true
      run(b,'deck')
    }
    ride.events({bike:b,bikeEvent:{ring:true,impact:2}})
    run(null)
  }
  const fresh=Object.keys(samples).filter(k=>k.startsWith('cycle'))
  assert.equal(fresh.length,9)
  assert(fresh.reduce((n,k)=>n+samples[k].byteLength,0)<1e6)
  for(const key of fresh){
    const x=samples[key]
    assert(x.every(s=>Number.isFinite(s)&&Math.abs(s)<.92))
    assert(x.some(s=>Math.abs(s)>.1))
    if(clips[key].loop){
      const step=x.reduce((s,y,i)=>s+(y-x.at(i-1))**2,0)/x.length
      assert((x[0]-x.at(-1))**2<step*12)
    }else assert(Math.abs(x.at(-1))<.0005)
  }
})

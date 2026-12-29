import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {frame,transmission} from '../../src/audio/acoustics.js'
import {at,site,viaMoon} from '../../src/audio/sites.js'
import {createField} from '../../src/audio/field.js'
import {oralFrequency,replyRate as sr,replyTiming,replySamples,replyPath} from '../../src/audio/mei.js'

const gate=at(57.435,1.603,-89.201)
const shed=at(53.317,1.734,-109.158)
const bench=at(54.071,1.626,-109.38)
function listener(position,forward){
  const v=frame({position,forward,zone:'street'})
  site(v,transmission(v))
  return v
}

test('Mei starts with air, takes a break, then releases the second breath',()=>{
  const pcm=replySamples()
  assert.deepEqual(pcm,replySamples())
  assert.equal(pcm.length,sr*replyTiming.tail)
  assert.equal(pcm.byteLength,81072)
  assert(pcm.every(x=>Number.isFinite(x)&&Math.abs(x)<.97))
  assert(Math.abs(pcm[0])+Math.abs(pcm.at(-1))<1e-8)
  const level=(a,b)=>{
    const s=pcm.subarray(Math.round(sr*a),Math.round(sr*b))
    return 10*Math.log10(s.reduce((sum,x)=>sum+x*x,0)/s.length)
  }
  const breath=level(.05,.084),first=level(.2,.36),second=level(.963,1.15)
  assert(breath> -35 && breath<first-15)
  assert(second<first && second>first-3)
  assert(level(.41,.48)<first-1)
  assert(level(1.28,1.347)<second-1)
  assert(level(.685,.731)< -55)
  assert(level(1.566,1.622)> -40 && level(1.654,1.689)< -50)
})

test('Pursed lip resonance follows oral volume and the second note rests lower',()=>{
  assert(Math.abs(oralFrequency(8)/oralFrequency(16)-Math.SQRT2)<1e-10)
  assert(oralFrequency(8)>1180 && oralFrequency(8)<1230)
  const pcm=replySamples()
  function pitch(t){
    const samples=pcm.subarray(Math.round(sr*t),Math.round(sr*(t+.052)))
    let max=0,freq=0
    for(let f=980;f<1430;f+=2){
      const angle=2*Math.PI*f/sr
      let u=0,v=0
      for(let i=0;i<samples.length;++i) {
        u+=samples[i]*Math.cos(i*angle)
        v+=samples[i]*Math.sin(i*angle)
      }
      if(u*u+v*v>max){max=u*u+v*v;freq=f}
    }
    return freq
  }
  const first=pitch(.242),second=pitch(.981)
  assert(first>1340&&first<1390)
  assert(second>1155&&second<1210)
  assert(first-pitch(.117)>75)
  assert(first-pitch(.528)>65)
  assert(second-pitch(.871)>30)
  assert(second-pitch(1.413)>45)
})

test('Moon Room keeps incoming voices at the correct ear and screens through its wall',()=>{
  const v=listener(shed),rear=listener(shed,{x:0,y:0,z:1})
  const arrival=replyPath(v,gate),opposite=replyPath(rear,gate)
  assert(arrival.side>0 && arrival.front<0)
  assert(Math.abs(arrival.side+opposite.side)<1e-7)
  assert(Math.abs(arrival.front+opposite.front)<1e-7)
  assert(arrival.distance>20&&arrival.distance<21)
  assert.equal(arrival.gain,1)
  const wall=at(32.933,1.734,-109.158)
  assert(replyPath(v,wall).gain<.25)
  assert.equal(replyPath(v,wall).gain,viaMoon(listener(wall),shed).gain)
  assert.equal(replyPath(listener(gate),bench).gain,viaMoon(listener(gate),bench).gain)
  // A listener can walk parallel to an exterior screen in its fade region.
  const along=listener(at(57.35,1.625,-109.38))
  assert(along.moon>0)
  assert.equal(replyPath(along,at(57.35,1.625,-105.22)).gain,1)
})

test('Only the explicit nearby reply generates the buffer, reused for the next answer',()=>{
  const shots=[],clips={}
  let installs=0
  const ctx={currentTime:0,state:'running',createBuffer(channels,length,rate){
    const data=new Float32Array(length)
    return {length,numberOfChannels:channels,duration:length/rate,getChannelData:()=>data}
  }}
  const mix={
    ready:key=>!!clips[key],
    once(v,key,gain,opts){shots.push({key,gain,...opts})},
    install(entries){installs++;Object.assign(clips,entries)},
    set(){},openView(){},poll(){}
  }
  const f=createField(ctx,mix,()=>.53)
  f.play('mei-reply',gate)
  f.update({zone:'street',position:shed,hour:8.34,transit:[]})
  f.play('brass-bell',bench)
  f.play('brass-bell',bench)
  f.play('mei-reply',gate,0)
  f.play('mei-reply',null)
  f.play('mei-reply',[0,NaN,0])
  assert.deepEqual(shots.map(x=>x.key),['brass0','brass1'])
  assert.equal(installs,0)
  const moving={...gate}
  f.play('mei-reply',moving)
  moving.x+=1
  f.play('mei-reply',[bench.x,bench.y,bench.z],.5)
  assert.equal(installs,1)
  assert.equal(clips.mei.duration,replyTiming.tail)
  assert.equal(clips.mei.buffer.numberOfChannels,1)
  assert.equal(clips.mei.loop,false)
  const [a,b]=shots.slice(2)
  assert.deepEqual(a.position,gate)
  assert.deepEqual(b.position,bench)
  assert(a.wet && !a.hall && b.hall)
  assert.equal(a.trace,replyPath)
  assert.equal(a.gain,2*b.gain)
  ctx.state='closed'
  f.play('mei-reply',gate)
  assert.equal(shots.length,4)
})

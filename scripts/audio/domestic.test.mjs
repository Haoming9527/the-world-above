import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { frame,ramp,relative } from '../../src/audio/acoustics.js'
import { cutPanels } from '../../src/home/fabric-strip.js'
import { createDomestic,domesticSamples,domesticClips,flaxPoint,hemMotion,drawerPoint,spoonFundamental } from '../../src/audio/domestic.js'

const listener=frame({position:{x:2.714,y:55.63,z:-2.38}})
const near=(a,b,d=.00002)=>assert(Math.abs(a-b)<d,`${a} expected within ${d} of ${b}`)
function setup() {
  const clips={},events=[],levels=[]
  let time=0
  const ctx={state:'running',createBuffer(n,length,sampleRate){
    const data=new Float32Array(length)
    return {numberOfChannels:n,duration:length/sampleRate,length,getChannelData:()=>data}
  }}
  const mix={
    ready:k=>!!clips[k],
    install:c=>Object.assign(clips,c),
    set(t,key,route,g,p,hz,rate,tau,origin,sample){levels.push({t,key,route,g,p,hz,rate,tau,origin,sample})},
    once(v,key,gain,options){events.push({time,key,gain,options})}
  }
  const fittings=createDomestic(ctx,mix)
  function tick(t,gather=0,drawerZ=.61,indoor=1,view=listener) {
    time=t
    fittings(view,{gather,drawerZ},t,t,indoor)
  }
  return {clips,events,levels,tick}
}

test('Each sound source follows the weighted centre of the rendered moving tabs',async()=>{
  await MeshoptDecoder.ready
  const raw=await readFile(new URL('../../public/linen/flax.bin',import.meta.url))
  const panels=cutPanels(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
  for(const {side,geo,hooks,track,top} of panels){
    const {position:a,positionHalf:b,positionClose:c}=geo.attributes
    assert.equal(hooks.length,side<0?12:11)
    for(let j=0;j<=64;j++) {
      const g=j/64
      let sum=0,moment=0
      for(const i of hooks) {
        const x=a.getX(i),z=c.getX(i),power=(z-x)**2
        const here=x+(z-x)*g+4*g*(1-g)*(b.getX(i)-.5*(x+z))
        moment+=power*here
        sum+=power
      }
      const source=flaxPoint(side,g)
      near(source.x,moment/sum)
      near(source.y,top+54+.0084)
      near(source.z,track)
    }
  }
})

test('Gliders and cloth follow both panel speeds and fade on resting or leaving',()=>{
  const {tick,levels,clips,events}=setup()
  let g=0
  tick(0)
  assert.equal(Object.keys(clips).length,0)
  for(let i=1;i<=231;i++) {
    const t=i/30,goal=t<3.86?1:0
    g=goal+(g-goal)*Math.exp(-3.2/30)
    tick(t,g)
  }
  for(const key of ['weave-1','weave1','guide-1','guide1']){
    const lines=levels.filter(l=>l.key===key)
    assert.equal(lines.filter(l=>l.g===0).length,2)
    assert(lines[0].g>lines[19].g)
    assert(lines[0].rate>lines[25].rate)
    assert(lines.at(-1).g===0)
    for(const row of lines.filter(l=>l.g)) {
      assert(row.origin<row.t&&row.g<.214&&row.route==='speaker')
    }
  }
  assert.equal(events.length,0)
  tick(8,1)
  tick(9,0)
  tick(9.1,1,.64,0)
  assert.equal(events.length,0)
})

test('Both drawer stops excite the utensils once, including at low frame rates',()=>{
  for(const fps of [17,25,30,60,96]){
    const {tick,events,levels}=setup()
    for(let i=0;i<5*fps;i++){
      const t=i/fps
      tick(t,0,.61+.335*(ramp(.21,.68,t)-ramp(2.98,3.45,t)))
    }
    assert.deepEqual(events.map(e=>e.key),['steel','steel'])
    assert.equal(levels.filter(l=>l.key==='drawer'&&l.g===0).length,2)
    for(const [i,event] of events.entries()){
      near(event.time,i?3.45:.68,2.001/fps)
      assert(event.gain>.176&&event.gain<.219)
      const expected=drawerPoint(i?.61:.945)
      near(event.options.position.x,expected.x)
      near(event.options.position.z,2.38)
      near(event.options.position.y,54.771)
    }
    assert(events[1].options.hz<events[0].options.hz)
  }
})

test('Skipping across the drawer or changing direction in motion causes no end-stop sound',()=>{
  const {tick,events}=setup()
  for (let i=0;i<8;i++)tick(i/30,0,.61+.335*ramp(0,.47,i/30))
  for (let i=8;i<14;i++)tick(i/30,0,.61+.335*ramp(0,.47,(15-i)/30))
  tick(2,0,.945)
  tick(3,0,.61)
  assert.equal(events.length,0)
})

test('Domestic excitations are bounded and need under 100 kB of extra PCM',()=>{
  let bytes=0
  for(const [key,data] of Object.entries(domesticSamples())) {
    assert.equal(data.length,domesticClips[key][0])
    assert(data.every(n=>Number.isFinite(n)&&Math.abs(n)<.91))
    bytes+=data.byteLength
  }
  assert.equal(bytes,99328)
  assert(spoonFundamental>500&&spoonFundamental<643)
})

test('Hem speed follows the open-window displacement sampled on the actual mesh',async()=>{
  await MeshoptDecoder.ready
  const raw=await readFile(new URL('../../public/linen/flax.bin',import.meta.url))
  const panels=cutPanels(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
  for(const {side,geo,columns} of panels) {
    const {position:a,positionHalf:b,positionClose:c}=geo.attributes
    let closest=-1
    for(let i=columns-1;i<a.count;i+=columns){
      if(closest<0||Math.abs(a.getY(i)-.62)<Math.abs(a.getY(closest)-.62))closest=i
    }
    for(const g of [0,.22,.5,.74,1])for(const open of [.21,.63,1]) {
      const fold=k=>a[k](closest)+(c[k](closest)-a[k](closest))*g+
        4*g*(1-g)*(b[k](closest)-(a[k](closest)+c[k](closest))*.5)
      const x=fold('getX'),y=fold('getY'),z=fold('getZ')
      function wind(t){
        // Independent positional calculation following the vertex shader.
        const drop=(2.792-y)/2.792,belly=drop*drop*(2.16-1.16*drop)
        const edge=Math.abs(x),gap=1-ramp(1.26,3.76,edge)
        const force=(.151+.849*gap)*(.179+.821*open)
        const a=Math.sin(1.088*t+.932*x-1.893*y),b=Math.sin(1.617*t-1.858*edge+1.406*y)
        const pulse=.64+.22*Math.sin(.421*t+.391*x)+.14*Math.sin(.762*t-1.219*x+.415*y)
        const flutter=Math.sin(2.781*t-4.082*edge+4.036*y+.55*a)
        const gust=(.61*a+.39*b)*pulse,drag=ramp(.008,.717,y)
        const free=belly*force*(.078+.922*drag)
        return {x:x+.027*free*(.78*a-.45*b+.22*flutter*drag)*pulse,
          y:y+free*(.0035+.003*gust)*(.63+.37*pulse),
          z:z+free*(.046*open+.061*gust+.014*flutter*pulse)}
      }
      for(let t=0;t<41;t+=.154){
        const v=hemMotion(side,g,open,t)
        const before=wind(t-.001),here=wind(t),after=wind(t+.001)
        near(v.speed,Math.hypot(after.x-before.x,after.y-before.y,after.z-before.z)/.002,.000001)
        near(v.point.x,here.x,.000002)
        near(v.point.y,54+here.y,.000002)
        near(v.point.z,here.z,.000002)
      }
    }
  }
})

test('An open slider carries intermittent sound from the loose edges until it closes',()=>{
  const {tick,clips,levels}=setup()
  const view=frame({position:{x:0,y:55.56,z:-3.067},slide:1})
  tick(0)
  assert.equal(Object.keys(clips).length,0)
  for(let i=1;i<=30*60;i++)tick(i/30,0,.61,1,view)
  tick(60.03)
  assert(clips.linen)
  for(const side of [-1,1]){
    const rows=levels.filter(l=>l.key==='weave'+side)
    const heard=rows.filter(l=>l.g>.00017)
    assert(heard.length>rows.length*.22&&heard.length<rows.length*.54)
    assert.equal(rows.at(-1).g,0)
    for(const row of heard) {
      const hem=hemMotion(side,0,1,row.t)
      near(row.p.distance,relative(view,hem.point).distance)
      assert(hem.speed>.021&&row.g<.054&&row.rate<1)
    }
  }
})

// Isolated, real Chromium audio verification. No microphone, hardware output,
// network server, or external requests. Run from the project root.
import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import path from 'node:path'
import { itinerary } from './itinerary.mjs'
import { districts } from './district.mjs'

const chrome = process.env.CHROME_PATH || '/usr/bin/google-chrome'
const browser = await chromium.launch({ executablePath: existsSync(chrome) ? chrome : undefined,
  args: ['--mute-audio', '--autoplay-policy=user-gesture-required'] })
const portable = process.argv.includes('--touch')
const page = await browser.newPage(portable ? {
  isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:2
} : {})
const requested = [], errors=[]
const print = process.argv.includes('--verbose')
page.on('pageerror', error => errors.push(error.message))
if (print) page.on('console', msg => console.log('browser', msg.text()))
const outDir = process.env.AUDIO_CHECK_DIR
if (outDir) await mkdir(outDir, {recursive:true})

// Preserve the floating-point samples so that peak and loudness analysis
// can be repeated independently of the browser.
async function wave(label) {
  const prefix=path.join(outDir,'route-'+label)
  const channels=await Promise.all([0,1].map(i=>readFile(prefix+i+'.f32')))
  const size=channels[0].length*2, out=Buffer.alloc(44+size)
  out.write('RIFF'); out.writeUInt32LE(36+size,4); out.write('WAVEfmt ',8)
  out.writeUInt32LE(16,16); out.writeUInt16LE(3,20); out.writeUInt16LE(2,22)
  out.writeUInt32LE(48000,24); out.writeUInt32LE(384000,28); out.writeUInt16LE(8,32)
  out.writeUInt16LE(32,34); out.write('data',36); out.writeUInt32LE(size,40)
  for (let i=0;i<size/2;i+=4) {
    out.writeUInt32LE(channels[0].readUInt32LE(i),44+i*2)
    out.writeUInt32LE(channels[1].readUInt32LE(i),48+i*2)
  }
  await writeFile(prefix.slice(0,-1)+'.wav',out)
}
const base = new URL('https://local.test/')
const ensurePath = (url) => {
  if (url.origin !== base.origin) throw new Error(url.href)
  if (/^\/src\/audio\/[a-z]+\.js$/.test(url.pathname) || ['/src/plummet/measure.js','/src/base/transfer.js','/src/land/estate/yards/strand/pool.js'].includes(url.pathname)) {
    return {src:url.pathname, type:'text/javascript'}
  }
  if (/^\/audio\/[a-z]+\.mp3$/.test(url.pathname)) {
    requested.push(url.pathname)
    return {src:'/public'+url.pathname, type:'audio/mpeg'}
  }
}
await page.route('**/*', async route => {
  const url = new URL(route.request().url())
  if (url.href===base.href) {
    return route.fulfill({contentType:'text/html',
      body:'<button id="start">Enable sound</button><button id="mute">Mute</button>'})
  }
  const input=ensurePath(url)
  if (!input) return route.abort()
  return route.fulfill({contentType:input.type,body:await readFile(path.resolve('.'+input.src))})
})
try {
  await page.goto(base.href)
  const locked=await page.evaluate(async () => {
    const {createAudio}=await import('/src/audio/index.js')
    const a=window.scene=createAudio()
    const state=window.state={hour:7, seconds:0,dt:1/60,zone:'home',
      position:{x:0,y:55.6,z:1.5},slide:0, stride:1.6,distance:0}
    start.onclick=()=>a.unlock()
    mute.onclick=()=>a.setEnabled(!a.status().enabled)
    a.update(state)
    a.play('call')
    return a.status()
  })
  assert.equal(locked.state,'locked')
  assert.equal(requested.length,0)
  if (portable) await page.tap('#start')
  else await page.click('#start')
  await page.waitForFunction(()=>window.scene.status().state === 'running')
  await page.waitForFunction(()=>scene.status().decoded===5,null,{timeout:12000})
  assert.equal(requested.length,5)
  assert(!requested.includes('/audio/line.mp3'))
  await page.evaluate(()=>{
    window.timer=setInterval(()=>{
      state.seconds+=state.dt
      scene.update(state)
    },16)
    state.hour=22
    state.zone='street'
  })
  await page.waitForFunction(()=>window.scene.status().decoded===8,null,{timeout:12000})
  assert.equal(requested.length,8)
  assert((await readFile('public/audio/line.mp3')).length<1000000)
  const loaded=await page.evaluate(()=>window.scene.status())
  assert(!loaded.missing.length)
  if (portable) {
    assert(loaded.portable)
    assert(loaded.resident<50000000)
  }
  assert(loaded.bytes<5150000)
  await page.evaluate(()=>{
    state.zone='home'
    state.hour=7
    scene.play('call',[0,55,0])
    state.distance=.04
    state.surface='wood'
  })
  await page.waitForFunction(()=>window.scene.status().played>=3)
  await page.click('#mute')
  await page.waitForFunction(()=>window.scene.status().state==='suspended')
  const silent=await page.evaluate(()=>{
    const count=scene.status().played
    scene.play('door',[0,55,0])
    scene.update(state)
    return scene.status().played===count
  })
  assert(silent)
  await page.click('#mute')
  await page.waitForFunction(()=>window.scene.status().state==='running')
  assert.equal(requested.length,8)
  assert(!requested.includes('/audio/archive.mp3'))
  await page.evaluate(()=>{ state.distance=0; state.radio=true })
  await page.waitForFunction(()=>scene.status().decoded===9,null,{timeout:12000})
  const withRadio = await page.evaluate(()=>scene.status())
  assert.equal(requested.at(-1),'/audio/archive.mp3')
  assert(withRadio.bytes-loaded.bytes<1250000 && !withRadio.missing.length)
  await page.evaluate(()=>{ state.radio=false; scene.update(state) })
  await page.waitForTimeout(130)
  await page.evaluate(()=>{ state.radio=true; scene.update(state) })
  await page.waitForTimeout(130)
  assert.equal(requested.length,9)
  await page.evaluate(()=>{
    state.zone='street'
    state.radio=false
    state.position={x:-37.725,y:2.026,z:-93.82}
  })
  await page.waitForFunction(()=>scene.status().decoded===10,null,{timeout:12000})
  const withDistrict=await page.evaluate(()=>scene.status())
  assert.equal(requested.length,10)
  assert.equal(requested.at(-1),'/audio/district.mp3')
  assert(withDistrict.bytes-withRadio.bytes<1e6 && !withDistrict.missing.length)
  assert(withDistrict.resident<(portable?71e6:94e6))
  await page.evaluate(()=>{ clearInterval(timer); scene.dispose() })
  console.log('Gesture gate, movement, mute, resume, decoded banks', loaded)
  console.log('With optional bedside radio', withRadio)
  console.log('With additional neighborhood recordings', withDistrict)
  if (outDir) {
    await page.exposeFunction('sendPCM',async (index, encoded) => {
      await writeFile(path.join(outDir, 'route-'+index+'.f32'),Buffer.from(encoded,'base64'))
    })
  }
  const render=await page.evaluate(async ({save,portable,route,neighborhood}) => {
    const {banks, sampleRate}=await import('/src/audio/cues.js')
    const {indexBank}=await import('/src/audio/buffers.js')
    const {createMixer}=await import('/src/audio/mix.js')
    const {createField}=await import('/src/audio/field.js')
    const hz=48000, seconds=45
    const ctx=new OfflineAudioContext(2,hz*seconds,hz)
    const decoder=new OfflineAudioContext(2,1,portable?24000:sampleRate)
    const mix=createMixer(ctx,ctx.destination,portable)
    const bankFrames={}
    const seam=[]
    const solo = {}, full = {}
    await Promise.all(Object.keys(banks).map(async name=>{
      const res=await fetch('/audio/'+name+'.mp3')
      const audio=await decoder.decodeAudioData(await res.arrayBuffer())
      bankFrames[name]=Math.round(audio.length*sampleRate/audio.sampleRate)-banks[name].frames
      const clips=indexBank(name,audio)
      Object.assign(full,clips)
      for (const [cue,c] of Object.entries(clips)) {
        if (cue === 'orchard' || cue.startsWith('sparrow')) solo[cue]=c
        if (!c.loop) continue
        const first=Math.round(c.offset*audio.sampleRate), end=first+Math.round(c.duration*audio.sampleRate)
        const data=c.buffer.getChannelData(0)
        let sum=0
        for(let i=end-2048; i<end; i++) sum+=Math.pow(data[i]-data[i-1],2)
        const jump=Math.abs(data[first]-data[end-1])
        seam.push({cue,jump,ratio:jump/Math.sqrt(sum/2048)})
      }
      mix.install(clips)
    }))
    let seed=178
    const field=createField(ctx,mix,()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return seed/4294967296
    })
    mix.setVolume(1)
    const state={
      hour:6.9,dt:1/25,zone:'home',position:{x:0,y:55.6,z:1.5},distance:0,
      stride:0,surface:'wood',slide:0,transit:[],forward:{x:0,y:0,z:-1}
    }
    const fps=25
    const costs=[]
    const drive=(time) => {
      const t=Math.round(time*fps)/fps
      state.seconds=t
      if(t<5) state.slide=0
      else if(t<6.2) state.slide=(t-5)/1.2
      else state.slide=1
      if(t===5) field.play('slide',[0,55,-3.8])
      if(t>=8 && t<12) {
        state.position.z-=1.59/fps
        state.distance=1.59/fps
        state.stride=1.59
        if(state.position.z<-3.8) {
          state.zone='balcony'
          state.surface='tile'
        }
      } else state.distance=0
      if(t>=15 && t<18) {
        state.position={x:2.1,y:55.6,z:2}
        state.zone='home'
        state.waterOn=true
        if(t===15) field.play('switch',[3.8,55,2])
      } else state.waterOn=false
      if(t===18) field.play('switch',[3.8,55,2])
      if(t>=19 && t<21) {
        state.position.z=6
        state.zone='hall'
        if(t===19) field.play('door',[1,55,5])
        if(t===20.2) field.play('call',[1,55,6])
      }
      if(t>=21 && t<26) {
        state.zone='elevator'
        state.lift=Math.min(1,(t-21)*1.1,(26-t)*1.1)
        if(t===21) field.play('liftDoor',[0,55.6,5])
        if(t===25) field.play('chime',[0,55.6,5])
      }
      if(t>=26) {
        state.zone='street'
        state.position={x:0,y:1.63,z:-24}
        state.lift=0
        state.transit=[{kind:'rail',speed:18,id:1,position:{x:(t-30)*18,y:8,z:-35}}]
      }
      if(t>=33) {
        state.transit=[]
        state.position.z=-130
        state.hour=t>=37 ? 23 : 8
        state.surface='concrete'
        if(t===33) field.play('wings',[0,2,-134])
      }
      if(t>=40) {
        state.position.z=1
        state.zone='home'
        state.position.y=55.6
        state.slide=0
        if(t===40.52 || t===42) field.play('chime',[2,55.6,1])
        state.forward.z=t>=41.96 ? 1 : -1
      }
      const start=performance.now()
      field.update(state)
      costs.push(performance.now()-start)
    }
    drive(0)
    for (let i=1;i<seconds*fps;i++) {
      ctx.suspend(i/fps).then(()=>{ drive(i/fps); ctx.resume() })
    }
    const actual=await ctx.startRendering()
    // Solo only the archive and the local visitor, using the production
    // mixer and field. Test the sound behind each partition and the muted
    // section with no other environmental layers concealing errors.
    const sub=new OfflineAudioContext(2,hz*31,hz)
    const soloMix=createMixer(sub,sub.destination,portable)
    soloMix.install(solo)
    const mic = createField(sub,soloMix,()=>.4)
    const position = (x,z) => ({x,y:55.62,z})
    const speakerFrame = t => {
      let p=position(-.14,2.25), zone='home'
      if (t>=8.5 && t<11.5) p=position(2.1,-3.24)
      if (t>=11.5 && t<15.5) p=position(-2.58,3.64)
      if (t>=15.5 && t<19.5) { p=position(.33,5.53); zone='hall' }
      if (t>=19.5 && t<21.7) zone='elevator'
      if (t>=27) { p=position(0,-5.3); zone='balcony' }
      mic.update({hour:7,position:p,zone,forward:{x:0,y:0,z:t>=4.5&&t<8.5?1:-1},
        radio:t>=.5 && t<24,bath:t<13.5?1:0,front:t>=17.5?1:0,transit:[]})
      if(t===27 || t===27.72 || t===28.52) mic.play('sparrow',[1.3,55.1,-6.4])
    }
    soloMix.setVolume(1)
    speakerFrame(0)
    for(let i=1;i<31*fps;i++) {
      sub.suspend(i/fps).then(()=>{ speakerFrame(i/fps); sub.resume() })
    }
    const archive=await sub.startRendering()
    const ride=new OfflineAudioContext(2,hz*route.frames.length/route.fps,hz)
    const cabMix=createMixer(ride,ride.destination,portable)
    cabMix.install(full)
    const signals=[]
    let active=0, tick=0
    const monitor = {
      ...cabMix,
      once(v,name,volume,options) {
        if (['intercom','dock','urn','china0','china1','cleat','joint','paper'].includes(name)) {
          signals.push([name,tick/route.fps])
        }
        cabMix.once(v,name,volume,options)
      }
    }
    const cab=createField(ride,monitor,()=>.517)
    cabMix.setVolume(1)
    const rideCosts=[]
    const advance=i=>{
      tick=i
      const state=route.frames[i]
      state.river=route.river
      const start=performance.now()
      cab.update(state)
      rideCosts.push(performance.now()-start)
      active=Math.max(active,cabMix.stats().tracks)
    }
    advance(0)
    for (let i=1;i<route.frames.length;i++) {
      ride.suspend(i/route.fps).then(()=>{advance(i); ride.resume()})
    }
    const journey=await ride.startRendering()
    const {frames}=neighborhood
    const street=new OfflineAudioContext(2,hz*frames.length/neighborhood.fps,hz)
    const localMix=createMixer(street,street.destination,portable)
    localMix.install(full)
    const events=[]
    let maxActive=0,localTick=0,totalMs=0,poolSeed=312447
    const local=createField(street,{
      ...localMix,once(v,name,gain,opts) {
        events.push([name,localTick/neighborhood.fps])
        localMix.once(v,name,gain,opts)
      }
    },()=>{
      if (localTick<143*neighborhood.fps) return .429
      poolSeed=(Math.imul(poolSeed,1664525)+1013904223)>>>0
      return poolSeed/4294967296
    })
    localMix.setVolume(1)
    function move(i) {
      localTick=i
      const {state,action}=frames[i]
      state.river=route.river
      const start=performance.now()
      local.update(state)
      if(action) local.play(...action)
      totalMs+=performance.now()-start
      maxActive=Math.max(maxActive,localMix.stats().tracks)
    }
    move(0)
    for(let i=1;i<frames.length;i++) {
      street.suspend(i/neighborhood.fps).then(()=>{move(i);street.resume()})
    }
    const quarters=await street.startRendering()
    // Repeat the same mounted bell from moving ear positions. No other
    // recordings enter this graph, allowing a direct comparison of travel
    // time, pressure and binaural direction over the same measured decay.
    const bell=new OfflineAudioContext(2,hz*35,hz)
    const ringMix=createMixer(bell,bell.destination,portable)
    ringMix.install({brass0:full.brass0,brass1:full.brass1})
    ringMix.setVolume(1)
    const ring=createField(bell,ringMix,()=>.429)
    const {at}=await import('/src/audio/sites.js')
    const mounted=at(53.379,1.876,-110.412)
    const bellMic=i=>{
      const t=i/fps,part=Math.floor(t/5)
      const x=part===1 || part===2 ? 51.916 : 53.317
      const z=part===3?-104.444:part===4?-86.15:-109.158
      const position=at(x,1.734,z)
      const forward={x:0,y:0,z:part===2?1:-1}
      ring.update({position,forward,zone:'street',place:'Moon Room',seconds:t,transit:[]})
      if (i%125===12 && part<6 || i===649) ring.play('brass-bell',mounted,part===5?1.19:1)
    }
    bellMic(0)
    for(let i=1;i<35*fps;i++) {
      bell.suspend(i/fps).then(()=>{bellMic(i);bell.resume()})
    }
    const chimes=await bell.startRendering()
    const db=x=>20*Math.log10(Math.max(1e-9,x))
    const check=(start,stop,audio=actual)=>{
      const levels=[]
      let peak=0
      for(let c=0;c<2;c++) {
        const ch=audio.getChannelData(c)
        let power=0
        for(let i=Math.round(start*hz);i<Math.round(stop*hz);++i) {
          power+=ch[i]*ch[i]
          peak=Math.max(peak,Math.abs(ch[i]))
        }
        levels.push(+db(Math.sqrt(power/(stop-start)/hz)).toFixed(2))
      }
      return {L:levels[0],R:levels[1],peak:+db(peak).toFixed(2)}
    }
    if (save) {
      for (const [label,audio] of [['',actual],['radio-',archive],['ride-',journey],['district-',quarters],['bell-',chimes]]) for (let i=0;i<2;i++) {
        const a=new Uint8Array(audio.getChannelData(i).buffer)
        let binary=''
        for(let pos=0;pos<a.length;pos+=8192) binary+=String.fromCharCode(...a.subarray(pos,pos+8192))
        await window.sendPCM(label+i,btoa(binary))
      }
    }
    const spans={all:[0,45],shut:[1,4],open:[6.8,8],steps:[8,12],balcony:[12,15],
      faucet:[15.3,17.4],hall:[19,21],lift:[22.5,25],trainL:[28,29.5],trainR:[30.5,32],
      river:[34,37],night:[38,40],chimeR:[40.52,41.24],chimeL:[42.02,42.74]}
    const studio={before:[0,.48],left:[.85,4.48],right:[4.94,8.48],far:[9,11.49],
      bathOpen:[11.98,13.46],bathClosed:[13.99,15.48],hallClosed:[16,17.45],
      hallOpen:[17.98,19.46],lift:[20.4,21.68],return:[22.25,24],off:[24.62,26.99],
      sparrow:[27,29],after:[30,31]}
    const publicRoute={full:[0,122],cafe:[.52,15.5],archive:[16.8,21.9],pier:[22,27],
      closing:[32.19,34.11],station:[34.65,35.97],accelerating:[43,48],tunnel:[60,65],
      openRail:[69,75],ferry:[77,82],wake:[85,93],docking:[110,111.8],home:[117,122]}
    const strikes={near:[.48,1.27],right:[5.48,6.27],left:[10.48,11.27],middle:[15.48,16.27],
      far:[20.48,21.27],double:[25.48,26.79],quiet:[30.7,34.91]}
    const districts={all:[0,175],wall:[1,5],arch:[5.75,9.95],pump:[10.76,14.83],clock:[15.6,17.8],
      baseline:[18.57,20.35],flush:[21.8,29.6],after:[31.58,33.96],impact:[36.66,37.1],
      rise:[37.5,39.82],reset:[40.1,41.81],screen:[43.68,48.91],trade:[49.56,56.98],
      cutting:[57.59,62.91],service:[63.58,67.96],closed:[68.48,72.99],oldPear:[73.57,79.87],
      moving:[81.24,83.16],closing:[84.85,86.88],span:[91.57,95.87],pier:[96.7,100.96],
      roof:[101.8,107.99],pine:[108.75,114.98],flying:[116.36,118.12],folded:[118.77,120.19],
      departure:[120.72,121.64],tap:[124.82,128.49],dusk:[130.81,135.98],home:[136.77,142.96],
      wade:[144.04,148.78],idle:[149.86,151.63],jets:[163.94,164.67],run:[166.11,170.01]}
    // A bass-rich note can have a small interaural level difference even
    // when strongly lateralized. Find the delay at maximum correlation too.
    const interaural = (start,end) => {
      const a=archive.getChannelData(0), b=archive.getChannelData(1)
      let lag=0, best=-Infinity
      for(let offset=-48;offset<=48;offset++) {
        let value=0
        for(let i=Math.round(start*hz);i<end*hz;i+=5) value+=a[i+offset]*b[i]
        if (value>best) { best=value; lag=offset }
      }
      return +(1000*lag/hz).toFixed(3)
    }
    return {
      levels:Object.fromEntries(Object.entries(spans).map(([k,v])=>[k,check(...v)])),
      radio:Object.fromEntries(Object.entries(studio).map(([k,v])=>[k,check(...v,archive)])),
      bell:Object.fromEntries(Object.entries(strikes).map(([k,v])=>[k,check(...v,chimes)])),
      bellCount:ringMix.stats().played,
      district:Object.fromEntries(Object.entries(districts).map(([k,v])=>[k,check(...v,quarters)])),
      detail:{events,maxActive,meanUpdateMs:totalMs/frames.length},
      radioStats:soloMix.stats(),
      trip:Object.fromEntries(Object.entries(publicRoute).map(([k,v])=>[k,check(...v,journey)])),
      transport:{active,signals,meanUpdateMs:rideCosts.reduce((a,b)=>a+b)/rideCosts.length},
      lagMs:{left:interaural(...studio.left),right:interaural(...studio.right)},
      ...mix.stats(), worstSeam:seam.sort((a,b)=>b.ratio-a.ratio)[0],
      extraFrames:bankFrames,
      meanUpdateMs:costs.reduce((a,b)=>a+b)/costs.length
    }
  },{save:!!outDir,portable:loaded.portable,route:itinerary(),neighborhood:districts()})
  console.log(render)
  if (outDir) {
    await writeFile(path.join(outDir,'levels.json'),JSON.stringify({locked,loaded,withRadio,withDistrict,render},null,2))
    for (const tag of ['','radio-','ride-','district-','bell-']) await wave(tag)
  }
  const a=render.levels
  assert(a.all.peak<-1 && a.shut.L>-67)
  assert(a.balcony.L>a.shut.L && a.faucet.R>a.faucet.L)
  assert(a.trainL.L>a.trainL.R && a.trainR.L<a.trainR.R)
  assert(a.chimeL.L>a.chimeL.R+2 && a.chimeR.R>a.chimeR.L+2)
  const r=render.radio, loudest = p=>Math.max(p.L,p.R)
  assert(r.before.peak < -120 && r.off.peak < -100 && r.lift.peak < -90)
  if (loaded.portable) {
    assert(r.left.L > r.left.R+7 && r.right.R > r.right.L+7)
    assert.deepEqual(render.lagMs,{left:0,right:0})
  } else {
    assert(r.left.L > r.left.R+2 && r.right.R > r.right.L+2)
    assert(render.lagMs.left<-.25 && render.lagMs.right>.25)
  }
  assert(loudest(r.left)>loudest(r.far)+6)
  assert(loudest(r.bathOpen)>loudest(r.bathClosed)+10)
  assert(loudest(r.hallOpen)>loudest(r.hallClosed)+12)
  assert(r.return.peak>-44 && r.sparrow.R > r.sparrow.L+2 && r.after.peak<-95)
  assert.equal(render.radioStats.played,3)
  assert.equal(render.radioStats.tracks,0)
  const {trip,transport}=render
  assert(trip.full.peak<-1)
  assert(loudest(trip.cafe)>loudest(trip.archive)+5)
  assert(loudest(trip.accelerating)>loudest(trip.station)+3)
  assert(loudest(trip.tunnel)>loudest(trip.openRail)+1.1)
  for (const cue of ['intercom','dock']) assert.equal(transport.signals.filter(([k])=>k===cue).length,1)
  const {district,detail,bell}=render
  assert.equal(render.bellCount,7)
  assert(detail.events.filter(([name])=>name==='water').length>=22)
  assert(loudest(district.jets)>loudest(district.idle)+1.0)
  assert(district.run.peak<-.15)
  assert(bell.right.R>bell.right.L+1.8 && bell.left.L>bell.left.R+1.8)
  assert(loudest(bell.near)>loudest(bell.middle)+3.2)
  assert(loudest(bell.near)>loudest(bell.far)+14)
  assert(bell.double.peak<-1 && bell.quiet.peak< -90)
  assert(district.all.peak<-1)
  assert(loudest(district.flush)>loudest(district.baseline)+2.1)
  assert(loudest(district.trade)>loudest(district.closed)+2.1)
  assert(loudest(district.home)<loudest(district.oldPear)-5)
  for(const cue of ['escapement0','escapement1','dropHit','flowerRoll','flowerLatch','shears',
                     'swift0','bee0','sleeve','fountain']) {
    assert(detail.events.some(([k])=>k===cue),cue)
  }
  assert(render.worstSeam.ratio<6)
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}

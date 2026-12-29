// On the development site, tap the stereo output after the master level.
// This captures page audio only and does not request microphone permission.
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const touch=process.argv.includes('--touch')
const street=process.argv.includes('--street')
const minuteOnly=process.argv.includes('--minute')
const sinkOnly=process.argv.includes('--sink')
const bikes=process.argv.includes('--cycles')
const normal=!minuteOnly&&!sinkOnly&&!bikes
const base=process.env.AUDIO_TEST_URL||'http://127.0.0.1:5178/'
const url=new URL('?freeze&adaptive=0&q='+(touch?0:1),base)
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  args:['--mute-audio','--autoplay-policy=user-gesture-required','--enable-gpu','--ignore-gpu-blocklist',
    '--use-angle=gl','--disable-background-timer-throttling','--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows','--disable-dev-shm-usage']})
const page=await browser.newPage({viewport:touch?{width:412,height:775}:{width:755,height:424},
  deviceScaleFactor:1,isMobile:touch,hasTouch:touch})
const out=process.env.AUDIO_CHECK_DIR
const assets=[],errors=[]
page.on('pageerror',e=>errors.push(String(e)))
page.on('response',r=>{
  if (new URL(r.url()).pathname.match(/^\/audio\/.*mp3$/)) assets.push([r.url(),r.status()])
})
page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,241))})
if (out) await mkdir(out,{recursive:true})

function writeWave(pcm,hz) {
  const header=Buffer.alloc(44)
  header.write('RIFF')
  header.writeUInt32LE(36+pcm.length,4)
  header.write('WAVEfmt ',8)
  header.writeUInt32LE(16,16)
  header.writeUInt16LE(3,20)
  header.writeUInt16LE(2,22)
  header.writeUInt32LE(hz,24)
  header.writeUInt32LE(hz*8,28)
  header.writeUInt16LE(8,32)
  header.writeUInt16LE(32,34)
  header.write('data',36)
  header.writeUInt32LE(pcm.length,40)
  return writeFile(path.join(out,'live.wav'),Buffer.concat([header,pcm]))
}

try {
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(...args) {
      if (!window.output && args[0]===this.context.destination && this.context instanceof AudioContext) window.output=this
      return connect.call(this,...args)
    }
  })
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000})
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:120000})
  const initial=await page.evaluate(async()=>{
    if (!window.app) throw Error(document.querySelector('.problem')?.innerText)
    app.listen.update()
    const {jetPath}=await import('/src/civic/flow.js')
    const {banks,sampleRate}=await import('/src/audio/cues.js')
    const {valve,grille}=banks.quay.markers.fountain
    const fall=(grille-valve)/sampleRate
    const flows=app.civic.sites.filter(p=>p.kind==='fountain').map(p=>jetPath(p).flight)
    const taps={count:flows.length,shortest:Math.min(...flows),longest:Math.max(...flows),
      maxTimingError:Math.max(...flows.map(f=>Math.abs(f-fall)))}
    return {status:app.sound.status(),home:app.listen.area,taps,features:[...app.actions.all.keys()]
      .filter(key=>/east-gate|wash-line|free-fall|flower|weather|first-pear|moon-water|landing-bell|fountain|springwheel|lidoCabana1|plummet-lever/.test(key))}
  })
  console.log('Entered',initial)
  assert(initial.taps.count>0 && initial.taps.maxTimingError<.03)
  assert.equal(initial.status.state,'locked')
  assert.equal(assets.length,0)
  if (touch) await page.touchscreen.tap(207,311)
  else await page.keyboard.press('w')
  await page.waitForFunction(()=>app.sound.status().state==='running' && app.sound.status().decoded>=5)
  assert.equal(assets.length,5)
  const hz=await page.evaluate(async()=>{
    const ctx=output.context
    const {banks,sampleRate}=await import('/src/audio/cues.js')
    const {minuteLengths}=await import('/src/audio/minute.js')
    const {domesticClips}=await import('/src/audio/domestic.js')
    const {replyRate,replyTiming}=await import('/src/audio/mei.js')
    // Validate the started source material independently of an action
    // firing. This includes short transients cut from a longer recording.
    const start=AudioBufferSourceNode.prototype.start
    window.onsets=[]
    AudioBufferSourceNode.prototype.start=function(...args) {
      if (this.buffer) {
        const bank=Object.values(banks).find(b=>Math.abs(b.frames/sampleRate-this.buffer.duration)<.0001)
        const cues=bank?Object.entries(bank.cues):[]
        const offset=(args[1]||0)*sampleRate
        const cue=cues.find(([name,[at,n]])=>offset>=at-2&&offset<at+n)
        const made=!bank&&this.buffer.sampleRate===24000&&
          Object.entries(minuteLengths).find(([,t])=>Math.abs(this.buffer.duration-t)<.00001)
        const bike=this.buffer.sampleRate===16000 &&
          (this.buffer.length===40960?'tread':this.buffer.length===38400?'belt':null)
        const room=!bank&&Object.entries(domesticClips).find(([,spec])=>
          this.buffer.sampleRate===spec[1]&&this.buffer.length===spec[0])
        const reply=this.buffer.sampleRate===replyRate &&
          this.buffer.length===Math.round(replyRate*replyTiming.tail) && 'mei'
        if (!this.loop || cue?.[0]==='pour' || bike || room)
          onsets.push([cue?.[0]||made?.[0]||bike||room?.[0]||reply||'unknown',args[0]])
      }
      return start.call(this,...args)
    }
    const worker=URL.createObjectURL(new Blob([
      'class Capture extends AudioWorkletProcessor {',
      'constructor(){super();this.a=new Float32Array(16384);this.i=0}',
      'process([input]){const [l,r]=input;if(!l||!r)return true;',
      'for(let j=0;j<l.length;j++){this.a[this.i++]=l[j];this.a[this.i++]=r[j]}',
      'if(this.i===this.a.length){this.port.postMessage(this.a,[this.a.buffer]);this.a=new Float32Array(16384);this.i=0}',
      'return true}};registerProcessor("capture",Capture)'
    ],{type:'text/javascript'}))
    await ctx.audioWorklet.addModule(worker)
    URL.revokeObjectURL(worker)
    const tap=window.tap=new AudioWorkletNode(ctx,'capture',{channelCount:2,channelCountMode:'explicit'})
    window.blocks=[]
    tap.port.onmessage=e=>blocks.push(e.data)
    output.connect(tap)
    tap.connect(ctx.destination)
    return ctx.sampleRate
  })
  const actions=[]
  const visit=async (label,pose,seconds,action,hour=8.34) => {
    const mark=await page.evaluate(async ({label,pose,seconds,action,hour})=>{
      const {user,actions,sound,listen,world,time}=app
      actions.back(true)
      time.choose(hour,0)
      if (label==='blossom') time.elapsed=6.773
      if (pose) user.pose(...pose)
      if (pose) app.draw(0)
      const from=blocks.length,first=onsets.length
      let elapsed=0,fired=null,flush=0,cedar=0,peakTracks=0,frames=0
      let prev=output.context.currentTime,wing=0,folded=false,second=false,flow=0,motion=0
      while (elapsed<seconds) {
        await new Promise(r=>setTimeout(r,24))
        const now=output.context.currentTime
        const dt=Math.min(.115,Math.max(0,now-prev))
        prev=now
        elapsed+=dt
        if (!fired && action && elapsed>.73) {
          if (!actions.use(action)) throw Error('Action did not fire '+action)
          fired=elapsed
        }
        if (label==='bell' && fired && !second && elapsed>fired+.919) {
          if (!actions.use(action)) throw Error('Second pull did not fire')
          second=true
        }
        time.advance(dt)
        world.update(dt)
        if (label==='wade') {
          user.tick(dt,{x:0,z:elapsed<4.43?-1:0,run:elapsed>2.68},world)
          motion+=user.distance
        }
        if (label==='wade'||label==='lever'||label.startsWith('cabana')) {
          app.lido.spring.update(dt,true)
          app.lido.cabins?.update(dt)
          flow=Math.max(flow,app.lido.flow)
        }
        actions.frame(dt,app.camera.fov,false)
        if (label==='intake' || label==='drop') {
          app.intake.drop.update(dt,true)
          app.intake.wash.update(dt,true)
          flush=Math.max(flush,app.intake.wash.uFlush.value)
        }
        if (label==='blossom') {
          app.rig.set(time.hour,time.elapsed)
          const {stats}=app.orchard.snyder
          app.orchard.snyder.update(app.camera)
          if (stats.visiting) {
            wing=Math.max(wing,stats.wing)
            folded ||= wing>.9 && stats.wing===0
          }
        }
        if (label==='seat' && fired && !second && elapsed>fired+2.473) {
          if(!actions.back())throw Error('Could not stand')
          second=true
        }
        if (label==='minute') app.plummet.update(app.camera,dt)
        if(label==='drawer'||label==='curtains'||label==='window') {
          if (fired && !second && elapsed>fired+(label==='drawer'?2.694:label==='window'?7.824:3.815)) {
            if(!actions.use(action))throw Error('Could not reverse '+label)
            second=true
          }
          app.home.update(time.elapsed,dt,user)
          motion=Math.max(motion,label==='drawer'?app.home.kitchen.drawer.z:label==='window'?app.home.state.slide:app.home.state.gather)
        }
        if (label==='sink') {
          if (fired && !second && elapsed>fired+3.17) {
            if (!actions.use(action)) throw Error('Tap would not close')
            second=true
          }
          app.home.kitchen.update(time.elapsed,app.home.state.waterOn,app.home.state.drawer)
        }
        if (label==='tap') app.civic.update(app.camera,dt)
        if (label==='roll' || label==='press') app.flowers?.update(app.camera,dt)
        listen.update()
        peakTracks=Math.max(peakTracks,sound.status().tracks)
        cedar=Math.max(cedar,app.orchard.gate.state.slide)
        frames++
      }
      const to=blocks.length
      let max=0,L=0,R=0
      for (const values of blocks.slice(from+1,to)) {
        for(let i=0;i<values.length;i+=2) {
          L+=values[i]**2
          R+=values[i+1]**2
          max=Math.max(max,Math.abs(values[i]),Math.abs(values[i+1]))
        }
      }
      const rms=v=>+(10*Math.log10(v/(to-from-1)/8192)).toFixed(2)
      const snap=()=>sound.status()
      const stamp=n=>+(n*8192/output.context.sampleRate).toFixed(3)
      return {label,flow,motion,cues:onsets.slice(first),title:listen.area.title,from:stamp(from),to:stamp(to),L:rms(L),R:rms(R),
        peak:+(20*Math.log10(max)).toFixed(2),peakTracks,frames,fired,flush,cedar,wing,folded,strokes:app.orchard.shed?.bell.count,status:snap()}
    },{label,pose,seconds,action,hour})
    actions.push(mark)
    console.log(label,mark.title,mark.from,mark.to,mark.L,mark.R,mark.peak,mark.peakTracks,mark.cues.map(([n])=>n).join(','))
    assert(Number.isFinite(mark.L)&&Number.isFinite(mark.R)&&mark.peak<-.1)
    assert.equal(mark.status.missing.length,0)
    return mark
  }
  await visit('studio',null,1.88)
  if (sinkOnly) {
    const seat=await visit('seat',[[2.639,54,-1.03],-Math.PI/2,-.685],5.112,'bench')
    assert.equal(seat.cues.filter(([n])=>n==='paper').length,2)
    assert.equal(seat.cues.filter(([n])=>n.startsWith('wood')).length,1)
    const fabric=await visit('curtains',[[2.35,54,-2.358],0,-.127],7.024,'sheer1')
    assert(fabric.motion>.999)
    for(const cue of ['linen','runner'])assert(fabric.cues.filter(([n])=>n===cue).length>=2)
    assert(!fabric.cues.some(([n])=>n==='paper'))
    const tray=await visit('drawer',[[2.38,54,2.38],-Math.PI/2,-.594],5.015,'drawer')
    assert(tray.motion>.944)
    assert.equal(tray.cues.filter(([n])=>n==='steel').length,2)
    assert(!tray.cues.some(([n])=>n==='door'))
    const breeze=await visit('window',[[.716,54,-2.713],0,-.154],10.721,'glazing1')
    assert(breeze.motion>.99)
    assert.equal(breeze.cues.filter(([n])=>n==='slide').length,2)
    assert(breeze.cues.some(([n])=>n==='linen'))
    assert(!breeze.cues.some(([n])=>n==='runner'))
    const sink=await visit('sink',[[2.63,54,1.79],-Math.PI/2,-.463],5.924,'tap')
    const switches=sink.cues.filter(([n])=>n==='switch')
    const start=sink.cues.filter(([n])=>n==='pour')
    const end=sink.cues.filter(([n])=>n==='tap')
    assert.equal(switches.length,2)
    assert.equal(start.length,1)
    assert.equal(end.length,1)
    for (const lag of [start[0][1]-switches[0][1],end[0][1]-switches[1][1]]) {
      console.log('Valve to basin',lag)
      assert(lag>.190&&lag<.343)
    }
  }
  if (minuteOnly) {
    assert(initial.features.includes('plummet-lever'))
    const pose=await page.evaluate(()=>app.plummet.stops.call)
    await visit('pine',pose,3.314)
    await page.waitForFunction(()=>app.sound.status().decoded>=8)
    const minute=await visit('minute',pose,35.613,'plummet-lever')
    for (const key of ['latch','escapement1','saddle','cast','car'])
      assert.equal(minute.cues.filter(([n])=>n===key).length,1)
    const onset=key=>minute.cues.find(([n])=>n===key)[1]
    const fall=onset('saddle')-onset('latch')
    const hammer=onset('cast')-onset('saddle')
    console.log('Falling Minute at ear',fall,hammer)
    assert(fall>1.60&&fall<1.765&&Math.abs(hammer-.052)<.0045)
    assert(minute.status.generated>=582432)
  }
  if (bikes) {
    const stop=await page.evaluate(()=>{
      const {crowd,world,user,time}=app
      time.choose(8.34,0)
      user.pose([-123,.119,-43],0,-.19)
      app.draw(0)
      const riders=crowd.cycles.filter(q=>q.actor.present && q.actor.local)
      for (const r of riders) {
        if (r.speed<3.1)continue
        const near=r.path.at(r.actual+26)
        const ahead=r.path.at(r.actual+36)
        if (near.z> -49||near.z< -132||near.curvature||ahead.curvature||
          Math.abs(near.yaw-ahead.yaw)>.07) continue
        const s=near.x+2.135*near.tz,z=near.z-2.135*near.tx
        const h=world.height(s,z)
        if (!(h>=-.04&&h<.381))continue
        return {pose:[[s,h,z],Math.atan2(near.tz,-near.tx),-.36],id:r.actor.id,
          path:r.path.name,scale:r.look?.bikeFrame,speed:r.speed}
      }
      throw Error('No active cycle crossings on this schedule')
    })
    console.log('Cycle stop',stop)
    const pass=await visit('cycles',stop.pose,13.185)
    assert(pass.cues.some(([n])=>n==='tread'))
    assert(pass.cues.some(([n])=>n==='belt'))
    assert(pass.status.generated>=317440)
  }
  if (normal) {
    await visit('orchard',[[36.358,.03,-94.66],0,-.15],6.38)
    await page.waitForFunction(()=>app.sound.status().decoded>=8)
    const curb=await visit('promenade',[[-.48,.119,-24.15],.71,-.18],11.066)
    assert(curb.cues.filter(([name])=>name.startsWith('concrete')).length>=4)
    const sit=await page.evaluate(()=>{
      const platform=app.stations.get('rim-tamarind').detail.platforms[0]
      const seat=platform.seats.find(s=>s.users?.length)
      const pos=seat.frame.intrinsic(0,0,1.671)
      return [[pos.x,platform.st.H,pos.z],seat.frame.a,-.11]
    })
    const bench=await visit('station',sit,9.6)
    assert.equal(bench.cues.filter(([name])=>name==='paper').length,1)
    if (initial.features.includes('springwheel')) {
      const wet=await visit('wade',[[141.4,.075,11.67],0,-.364],5.427)
      assert(wet.motion>9 && wet.cues.filter(([n])=>n==='water').length>=10)
      const lever=await visit('lever',[[141.51,.075,4],-1.571,-.843],16.43,'springwheel')
      assert(lever.flow>.97 && lever.cues.filter(([n])=>n==='latch').length===2)
      if (initial.features.includes('lidoCabana1')) {
        const [s,z]=await page.evaluate(()=>{
          const door=app.lido.cabins.doors[0]
          return [143+door.x,4+door.z]
        })
        const inside=[[s+.29,.300,z+1.273],0,-.196]
        const open=await visit('cabana-open',[[s+.416,.292,z-1.405],Math.PI,-.31],2.84,'lidoCabana1')
        await visit('cabana-inside',inside,3.905)
        const close=await visit('cabana-close',inside,5.776,'lidoCabana1')
        for(const row of [open,close]) {
          assert.equal(row.cues.filter(([n])=>n==='slide').length,1)
          assert.equal(row.cues.filter(([n])=>n==='latch').length,1)
        }
      }
    }
    if(!street) {
      if (initial.features.includes('first-pear')) {
        const visitBee=await visit('blossom',[[35.744,.044,-79.52],0,-.27],8.462,'first-pear',9.4)
        assert(visitBee.wing>.95 && visitBee.folded)
      }
      if (initial.features.includes('landing-bell')) {
        const bell=await visit('bell',[[53.317,.114,-109.158],0,-.21],6.33,'landing-bell',10.14)
        assert.equal(bell.strokes,2)
      }
      if (initial.features.includes('moon-water')) {
        await visit('tap',[[55.5,.114,-105.392],-1.57,-.231],5.835,'moon-water')
      }
      const gate=await visit('east',[[59.72,.056,-91.5],-1.571,-.24],5.14,'east-gate')
      assert(gate.cedar>.999)
      await visit('bridge',[[82.667,5.2,-232],0,.09],3.477)
      await visit('pier',[[12.314,-1.5,-138.61],0,0],5.23)
      await visit('roof',[[4.526,64.08,-2.334],0,.23],3.911)
      await visit('flowers',[[-31.184,.119,-93.21],0,0],5.76)
      if (initial.features.includes('flower-roll')) {
        await visit('roll',[[-26.39,.119,-95.37],1.571,-.263],3.329,'flower-roll')
        await visit('press',[[-51.074,.119,-93.81],0,-.31],2.971,'flower-latch')
      }
      if (initial.features.includes('wash-line')) {
        const wash=await visit('intake',[[-121.77,.119,-85.82],0,-.12],11.69,'wash-line')
        assert(wash.flush>.99)
        await visit('drop',[[-108.891,.119,-101.172],Math.PI,-.137],8.13,'free-fall')
      }
    }
    await visit('night',[[35.21,.12,-94.87],0,-.15],3.61,null,22.8)
  }
  await visit('return',[[-.58,54,.23],0,0],2.52)
  for (const row of actions) {
    assert(!row.cues.some(([name])=>name==='unknown'))
    if(row.label==='bell')assert.equal(row.cues.filter(([name])=>name.startsWith('brass')).length,2)
    if(row.label==='roll')assert(row.cues.some(([name])=>name==='flowerRoll'))
    if(row.label==='press')assert(row.cues.some(([name])=>name==='flowerLatch'))
    if(row.label==='drop')assert(row.cues.some(([name])=>name==='dropHit'))
    if(row.label==='tap')assert(row.cues.some(([name])=>name==='fountain'))
    if(row.label==='return')assert(!row.cues.some(([name])=>name.startsWith('concrete')))
  }
  const summary=await page.evaluate(()=>{
    tap.port.onmessage=null
    output.disconnect(tap)
    tap.disconnect()
    return {count:blocks.length,status:app.sound.status(),points:app.actions.all.size}
  })
  if (out) {
    const chunks=[]
    for (let start=0;start<summary.count;start+=12) {
      const encoded=await page.evaluate(start=>{
        let bin=''
        for (const block of blocks.slice(start,start+12)) {
          const bytes=new Uint8Array(block.buffer)
          for(let k=0;k<bytes.length;k+=8192) bin+=String.fromCharCode(...bytes.subarray(k,k+8192))
        }
        return btoa(bin)
      },start)
      chunks.push(Buffer.from(encoded,'base64'))
    }
    await writeWave(Buffer.concat(chunks),hz)
    await writeFile(path.join(out,'live.json'),JSON.stringify({initial,hz,actions,summary,assets,errors},null,2))
  }
  console.log('Completed',summary,hz,assets.length,errors)
  assert(assets.every(([,status])=>status===200))
  assert.equal(new Set(assets.map(([u])=>u)).size,assets.length)
  assert.equal(assets.filter(([u])=>u.endsWith('/audio/district.mp3')).length,normal||minuteOnly||bikes?1:0)
  assert(!assets.some(([u])=>u.endsWith('/audio/archive.mp3')))
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}

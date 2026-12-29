// Real mechanism and Web Audio rendering, independently of the graphics.
// Requires the development server. No microphone, browser output or uploads.
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdir,writeFile } from 'node:fs/promises'
import path from 'node:path'
import { minute } from '../../src/audio/bronze.js'

const origin=new URL('/audio-minute',process.env.AUDIO_TEST_URL||'http://127.0.0.1:5178/').href
const out=process.env.AUDIO_CHECK_DIR
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  args:['--mute-audio']})
try {
  const page=await browser.newPage()
  await page.route(origin,r=>r.fulfill({contentType:'text/html',body:'<title>The Falling Minute</title>'}))
  await page.goto(origin)
  for (const portable of [false,true]) {
    await page.evaluate(async portable=>{
      const {banks,sampleRate}=await import('/src/audio/cues.js')
      const {indexBank}=await import('/src/audio/buffers.js')
      const decoder=new OfflineAudioContext(2,1,portable?24000:sampleRate)
      window.clips=[]
      for(const name of Object.keys(banks)) {
        if(['archive','dusk'].includes(name))continue
        const res=await fetch('/audio/'+name+'.mp3')
        clips.push(indexBank(name,await decoder.decodeAudioData(await res.arrayBuffer())))
      }
    },portable)
    for (const solo of [true,false]) {
      const label=(portable?'touch':'desktop')+(solo?'-isolated':'-field')
      const stats=await page.evaluate(async ({portable,solo})=>{
        const {createField}=await import('/src/audio/field.js')
        const {createMixer}=await import('/src/audio/mix.js')
        const {at}=await import('/src/audio/sites.js')
        const {regulator}=await import('/src/plummet/clock.js')
        const {flight}=await import('/src/plummet/dynamics.js')
        const {BALL}=await import('/src/plummet/measure.js')
        const hz=48000,length=36,fps=40
        const ctx=new OfflineAudioContext(2,hz*length,hz)
        const mix=createMixer(ctx,ctx.destination,portable)
        mix.setVolume(1)
        for(const bank of clips)mix.install(bank)
        let seed=19161,detached,hit,hand
        const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
        const hooks={...mix,
          once(v,key,gain,opt) {
            if(!solo||['switch','latch','escapement1','saddle','cast','car'].includes(key))
              mix.once(v,key,gain,opt)
          },
          set(...a){if(!solo||a[1]==='winch')mix.set(...a)}
        }
        const f=createField(ctx,hooks,random)
        const clock=regulator(()=>{
          detached=ctx.currentTime
          f.play('plummet-release',at(BALL.s,BALL.h,BALL.z))
        },()=>{
          hit=ctx.currentTime
          f.play('plummet-strike',at(flight.hit.s,BALL.landing,BALL.z))
        })
        function step(i) {
          const t=i/fps
          if(i)clock.advance(1/fps)
          if(i===40){
            if(!clock.call())throw Error('Clock unavailable')
            hand=ctx.currentTime
            f.play('switch',at(-131.86,1.46,103.6),.55)
          }
          const u=Math.min(1,Math.max(0,(t-7)/8),Math.max(0,(32-t)/8))
          const s=-131.86-.146*u
          const a=s/2560
          f.update({seconds:t,zone:'street',place:'Pine Prospect',transit:[],
            plummet:clock.time,position:at(s,1.736,102.37+13.54*u),
            up:{x:-Math.sin(a),y:Math.cos(a),z:0},forward:{x:0,y:0,z:1},hour:8.13})
        }
        step(0)
        for(let i=1;i<fps*length;i++)ctx.suspend(i/fps).then(()=>{step(i);ctx.resume()})
        const audio=window.output=await ctx.startRendering()
        function level(begin,end) {
          let max=0,sum=0,n=0
          for(const c of [0,1]) {
            const x=audio.getChannelData(c)
            for(let i=Math.round(begin*hz);i<Math.round(end*hz);i++){
              max=Math.max(max,Math.abs(x[i]));sum+=x[i]*x[i];n++
            }
          }
          const db=x=>Math.round(1000*Math.log10(Math.max(1e-16,x)))/100
          return {rms:db(sum/n),peak:db(max*max)}
        }
        return {label:solo?'solo':'mix',hz,hand,detached,hit,stats:mix.stats(),
          all:level(0,length),release:level(detached,detached+.34),
          catch:level(hit,hit+.54),ring:level(hit+.54,hit+1.21),
          lowering:level(10,12),raising:level(19,22),quiet:level(35.52,36)}
      },{portable,solo})
      console.log(label,stats)
      assert(Math.abs(stats.hit-stats.detached-minute.fall)<.03)
      assert(stats.stats.generated===582432 && stats.all.peak<-.7)
      if (solo) {
        assert(stats.stats.played===6)
        assert(stats.catch.rms>stats.release.rms && stats.catch.peak> -24)
        assert(stats.ring.rms> -48 && stats.raising.rms> -60 && stats.quiet.rms< -85)
      }
      if (out) {
        const chunks=[]
        for(let j=0;j<36;j++) {
          const pcm=await page.evaluate(j=>{
            const n=output.sampleRate,L=output.getChannelData(0),R=output.getChannelData(1)
            const x=new Float32Array(n*2)
            for(let i=0;i<n;i++){x[i*2]=L[j*n+i];x[i*2+1]=R[j*n+i]}
            const bytes=new Uint8Array(x.buffer)
            let s=''
            for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
            return btoa(s)
          },j)
          chunks.push(Buffer.from(pcm,'base64'))
        }
        const size=36*stats.hz*8,h=Buffer.alloc(44)
        h.write('RIFF');h.writeUInt32LE(size+36,4);h.write('WAVEfmt ',8)
        h.writeUInt32LE(16,16);h.writeUInt16LE(3,20);h.writeUInt16LE(2,22)
        h.writeUInt32LE(stats.hz,24);h.writeUInt32LE(stats.hz*8,28)
        h.writeUInt16LE(8,32);h.writeUInt16LE(32,34)
        h.write('data',36);h.writeUInt32LE(size,40)
        await writeFile(path.join(out,'route-minute-'+label+'.wav'),Buffer.concat([h,...chunks]))
      }
    }
  }
} finally {await browser.close()}

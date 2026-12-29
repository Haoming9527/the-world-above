// Exercise the real reply clock and the two Web Audio paths without
// loading the graphics. Pass AUDIO_CHECK_DIR to retain the stereo waves.
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const origin=new URL('/audio-reply',process.env.AUDIO_TEST_URL||'http://127.0.0.1:5178/').href
const out=process.env.AUDIO_CHECK_DIR
if (out) await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  args:['--mute-audio','--disable-gpu','--disable-gpu-compositing','--disable-software-rasterizer']})
try {
  const page=await browser.newPage()
  await page.route(origin,r=>r.fulfill({contentType:'text/html',body:'<title>Old Seed Garden</title>'}))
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
        if(!res.ok)throw Error(name+' missing')
        clips.push(indexBank(name,await decoder.decodeAudioData(await res.arrayBuffer())))
      }
    },portable)
    const results={}
    for (const mode of ['solo','baseline','mix']) {
      const label=(portable?'touch':'desktop')+'-'+mode
      const stat=await page.evaluate(async ({portable,mode})=>{
        const {createField}=await import('/src/audio/field.js')
        const {createMixer}=await import('/src/audio/mix.js')
        const {replyRate,replyTiming}=await import('/src/audio/mei.js')
        const {at}=await import('/src/audio/sites.js')
        const {SOUND_SPEED}=await import('/src/audio/acoustics.js')
        const {toXYZ}=await import('/src/base/space.js')
        const {familySignal}=await import('/src/seedgarden/signal.js')
        const hz=48000,length=14,fps=40
        const ctx=new OfflineAudioContext(2,hz*length,hz)
        const mix=createMixer(ctx,ctx.destination,portable)
        mix.setVolume(1)
        for(const bank of clips)mix.install(bank)
        let seed=19161,cold=0,generated=0
        const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
        const hooks={...mix,
          once(v,key,gain,opt) {
            if(mode==='mix'||(key==='mei')===(mode==='solo'))mix.once(v,key,gain,opt)
          },
          set(...args){if(mode!=='solo')mix.set(...args)},
          install(additions){
            if(additions.mei)generated++
            mix.install(additions)
          }
        }
        const field=createField(ctx,hooks,random)
        const bell={count:0,at:toXYZ(53.379,1.876,-110.412)}
        const signal=familySignal(bell)
        const gate={s:57.466,h:.084,z:-89.058}
        const listener=toXYZ(53.317,1.734,-109.158)
        const source=toXYZ(gate.s-.031,gate.h+1.519,gate.z-.143)
        const distance=source.distanceTo(listener)
        const strikes=[],onsets=[]
        const start=AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start=function(...args){
          const b=this.buffer
          if(b.sampleRate===replyRate&&b.length===Math.round(replyRate*replyTiming.tail))onsets.push(args[0])
          return start.apply(this,args)
        }
        // The first pair use the actual family signal. The later direct
        // calls check the 1 m level with each ear facing the same source.
        let spoken,problem
        function step(i){
          const t=i/fps,near=t>=4.64&&t<9.95
          const position=near?at(gate.s-1.031,gate.h+1.519,gate.z-.143):listener
          const forward={x:0,y:0,z:t>=7.23&&near?1:-1}
          const angle=(near?gate.s-1.031:53.317)/2560
          field.update({seconds:t,zone:'street',place:near?'Old Seed Garden':'Moon Room',hour:8.34,
            position,up:{x:-Math.sin(angle),y:Math.cos(angle),z:0},forward,transit:[]})
          if(i===17||i===54){
            bell.count++
            strikes.push(ctx.currentTime)
            field.play('brass-bell',bell.at,1)
          }
          if(signal.advance(1/fps,true,gate).speaking){
            spoken=ctx.currentTime
            const tic=performance.now()
            field.play('mei-reply',source,1)
            cold=performance.now()-tic
          }
          if(i===206||i===303)field.play('mei-reply',source,1)
          if(i===422)field.play('mei-reply',at(54.071,1.626,-109.38),1)
        }
        // Chromium can miss a resume while a large offline mix is
        // suspended. Retry that resume and bound the fixture's runtime.
        let deadline
        const retry=setInterval(()=>{
          if(ctx.state==='suspended'&&ctx.currentTime>0)ctx.resume()
        },260)
        try {
          step(0)
          for(let i=1;i<fps*length;i++)ctx.suspend(i/fps).then(()=>{
            try{step(i)}catch(e){problem=e}finally{ctx.resume()}
          })
          window.output=await Promise.race([ctx.startRendering(),new Promise((_,reject)=>{
            deadline=setTimeout(()=>reject(Error('Reply render stalled at '+ctx.currentTime+' s')),20000)
          })])
          if(problem)throw problem
        } finally {
          clearInterval(retry)
          clearTimeout(deadline)
          AudioBufferSourceNode.prototype.start=start
        }
        const db=x=>Math.round(1000*Math.log10(Math.max(1e-16,x)))/100
        function level(begin,end,frequency=0) {
          let peak=0
          const channels=[0,1].map(c=>{
            const x=output.getChannelData(c)
            let sum=0,count=0,u=0,v=0,p=0,q=0
            // Cascaded exponential windows after quadrature demodulation.
            // The r.m.s. of a sine at the chosen frequency is unchanged.
            const b=1-Math.exp(-2*Math.PI*95/hz),w=2*Math.PI*frequency/hz
            for(let i=Math.round(begin*hz);i<Math.round(end*hz);i++){
              if(frequency){
                u+=b*(x[i]*Math.cos(w*i)-u)
                v+=b*(x[i]*Math.sin(w*i)-v)
                p+=b*(u-p)
                q+=b*(v-q)
                sum+=2*(p*p+q*q)
              } else sum+=x[i]*x[i]
              peak=Math.max(peak,Math.abs(x[i]))
              count++
            }
            return sum/count
          })
          return {rms:db((channels[0]+channels[1])/2),ears:channels.map(db),peak:db(peak*peak)}
        }
        const receive=spoken+distance/SOUND_SPEED
        return {hz,length,spoken,strikes,distance,receive,onsets,replies:signal.replies,
          generated,cold,stats:mix.stats(),all:level(0,length),pre:level(0,receive),
          first:level(receive+.17,receive+.5),second:level(receive+.95,receive+1.37),
          firstBand:level(receive+.17,receive+.5,1350),secondBand:level(receive+.95,receive+1.37,1170),
          nearRight:level(5.32,5.65),nearLeft:level(7.745,8.075),bench:level(10.72,11.05),tail:level(13.84,14)}
      },{portable,mode})
      console.log(label,stat)
      results[mode]=stat
      if (out) {
        const b64=await page.evaluate(()=>{
          const n=output.length,L=output.getChannelData(0),R=output.getChannelData(1)
          const pcm=new Float32Array(n*2)
          for(let i=0;i<n;i++){pcm[i*2]=L[i];pcm[i*2+1]=R[i]}
          const bytes=new Uint8Array(pcm.buffer)
          let s=''
          for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
          return btoa(s)
        })
        const pcm=Buffer.from(b64,'base64'),h=Buffer.alloc(44)
        h.write('RIFF');h.writeUInt32LE(pcm.length+36,4);h.write('WAVEfmt ',8)
        h.writeUInt32LE(16,16);h.writeUInt16LE(3,20);h.writeUInt16LE(2,22)
        h.writeUInt32LE(stat.hz,24);h.writeUInt32LE(stat.hz*8,28)
        h.writeUInt16LE(8,32);h.writeUInt16LE(32,34)
        h.write('data',36);h.writeUInt32LE(pcm.length,40)
        await writeFile(path.join(out,'mei-'+label+'.wav'),Buffer.concat([h,pcm]))
      }
    }
    const {solo,baseline,mix}=results
    assert.equal(solo.replies,1)
    assert.equal(solo.generated,1)
    assert.equal(solo.onsets.length,4)
    assert.equal(solo.stats.played,4)
    assert.equal(baseline.onsets.length,0)
    assert.equal(mix.stats.played,baseline.stats.played+4)
    assert(Math.abs(solo.onsets[0]-solo.receive)<1/48000)
    assert(solo.pre.peak< -90 && solo.tail.rms< -78)
    assert.equal(solo.stats.generated,81072)
    assert(mix.all.peak< -1 && solo.nearRight.rms< -19 && solo.nearRight.rms> -30)
    assert(solo.bench.rms< -19 && solo.bench.rms> -30)
    assert(solo.first.rms<solo.nearRight.rms-11)
    assert(solo.nearRight.ears[1]>solo.nearRight.ears[0]+2)
    assert(solo.nearLeft.ears[0]>solo.nearLeft.ears[1]+2)
    for(const band of ['firstBand','secondBand']){
      const diff=solo[band].rms-baseline[band].rms
      console.log(band,'signal over background in dB',diff.toFixed(2))
      assert(diff>7)
    }
  }
} finally {await browser.close()}

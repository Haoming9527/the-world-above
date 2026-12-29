// Two opposing passes at an empty curb. Render the real pressure field
// with and without the rest of Tamarind Quay to check masking and panning.
import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'

const origin=new URL('/cycle-ear',process.env.AUDIO_TEST_URL||'http://127.0.0.1:5178/').href
const out=process.env.AUDIO_CHECK_DIR
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  args:['--mute-audio']})
try{
  const page=await browser.newPage()
  await page.route(origin,r=>r.fulfill({contentType:'text/html',body:'<title>Cycle crossing</title>'}))
  page.on('pageerror',e=>console.error(e))
  await page.goto(origin)
  for(const portable of [false,true])for(const solo of [true,false]) {
    const label=(portable?'touch':'desktop')+(solo?'-isolated':'-field')
    const stats=await page.evaluate(async ({portable,solo})=>{
      const {createMixer}=await import('/src/audio/mix.js')
      const {createField}=await import('/src/audio/field.js')
      const {frame,transmission}=await import('/src/audio/acoustics.js')
      const {at}=await import('/src/audio/sites.js')
      const {course}=await import('/src/citylife/course.js')
      const {Rider}=await import('/src/citylife/rider.js')
      const {createCyclists}=await import('/src/audio/cyclists.js')
      const {banks,sampleRate}=await import('/src/audio/cues.js')
      const {indexBank}=await import('/src/audio/buffers.js')
      const hz=48000,length=19,fps=40
      const ctx=new OfflineAudioContext(2,hz*length,hz)
      const mix=createMixer(ctx,ctx.destination,portable)
      mix.setVolume(1)
      if(!solo) {
        const d=new OfflineAudioContext(2,1,portable?24000:sampleRate)
        await Promise.all(['room','calls','garden','horizon','line','quay'].map(async key=>{
          const res=await fetch('/audio/'+key+'.mp3')
          mix.install(indexBank(key,await d.decodeAudioData(await res.arrayBuffer())))
        }))
      }
      const bicycle=(id,type,start,speed,scale)=>{
        const k=type===1?1:-1
        const route=course([[-75*k,0,5],[75*k,0,5],[75*k,-20,5],[-75*k,-20,5]],()=>.119)
        const rider=new Rider(id,route,(70-start*speed)/route.length,type,2,speed)
        rider.look={bikeFrame:scale,phase:id*.17}
        rider.reset(0)
        return rider
      }
      const state={position:at(0,1.733,1.917),seconds:0,hour:9.17,zone:'street',
        place:'Tamarind Quay',transit:[],cyclists:[bicycle(7,1,5.15,4.91,.966),bicycle(9,2,12.91,3.714,1.019)]}
      mix.openView(transmission(frame(state)),0)
      const none={x:1e4,y:1e3,z:1e4}
      let seed=196324
      const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
      const field=createField(ctx,mix,random)
      const update=createCyclists(ctx,mix)
      let peakTracks=0
      const costs=[]
      function step(i){
        const t=state.seconds=i/fps
        for(const rider of state.cyclists){
          rider.decide(none,none,[],state.cyclists)
          rider.step(t,none)
        }
        const start=performance.now()
        if(solo)update(frame(state),state,ctx.currentTime)
        else field.update(state)
        costs.push(performance.now()-start)
        if(solo)mix.poll(frame(state),ctx.currentTime)
        peakTracks=Math.max(peakTracks,mix.stats().tracks)
      }
      step(0)
      let problem
      for(let i=1;i<fps*length;i++)ctx.suspend(i/fps).then(()=>{
        try{if(!problem)step(i)}catch(e){problem=e}
        finally{ctx.resume()}
      })
      const output=window.result=await ctx.startRendering()
      if(problem)throw problem
      const channels=[output.getChannelData(0),output.getChannelData(1)]
      const db=x=>+(10*Math.log10(x+1e-16)).toFixed(2)
      const measure=(start,end)=>{
        let L=0,R=0,peak=0
        for(let i=start*hz;i<end*hz;i++) {
          L+=channels[0][i]**2
          R+=channels[1][i]**2
          peak=Math.max(peak,Math.abs(channels[0][i]),Math.abs(channels[1][i]))
        }
        const len=(end-start)*hz
        return {rms:db((L+R)/(2*len)),side:db((L+1e-18)/(R+1e-18)),peak:db(peak*peak)}
      }
      costs.sort((a,b)=>a-b)
      return {hz,length,peakTracks,status:mix.stats(),p95:costs[Math.floor(.95*costs.length)],max:costs.at(-1),
        all:measure(0,19),early:measure(3.81,4.71),late:measure(5.45,6.43),
        bike:measure(4.51,5.57),cargo:measure(12.25,13.47),after:measure(18.11,18.94)}
    },{portable,solo})
    console.log(label,stats)
    assert(stats.status.generated===317440&&stats.all.peak<-.5)
    if(solo){
      assert(stats.early.side>2.1&&stats.late.side< -2.1)
      assert(stats.bike.rms> -44&&stats.cargo.rms> -44&&stats.after.rms< -80)
      assert(stats.status.tracks===0)
    }
    if(out) {
      const head=Buffer.alloc(44)
      const n=stats.hz*stats.length*8
      head.write('RIFF');head.writeUInt32LE(n+36,4);head.write('WAVEfmt ',8)
      head.writeUInt32LE(16,16);head.writeUInt16LE(3,20);head.writeUInt16LE(2,22)
      head.writeUInt32LE(stats.hz,24);head.writeUInt32LE(stats.hz*8,28)
      head.writeUInt16LE(8,32);head.writeUInt16LE(32,34)
      head.write('data',36);head.writeUInt32LE(n,40)
      const chunks=[head]
      for(let j=0;j<stats.length;j++){
        const encoded=await page.evaluate(j=>{
          const n=result.sampleRate,L=result.getChannelData(0),R=result.getChannelData(1)
          const data=new Float32Array(n*2)
          for(let i=0;i<n;i++){data[i*2]=L[n*j+i];data[i*2+1]=R[n*j+i]}
          let str=''
          const bytes=new Uint8Array(data.buffer)
          for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192))
          return btoa(str)
        },j)
        chunks.push(Buffer.from(encoded,'base64'))
      }
      await writeFile(path.join(out,'route-cycles-'+label+'.wav'),Buffer.concat(chunks))
    }
  }
}finally{await browser.close()}

// Exercise both audio paths against the development server with sixty
// walkers moving in a tight group. This deliberately ignores collisions.
// The final cut tests that leaving the group stops every remote contact.
import {chromium} from 'playwright-core'
import {writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const base=process.env.AUDIO_TEST_URL||'http://127.0.0.1:5178/'
const origin=new URL('/audio-stress',base).href
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  args:['--mute-audio']})
const cycles=process.argv.includes('--cycles')
const results=[]
try {
  const page=await browser.newPage()
  await page.route(origin,r=>r.fulfill({contentType:'text/html',body:'<title>Audio load</title>'}))
  await page.goto(origin)
  for(const portable of [false,true]){
    const stats=await page.evaluate(async ({portable,cycles})=>{
      const {banks,sampleRate}=await import('/src/audio/cues.js')
      const {indexBank}=await import('/src/audio/buffers.js')
      const {createMixer}=await import('/src/audio/mix.js')
      const {createField}=await import('/src/audio/field.js')
      const {at}=await import('/src/audio/sites.js')
      const hz=48000,total=35,fps=60
      const ctx=new OfflineAudioContext(2,hz*total,hz)
      const decoder=new OfflineAudioContext(2,1,portable?24000:sampleRate)
      const m=createMixer(ctx,ctx.destination,portable)
      await Promise.all(Object.keys(banks).filter(k=>k!=='archive').map(async k=>{
        const raw=await fetch('/audio/'+k+'.mp3')
        m.install(indexBank(k,await decoder.decodeAudioData(await raw.arrayBuffer())))
      }))
      const costs=[[],[],[]],count=[0,0,0]
      let phase,maxVoices=0,maxTracks=0
      let seed=1733668
      const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
      const field=createField(ctx,{...m,once(v,n,g,o){
        if(n.startsWith('concrete'))count[phase]++
        return m.once(v,n,g,o)
      }},random)
      m.setVolume(1)
      const live=Array.from({length:60},(_,id)=>({
        look:{speed:1.11+random()*.229,stride:1.194+random()*.17,phase:random(),height:1.61+random()*.259},
        actor:{id,s:0,z:0,h:.119,walk:1,seat:0}
      }))
      const fleet=Array.from({length:60},(_,id)=>({
        look:{bikeFrame:.916+.026*(id%7),phase:id*.214},
        actor:{id:500+id,s:0,h:.119,z:0,yaw:0,travel:0,cycle:{speed:3.71+.28*(id%5),trike:id%3===1}}
      }))
      const state={position:at(0,1.712,-18.131),seconds:0,zone:'street',place:'Tamarind Quay',transit:[],hour:8.35}
      function advance(i){
        const t=i/fps
        phase=t<6?0:t<30?1:2
        for(const {actor:a,look} of live){
          const radius=.872+.1148*a.id
          const theta=look.phase*2*Math.PI+t*look.speed/radius
          a.travel=t*look.speed
          a.s=radius*Math.cos(theta)+(phase===2?21:0)
          a.z=radius*Math.sin(theta)-18.131
          a.yaw=Math.PI/2+theta
        }
        if(cycles) {
          for(const {actor:a,look} of fleet){
            const radius=2.27+.195*(a.id-500)
            const theta=look.phase*2*Math.PI+t*a.cycle.speed/radius
            a.travel=t*a.cycle.speed
            a.s=radius*Math.cos(theta)+(phase===2?41:0)
            a.z=radius*Math.sin(theta)-18.131
            a.yaw=-theta
            a.cycle.curvature=-1/radius
          }
          state.cyclists=phase?fleet:[]
        }
        state.passers=phase?live:[]
        state.seconds=t
        const t0=performance.now()
        field.update(state)
        costs[phase].push(performance.now()-t0)
        const s=m.stats()
        maxVoices=Math.max(maxVoices,s.voices)
        maxTracks=Math.max(maxTracks,s.tracks)
      }
      advance(0)
      for(let i=1;i<fps*total;i++)ctx.suspend(i/fps).then(()=>{advance(i);ctx.resume()})
      const audio=await ctx.startRendering()
      let max=0
      for(const c of [0,1])for(const x of audio.getChannelData(c)) max=Math.max(max,Math.abs(x))
      return {portable,cycles,status:m.stats(),count,maxVoices,maxTracks,peak:20*Math.log10(max),costs:costs.map(c=>{
        c.sort((a,b)=>a-b)
        return {mean:c.reduce((a,b)=>a+b)/c.length,
          p95:c[Math.floor(.95*c.length)],p99:c[Math.floor(.99*c.length)]}
      })}
    },{portable,cycles})
    console.log(stats)
    assert(stats.count[0]===0 && stats.count[2]===0)
    assert(stats.count[1]>68 && stats.count[1]<128)
    assert(stats.maxVoices<9 && stats.peak<-.7)
    if(cycles)assert(stats.status.generated===317440&&stats.maxTracks<19)
    results.push(stats)
  }
  if(process.argv[2]&&process.argv[2]!=='--cycles') await writeFile(process.argv[2],JSON.stringify(results,null,2))
} finally {await browser.close()}

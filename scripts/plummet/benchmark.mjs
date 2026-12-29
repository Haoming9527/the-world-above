// Controlled, paired render timings of this module alone after loading
// the browser scene. These are not wall-clock frame rates for the city.
import {launch} from '../../tests/browser.mjs'
import {resolve} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const root=process.env.WORLD_URL||'http://127.0.0.1:5178/'
const out=resolve(process.env.OUT||'../private/plummet/timing')
const tier=process.argv.includes('--compact')?0:2
await mkdir(out,{recursive:true})
const {page,browser,errors}=await launch({width:1920,height:1080,url:root+'?freeze&q='+tier})
try{
  const data=await page.evaluate(async()=>{
    const {timing}=await import('/scripts/plummet/timing.js')
    const {plummet:k,time,user,draw}=app
    Object.assign(time,{freeze:true,snap:true,hour:7.52,elapsed:321})
    user.pose(...k.stops.switch)
    draw(0)
    return timing(app,['switch','call','saddle','east','story'])
  })
  assert.deepEqual(errors,[])
  assert.ok(data,'The GPU timer extension is unavailable on this host.')
  console.log(data.renderer,'samples',data.samples)
  for(const [key,shot] of Object.entries(data.run)){
    const f=t=>t.toFixed(4)
    console.log(key,'ms above empty',f(shot.increment),'empty',f(shot.empty.median),'full',f(shot.full.median),'update',f(shot.step))
  }
  await writeFile(resolve(out,'tier-'+tier+'.json'),JSON.stringify(data,null,2))
}finally{await browser.close()}

import {launch} from '../../tests/browser.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

// Run against an integrated local build. The checks do not add any objects
// or replace any parts of the scene. Screenshots are the actual canvas.
const touch=!!process.env.COMPACT
const width=touch?456:+process.env.WIDTH||1920
const height=touch?854:Math.round(width*9/16)
const out=resolve(process.argv[2]||'../private/fall/check')
await mkdir(out,{recursive:true})
const root=process.env.LOCAL_URL||'http://127.0.0.1:5178/'
const {browser,page,errors}=await launch({url:null,width,height,touch,wait:false})
try{
  await page.goto(root+'?freeze=1&q='+(touch?0:2),{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:180000})
  await page.addStyleTag({content:'body>:not(canvas#world){display:none!important}canvas#world{opacity:1!important}'})
  const info=await page.evaluate(async()=>{
    if(!window.app)throw Error(document.querySelector('.problem').textContent)
    if(!app.fall?.group?.parent)throw Error('Ground layer not integrated')
    const {investigate}=await import('/scripts/fall/probe.js')
    window.fallCheck=investigate(app)
    return fallCheck.table().info
  })
  console.log(info)
  const results={info,views:{},timings:{}}
  assert.equal(info.error,0)
  assert.ok(info.totals.every(v=>v>0))
  const names=process.env.VIEWS||'walkpine,close,slope,need,twig,leaf,survey,gutter,flower,slot,wing,warm,moon'
  for(const name of names.split(',')){
    const stats=await page.evaluate(name=>fallCheck.shot(name),name)
    results.views[name]=stats
    assert.equal(stats.error,0)
    assert.equal(stats.clipped,0,name)
    await page.screenshot({path:resolve(out,name+'.png')})
    if(errors.length)break
  }
  if(process.env.PERF&&!errors.length){
    for(const pose of process.env.PERF.split(',')){
      const timing=await page.evaluate(async name=>{
        fallCheck.shot(name)
        const {benchmark}=await import('/scripts/fall/benchmark.js')
        return benchmark(app)
      },pose)
      results.timings[pose]=timing
      console.log(pose,timing)
    }
  }
  const data=await page.evaluate(async()=>{
    const {validate}=await import('/scripts/fall/validate.js')
    return validate(app,true)
  })
  results.tests=data
  await writeFile(resolve(out,'measurements.json'),JSON.stringify(results,null,2)+'\n')
  console.log(data)
  const {contact:c,grass:g,movement:m}=data
  assert.equal(data.error,0)
  assert.ok(c.paved>0&&c.turf>0&&c.over+c.unknown+c.blocked+c.overSlot+c.repeat===0)
  assert.ok(g.floors>0&&g.blades>0&&g.inside===0&&g.penetrating===0)
  assert.ok(m.every(level=>level.restored&&!level.dropped))
  assert.deepEqual(errors,[])
}finally{await browser.close()}

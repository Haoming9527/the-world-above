/** Run against an active local Vite server. The captures live outside the site. */
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const folder=resolve(process.argv[2]||'../private/understory/test')
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({
  headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  args:['--enable-gpu','--ignore-gpu-blocklist','--disable-dev-shm-usage']
})
try{
  const compact=!!process.env.COMPACT
  const page=await browser.newPage({
    viewport:compact?{width:480,height:854}:{width:1920,height:1080},
    isMobile:compact,hasTouch:compact
  })
  const errors=[]
  page.on('console',msg=>{
    if(msg.type()==='error')errors.push(msg.text())
    if(msg.type()!=='debug'&&msg.type()!=='verbose')console.log(msg.text().slice(0,3000))
  })
  page.on('pageerror',err=>{console.error(err.message);errors.push(err.message)})
  const address=process.env.LOCAL_URL||'http://127.0.0.1:5178'
  await page.goto(address+'/?freeze=1&q='+(compact?0:2))
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:250000})
  await page.addStyleTag({content:'body>:not(canvas#world){display:none!important}canvas#world{opacity:1!important}'})
  const info=await page.evaluate(async options=>{
    if(!window.app)throw Error(document.querySelector('.problem').textContent)
    const {harness}=await import('/scripts/understory/browser.js')
    window.sample=await harness(window.app,options)
    return window.sample.info()
  },{empty:!!process.env.EMPTY,verge:!!process.env.VERGE,orchard:!!process.env.ORCHARD})
  console.log(JSON.stringify(info,null,2))
  const views=process.env.VIEWS?.split(',')||['east','west','lawn','path','quay','wet','meadow','flight']
  const result={info,views:{}}
  for(const name of views){
    const stats=await page.evaluate(name=>window.sample.capture(name),name)
    result.views[name]=stats
    console.log(name,JSON.stringify(stats))
    await page.screenshot({path:resolve(folder,name+'.png')})
  }
  if(process.env.PERF)result.profile=await page.evaluate(async()=>window.sample.measure())
  if(process.env.TEST)result.tests=await page.evaluate(async()=>window.sample.validate())
  console.log(JSON.stringify(result.profile),JSON.stringify(result.tests))
  await writeFile(resolve(folder,'measurements.json'),JSON.stringify(result,null,2)+'\n')
  await page.evaluate(()=>window.sample.dispose())
  await page.close()
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}

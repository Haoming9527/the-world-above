import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const out=resolve(process.argv[2]||'../private/understory/snyder/test')
const small=!!process.env.COMPACT
const host=process.env.LOCAL_URL||'http://127.0.0.1:5178'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  args:['--enable-gpu','--ignore-gpu-blocklist','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage({viewport:small?{width:480,height:854}:{width:1920,height:1080},hasTouch:small,isMobile:small})
  if(process.env.PEAR_FILES)await page.route(/\/pear\/[^/]+\.(jpg|webp|bin)$/,route=>
    route.fulfill({path:resolve(process.env.PEAR_FILES,new URL(route.request().url()).pathname.split('/').at(-1))}))
  const errors=[]
  page.on('console',m=>{
    if(m.type()==='error')errors.push(m.text())
    if(m.type()==='error'||m.type()==='log')console.log(m.text().slice(0,5600))
  })
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
  await page.goto(host+'/?freeze=1&q='+(small?0:2))
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:240000})
  await page.addStyleTag({content:'body>:not(canvas#world){display:none!important}canvas#world{opacity:1!important}'})
  const info=await page.evaluate(async()=>{
    if(!window.app)throw Error(document.querySelector('.problem').textContent)
    const {sample}=await import('/scripts/pear/snyder/browser.js')
    window.nursery=await sample(window.app)
    return window.nursery.info
  })
  console.log(JSON.stringify(info))
  const names=process.env.VIEWS?.split(',')||['approach','plant','morning','day','blossom','pollen','bee','bank','dusk']
  const results={info,views:{}}
  for(const name of names){
    const stats=await page.evaluate(name=>window.nursery.capture(name),name)
    console.log(name,JSON.stringify(stats))
    results.views[name]=stats
    await page.screenshot({path:resolve(out,name+'.png')})
    if(errors.length)break
  }
  if(process.env.TEST&&!errors.length){
    results.tests=await page.evaluate(profile=>window.nursery.validate(profile),!!process.env.PERF)
    console.log('tests',JSON.stringify(results.tests))
  }
  await writeFile(resolve(out,'measurements.json'),JSON.stringify(results,null,2)+'\n')
  await page.evaluate(()=>window.nursery.dispose())
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}

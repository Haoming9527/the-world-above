/** Run the rendering and streaming tests using the browser that ships WebGL2. */
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../../',import.meta.url))
const folder=process.argv[2]?resolve(process.argv[2]):null
if(folder)await mkdir(folder,{recursive:true})
const browser=await chromium.launch({
  headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  args:['--enable-gpu','--ignore-gpu-blocklist','--disable-dev-shm-usage']
})
const results=[]
try{
  for(const compact of [false,true]){
    if((compact&&process.env.FULL_ONLY)||(!compact&&process.env.COMPACT_ONLY))continue
    const page=await browser.newPage({
      viewport:compact?{width:480,height:854}:{width:1920,height:1080},
      isMobile:compact,hasTouch:compact
    })
    const errors=[]
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.location().url+' '+msg.text());if(process.env.DEBUG_RUN)console.log(msg.text())})
    page.on('pageerror',err=>errors.push(err.message))
    const routes={
      'deps/':'node_modules/','src/':'src/','scripts/':'scripts/forest/',
      'clouds/':'public/clouds/','grove/':'public/grove/','forest/':'public/forest/',
      'river/':'public/river/','geography/':'public/geography/','fieldmats/':'public/fieldmats/',
      'understory/':'public/understory/','surfaces/':'public/surfaces/','sky/':'public/sky/'
    }
    await page.route('**/*',route=>{
      const {hostname,pathname}=new URL(route.request().url())
      if(hostname!=='forest.test')return route.abort()
      const path=pathname.slice(1)
      if(!path)return route.fulfill({contentType:'text/html',body:`<!doctype html>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>
        <script type=importmap>{"imports":{"three":"/deps/three/build/three.module.js",
             "three/addons/":"/deps/three/examples/jsm/"}}</script>`})
      for(const [prefix,dir] of Object.entries(routes)){
        if(path.startsWith(prefix))return route.fulfill({path:resolve(root,dir,path.slice(prefix.length))})
      }
      return route.abort()
    })
    await page.goto('http://forest.test/')
    const result=await page.evaluate(async options=>{
      const {profile}=await import('/scripts/browser.js')
      const run=await profile(options)
      window.renderLocation=run.capture
      window.release=run.dispose
      return run.data
    },{compact,quick:!!process.env.QUICK,logDepth:!!process.env.LOG_DEPTH})
    assert.deepEqual(errors,[])
    if(folder){
      const names=process.env.VIEWS?.split(',')||['bank','near','edge','day','night','ridge','shaft','orchard']
      for(const name of names){
        await page.evaluate(site=>window.renderLocation(site),name)
        await page.screenshot({path:resolve(folder,(compact?'compact-':'full-')+name+'.png')})
      }
    }
    const released=await page.evaluate(()=>window.release())
    await page.close()
    assert.deepEqual(errors,[])
    assert.equal(released,true)
    assert.equal(result.glError,0)
    assert(result.trees>900000&&result.stands>90000)
    assert(result.hitCount>0&&result.doorCount===0)
    assert(result.localPixels>30&&result.windPixels>30&&result.daylightPixels>result.windPixels)
    results.push(result)
    console.log(JSON.stringify(result,null,2))
  }
  if(folder)await writeFile(resolve(folder,'measurements.json'),JSON.stringify(results,null,2)+'\n')
}finally{
  await browser.close()
}

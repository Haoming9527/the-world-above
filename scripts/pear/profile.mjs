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
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());if(process.env.DEBUG_RUN)console.log(msg.text())})
    page.on('pageerror',err=>errors.push(err.message))
    page.on('requestfailed',req=>errors.push('Missing '+req.url()))
    const routes={
      'deps/':'node_modules/','src/':'src/','scripts/':'scripts/pear/',
      'clouds/':'public/clouds/','grove/':'public/grove/','pear/':process.env.PEAR_FILES||'public/pear/',
      'understory/':'public/understory/',
      'river/':'public/river/','geography/':'public/geography/','fieldmats/':'public/fieldmats/'
    }
    await page.route('**/*',route=>{
      const {hostname,pathname}=new URL(route.request().url())
      if(hostname!=='pear.test')return route.abort()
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
    await page.goto('http://pear.test/')
    const result=await page.evaluate(async options=>{
      const {profile}=await import('/scripts/browser.js')
      const run=await profile(options)
      window.renderLocation=run.capture
      window.release=run.dispose
      return run.data
    },{compact,quick:!!process.env.QUICK,logDepth:!!process.env.LOG_DEPTH,compare:!!process.env.COMPARE})
    assert.deepEqual(errors,[])
    if(folder){
      const names=process.env.VIEWS?.split(',')||['dawn','hero','root','graft','wound','flowers','row','canopy','district','night']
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
    assert.equal(result.trees,26)
    const {levels,wind,base,frameError,shadowPixels,penumbra,shadowWind}=result.opticsTest
    assert(frameError<.001)
    assert(shadowPixels>1000&&penumbra>60&&shadowWind>200)
    assert(wind>100&&base<wind*.012)
    for(const {area,luma,byTree} of levels){
      assert(Math.abs(area-1)<.12&&Math.abs(luma-1)<.12)
      assert(byTree.flat().every(v=>Math.abs(v-1)<.17))
    }
    assert(result.localPixels>30&&result.windPixels>30&&result.daylightPixels>result.windPixels)
    results.push(result)
    console.log(JSON.stringify(result,null,2))
  }
  if(folder)await writeFile(resolve(folder,'measurements.json'),JSON.stringify(results,null,2)+'\n')
}finally{
  await browser.close()
}

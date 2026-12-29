/**
 * Isolated browser run using the same WebGL2 renderer, light schedule, cloud
 * resources and block maps as the project. Pass a folder to retain captures.
 */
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
    const page=await browser.newPage({
      viewport:compact?{width:480,height:854}:{width:1920,height:1080},
      isMobile:compact,hasTouch:compact
    })
    const errors=[]
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
    page.on('pageerror',err=>errors.push(err.message))
    const routes={
      'deps/':'node_modules/','src/':'src/','clouds/':'public/clouds/',
      'grove/':'public/grove/','scripts/':'scripts/grove/'
    }
    await page.route('**/*',route=>{
      const {hostname,pathname}=new URL(route.request().url())
      if(hostname!=='grove.test')return route.abort()
      const path=pathname.slice(1)
      if(!path)return route.fulfill({contentType:'text/html',body:`<!doctype html>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>body{margin:0}canvas{display:block}</style><canvas></canvas>
        <script type=importmap>{"imports":{"three":"/deps/three/build/three.module.js",
             "three/addons/":"/deps/three/examples/jsm/"}}</script>`})
      for(const [prefix,dir] of Object.entries(routes)){
        if(path.startsWith(prefix))return route.fulfill({path:resolve(root,dir,path.slice(prefix.length))})
      }
      return route.abort()
    })
    await page.goto('http://grove.test/')
    const result=await page.evaluate(async compact=>{
      const {profile}=await import('/scripts/browser.js')
      const run=await profile(compact)
      window.drawSite=run.capture
      return run.data
    },compact)
    if(folder){
      for(const name of ['bank','rooftop','canal','wind','night','vertical']){
        await page.evaluate(site=>window.drawSite(site),name)
        await page.screenshot({path:resolve(folder,(compact?'compact-':'full-')+name+'.png')})
      }
    }
    await page.close()
    assert.deepEqual(errors,[])
    assert.equal(result.glError,0)
    assert.equal(result.total,10000)
    assert(result.mapSizesOk)
    assert(result.windPixels>20&&result.hourPixels>result.windPixels)
    assert(result.sunlit>0&&result.shaded>0)
    const {coverageByLevel,linearLumaByLevel,removedShadow,penumbra}=result.optics
    assert(coverageByLevel.every(v=>v>.8&&v<1.2),'Canopy coverage changed abruptly')
    assert(linearLumaByLevel.every(v=>v>.75&&v<1.25),'Canopy response changed abruptly')
    for(const [stock,{area,luma,across,response}] of Object.entries(result.optics.trained)){
      assert.equal(area.length,3)
      assert(area.every(v=>v>.8&&v<1.2),stock+' foliage coverage across the avenue')
      assert(luma.every(v=>v>.75&&v<1.25),stock+' leaf and bark radiance across the avenue')
      assert(across.every(v=>v>.75&&v<1.25),stock+' subpixel coverage')
      assert(response.every(v=>v>.75&&v<1.25),stock+' subpixel lighting')
    }
    assert(removedShadow>100&&penumbra>30,'Missing or unfiltered plant shadow')
    assert(result.optics.upperShadow>100&&result.optics.upperPenumbra>30,
      'Missing or unfiltered remote street-tree shadow')
    results.push(result)
    console.log(JSON.stringify(result,null,2))
  }
  if(folder)await writeFile(resolve(folder,'measurements.json'),JSON.stringify(results,null,2)+'\n')
}finally{
  await browser.close()
}

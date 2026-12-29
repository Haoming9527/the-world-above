import {launch} from '../../tests/browser.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const root=process.env.LOCAL_URL||'http://127.0.0.1:5178/'
const out=resolve(process.argv[2]||'../private/riparian/test')
await mkdir(out,{recursive:true})
const touch=!!process.env.COMPACT
const width=touch?480:+process.env.WIDTH||1920
const {browser,page,errors,requests}=await launch({url:null,width,height:touch?854:Math.round(width*9/16),touch,wait:false})
try{
  await page.goto(root+'?freeze=1&q='+(touch?0:2),{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:180000})
  await page.addStyleTag({content:'body>:not(canvas#world){display:none!important}canvas#world{opacity:1!important}'})
  const info=await page.evaluate(async raster=>{
    if(!window.app)throw Error(document.querySelector('.problem').textContent)
    const {sample}=await import('/scripts/riparian/browser.js')
    window.shores=await sample(window.app,raster)
    return window.shores.info
  },!!process.env.RASTER)
  assert.ok(info.banks?.stones>0&&info.banks?.reeds>0,'Bank habitat not integrated')
  const ext=info.compact?'.small.webp':'.webp'
  const assets=requests.map(url=>new URL(url).pathname).filter(path=>/^\/riparian\//.test(path))
  assert.deepEqual([...new Set(assets)].sort(),['/riparian/mineral'+ext,'/riparian/stone'+ext,'/riparian/toe.bin'])
  assert.equal(info.textureWidth,info.compact?1024:2048)
  const stats={info,views:{},assets}
  console.log(JSON.stringify(info))
  if(info.raster){
    const {elevations:r,glError}=info.raster
    assert.ok(r.shared&&r.mismatch===0&&r.avg<.0001&&r.max<.05&&r.p999<.004&&r.riverMax<.01&&r.coarseMax===0)
    assert.equal(glError,0)
  }
  for(const name of (process.env.VIEWS||'west,settlement,bend,downstream,water,high,east,bridge,reed,island').split(',')){
    if(!name)continue
    const shot=await page.evaluate(name=>window.shores.capture(name),name)
    console.log(name,JSON.stringify(shot));stats.views[name]=shot
    assert.equal(shot.error,0)
    await page.screenshot({path:resolve(out,name+'.png')})
    if(errors.length)break
  }
  if(process.env.TEST&&!errors.length){
    stats.tests=await page.evaluate(perf=>window.shores.check(perf),!!process.env.PERF)
    console.log('tests',JSON.stringify(stats.tests))
  }
  await writeFile(resolve(out,'measurements.json'),JSON.stringify(stats,null,2)+'\n')
  assert.deepEqual(errors,[])
}finally{await browser.close()}

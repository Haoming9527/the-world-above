/** Compare daylight and twilight on the compact spray against the explicit
 * pear. A separate camera selects geometry without changing the light path. */
import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import {decodeGrove} from '../../src/grove/decode.js'
import {writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../../',import.meta.url))
// The irradiance adjustment belongs to grouped blooms only.
const meshes=await decodeGrove(readFileSync(resolve(root,'public/pear/amberfall.bin')))
for(const [id,g] of meshes){
  const {uv,twig}=g.attributes
  let sprays=0,tissue=0
  for(let i=0;i<uv.count;i++){
    if((twig.array[4*i+2]&7)<4)continue
    tissue++
    const y=uv.getY(i)
    if(y>588/1280&&y<1000/1280)sprays++
  }
  if(id.endsWith('-0'))assert.equal(sprays,0)
  if(id.endsWith('-2'))assert.equal(sprays,tissue)
}

const browser=await chromium.launch({
  headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  args:['--enable-gpu','--ignore-gpu-blocklist','--disable-dev-shm-usage']
})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/*',route=>{
    const {hostname,pathname}=new URL(route.request().url())
    if(hostname!=='branch.test')return route.abort()
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:`<!doctype html>
      <link rel=icon href="data:,"><canvas></canvas>
      <script type=importmap>{"imports":{"three":"/deps/three/build/three.module.js",
        "three/addons/":"/deps/three/examples/jsm/"}}</script>`})
    for(const [prefix,folder] of [['/deps/','node_modules'],['/src/','src'],['/pear/','public/pear']]){
      if(pathname.startsWith(prefix))return route.fulfill({path:resolve(root,folder,pathname.slice(prefix.length))})
    }
    return route.abort()
  })
  await page.goto('http://branch.test/')
  const rows=await page.evaluate(async()=>{
    const T=await import('three')
    const {lightRig}=await import('/src/base/day.js')
    const {createPears,PEARS}=await import('/src/pear/index.js')
    const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),alpha:true})
    const rig=lightRig(),scene=new T.Scene()
    renderer.setClearColor(0,0)
    const measurements=[]
    const camera=new T.PerspectiveCamera(3.12,1,.05,2000)
    const picker=new T.PerspectiveCamera(58,1,.05,2000)
    const aim=new T.Vector3(),direction=new T.Vector3()
    // One branch can subtend less than one pixel. Integrate it at four
    // different subpixel positions for the smallest targets.
    function measure(target,buffer){
      const size=target.width
      const samples=size<64?[[-.25,-.25],[.25,-.25],[.25,.25],[-.25,.25]]:[[0,0]]
      let area=0,flux=0
      for(const [x,y] of samples){
        camera.setViewOffset(size,size,x,y,size,size)
        renderer.setRenderTarget(target)
        renderer.render(scene,camera)
        renderer.readRenderTargetPixels(target,0,0,size,size,buffer)
        for(let i=0;i<buffer.length;i+=4){
          if(buffer[i+3]<.5)continue
          area++
          flux+=.2126*buffer[i]+.7152*buffer[i+1]+.0722*buffer[i+2]
        }
      }
      if(area<1||!Number.isFinite(flux)||flux<=0)throw Error('Empty crown')
      return {coverage:area/(samples.length*size*size),luma:flux/area}
    }
    const levels=[[0,512],[1,192],[1,84],[2,192],[2,84],[2,48],[2,32],[2,20]]
    for(const compact of [false,true]){
      const pears=await createPears({compact},rig)
      scene.add(pears.group)
      // Three young orchard trees. The old tree has individual grafts and
      // is exercised separately in the inspection and transition checks.
      for(const variant of [1,2,3]){
        const {height}=PEARS[variant]
        pears.reset()
        pears.add(new T.Vector3(),0,height,variant)
        pears.commit()
        aim.set(0,.5*height,0)
        for(const [az,alt] of [[.13,.47],[.28,.03],[1.04,.33]]){
          direction.set(Math.sin(az)*Math.cos(alt),Math.sin(alt),Math.cos(az)*Math.cos(alt))
          camera.position.copy(aim).addScaledVector(direction,121)
          camera.lookAt(aim)
          for(const [level,size] of levels){
            const target=new T.WebGLRenderTarget(size,size,{type:T.FloatType})
            const buffer=new Float32Array(4*size*size)
            picker.position.copy(aim).addScaledVector(direction,[2.,18.,72.][level]*(compact?.56:1))
            picker.lookAt(aim)
            if(pears.update(picker).lod[level]!==1)throw Error('Wrong tree detail')
            for(const hour of [6.3,7.22,8.26,9.1,10.2,11.2,15.85,17.6]){
              rig.set(hour,1.29)
              measurements.push({compact,variant,size,level,az,alt,hour,...measure(target,buffer)})
            }
            renderer.setRenderTarget(null)
            target.dispose()
          }
        }
      }
      pears.dispose()
    }
    if(renderer.getContext().getError())throw Error('WebGL error')
    renderer.dispose()
    return measurements
  })
  assert.deepEqual(errors,[])
  if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(rows,null,2)+'\n')
  for(const compact of [false,true]){
    for(const hour of [...new Set(rows.map(r=>r.hour))]){
      const group=rows.filter(r=>r.compact===compact&&r.hour===hour)
      const sum=(level,size,key)=>group.filter(r=>r.level===level&&r.size===size).reduce((a,x)=>a+x[key],0)
      const ratios={}
      for(const [l,s] of [[1,192],[1,84],[2,192],[2,84],[2,48],[2,32],[2,20]]){
        const value=sum(l,s,'luma')/sum(0,512,'luma')
        const area=sum(l,s,'coverage')/sum(0,512,'coverage')
        assert(Math.abs(value-1)<.16,'Off-axis pear response diverged from the full tree')
        assert(Math.abs(area-1)<.19,'Projected pear coverage changed abruptly')
        ratios[l+'-'+s]=+value.toFixed(4)
      }
      console.log(compact?'compact':'full',hour,JSON.stringify(ratios))
    }
  }
}finally{await browser.close()}

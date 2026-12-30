/**
 * Browser checks for the shipped material. Invoke with CHROME_PATH pointing
 * to a Chromium build with WebGL2. All page requests resolve to local files.
 */
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {join,resolve,sep} from 'node:path'
import {access,constants} from 'node:fs/promises'

const root=fileURLToPath(new URL('../../',import.meta.url))
const compact=process.argv.includes('--compact')
const candidates=[process.env.CHROME_PATH,'/usr/bin/google-chrome','/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
let executablePath
for(const bin of candidates) {
  if(!bin)continue
  try{await access(bin,constants.X_OK);executablePath=bin;break}catch{}
}
if(!executablePath)throw Error('Set CHROME_PATH to the Chromium executable')
const browser=await chromium.launch({headless:true,executablePath,args:['--enable-gpu','--ignore-gpu-blocklist']})
try {
  const page=await browser.newPage()
  const paths={
    '/three/':join(root,'node_modules/three'),
    '/src/botany/':join(root,'src/botany'),
    '/src/base/':join(root,'src/base'),
    '/botany/':join(root,'public/botany')
  }
  const errors=[]
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url())
    if(u.hostname!=='leaves.test')return route.abort()
    if(u.pathname==='/')return route.fulfill({contentType:'text/html',
      body:'<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>'})
    for(const [prefix,dir] of Object.entries(paths)) {
      if(!u.pathname.startsWith(prefix))continue
      const path=resolve(dir,u.pathname.slice(prefix.length))
      if(path.startsWith(dir+sep))return route.fulfill({path})
    }
    return route.fulfill({status:404})
  })
  await page.goto('http://leaves.test/')
  const result=await page.evaluate(async compact=>{
    const T=await import('three')
    const {createBotany}=await import('/src/botany/index.js')
    const botany=await createBotany({compact})
    const renderer=new T.WebGLRenderer({antialias:false})
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    const gl=renderer.getContext()
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    const gpu=gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
    const scene=new T.Scene()
    const camera=new T.OrthographicCamera(-.25,.25,.25,-.25,.1,5)
    camera.position.z=1
    const sun=new T.DirectionalLight(0xffffff,4)
    sun.castShadow=true
    sun.shadow.mapSize.set(512,512)
    sun.shadow.normalBias=.002
    sun.shadow.bias=-.0001
    Object.assign(sun.shadow.camera,{left:-.8,right:.8,top:.8,bottom:-.8,near:.1,far:4})
    sun.shadow.camera.updateProjectionMatrix()
    scene.add(sun,sun.target)
    const size=256, target=new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType})
    renderer.setRenderTarget(target)
    const sample=new T.PlaneGeometry(.48,.48)
    const uv=sample.getAttribute('uv'), n=uv.count
    const garden=new T.BufferAttribute(new Float32Array(n*4),4)
    sample.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3).fill(1),3))
    sample.setAttribute('garden',garden)
    // A patch near the centre of a tomato leaflet on the actual garden map.
    for(let i=0;i<n;i++){
      uv.setXY(i,(1849+uv.getX(i)*14)/2048,(185+uv.getY(i)*14)/1536)
    }
    const reference=botany.plant('tomato')
    const patch=new T.Mesh(sample,reference.material)
    patch.customDepthMaterial=reference.customDepthMaterial
    patch.receiveShadow=true
    const stop=new T.Mesh(new T.PlaneGeometry(1.2,1.2),new T.MeshBasicMaterial({side:T.DoubleSide,color:0}))
    stop.position.z=-.23
    stop.castShadow=true
    scene.add(patch,stop)
    const buffer=new Uint16Array(32*32*4)
    function sampleRGB() {
      renderer.render(scene,camera)
      renderer.readRenderTargetPixels(target,112,112,32,32,buffer)
      const c=[0,0,0]
      for(let i=0;i<buffer.length;i+=4)for(let j=0;j<3;j++) c[j]+=T.DataUtils.fromHalfFloat(buffer[i+j])/1024
      return c
    }
    function light({direction=-1,block=false,tissue=.9,cast=false,power=4}={}){
      sun.position.set(.09,.16,direction).normalize().multiplyScalar(2)
      sun.intensity=power
      stop.visible=block
      patch.castShadow=cast
      for(let i=0;i<n;i++)garden.setXYZW(i,0,0,tissue,1)
      garden.needsUpdate=true
      botany.update(0,sun.position)
      return sampleRGB()
    }
    const tests={
      sunlit:light({direction:1}),reverse:light(),opaque:light({tissue:0}),
      blocked:light({block:true}),self:light({cast:true}),dark:light({power:0})
    }
    // Recheck identical texels at a specular peak, varying only roughness.
    // A diffuse-only material would not change in this experiment.
    for(const [name,r] of [['polish',.5],['matte',1.8]]) {
      patch.material.normalScale.set(0,0)
      patch.material.roughness=r
      tests[name]=light({direction:1})
    }
    patch.material.roughness=1
    patch.material.normalScale.set(.86,-.86)
    // A dark blade and a variegated vein on the same two-sided vine.
    // Use linear swatches so the expected optical path is independent
    // of the atlas resolution and texture compression.
    const arrow=botany.plant('heart')
    patch.material=arrow.material
    patch.customDepthMaterial=arrow.customDepthMaterial
    const pigmentMap=arrow.material.map
    const pigment=new T.DataTexture(new Uint8Array([25,48,20,255]),1,1)
    pigment.needsUpdate=true
    arrow.material.map=pigment
    arrow.material.normalScale.set(0,0)
    tests.vine=light({tissue:.78})
    pigment.image.data.set([105,120,45,255])
    pigment.needsUpdate=true
    tests.vinePale=light({tissue:.78})
    tests.vineBlocked=light({tissue:.78,block:true})
    tests.vineDark=light({tissue:.78,power:0})
    tests.vineOpaque=light({tissue:0})
    arrow.material.map=pigmentMap
    arrow.material.normalScale.set(.86,-.86)
    pigment.dispose()
    // Probe a small patch of Pachira with the same pigment, relief and
    // lighting while varying optical path length and measured rib distance.
    const tree=botany.plant('pachira')
    patch.material=tree.material
    patch.customDepthMaterial=tree.customDepthMaterial
    sample.setAttribute('gauze',new T.BufferAttribute(new Float32Array(4*n),4))
    const pinna=new T.BufferAttribute(new Float32Array(4*n),4)
    sample.setAttribute('pinna',pinna)
    for(let i=0;i<n;i++){
      const u=sample.getAttribute('position').getX(i)
      const v=sample.getAttribute('position').getY(i)
      uv.setXY(i,(662+u*20)/2816,(139-v*20)/2048)
      pinna.setXYZW(i,.66,.34,.579,.56)
    }
    uv.needsUpdate=true
    tests.young=light({tissue:.94})
    tests.mature=light({tissue:.65})
    tests.shaded=light({block:true})
    tests.night=light({power:0})
    tests.facing=light({direction:1})
    for(let i=0;i<n;i++) pinna.setXYZW(i,.5,.34,128/255,.56)
    pinna.needsUpdate=true
    tests.rib=light({tissue:.94})
    // A uniform lamina lets us compare the live 16-bit pass with a
    // separate scalar solution of Snell's law and exponential attenuation.
    // Sample just above the petiolule before the first secondary vein.
    const scan=patch.material.map
    const gauge=new T.DataTexture(new Uint8Array([12,34,5,255]),1,1)
    gauge.needsUpdate=true
    patch.material.map=gauge
    patch.material.normalScale.set(0,0)
    const series=[]
    for (const tilt of [0,.93,-.91]) for(const tissue of [.62,.795,.97]){
      patch.rotation.x=tilt
      for(const edge of [false,true]){
        for(let i=0;i<n;i++)pinna.setXYZW(i,edge?1:.65,.055,.547,.56)
        pinna.needsUpdate=true
        const measured=light({tissue})
        series.push({tilt,tissue,edge,measured})
      }
    }
    // Verify the small network in material space. The camera spans
    // 0.5 m. Change the sheet scale per pixel without replacing the
    // shader or its derivatives. Probe the covered central 32 by 32.
    const networks=[]
    patch.rotation.x=0
    const build=patch.material.onBeforeCompile
    const tag=patch.material.customProgramCacheKey()
    patch.material.customProgramCacheKey=()=>tag+'-veinlets'
    patch.material.onBeforeCompile=function(s,r){
      build.call(this,s,r)
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=vec3(abs(film),lobes,conduit);
        #include <opaque_fragment>`)
    }
    patch.material.needsUpdate=true
    for(const mm of [.12,.27,.52,1.1,1.7,3.8]){
      for(let i=0;i<n;i++){
        const scale=mm*size/.5
        const x=sample.getAttribute('position').getX(i)*scale+17
        const y=sample.getAttribute('position').getY(i)*scale+112
        pinna.setXYZW(i,.77,y/226,x/200+128/255,.452)
      }
      pinna.needsUpdate=true
      const [path,net,cores]=light({tissue:.91})
      networks.push({mm,path,net,cores})
    }
    // Slide the midrib exactly one pixel under two scans of the same
    // untextured tissue. The projected image should shift with it. A
    // finite difference across a discontinuous phase at the rib would
    // lose the nearest secondary on alternate pixel pairs.
    let driftPeak=0,energyPeak=0
    patch.material.customProgramCacheKey=()=>tag+'-balance'
    patch.material.onBeforeCompile=function(s,r){
      build.call(this,s,r)
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 transmitted=leafAbsorption*material.diffuseContribution*leafData.x*.68;
        vec3 total=transmitted+material.diffuseContribution;
        outgoingLight=vec3(transmitted.g,max(max(total.r,total.g),total.b),0.);
        #include <opaque_fragment>`)
    }
    patch.material.needsUpdate=true
    for(const tissue of [.65,.925])for(const mm of [.12,.26,.61,1.1,1.55,1.79,2.19]){
      const translated=shift=>{
        for(let i=0;i<n;i++){
          const scale=mm*size/.5
          const x=sample.getAttribute('position').getX(i)*scale+17+mm*shift
          const y=sample.getAttribute('position').getY(i)*scale+112
          pinna.setXYZW(i,.5+x/76,y/226,x/200+128/255,.452)
        }
        pinna.needsUpdate=true
        light({tissue})
        return Float32Array.from(buffer,T.DataUtils.fromHalfFloat)
      }
      const a=translated(0),b=translated(1)
      for(let y=0;y<32;y++)for(let x=0;x<31;x++){
        if(Math.abs(17+(x-15)*mm)>32)continue
        const k=(y*32+x)*4
        driftPeak=Math.max(driftPeak,Math.abs(a[k+4]-b[k]))
        energyPeak=Math.max(energyPeak,a[k+5],b[k+1])
      }
    }
    gauge.dispose()
    patch.rotation.x=0
    patch.material.map=scan
    patch.material.normalScale.set(.86,-.86)
    scene.remove(patch,stop)
    scene.add(reference)
    const pixels=new Uint16Array(size*size*4)
    camera.position.set(0,.65,1)
    sun.position.set(.5,1.4,1)
    function profile(time) {
      botany.update(time,sun.position.clone().sub(sun.target.position))
      renderer.render(scene,camera)
      renderer.readRenderTargetPixels(target,0,0,size,size,pixels)
      return pixels.slice()
    }
    const a=profile(0), b=profile(.78), c=profile(0)
    let changed=0,drift=0
    for(let i=0;i<a.length;i+=4) {
      let moved=false, shifted=false
      for(let j=i;j<i+4;j++) {
        moved ||= a[j]!==b[j]
        shifted ||= a[j]!==c[j]
      }
      if(moved) changed++
      if(shifted) drift++
    }
    const dimensions=['pachira','tomato'].flatMap(id=>{
      const mat=botany.plant(id).material
      return [mat.map,mat.normalMap].map(t=>[t.image.width,t.image.height])
    })
    const glError=gl.getError()
    botany.dispose()
    target.dispose()
    renderer.dispose()
    return {gpu,tests,series,networks,driftPeak,energyPeak,changed,drift,glError,dimensions}
  },compact)
  console.log(result.gpu,result.dimensions)
  const k=compact?.5:1
  assert.deepEqual(result.dimensions,[2816,2816,2048,2048].map(w=>[w*k,(w===2816?2048:1536)*k]))
  for(const [key,rgb] of Object.entries(result.tests)) console.log(key,rgb.map(x=>x.toFixed(5)).join(' '))
  console.log('Moving pixels',result.changed,'time reset mismatches',result.drift)
  assert.deepEqual(errors,[])
  assert.equal(result.glError,0)
  const {sunlit,reverse,opaque,blocked,self,dark,polish,matte}=result.tests
  assert(sunlit[1]>.02 && reverse[1]>.01,'diffuse and transmitted light')
  assert(reverse[1]>reverse[0] && reverse[1]>reverse[2],'green transmission maximum')
  assert(Math.max(...dark,...opaque,...blocked)<.0005,'no light leaks')
  assert(Math.abs(self[1]/reverse[1]-1)<.04,'self shadow bias')
  const {young,mature,shaded,night,facing,rib}=result.tests
  assert(young[1]>mature[1]*1.35&&mature[1]>.002,'Pachira maturity and backlight')
  assert(young[1]>Math.max(young[0],young[2])&&facing[1]>.01,'Pachira green maximum')
  assert(Math.max(...night,...shaded)<.0005,'Pachira occlusion')
  assert(rib[1]<young[1],'Pachira vascular thickness')
  let worst=0
  const mu0=1/Math.hypot(.09,.16,1)
  const {vine,vinePale,vineBlocked,vineDark,vineOpaque}=result.tests
  assert(vinePale[1]>1.55*vine[1]&&vine[1]>.01,'Vine pigment response')
  assert(Math.max(...vineBlocked,...vineDark,...vineOpaque)<.0005,'Vine light leak')
  for(const [thickness,extinction,measured] of [[.18,[22,13.15,31],vine],[.084,[16,12.75,26],vinePale]]){
    const scale=4*mu0*(.538+.426*mu0**4)/(.68*Math.PI)
    for(const [j,k] of extinction.entries()){
      const expected=scale*.956*Math.exp(-k*thickness)
      assert(Math.abs(expected-measured[j])<.0018,'Vine transmission '+JSON.stringify({expected,measured,j}))
    }
  }
  for(const {tilt,tissue,edge,measured} of result.series){
    const age=(tissue-.62)/.35
    const sin=Math.sin(tilt)
    const slant=1/Math.sqrt(1-.47*sin*sin)
    const lamina=.173-.031*age-.008*.055**2-(edge?.026:0)
    const chlorophyll=(1.079-.66*34/255)*(1.02-(1.02-.774)*age)
    const length=lamina*chlorophyll*(1+.79*(slant-1))
    const incidence=mu0*(Math.cos(tilt)+.16*sin)
    const phase=(.538+.426*mu0**4)/.68
    for(const [channel,k] of [24.5,13.4,31.6].entries()){
      const fraction=.956*Math.exp(-k*length)
      const expected=4*incidence*phase*fraction/Math.PI
      const error=Math.abs(measured[channel]-expected)
      worst=Math.max(worst,error)
      assert(error<.0018,'Lamina transmission '+JSON.stringify({edge,tissue,tilt,channel,expected,measured,error}))
    }
  }
  console.log('Pachira optical swatches',result.series.length,'maximum radiance error',worst)
  for(let i=0;i<result.series.length;i+=2){
    const [field,edge]=result.series.slice(i,i+2)
    assert(edge.measured[1]>field.measured[1],'Pachira thinner margin')
  }
  console.log('Minor vessels, mean absolute path correction in micrometres',
    result.networks.map(({path})=>(path*1e3).toFixed(3)).join(', '))
  for(const {mm,path,net,cores} of result.networks){
    if(mm<.55)assert(path>.0003&&net>.002,'Missing fine tissue')
    if(mm>1.55)assert.equal(path+net+cores,0,'Distant surface received unresolved veins')
    assert(path<.023,'Excessive optical path correction')
  }
  console.log('Shift residual and maximum diffuse energy',result.driftPeak,result.energyPeak)
  assert(result.driftPeak<.008,'Transmission shifted across the midrib')
  assert(result.energyPeak>.32&&result.energyPeak<.905,'Diffuse energy')
  assert(polish[1]>matte[1]*1.05,'roughness response')
  assert(result.changed>200 && result.drift===0,'wind and deterministic time')
} finally {
  await browser.close()
}

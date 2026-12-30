/** Separate the sources of woodland detail at matched framing and exposure.
 * Diagnostic instrumentation stays inside the fixture. Run against the dev site.
 */
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {launch} from '../../tests/browser.mjs'

const [directory,...options]=process.argv.slice(2)
if(!directory)throw Error('node scripts/forest/compartment.mjs OUT [--compact] [loggia glass ...]')
const small=options.includes('--compact')
await mkdir(directory,{recursive:true})
const views=JSON.parse(await readFile(new URL('river-views.json',import.meta.url)))
const names=options.filter(x=>x!=='--compact')
if(!names.length)names.push(small?'track':'loggia','glass')
const {page,browser,errors}=await launch({
  width:small?390:1920,height:small?844:1080,touch:small,dpr:small?2:1,url:null
})
const observations={}
try{
  const url=new URL(process.env.WORLD_URL||'http://127.0.0.1:5178/')
  url.searchParams.set('q',small?'0':'2')
  url.searchParams.set('freeze','')
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:80000})
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),{},{timeout:120000})
  // The frozen startup uses CSS pixels. Restore the native walking
  // resolution without advancing the simulation clock.
  if(small)await page.evaluate(()=>{
    const {settings,display,renderer}=window.app
    settings.freeze=false
    settings.adaptive=false
    display.resize()
    if(renderer.domElement.width!==499||renderer.domElement.height!==1080)throw Error('Unexpected compact resolution')
  })
  for(const name of names){
    assert(views[name])
    const {images,reads,gl}=await page.evaluate(run,{...views[name],name})
    assert.equal(gl,0)
    observations[name]=reads
    console.log(name,reads)
    for(const [label,url] of Object.entries(images)){
      await writeFile(join(directory,name+'-'+label+'.png'),Buffer.from(url.split(',')[1],'base64'))
    }
  }
  assert.deepEqual(errors,[])
  await writeFile(join(directory,'plots.json'),JSON.stringify(observations,null,2))
}finally{await browser.close()}

async function run(pose){
  const {user,view,home,camera,renderer,draw,time,woods}=window.app
  const space=await import('/src/base/space.js')
  const gl=renderer.getContext()
  if(pose.pose){
    user.pose(...pose.pose)
    user.align(0,true)
    camera.position.fromArray(pose.xyz)
  }else{
    const [s,h,z]=pose.eye
    user.pose([s,h-1.62,z],0,0)
    space.upAt(s,camera.up)
    camera.lookAt(space.toXYZ(...pose.at))
  }
  camera.fov=pose.fov
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld(true)
  Object.assign(time,pose.time,{freeze:true,snap:true})
  if(pose.ev!==undefined){
    view.u.uGain.value=2**pose.ev
    time.meter=false
  }
  home.state.slide=1
  draw(0);draw(0)
  time.meter=false
  const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
  const [x,y,w,h]=pose.name==='loggia'?[282,764,807,130]:pose.name==='track'?[0,650,218,72]:[0,0,width,height]
  const labels=['gardens','survey','forks','stands','streamed']
  const groups=[
    woods.grove.group,woods.forest.group.getObjectByName('Woodland • trees'),
    woods.forest.group.getObjectByName('Woodland • the north bank'),
    woods.forest.group.getObjectByName('Distant woodland • ©swisstopo'),
    woods.forest.group.getObjectByName('Woodland • under the canopy')
  ]
  const mats=new Map()
  for(let id=0;id<groups.length;id++)groups[id].traverse(node=>{
    const m=node.material
    if(!(m?.fragmentShader&&m.colorWrite)||mats.has(m))return
    const hook='#include <tonemapping_fragment>'
    if(!m.fragmentShader.includes(hook))throw Error('Unknown leaf material '+m.name)
    if(!m.uniforms.uWoodTest){
      m.fragmentShader='uniform int uWoodTest;\n'+m.fragmentShader.replace(hook,`
        if(uWoodTest>0)gl_FragColor.rgb=vec3(uWoodTest==2?1.:0.);
        ${hook}
      `)
      m.uniforms.uWoodTest={value:0}
      m.needsUpdate=true
    }
    mats.set(m,id)
  })
  const images={}
  function capture(id){
    const a=new Uint8Array(w*h*4)
    for(const [m,key] of mats)m.uniforms.uWoodTest.value=id<0?0:key===id?2:1
    draw(0)
    gl.readPixels(x,height-h-y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a)
    return a
  }
  time.snap=false
  for(let i=0;i<16;i++)draw(width<600?1/30:1/60)
  const steady=new Uint8Array(w*h*4)
  gl.readPixels(x,height-h-y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,steady)
  images.steady=renderer.domElement.toDataURL('image/png')
  time.snap=true
  const frame=capture(-1)
  images.full=renderer.domElement.toDataURL('image/png')
  const off=capture(labels.length)
  const map=document.createElement('canvas')
  map.width=w;map.height=h
  const ctx=map.getContext('2d')
  const colors=[[246,177,83],[83,192,147],[120,110,244],[252,110,136],[90,196,241]]
  const pixels=ctx.createImageData(w,h)
  const reads={}
  function summarize(samples){
    samples.sort((a,b)=>a-b)
    const p=t=>samples.length?Math.round(samples[Math.floor(samples.length*t)]*10)/10:null
    return {n:samples.length,q10:p(.1),q50:p(.50),q90:p(.9),q95:p(.95),q99:p(.99),bright:samples.filter(a=>a>131).length}
  }
  const owner=new Uint8Array(w*h)
  for(let id=0;id<labels.length;id++){
    const samples=[],on=capture(id)
    for(let i=0;i<off.length;i+=4){
      const a=on[i+1]-off[i+1]
      if(a<26)continue
      samples.push(.2126*frame[i]+.7152*frame[i+1]+.0722*frame[i+2])
      const k=4*((h-1-Math.floor(i/(4*w)))*w)+(i%(4*w))
      if(pixels.data[k+3]>a)continue
      for(let c=0;c<3;c++)pixels.data[k+c]=colors[id][c]
      pixels.data[k+3]=a
      owner[i/4]=id+1
    }
    reads[labels[id]]=summarize(samples)
  }
  // Count once per finished sample in the strongest of the two woodland
  // layers. Their separate, single-exposure readings can overlap.
  const settled=[]
  for(let j=0;j<owner.length;j++){
    if(owner[j]!==2&&owner[j]!==3)continue
    const k=4*j
    settled.push(.2126*steady[k]+.7152*steady[k+1]+.0722*steady[k+2])
  }
  reads.settledTrees=summarize(settled)
  for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=255
  ctx.putImageData(pixels,0,0)
  images.map=map.toDataURL('image/png')
  for(const m of mats.keys())m.uniforms.uWoodTest.value=0
  return {images,reads,gl:gl.getError()}
}

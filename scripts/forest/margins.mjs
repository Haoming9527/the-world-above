// Start the development server first. WORLD_URL selects a particular build.
import {launch} from '../../tests/browser.mjs'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {parseArgs} from 'node:util'
import {join} from 'node:path'
import {bench} from './draw-meter.js'
import {forestSampler} from './silhouette.js'

const {values,positionals}=parseArgs({
  allowPositionals:true,
  options:{
    views:{type:'string'},frames:{type:'string'},
    'skip-images':{type:'boolean'},compact:{type:'boolean'},
    stands:{type:'boolean'},coverage:{type:'boolean'},limit:{type:'boolean'},river:{type:'boolean'},ultra:{type:'boolean'}
  }
})
const directory=positionals[0],frames=Number(values.frames||0),q=values.compact?0:values.ultra?3:2
if(values.stands)values.coverage=true
if(!directory||!Number.isInteger(frames)||frames<0||values.compact&&values.coverage)
  throw Error('node scripts/forest/margins.mjs OUT [--compact | --coverage | --stands] [--limit] [--views east,west] [--frames 21] [--skip-images]')
const all=values.coverage?coverageViews():JSON.parse(await readFile(new URL(values.river?'river-views.json':'field-views.json',import.meta.url),'utf8'))
if(values.river&&values.ultra)all.loggia.ev=.9442060745866971
const names=values.views?values.views.split(','):Object.keys(all)
if(names.some(k=>!Object.hasOwn(all,k)))throw Error('Unknown viewpoint')
await mkdir(directory,{recursive:true})
const [width,height]=values.coverage?[660,412]:q===3?[3840,2160]:q?[1920,1080]:[390,844]
const {browser,page,errors}=await launch({url:null,width,height,dpr:values.river&&!q?2:1,touch:q===0,wait:false,unlimited:frames>0})
try{
  if(values.limit)await page.addInitScript(()=>{
    const raw=WebGL2RenderingContext.prototype.getParameter
    WebGL2RenderingContext.prototype.getParameter=function(id){
      const n=raw.call(this,id)
      if(id===this.MAX_TEXTURE_IMAGE_UNITS||id===this.MAX_VERTEX_TEXTURE_IMAGE_UNITS)return Math.min(n,16)
      if(id===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return Math.min(n,32)
      return n
    }
  })
  const start=Date.now()
  const url=new URL(process.env.WORLD_URL||'http://127.0.0.1:5178/')
  url.searchParams.set('freeze','')
  url.searchParams.set('q',String(q))
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:75000})
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),{},{timeout:120000})
  // The frozen startup uses CSS pixels. Restore the native walking
  // resolution without advancing the simulation clock.
  if(values.river&&q===0)await page.evaluate(()=>{
    const {settings,display,renderer}=window.app
    settings.freeze=false
    settings.adaptive=false
    display.resize()
    if(renderer.domElement.width!==499||renderer.domElement.height!==1080)throw Error('Unexpected compact resolution')
  })
  const data={q,width,height,setup:Date.now()-start,errors,shots:{}}
  console.log('Ready',data.setup,'ms')
  for(const name of names){
    const [png,stats]=await page.evaluate(pose,[all[name],!values['skip-images']])
    if(png)await writeFile(join(directory,name+'.png'),Buffer.from(png.split(',')[1],'base64'))
    if(values.coverage)stats.area=await page.evaluate(forestSampler)
    if(frames)stats.timers=await page.evaluate(bench,frames)
    if(stats.error||stats.timers?.err)throw Error('GL failure at '+name)
    console.log(name,stats.draws,stats.triangles,stats.timers?.direct.median??'',stats.timers?.full.median??'',stats.area?.ratio??'')
    data.shots[name]=stats
  }
  data.units=await page.evaluate(programs)
  await writeFile(join(directory,'report.json'),JSON.stringify(data,null,2))
  if(errors.length||data.units.error)throw Error('Application errors '+errors.slice(0,4).join('\n'))
  if(values.limit&&Object.values(data.units.out).some(([n,last])=>Math.max(n,last+1)>16))
    throw Error('Sampler budget exceeded')
}finally{await browser.close()}

async function pose([view,save]){
  const space=await import('/src/base/space.js')
  if(!window.app)throw Error(document.querySelector('.problem')?.innerText)
  const {time,home,user,view:post,camera,renderer,draw,land}=window.app
  const gl=renderer.getContext()
  time.freeze=true
  if(view.pose){
    user.pose(...view.pose)
    user.align(0,true)
  }else{
    const [s,h,z]=view.eye
    user.pose([s,h-1.62,z],0,0)
    space.upAt(s,camera.up)
    camera.lookAt(space.toXYZ(...view.at))
    camera.updateMatrixWorld(true)
  }
  camera.fov=view.fov
  camera.updateProjectionMatrix()
  if(view.xyz){camera.position.fromArray(view.xyz);camera.updateMatrixWorld(true)}
  if(view.ev!==undefined){
    // The walk records the meter in stops. uGain receives linear exposure.
    post.u.uGain.value=2**view.ev
    home.state.slide=1
    time.meter=false
  }
  if(view.meter){home.state.slide=1;time.meter=true;post.emulsion.enabled=false;user.align(0,false)}
  Object.assign(time,{hour:8.8,elapsed:17,snap:true,...view.time})
  draw(0);draw(0)
  const woods=window.app.woods.forest
  const forks=woods.group.getObjectByName('Woodland • the north bank')
  const layout=forks?.children.filter(o=>o.visible).map(o=>[o.name,o.count,o.geometry.index.count/3])
  return [save?renderer.domElement.toDataURL('image/png'):null,{
    dimensions:[gl.drawingBufferWidth,gl.drawingBufferHeight],gain:post.u.uGain.value,
    cam:camera.position.toArray(),fov:camera.fov,draws:renderer.info.render.calls,
    triangles:renderer.info.render.triangles,ground:land.ground.triangles,error:gl.getError(),layout
  }]
}

function programs(){
  const {renderer,land,woods,ways}=window.app,gl=renderer.getContext()
  const meshes=[land.ground.parts[0].mesh]
  for(const group of [woods.forest.group,ways.group])
    group.traverse(o=>{if(o.material)meshes.push(o)})
  const out={}
  for(const m of meshes){
    const p=renderer.properties.get(m.material).currentProgram?.program
    if(!p)continue
    const count=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)
    let units=0,last=0
    for(let i=0;i<count;i++){
      const {type,name}=gl.getActiveUniform(p,i)
      if(![gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_CUBE,gl.SAMPLER_2D_SHADOW,gl.UNSIGNED_INT_SAMPLER_2D,gl.SAMPLER_3D].includes(type))continue
      const location=gl.getUniformLocation(p,name)
      if(!location)throw Error('Missing location for '+m.name+' / '+m.material.name+' / '+name)
      last=Math.max(last,gl.getUniform(p,location))
      units++
    }
    const label=m.name==='Public ways • farm lanes'?m.name:m.material.name
    out[label]=[units,last]
  }
  return {out,error:gl.getError()}
}

// Force close and distant canopy representations at a fixed 941 m radius.
// A true vertical in the unwrapped survey is also vertical on the cylinder.
function coverageViews(){
  // Twelve denser stands complement the more isolated field trees.
  // Each has at least 100 surveyed stems in the surrounding 12×12 cells.
  const subjects=values.stands?{
    "ridgeA": [-2944, 113, -2570, 7.34], // 139 trees, 69% pine, -0.48 age
    "ridgeB": [1014, 50, -1870, 7.34], // 115 trees, 64% pine, 0.16 age
    "ridgeC": [5098, 51, 1280, 7.34], // 119 trees, 66% pine, 0.33 age
    "planeA": [-1813, 63, -1800, 7.34], // 108 trees, 16% pine, -0.36 age
    "planeB": [1957, 49, -1030, 7.34], // 142 trees, 23% pine, 0.45 age
    "planeC": [3842, 33, 510, 7.34], // 104 trees, 19% pine, 0.45 age
    "woodA": [-2944, 59, 1420, 7.34], // 114 trees, 58% pine, -0.30 age
    "woodB": [2774, 104, 3590, 7.34], // 125 trees, 44% pine, 0.56 age
    "woodC": [-4138, 169, -610, 7.34], // 105 trees, 37% pine, 0.09 age
    "regenA": [-3070, 100, -820, 7.34], // 132 trees, 28% pine, 0.75 age
    "regenB": [2585, 17, -3200, 7.34], // 113 trees, 51% pine, 0.66 age
    "regenC": [-2630, 51, 2190, 7.34], // 105 trees, 30% pine, 0.25 age
  }:{
    "solo": [3306.691, 20.394, -2954.888, 2.556879240291458],
    "group": [3380.037, 19.659, -3036.638, 2.556879240291458],
    "sapling": [3333.534, 17.071, -3074.222, 2.556879240291458],
    "copse": [3356.38, 25.24, -3101.24, 6.447335478187337],
    "conifers": [3679.54, 26.56, -3337.56, 6.447335478187337],
    "edge": [3237.67, 22.12, -3085.06, 6.447335478187337],
    "mixed": [3217.11, 23.08, -3095.69, 6.447335478187337],
    "park": [3603.2, 24.18, -3134.63, 6.447335478187337]
  }
  const result={}
  for(const [name,[s,h,z,fov]] of Object.entries(subjects)){
    for(const [angle,rise] of [['low',.24],['mid',.62],['top',.915]]){
      const eye=[s,h+941*rise,z+941*Math.sqrt(1-rise*rise)]
      result[name+angle]={eye,at:[s,h,z],fov,time:{hour:8.7,elapsed:17,snap:true,meter:true}}
    }
  }
  return result
}


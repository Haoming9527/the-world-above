/** Validate optical response on the same bank trees or shrubs, camera and solar time. */
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {launch} from '../../tests/browser.mjs'

const directory=process.argv[2]
if(!directory)throw Error('node scripts/forest/silver.mjs OUT')
await mkdir(directory,{recursive:true})
const views=JSON.parse(await readFile(new URL('river-views.json',import.meta.url)))
const brush=process.argv.includes('--brush')
const names=process.argv.slice(3).filter(k=>k!=='--brush')
if(!names.length)names.push(...(brush?['glass','polls']:['glass','later','edge','shade','up']))
const {page,browser,errors}=await launch({width:1920,height:1080,url:null})
const data={}
try{
  const url=new URL(process.env.WORLD_URL??'http://127.0.0.1:5178/')
  url.searchParams.set('freeze','')
  url.searchParams.set('q','2')
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:70000})
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),{},{timeout:120000})
  const records=await page.evaluate(async pose=>{
    const {toSHZ}=await import('/src/base/space.js')
    const {app}=window,{time,user,camera,home,draw,woods}=app
    Object.assign(time,pose.time,{snap:true,freeze:true})
    user.pose(...pose.pose);user.align(0,true)
    camera.position.fromArray(pose.xyz);camera.fov=pose.fov
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
    home.state.slide=1;draw(0);draw(0)
    const rows={}
    for(const tree of woods.grove.group.children){
      if(!tree.visible||!tree.name.startsWith('Grove '))continue
      const id=tree.geometry.name.split('-')[0]
      if(!/^(plane|pear)[234]$/.test(id))continue
      for(let i=0;i<tree.count;i++){
        const matrix=Array.from(tree.instanceMatrix.array.slice(i*16,(i+1)*16))
        const {x:s,z}=toSHZ({x:matrix[12],y:matrix[13],z:matrix[14]})
        if(z> -241)continue
        rows[Math.round(s*3)+'/'+Math.round(z*3)]={s,z,id,matrix}
      }
    }
    return Object.values(rows)
  },views.loggia)
  await writeFile(join(directory,'leases.json'),JSON.stringify(records,null,2))
  for(const name of names){
    const {images,stats,gl}=await page.evaluate(capture,{...views[name],name,brush})
    assert(!gl)
    data[name]=stats
    console.log(name,stats)
    for(const [tag,png] of Object.entries(images))await writeFile(join(directory,name+'-'+tag+'.png'),Buffer.from(png.split(',')[1],'base64'))
  }
  assert.equal(errors.length,0,errors.join('\n'))
  await writeFile(join(directory,'sun.json'),JSON.stringify(data,null,2))
}finally{await browser.close()}

async function capture(pose){
  const app=window.app
  const {time,user,home,camera,renderer,draw,woods,view}=app
  const space=await import('/src/base/space.js')
  const [s,h,z]=pose.eye
  user.pose([s,h-1.62,z],0,0)
  space.upAt(s,camera.up)
  camera.lookAt(space.toXYZ(...pose.at))
  camera.updateMatrixWorld(true)
  camera.fov=pose.fov;camera.updateProjectionMatrix()
  home.state.slide=1
  Object.assign(time,{freeze:true,snap:true},pose.time)
  if(pose.ev!==undefined){view.u.uGain.value=2**pose.ev;time.meter=false}
  draw(0);draw(0)
  time.meter=false
  const trees=woods.forest.group.getObjectByName(pose.brush?'Woodland • bank shrubs':'Woodland • the north bank')
  const m=trees.children[0].material
  if(!m.uniforms.uRead){
    // Validation only. These toggles are absent from production code.
    const before='vec3 reflected=lobe(n,eye,light,rough,tissue?.027:.035);'
    const after='gl_FragColor=vec4(lightThroughAir(colour,vWorld),sampleArea);'
    if(!m.fragmentShader.includes(before)||!m.fragmentShader.includes(after))throw Error('Unexpected branch material')
    m.fragmentShader='uniform int uRead;\n'+m.fragmentShader
      .replace(before,before+`
        if(tissue){
          if(uRead==1)reflected=vec3(0.);
          if(uRead==2)reflected=lobe(n,eye,light,finish.b,.027);
          if(uRead==3)response=vec3(0.);
        }
      `)
      .replace(after,after+`
        if(tissue&&uRead>3)gl_FragColor.rgb=uRead==4?vec3(.0):vec3(2.);
      `)
    m.uniforms.uRead={value:0}
    m.needsUpdate=true
  }
  const gl=renderer.getContext()
  const w=gl.drawingBufferWidth,hpx=gl.drawingBufferHeight
  function read(code){
    const frame=new Uint8Array(w*hpx*4)
    m.uniforms.uRead.value=code
    draw(0)
    gl.readPixels(0,0,w,hpx,gl.RGBA,gl.UNSIGNED_BYTE,frame)
    return frame
  }
  const off=read(4),on=read(5),frames=[]
  const images={}
  for(const [key,code] of [['matte',1],['glossy',2],['indirect',3],['full',0]]){
    frames.push([key,read(code)])
    if(code!==3&&['glass','polls'].includes(pose.name))images[key]=renderer.domElement.toDataURL('image/png')
  }
  const stats={}
  for(const [key,frame] of frames){
    const values=[]
    for(let i=0;i<off.length;i+=4){
      if(on[i+1]-off[i+1]<25)continue
      values.push(.2126*frame[i]+.7152*frame[i+1]+.0722*frame[i+2])
    }
    if(values.length<20)throw Error('Insufficient sample for '+pose.name)
    values.sort((a,b)=>a-b)
    const pick=f=>Math.round(values[Math.floor(f*values.length)]*10)/10
    stats[key]={count:values.length,p25:pick(.25),median:pick(.5),p90:pick(.90),p99:pick(.99),p999:pick(.999),over:values.filter(v=>v>187).length}
  }
  return {images,stats,gl:gl.getError()}
}

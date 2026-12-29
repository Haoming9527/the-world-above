import * as T from 'three'
import {acquire} from '../../src/light/export.js'
import {createSurfaces} from '../../src/surfaces/index.js'
import {sample} from './study.js'
import {launch} from '../../tests/browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const directory=resolve(process.argv[2]||'../private/library/study')
const executable=process.env.TRANSPORT
const bake=!!executable,compact=process.argv.includes('--compact')
await mkdir(directory,{recursive:true})
if(bake&&!process.argv.includes('--cached')){
  const loader={load:()=>new T.Texture()}
  const {room}=await sample({loader,surface:createSurfaces(loader,{compact}),compact})
  const {meta,tri,pts}=acquire(room,Number(process.env.DENSITY||62))
  await writeFile(directory+'/meta.json',JSON.stringify(meta))
  await writeFile(directory+'/tri.bin',Buffer.from(tri.buffer))
  await writeFile(directory+'/pts.bin',Buffer.from(pts.buffer))
  const run=(script,...args)=>execFileSync(process.env.PYTHON||'python3',['scripts/light/'+script+'.py',directory,...args],{stdio:'inherit'})
  run('solve',resolve(executable),process.env.SPP||'96','4')
  run('pack',directory+'/light')
}
const url=new URL(process.env.WORLD_URL||'http://127.0.0.1:5178/').origin
const {page,browser,errors}=await launch({url:null,wait:false,width:1600,height:1000,touch:compact})
try{
  await page.route(url+'/study.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="/orbit.svg"><body></body>'}))
  if(bake)await page.route(url+'/light/**',route=>route.fulfill({path:directory+new URL(route.request().url()).pathname}))
  await page.goto(url+'/study.html')
  const driver=await page.evaluate(async ({bake,compact})=>{
    const {study}=await import('/scripts/library/study.js')
    window.sample=await study(bake,compact)
    return window.sample.driver
  },{bake,compact})
  console.log(driver,compact?'compact':'standard',bake?'baked':'direct')
  const views={
    full:{eye:[-.966,1.58,3.20],target:[-.022,1.218,.235],fov:50},
    books:{eye:[-.243,1.61,1.32],target:[-.014,1.954,.134],fov:44},
    pad:{eye:[-.018,1.123,1.454],target:[-.79,.531,.34],fov:38},
    dial:{eye:[.192,1.688,.831],target:[.324,1.721,.147],fov:31},
    cup:{eye:[.673,1.26,.938],target:[1.058,.382,.315],fov:34},
    after:{eye:[1.434,1.40,2.277],target:[0,1.116,.233],fov:57,hour:11.8,exposure:3.6},
    phone:{eye:[-.57,1.62,1.976],target:[-.484,1.192,.201],fov:72,size:[720,1440]}
  }
  const reports={}
  for(const [key,pose] of Object.entries(views)){
    const {image,...stats}=await page.evaluate(p=>window.sample.draw(p),pose)
    await writeFile(directory+'/'+key+'.png',Buffer.from(image.split(',')[1],'base64'))
    reports[key]=stats
  }
  reports.gpuMs=await page.evaluate(async ()=>{
    const readings=[]
    for(let i=0;i<3;i++){
      const full=await window.sample.timing()
      const shell=await window.sample.timing(true)
      readings.push({full,shell})
    }
    return readings
  })
  console.log(JSON.stringify(reports))
  await writeFile(directory+'/views.json',JSON.stringify({driver,views,reports},null,2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}

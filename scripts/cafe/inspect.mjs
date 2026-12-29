import * as T from 'three'
import {acquire} from '../../src/light/export.js'
import {createSurfaces} from '../../src/surfaces/index.js'
import {fixture} from './study.js'
import {launch} from '../../tests/browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const out=resolve(process.argv[2]||'../private/cafe/test')
const bake=!!process.env.TRANSPORT,compact=process.argv.includes('--compact')
await mkdir(out,{recursive:true})
if(bake&&!process.argv.includes('--cached')){
  const loader={load:()=>new T.Texture()}
  const sample=await fixture({loader,surface:createSurfaces(loader,{compact}),compact})
  const {meta,tri,pts}=acquire(sample.room,Number(process.env.DENSITY||45))
  meta.suns=meta.suns.map(([x,y,z])=>[-z,y,x])
  // Only include the café. The home export appends stand-ins for moving doors
  // and large planters at the end of its triangle list.
  let count=0
  sample.room.traverse(o=>{
    if(o.isMesh&&!o.material.transparent)count+=(o.geometry.index||o.geometry.attributes.position).count/3
  })
  assert(count<=meta.total)
  meta.total=count
  await writeFile(out+'/meta.json',JSON.stringify(meta))
  await writeFile(out+'/tri.bin',Buffer.from(tri.buffer,0,60*count))
  await writeFile(out+'/pts.bin',Buffer.from(pts.buffer))
  const run=(name,...args)=>execFileSync(process.env.PYTHON||'python3',['-B','scripts/'+name+'.py',out,...args],{stdio:'inherit'})
  run('cafe/solve',resolve(process.env.TRANSPORT),process.env.SPP||'160')
  run('light/pack',out+'/light')
}
const origin=new URL(process.env.WORLD_URL||'http://127.0.0.1:5178').origin
const {page,browser,errors}=await launch({url:null,wait:false,width:1600,height:1000,touch:compact})
try{
  await page.route(origin+'/cafe-study.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="/orbit.svg"><body></body>'}))
  if(bake)await page.route(origin+'/light/**',route=>route.fulfill({path:out+new URL(route.request().url()).pathname}))
  await page.goto(origin+'/cafe-study.html')
  const driver=await page.evaluate(async ({bake,compact})=>{
    const {study}=await import('/scripts/cafe/study.js')
    window.cafe=await study(bake,compact)
    return window.cafe.driver
  },{bake,compact})
  console.log(driver,compact?'compact':'standard',bake?'baked':'direct')
  const views={
    front:{eye:[-.442,1.62,8.154],target:[-.108,1.772,.406],fov:51},
    angle:{eye:[-5.456,1.627,5.368],target:[-.39,1.762,.542],fov:53},
    counter:{eye:[-.134,1.622,2.68],target:[.039,1.335,.107],fov:61},
    fruit:{eye:[2.269,1.566,1.442],target:[2.886,1.071,.308],fov:43},
    brass:{eye:[.765,1.607,1.356],target:[1.193,1.33,.265],fov:45},
    jars:{eye:[-2.011,1.511,1.286],target:[-2.526,1.229,.316],fov:44},
    detail:{eye:[-1.185,1.496,1.13],target:[-1.487,1.207,.160],fov:39},
    tray:{eye:[-.012,1.62,.981],target:[-.084,.982,.226],fov:32},
    family:{eye:[-3.044,1.421,3.578],target:[-3.611,.754,2.854],fov:37},
    returns:{eye:[4.669,1.488,1.967],target:[5.237,1.377,.244],fov:56},
    menu:{eye:[-4.861,1.624,1.692],target:[-4.979,1.53,.245],fov:57},
    side:{eye:[-7.807,1.642,3.523],target:[-5.55,2.366,2.357],fov:49},
    staff:{eye:[-.115,1.620,-1.918],target:[-.393,1.322,.47],fov:62},
    at52:{eye:[0,1.62,52],target:[0,1.742,.25],fov:51},
    distant:{eye:[0,1.62,52],target:[0,1.742,.25],fov:51,mode:'distant'},
    midday:{eye:[-1.566,1.628,6.878],target:[-.68,1.637,.227],fov:56,time:11.8,exposure:.895},
    after:{eye:[2.877,1.622,5.826],target:[-.314,1.41,.293],fov:56,time:17.67,exposure:1.826},
    night:{eye:[-.599,1.622,5.129],target:[-.342,1.39,.136],fov:57,time:21.5,exposure:3.892},
    phone:{eye:[.556,1.622,4.831],target:[-.168,1.517,.279],fov:69,size:[720,1440]}
  }
  const reports={}
  for(const [key,pose] of Object.entries(views)){
    if(process.env.VIEWS&&!process.env.VIEWS.split(',').includes(key))continue
    const {image,...stats}=await page.evaluate(p=>window.cafe.draw(p),pose)
    await writeFile(out+'/'+key+'.png',Buffer.from(image.split(',')[1],'base64'))
    reports[key]=stats
  }
  console.log(Object.keys(reports).length+' views',reports.front||'')
  if(process.argv.includes('--time')){
    reports.gpuMs=await page.evaluate(async ()=>{
      const data=[]
      for(let i=0;i<3;i++){
        const near=await window.cafe.timing('near',8.15)
        const empty=await window.cafe.timing('empty',8.15)
        const at52=await window.cafe.timing('near',52)
        const distant=await window.cafe.timing('distant',52)
        data.push({near,empty,at52,distant})
      }
      return data
    })
    console.log(JSON.stringify(reports.gpuMs))
  }
  await writeFile(out+'/views.json',JSON.stringify({driver,views,reports},null,2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}

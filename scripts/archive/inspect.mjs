import * as T from 'three'
import {acquire} from '../../src/light/export.js'
import {createSurfaces} from '../../src/surfaces/index.js'
import {fixture,layout,context,suns} from './study.js'
import {launch} from '../../tests/browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const out=resolve(process.argv[2]||'../private/archive/test')
const bake=!!process.env.TRANSPORT,compact=process.argv.includes('--compact')
await mkdir(out,{recursive:true})
if(bake&&!process.argv.includes('--cached')){
  const loader={load:()=>new T.Texture()}
  const sample=await fixture({loader,surface:createSurfaces(loader,{compact}),compact})
  const density=Number(process.env.DENSITY||38)
  const {meta,tri,pts}=acquire(sample.room,density,layout([sample.room],density),context())
  meta.suns=suns()
  await writeFile(out+'/meta.json',JSON.stringify(meta))
  await writeFile(out+'/tri.bin',Buffer.from(tri.buffer))
  await writeFile(out+'/pts.bin',Buffer.from(pts.buffer))
  const run=(name,...args)=>execFileSync(process.env.PYTHON||'python3',['-B','scripts/'+name+'.py',out,...args],{stdio:'inherit'})
  run('cafe/solve',resolve(process.env.TRANSPORT),process.env.SPP||'160')
  run('light/pack',out+'/light')
}
const origin=new URL(process.env.WORLD_URL||'http://127.0.0.1:5178').origin
const {page,browser,errors}=await launch({url:null,wait:false,width:1600,height:1000,touch:compact})
try{
  await page.route(origin+'/archive-study.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="/orbit.svg"><body></body>'}))
  if(bake)await page.route(origin+'/light/**',route=>route.fulfill({path:out+new URL(route.request().url()).pathname}))
  await page.goto(origin+'/archive-study.html')
  const driver=await page.evaluate(async ({bake,compact})=>{
    const {study}=await import('/scripts/archive/study.js')
    window.archive=await study(bake,compact)
    return window.archive.driver
  },{bake,compact})
  console.log(driver,compact?'compact':'standard',bake?'baked':'direct')
  const deck={eye:[-.187,1.589,-6.354],target:[-.188,1.409,-7.734],fov:39,exposure:1.54}
  const tripod={eye:[.683,1.625,3.701],target:[-.593,1.437,-3.632],fov:64,exposure:2.23}
  const reflection={eye:[3.453,1.287,-8.869],target:[3.309,1.056,-9.273],fov:45,exposure:2.562}
  const oblique={eye:[-42.219,2.972,30.365],target:[0,1.672,.138],fov:51}
  const views={
    front:{eye:[.213,1.624,10.94],target:[.0,1.881,.32],fov:50},
    notice:{eye:[1.956,1.583,1.129],target:[2.493,1.356,.232],fov:56,exposure:1.92},
    maker:{eye:[-2.061,1.543,1.146],target:[-2.493,1.282,.232],fov:59,exposure:2.09},
    approach:{eye:[.65,1.644,4.191],target:[.25,1.628,.094],fov:63,exposure:2.19},
    threshold:{eye:[.099,1.624,1.237],target:[-.253,1.692,-4.912],fov:63,exposure:2.83},
    guide:{eye:[-1.312,1.624,-6.384],target:[-1.795,1.47,-7.816],fov:40,exposure:3.19},
    rain:{eye:[-.337,1.624,-3.952],target:[-.07,1.707,-7.62],fov:48,exposure:2.74},
    first:deck,
    bridge:{...deck,page:1},
    garden:{...deck,page:2},
    boat:{...deck,page:3},
    spinning:{eye:[.676,1.524,-6.05],target:[.258,1.305,-7.413],fov:51,exposure:2.01,fraction:.529},
    inside:{eye:[1.643,1.62,-6.672],target:[-.86,1.473,-.831],fov:60,exposure:2.41},
    plate:{eye:[-3.562,1.55,-6.727],target:[-4.334,1.81,-9.36],fov:49,exposure:3.01},
    dial:{eye:[.525,1.654,-6.901],target:[0,2.914,-8.277],fov:46,exposure:3.11},
    angle:{eye:[-5.81,1.617,4.093],target:[-.784,1.957,.203],fov:56,time:17.7,exposure:1.377},
    hall:{eye:[-1.058,1.626,-2.023],target:[.207,1.714,-5.251],fov:64,time:17.66,exposure:2.704},
    midday:{eye:[1.35,1.57,-2.94],target:[-2.521,1.419,-5.62],fov:57,time:11.79,exposure:1.937},
    tote:{eye:[-4.648,1.212,-1.521],target:[-4.306,.573,-2.261],fov:52,time:17.691,exposure:2.463},
    strap:{eye:[-4.128,1.122,-1.74],target:[-4.286,.673,-2.271],fov:46,exposure:2.571},
    brass:{eye:[-2.251,1.572,-1.627],target:[-4.301,1.055,-3.454],fov:59,exposure:2.74},
    stacks:{eye:[-5.836,1.641,-2.712],target:[-6.81,1.26,-2.627],fov:57,exposure:3.35},
    tall:{eye:[5.847,1.538,-4.963],target:[6.64,1.353,-6.753],fov:68,exposure:3.375},
    chair:{eye:[4.926,1.493,-5.628],target:[4.428,.778,-3.737],fov:55,exposure:2.841},
    maple:{eye:[4.576,1.484,.756],target:[4.223,.984,-.214],fov:44,exposure:1.928},
    bonsai:{eye:[4.001,1.173,-1.33],target:[4.243,1.095,-.192],fov:43,time:17.691,exposure:1.946},
    sill:{eye:[5.916,1.633,1.78],target:[4.015,.975,-.208],fov:49,exposure:1.426},
    working:{eye:[-3.826,1.592,-2.712],target:[-3.618,.787,-3.421],fov:46,exposure:2.729},
    diary:{eye:[-3.086,1.143,-3.113],target:[-3.15,.785,-3.378],fov:45,exposure:2.587},
    looking:{eye:[-3.839,1.175,-3.186],target:[-3.837,.795,-3.392],fov:50,exposure:2.564},
    drawing:{eye:[3.989,1.551,-4.235],target:[3.722,.801,-3.691],fov:43,exposure:2.543},
    instruments:{eye:[3.618,1.476,-8.358],target:[3.28,1.103,-9.248],fov:48,exposure:2.732},
    returned:{eye:[-5.756,1.284,-3.389],target:[-5.127,.788,-3.379],fov:37,exposure:2.62},
    gate:{eye:[-.118,1.632,-3.301],target:[1.786,1.53,2.603],fov:73,exposure:1.921},
    night:{eye:[.376,1.62,2.452],target:[-.21,1.67,-4.12],fov:60,time:21.3,exposure:4.167},
    at52:{eye:[0,1.62,52],target:[0,1.762,.25],fov:51},
    distant:{eye:[0,1.62,52],target:[0,1.762,.25],fov:51,mode:'distant'},
    near52night:{eye:[0,1.62,52],target:[0,1.762,.25],time:21.3,fov:51,exposure:4.167},
    far52night:{eye:[0,1.62,52],target:[0,1.762,.25],time:21.3,fov:51,exposure:4.167,mode:'distant'},
    oblique,obliqueFar:{...oblique,mode:'distant'},
    sunrise:{...tripod,time:6.3},daylight:{...tripod,time:11.94},
    late:{...tripod,time:17.748},closedShutters:{...tripod,time:21.3},
    reflection,diagnosticNoProbe:{...reflection,noProbe:true},
    phone:{eye:[.612,1.584,-4.968],target:[-.022,1.66,-7.814],fov:74,exposure:2.85,size:[720,1440]}
  }
  const reports={}
  for(const [key,pose] of Object.entries(views)){
    if(process.env.VIEWS&&!process.env.VIEWS.split(',').includes(key))continue
    const {image,...stats}=await page.evaluate(p=>window.archive.draw(p),pose)
    await writeFile(out+'/'+key+'.png',Buffer.from(image.split(',')[1],'base64'))
    reports[key]=stats
  }
  console.log(Object.keys(reports).length+' views',reports.front||'')
  if(process.argv.includes('--time')){
    reports.gpuMs=await page.evaluate(async ()=>{
      const data=[]
      for(let i=0;i<3;i++){
        const near=await window.archive.timing('near',-2.18)
        const empty=await window.archive.timing('empty',-2.18)
        const at52=await window.archive.timing('near',52)
        const distant=await window.archive.timing('distant',52)
        data.push({near,empty,at52,distant})
      }
      return data
    })
    console.log(JSON.stringify(reports.gpuMs))
  }
  if(process.argv.includes('--walk')){
    reports.route=await page.evaluate(()=>window.archive.route())
    console.log(reports.route)
  }
  const chrome=browser.version()
  await writeFile(out+'/views.json',JSON.stringify({driver,chrome,compact,views,reports},null,2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}

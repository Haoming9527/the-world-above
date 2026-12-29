/** Compare compact and standard room textures on a touch-enabled phone viewport. */
import {launch} from '../../tests/browser.mjs'
import {journal} from '../../src/archive/writing.js'
import {defaultFov} from '../../src/controls/walk.js'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const out=resolve(process.argv[2]||'../private/kitchen/phone')
const origin=new URL(process.env.WORLD_URL||'http://127.0.0.1:5178').origin
const cache=process.env.ARCHIVE_LIGHT&&resolve(process.env.ARCHIVE_LIGHT)
const width=390,height=844
const phone={size:[499,1080],fov:defaultFov(width/height)}
// Camera sockets follow handles() in src/quay/market.js.
const card={eye:[-.188,1.44,-6.279],target:[-.188,1.417,-7.744],exposure:1.54}
const [x,z,a]=journal
const book={eye:[x+.154*Math.sin(a),1.358,z+.154*Math.cos(a)],target:[x,.784,z],exposure:2.59}
const archive={
  wheel:{eye:[.812,1.62,-6.981],target:[.885,1.391,-7.52],exposure:2.34},
  guide:{eye:[-1.454,1.62,-6.991],target:[-1.794,1.474,-7.779],exposure:2.97},
  signs:{eye:[2.311,1.62,1.085],target:[2.494,1.381,.232],exposure:1.92},
  reading:{...card,reader:{vertical:32,horizontal:57}},
  closer:{...card,reader:{vertical:32,horizontal:57,pinch:1.69,dx:.791}},
  bridge:{...card,page:1,reader:{vertical:32,horizontal:57,pinch:1.69,dx:.791}},
  boat:{...card,page:3,reader:{vertical:32,horizontal:57,pinch:1.69,dx:.791}},
  orchard:{...card,page:2,reader:{vertical:32,horizontal:57,pinch:1.69,dx:.791}},
  journal:{...book,reader:{vertical:28.4,horizontal:39.9}},
  script:{...book,reader:{vertical:28.4,horizontal:39.9,pinch:1.84,dx:-.638}},
  volumes:{eye:[-6.288,1.62,-2.798],target:[-6.81,1.476,-2.694],exposure:3.285},
  facade:{eye:[.65,1.644,4.191],target:[.25,1.628,.094],fov:63,size:[1280,800],exposure:2.19},
  frame:{eye:[-.187,1.589,-6.354],target:[-.188,1.409,-7.734],fov:39,size:[1280,800],exposure:1.54}
}
const kitchen={
  recipe:{eye:[-1.362,1.62,.961],target:[-1.39,1.584,.617]},
  oven:{eye:[-1.345,1.62,.99],target:[-1.35,1.286,.629]},
  tap:{eye:[-.088,1.62,.974],target:[-.12,1.231,.026],water:true},
  tray:{eye:[.281,1.62,1.212],target:[.23,.788,.798],water:true,drawer:true},
  bread:{eye:[.478,1.62,.963],target:[.536,1.001,.351]},
  pears:{eye:[.752,1.62,.982],target:[.78,.984,.349]},
  counter:{eye:[-.861,1.535,3.514],target:[.0,1.238,.248],fov:47,size:[1280,800]},
  prep:{eye:[.628,1.3,1.277],target:[.606,1.076,.275],fov:49,size:[1280,800]},
  rinse:{eye:[-.005,1.501,1.252],target:[-.269,1.011,.291],water:true,drawer:true,fov:54,size:[1280,800]}
}
for(const [room,views] of Object.entries({archive,kitchen})){
  if(process.env.ROOM&&room!==process.env.ROOM)continue
  let baseline=0
  for(const compact of [false,true]){
    const path=out+'/'+(compact?'compact':'standard')
    await mkdir(path,{recursive:true})
    const {browser,page,errors,requests}=await launch({url:null,wait:false,width,height,touch:true,dpr:2})
    try{
      await page.route(origin+'/paper.html',route=>route.fulfill({contentType:'text/html',
        body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="/orbit.svg"><body></body>'}))
      if(cache)await page.route(origin+'/light/**',route=>route.fulfill({path:cache+new URL(route.request().url()).pathname.slice(6)}))
      await page.goto(origin+'/paper.html')
      await page.evaluate(async ({compact,room,baked,width,height})=>{
        if(innerWidth!==width||innerHeight!==height||!matchMedia('(pointer:coarse)').matches)throw Error('Phone viewport unavailable')
        const {study}=await import('/scripts/'+room+'/study.js')
        const {allocationMeter}=await import('/scripts/kitchen/allocations.js')
        window.reader=room==='archive'?await study(baked,compact,allocationMeter):await study(compact,allocationMeter)
      },{compact,room,baked:!!cache,width,height})
      for(const [name,pose] of Object.entries(views)){
        const {image,calls,triangles}=await page.evaluate(pose=>window.reader.draw(pose),{...phone,...pose})
        assert(calls>0&&triangles>0)
        await writeFile(path+'/'+name+'.png',Buffer.from(image.split(',')[1],'base64'))
      }
      const memory=await page.evaluate(()=>window.reader.measure())
      await writeFile(path+'/'+room+'.json',JSON.stringify(memory,null,2))
      assert.equal(memory.textures.length,room==='archive'?4:22)
      if(compact)assert(memory.bytes<baseline*.42,room+" texture budget")
      else baseline=memory.bytes
      console.log(room,compact?'compact':'standard','measured',memory.bytes,'bytes')
      const loaded=requests.map(url=>new URL(url).pathname).filter(p=>p.startsWith('/'+room+'/'))
      const matched=loaded.filter(p=>p.includes('/compact/'))
      assert.equal(new Set(matched).size,compact?(room==='archive'?2:20):0)
      assert.equal(new Set(loaded).size,room==='archive'?4:20)
      assert.deepEqual(errors,[])
      console.log(room,compact?'compact':'standard',Object.keys(views).length,'angles,',new Set(loaded).size,'loaded files')
    }finally{await browser.close()}
  }
}

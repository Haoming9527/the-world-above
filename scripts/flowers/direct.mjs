// Compare the published street shader at Swift House with an independent
// ray test of the market. Run through the Vite dev server from the root.
import * as T from 'three'
import assert from 'node:assert/strict'
import {mkdir,writeFile,readFile,stat} from 'node:fs/promises'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {assemble} from './fixture.mjs'
import {views} from './views.mjs'
import {launch} from '../../tests/browser.mjs'
import {staticHouse} from '../../src/flowers/packed.js'
import {fresh} from '../../src/flowers/fresh.js'
import {animateHouse} from '../../src/flowers/motion.js'
import {openPress} from '../../src/flowers/press.js'
import {applyLight} from '../../src/flowers/paint.js'
import {toXYZ,groundQuat,R,SUN_RADIUS} from '../../src/base/space.js'
import {aperture} from '../../src/base/day.js'

const dir=resolve(process.argv[2]||'../work/flowers/direct')
const pose=views.walkdown
const hours=[6.3,7.87,11,15.9]
const quality=Number(process.env.Q??3)
const url=new URL(process.env.WORLD_URL||'http://127.0.0.1:5178/')
url.search='?freeze&q='+quality
assert.ok([0,1,2,3].includes(quality))
assert.equal(R,2560)
assert.equal(SUN_RADIUS,.004625)
await mkdir(dir,{recursive:true})

// Use the same high-detail reference for all graphics settings. Collect
// just the meshes submitted by the market's own street-shadow passes.
async function makeReference(){
  const {app,kit}=assemble()
  const [[s,h,z],yaw,pitch,eye]=pose
  const view=new T.PerspectiveCamera(63,16/9,.038,26000)
  view.position.copy(toXYZ(s,h+eye,z))
  view.quaternion.copy(groundQuat(s)).multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ')))
  const casters=[]
  app.shadows={dirty(){},add(obj){casters.push(obj);return {}}}
  app.time={hour:7.87}
  applyLight(kit,null)
  const stock=fresh(kit),clock=animateHouse(kit),press=openPress(kit),fixed=staticHouse(kit)
  clock.update(15,.01)
  press.update(15,.01)
  stock(view,3)
  fixed(view.position,15,1.14,{})
  kit.out.updateMatrixWorld(true)
  const v=new T.Vector3(),m=new T.Matrix4()
  const buffers=[]
  for(const obj of casters){
    if(!obj.visible)continue
    const g=obj.geometry,idx=g.index?.array,p=g.attributes.position
    const lo=g.drawRange.start,hi=Math.min(lo+g.drawRange.count,idx?.length??p.count)
    const instances=obj.isInstancedMesh?obj.count:1
    if(hi<=lo||!instances)continue
    assert.equal((hi-lo)%3,0)
    // InputFace contains three xyz points and six unused material values.
    const data=new Float32Array((hi-lo)*5*instances)
    let offset=0
    for(let k=0;k<instances;k++){
      m.copy(obj.matrixWorld)
      if(obj.isInstancedMesh){
        obj.getMatrixAt(k,m)
        m.premultiply(obj.matrixWorld)
      }
      for(let j=lo;j<hi;j+=3){
        for(let a=0;a<3;a++)v.fromBufferAttribute(p,idx?idx[j+a]:j+a).applyMatrix4(m).toArray(data,offset+a*3)
        offset+=15
      }
    }
    buffers.push(Buffer.from(data.buffer))
  }
  const binary=Buffer.concat(buffers)
  assert.ok(binary.byteLength>0)
  await writeFile(dir+'/direct.bin',binary)
  await writeFile(dir+'/direct.csv',hours.map(h=>h+' '+aperture(h).toArray().join(' ')).join('\n'))
  console.log('Caster triangles',binary.byteLength/60)
  execFileSync(process.env.CXX||'g++',['-std=c++17','-O3','-ffp-contract=off','-fopenmp',
    '-I','scripts/transport','scripts/flowers/direct.cpp','-o',dir+'/reference'],{stdio:'inherit'})
  execFileSync(dir+'/reference',[dir],{stdio:'inherit'})
}

function compare(mask,reference){
  const W=1024,H=192
  assert.equal(mask.length,W*H)
  assert.equal(reference.byteLength,W*H*4)
  let mean=0,bias=0,rmse=0,mae=0,centre=0
  for(let i=0;i<mask.length;i++){
    const value=mask[i]/255,difference=value-reference.readFloatLE(4*i)
    mean+=value
    bias+=difference
    rmse+=difference*difference
    mae+=Math.abs(difference)
    // Keep the central three 4.38 m bays clear of the end gates.
    if(i%W>=184&&i%W<840)centre+=difference*difference
  }
  const n=mask.length
  return {mean:mean/n,bias:bias/n,rmse:Math.sqrt(rmse/n),mae:mae/n,centre:Math.sqrt(centre/(656*H))}
}

if(!process.env.SKIP_RAYS)await makeReference()
const localFaces=(await stat(dir+'/direct.bin')).size/60
const {browser,page,errors}=await launch({url:url.href,width:1280,height:720,debug:!!process.env.TRACE})
const run={}
try {
  for(const hour of [7.87,6.3,11,15.9]){
    const sample=await page.evaluate(async([pose,hour])=>{
      const {floorVisibility}=await import('/scripts/flowers/visibility.js')
      return floorVisibility(window.app,pose,hour)
    },[pose,hour])
    if(errors.length)throw Error(errors.at(-1).slice(-600))
    assert.ok(aperture(hour).distanceTo(new T.Vector3(...sample.lamp))<.001)
    const mask=Buffer.from(sample.mask,'base64')
    const city=Buffer.from(sample.city,'base64')
    const reference=await readFile(dir+'/reference-'+hour+'.f32')
    await writeFile(dir+'/mask-q'+quality+'-'+hour+'.bin',mask)
    await writeFile(dir+'/city-q'+quality+'-'+hour+'.bin',city)
    const local=compare(mask,reference)
    const whole=compare(city,reference)
    if(quality===3)assert.equal(sample.triangles,localFaces,'Unexpected local caster count')
    else assert.ok(sample.triangles>0&&sample.triangles<=localFaces,'Invalid detail range')
    // With all other inputs locked, an extra opaque caster cannot brighten
    // a receiver. Allow one quantization unit for byte readback.
    assert.ok(city.every((v,i)=>v<=mask[i]+1),'Adding buildings increased visibility')
    run[hour]={...local,city:whole.mean,external:local.mean-whole.mean,
      triangles:sample.triangles,metresPerTexel:sample.metresPerTexel}
  }
} finally {await browser.close()}
console.table(run)
await writeFile(dir+'/comparison-q'+quality+'.json',JSON.stringify(run,null,2))
for(const [hour,sample] of Object.entries(run)){
  assert.ok(sample.mean>.1&&sample.mean<.9,'Missing lighting contrast at '+hour)
  assert.ok(sample.centre<[.36,.32,.24,.19][quality],'High central visibility RMSE at '+hour)
}

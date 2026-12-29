// Browser test against the fully composed world. The regulator advances
// in known steps, with real keyboard or touch events through the canvas.
import {launch,capture} from '../../tests/browser.mjs'
import {fileURLToPath} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {BALL,CYCLE} from '../../src/plummet/measure.js'
import {flight,arrest} from '../../src/plummet/dynamics.js'

export async function exercise({page,errors},target,touch=false){
  await page.waitForFunction(()=>!!window.app?.plummet,{},{timeout:90000})
  await mkdir(target,{recursive:true})
  const results=[]
  const view=async (name,hour=16.3)=>{
    return await page.evaluate(({name,hour})=>{
      const {plummet:k,user,time}=app
      Object.assign(time,{hour,snap:true,meter:true,freeze:true})
      user.pose(...k.stops[name])
      app.step(0)
      time.snap=false
      return app.actions.current?.id
    },{name,hour})
  }
  const snap=async id=>{
    const state=await page.evaluate(()=>{
      const {plummet:k,camera,renderer,actions}=app
      return {time:k.clock.time,active:k.clock.available,focus:actions.focus?.amount,
        operation:actions.current?.id,position:[k.state.x,k.state.y],
        fov:camera.fov,graphics:app.settings.tier,compact:app.settings.compact,
        gl:renderer.getContext().getError()}
    })
    assert.equal(state.gl,0)
    const stats=await capture(page,resolve(target,id+'.png'))
    results.push({id,...state,stats})
    return state
  }
  const tap=async ()=>{
    if(touch){
      const {width,height}=page.viewportSize()
      await page.touchscreen.tap(Math.round(width*.503),Math.round(height*.502))
    }else await page.keyboard.press('e')
  }
  const move=seconds=>page.evaluate(seconds=>{
    const count=Math.ceil(seconds/.079)
    for(let i=0;i<count;i++)app.step(seconds/count)
  },seconds)
  const seek=t=>page.evaluate(t=>{
    const {plummet:k,camera}=app
    const delta=t-k.clock.time
    k.update(camera,delta<0?delta+60:delta)
    app.step(0)
  },t)
  await page.waitForTimeout(430)
  await seek(43.39)
  await view('call')
  const before=await snap('01-operator')
  assert.equal(before.operation,'plummet-lever')
  if(touch)assert.ok(before.compact)
  await view('switch')
  assert.equal((await snap('02-aim')).operation,'plummet-lever')
  await tap()
  const armed=await page.evaluate(()=>app.plummet.clock.time)
  assert.ok(Math.abs(armed+CYCLE.arm)<1e-7)
  await tap()
  assert.equal(await page.evaluate(()=>app.plummet.clock.time),armed)
  await move(CYCLE.arm)
  assert.ok(Math.abs((await snap('03-release')).time)<1e-7)
  await move(1.17)
  const falling=await snap('04-fall')
  assert.ok(falling.position[1]<BALL.h-5)
  await move(flight.stop-1.17)
  const struck=await snap('05-contact')
  assert.ok(Math.abs(struck.position[0]-flight.hit.x)<1e-6)
  assert.ok(Math.abs(struck.position[1]-flight.hit.y)<1e-6)
  await move(arrest)
  const bottom=await snap('06-brake')
  assert.ok(bottom.position[1]<flight.hit.y-.6)
  assert.equal(bottom.active,false)
  await view('saddle',17.37)
  await seek(6.8)
  await snap('07-rest')
  await seek(12.91)
  await snap('08-pickup')
  await view('entry',6.77)
  await seek(22.5)
  await snap('09-ascent')
  await view('crown',20.8)
  await seek(30.33)
  await snap('10-crown')
  await seek(34)
  await view('story')
  assert.equal((await snap('11-story')).operation,'plummet-history')
  await tap()
  await move(.763)
  assert.equal((await snap('12-inspect')).focus,1)
  await tap()
  await move(.763)
  assert.equal(await page.evaluate(()=>!!app.actions.focus),false)
  await view('call')
  await seek(59.88)
  await move(.18)
  const next=await snap('13-automatic')
  assert.ok(next.time>=.059999&&next.time<.06001)
  assert.equal(next.active,false)
  await writeFile(resolve(target,'live.json'),JSON.stringify({results,errors},null,2))
  assert.deepEqual(errors,[])
  console.log('Verified',results.length,'states in',touch?'touch':'keyboard','mode at quality',before.graphics)
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const touch=process.argv.includes('--touch')
  const root=process.env.WORLD_URL||'http://127.0.0.1:5178/'
  const target=resolve(process.env.OUT||'../private/plummet/live',touch?'mobile':'desktop')
  const opts=touch?{touch:true,width:407,height:868,dpr:1.92}:{width:1472,height:828}
  const result=await launch({...opts,url:root+'?freeze&q='+(touch?0:2)})
  try{await exercise(result,target,touch)}finally{await result.browser.close()}
}

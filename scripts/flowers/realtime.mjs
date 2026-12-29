// Exercise actual UI controls with the application clock and rendering
// loop running normally. Only the initial standing positions are supplied.
import {launch} from '../../tests/browser.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
const compact=process.env.TOUCH==='1'
const width=compact?390:1440,height=compact?844:810
const target=process.env.WORLD_URL||'http://127.0.0.1:5178/'
const dir=resolve(process.argv[2]||'../private/flowers/controls')
await mkdir(dir,{recursive:true})
const {browser,page,errors}=await launch({width,height,url:null,touch:compact,dpr:compact?2:1,wait:false})
try{
  await page.goto(target+'?q='+(compact?0:2),{waitUntil:'domcontentloaded',timeout:90000})
  await page.waitForFunction(()=>window.app?.flowers,{},{timeout:90000})
  await page.locator('#curtain').waitFor({state:'hidden'})
  const events=[]
  const button=page.locator('#approach')
  const operate=async control=>compact?control.tap():control.click()
  const scene=async(id,target)=>{
    await page.evaluate(key=>app.user.pose(...app.flowers.stops[key]),id)
    await page.waitForFunction(action=>app.actions.current?.id===action,'flower-'+target,{timeout:8500})
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.action-space')).opacity==='1')
    assert.equal(await button.isVisible(),true)
    const label=await button.locator('span').innerText()
    const bounds=await button.boundingBox()
    assert(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=width&&bounds.y+bounds.height<=height)
    events.push({id,label,bounds})
    await page.screenshot({path:dir+'/'+id+'.png'})
  }
  await scene('press','latch')
  await operate(button)
  await page.waitForFunction(()=>app.flowers.press.state.amount===1)
  await scene('letter','letter')
  if(compact)await page.touchscreen.tap(width*.5,height*.5)
  else await page.keyboard.press('e')
  await page.waitForFunction(()=>app.actions.focus?.amount===1)
  assert.equal(await button.locator('span').innerText(),'Step back')
  await page.screenshot({path:dir+'/read.png'})
  await operate(page.locator('#enlarge [data-click="in"]'))
  await page.waitForFunction(()=>app.actions.focus?.zoom>1)
  await operate(page.locator('#enlarge [data-click="out"]'))
  await page.waitForFunction(()=>Math.abs(app.actions.focus?.zoom-1)<.001)
  await operate(button)
  await page.waitForFunction(()=>!app.actions.focus)
  await scene('lid','latch')
  await operate(button)
  await page.waitForFunction(()=>app.flowers.press.state.amount===0)
  await scene('wheel','roll')
  await operate(button)
  await page.waitForFunction(()=>app.flowers.clock.state.amount===1)
  await page.screenshot({path:dir+'/retract.png'})
  await operate(button)
  await page.waitForFunction(()=>app.flowers.clock.state.amount===0)
  const check=await page.evaluate(()=>({freeze:app.time.freeze,group:app.flowers.group.name,
    size:[app.renderer.domElement.width,app.renderer.domElement.height],
    gl:app.renderer.getContext().getError()}))
  assert.equal(check.gl,0)
  assert.equal(check.freeze,false)
  assert.deepEqual(errors,[])
  await writeFile(dir+'/ui.json',JSON.stringify({events,check},null,2))
  console.info(events.map(q=>q.label),check)
}finally{await browser.close()}

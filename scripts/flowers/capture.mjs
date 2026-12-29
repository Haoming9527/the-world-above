// Exercise the actual market in the locally served app.
import {launch,capture} from '../../tests/browser.mjs'
import {views} from './views.mjs'
import {resolve} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
const target=process.env.WORLD_URL||'http://127.0.0.1:5178/'
const dir=resolve(process.argv[2]||'../private/flowers/sample')
await mkdir(dir,{recursive:true})
const width=+(process.env.WIDTH||1360),height=+(process.env.HEIGHT||Math.round(width*9/16))
const {browser,page,errors}=await launch({width,height,url:null,touch:!!process.env.TOUCH,dpr:Number(process.env.DPR||1),wait:false,debug:!!process.env.TRACE})
try{
  const begin=Date.now()
  await page.goto(target+'?freeze&q='+(process.env.Q||2)+'&trace=1',{waitUntil:'domcontentloaded',timeout:90000})
  await page.waitForFunction(()=>window.app||document.querySelector('#curtain')?.innerText.includes('Unable'),{},{timeout:100000})
  const stops=await page.evaluate(()=>app.flowers.stops)
  console.log('Running at',(Date.now()-begin)/1000,'seconds')
  if(process.env.WALK){
    const routes=await traverse(page,process.env.WALK==='paths')
    console.log('Routes',routes)
    await writeFile(dir+'/walk.json',JSON.stringify(routes,null,2))
    if(process.env.WALK==='paths'){
      const joints=await page.evaluate(async()=>{const {seams}=await import('/scripts/flowers/seams.js');return seams(app)})
      console.info('Seams',joints)
      await writeFile(dir+'/seams.json',JSON.stringify(joints,null,2))
    }
  }
  const shots=process.argv.slice(3)
  const info={}
  for(const name of shots.length?shots:Object.keys(stops)){
    const [id,day,gain,act]=name.split('@')
    const pose=stops[id]??views[id]
    if(!pose)throw Error('Unknown stop '+id)
    const shot={pose,time:{hour:day?+day:6.3,elapsed:12.5,snap:true},exposure:gain?+gain:(day>20?2.37:1.18)}
    await page.evaluate(now=>{
      app.user.pose(...now.pose)
      Object.assign(app.time,now.time)
      app.user.align(0,true)
      app.draw(0)
    },shot)
    if(act){
      const selected=await page.evaluate(()=>app.actions.gaze()?.id)
      const id='flower-'+act
      if(selected!==id)throw Error('Expected '+id+' selected '+selected)
      const wanted=await page.evaluate(()=>[app.flowers.clock.state.want,app.flowers.press.state.want])
      if(process.env.TOUCH)await page.touchscreen.tap(width/2,height/2)
      else await page.keyboard.press('e')
      const live=await page.evaluate(({act,selected,id,wanted})=>{
        const {user,actions,camera,time,flowers:k}=app
        const changed=act==='letter'?actions.focus:act==='roll'?
          k.clock.state.want!==wanted[0]:k.press.state.want!==wanted[1]
        if(!changed)throw Error('Input failed for '+id+' at '+user.p.toArray())
        for(let i=0;i<48;i++){
          k.update(camera,1/30)
          if(actions.focus)actions.frame(1/30,camera.fov)
        }
        app.draw(0)
        return {selected,id,open:k.press.state.amount,shade:k.clock.state.amount}
      },{act,selected,id,wanted})
      console.log(live)
      if(act==='letter')delete shot.pose
    }
    const result=await capture(page,dir+'/'+name+'.png',shot)
    if(act==='letter')await page.evaluate(()=>app.actions.back(true))
    const stats=await page.evaluate(()=>app.flowers.stats)
    info[name]={shot,result,stats}
    console.info(name,result.calls,result.tris,stats.draws,stats.triangles)
  }
  if(process.env.LEVELS){
    const tiers=await page.evaluate(()=>{
      const out=[]
      app.user.pose(...app.flowers.stops.tulips)
      for(const n of [0,1,2,3,0]){
        app.flowers.setQuality(n)
        app.draw(0)
        const {triangles,flowers}=app.flowers.stats
        out.push({tier:n,triangles,flowers})
      }
      app.flowers.setQuality(app.settings.tier)
      if(out[4].triangles!==out[0].triangles||out[3].triangles<=out[0].triangles)throw Error('Tier change failed')
      return out
    })
    console.log(tiers)
    await writeFile(dir+'/tiers.json',JSON.stringify(tiers,null,2))
  }
  if(process.env.TIME){
    const profile=await page.evaluate(async ids=>{const {timing}=await import('/scripts/flowers/timing.js');return timing(app,ids)},process.env.TIME.split(','))
    if(!profile)throw Error('GPU timing extension unavailable')
    for(const [id,row] of Object.entries(profile.run))console.info(id,...['empty','full','fixed'].map(m=>row[m].median.toFixed(3)))
    await writeFile(dir+'/timing.json',JSON.stringify(profile,null,2))
  }
  await writeFile(dir+'/run.json',JSON.stringify(info,null,2))
  if(errors.length)throw Error(errors.slice(0,7).join('\n'))
}finally{await browser.close()}

async function traverse(page,paths){
  const result=[]
  // Input goes through the normal keyboard or touch adapter. A forward
  // thumb drag stays in the joystick area throughout the two crossings.
  let session
  if(process.env.TOUCH){
    session=await page.context().newCDPSession(page)
    const move=(type,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:[{x:width*.204,y}]})
    await move('touchStart',height*.754)
    await move('touchMove',height*.754-81)
  }else await page.keyboard.down('w')
  for(let i=0;i<2;i++){
    if(i===1&&!session)await page.keyboard.down('Shift')
    const row=await page.evaluate(({axis,extra})=>{
      const {user,input,world,time,settings}=app
      const s=axis?-38.5:-14-extra,z=axis?-110+extra:-91.5
      const distance=(axis?37:49)-2*extra
      const height=extra>0?.045+extra*.037:.045
      user.pose([s,height,z],axis?Math.PI:Math.PI/2,0)
      time.snap=false
      app.draw(0)
      let travelled=0,slip=0,step=0,lastHeight=height,min=height,max=height,standing=0
      const seen=new Set()
      for(let j=0;j<880;j++){
        const dt=.05,control=input.poll(dt)
        if(j===0&&control.z>-.55)throw Error('Lost forward movement')
        if(j%7===0)app.step(dt,control)
        else user.tick(dt,control,world,settings.reduce)
        const p=user.p
        seen.add(world.describe(user).title)
        const d=axis?p.z-z:s-p.x
        step=Math.max(step,Math.abs(p.y-lastHeight))
        min=Math.min(min,p.y);max=Math.max(max,p.y);lastHeight=p.y
        slip=Math.max(slip,Math.abs(axis?p.x-s:p.z-z))
        standing=d-travelled<.0001?standing+1:0
        travelled=d
        if(d>=distance-.107||standing>8)break
      }
      return {start:[s,height,z],end:user.p.toArray(),seen:[...seen],step,slip,min,max,travelled,distance}
    },{axis:i,extra:paths?-1.5:.121})
    result.push(row)
  }
  if(session){
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await session.detach()
  }else{
    await page.keyboard.up('w');await page.keyboard.up('Shift')
  }
  for(const row of result){
    if(!row.seen.includes('Swift House')||row.distance-row.travelled>.11||row.slip>.14||row.step>.094)
      throw Error('Walking check '+JSON.stringify(result))
  }
  return result
}

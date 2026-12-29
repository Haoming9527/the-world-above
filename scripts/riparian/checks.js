import * as T from 'three'
import {toSHZ} from '../../src/base/space.js'
import {room} from '../../src/riparian/grade.js'
import {shelfRoom} from '../../src/land/riverpark.js'
import {streetAt} from '../../src/ways/survey.js'
import {channelAudit} from './shelf.js'

function check(test,message,info){
  if(!test)throw Error(message+' '+JSON.stringify(info))
}

function summarize(values){
  const a=values.slice().sort((x,y)=>x-y)
  return {median:+a[Math.floor(a.length*.5)].toFixed(4),p95:+a[Math.floor(a.length*.95)].toFixed(4),n:a.length}
}

function boundary(app,plan){
  const {land,ways,ward}=app
  const {lines}=land.survey.quay.riparian
  let steps=0,blocked=0,minimum=500,trees=0
  for(const {run} of lines)for(const {s,z,tx,tz} of run){
    if(room(s,z)<18.6)continue
    for(let t=0;t<=10;t+=.25){
      const x=s-t*tz,y=z+t*tx
      const door=ward.access.floor(x,y,Infinity,true)
      if(streetAt(ways.roads.map,x,y,.78)>=0||door!=null)blocked++
      steps++
    }
  }
  check(!blocked,'Street overlap',blocked)
  if(!plan)return {steps,blocked}
  for(const p of [...plan.trees,...plan.stones,...plan.reeds]){
    const {s,z}=p
    const d=p.r??(p.id<8?p.size*.56:p.size*.39)
    minimum=Math.min(minimum,Math.max(room(s,z),shelfRoom(s,z))-d)
    check(streetAt(ways.roads.map,s,z,Math.min(.78,d))<0,'Root on a path',p)
    check(ward.access.floor(s,z,Infinity,true)==null,'Root below a deck',p)
    check((land.city.parcel?.clearance(s,z)??99)>d,'Root on a plinth',p)
    if(p.r!=null)trees++
  }
  check(minimum>0,'Protected footprint',minimum)
  return {steps,blocked,minimum,trees}
}

function contact(app,banks){
  const {stones,reeds}=banks.plan
  const matrix=new T.Matrix4(),pos=new T.Vector3(),q=new T.Vector3()
  let min=0,max=0,submerged=0,checked=0,above=0,floating=0,high=0
  for(const p of [...stones,...reeds]){
    const specimen=banks.group.children[p.id*3].geometry
    const vertex=specimen.attributes.position
    matrix.fromArray(p.matrix)
    let low=99,top=-99
    for(let j=0;j<vertex.count;j++){
      // Dry leaves bend past the horizontal, sometimes below root
      // height. V encodes growth distance, so only V<=0 is a leaf foot.
      if(p.id>=8&&specimen.attributes.uv.getY(j)>0)continue
      pos.fromBufferAttribute(vertex,j).applyMatrix4(matrix)
      toSHZ(pos,q)
      const signed=q.y-app.land.height(q.x,q.z)
      low=Math.min(low,signed);top=Math.max(top,signed)
      min=Math.min(min,signed)
      if(p.id<8)max=Math.max(max,signed)
      checked++
    }
    if(p.id>=8&&top>.01)above++
    if(p.id>=8)high=Math.max(high,top)
    if(low>=0)floating++
    if(p.id<8&&p.h< -2.50)submerged++
  }
  let roots=0,clearance=-99
  for(const {s,z,id,rootSize,seatY,foot} of banks.plan.trees){
    const height=seatY-(id==='shrub'?.46:.34)*rootSize
    for(let i=0;i<64;i++){
      const a=i*Math.PI/32
      const floor=app.land.height(s+Math.sin(a)*foot,z+Math.cos(a)*foot)
      roots++
      clearance=Math.max(clearance,height-floor)
    }
  }
  const result={checked,min,max,submerged,floating,above,high,roots,clearance}
  check(clearance<.001,'Exposed woody root ends',result)
  check(!floating&&!above,'Unseated specimens',result)
  return result
}

function walking(app,banks){
  const {land,user,world}=app
  const totals={down:0,up:0,blocked:0,wet:0,flights:0,approaches:0,arrived:0}
  const stepsSinceLast=n=>n%13!==1
  let moved=false,attempts=0
  for(const {run} of land.survey.quay.riparian.lines){
    for(const {s,z,tx,tz} of run){
      if(room(s,z)<18.6)continue
      const p=new T.Vector3(s-11*tz,0,z+11*tx)
      p.y=land.height(p.x,p.z)
      let step=11
      for(;step>=0;step-=.075){
        const x=p.x,y=p.y,t=p.z
        p.x=s-step*tz;p.z=z+step*tx
        if(!world.support(p,x,y,t)){
          check(land.height(p.x,p.z)<-1.975,'Unexpected dry bank obstacle',{x,y,t})
          totals.wet++;break
        }
        totals.down++
      }
      for(step+=.075;step<=11;step+=.075){
        const x=p.x,y=p.y,t=p.z
        p.x=s-step*tz;p.z=z+step*tx
        if(!world.support(p,x,y,t)){totals.blocked++;break}
        totals.up++
      }
      if(stepsSinceLast(++attempts))continue
      user.pose(p.toArray(),Math.atan2(-tz,tx),-.24)
      for(let i=0;i<250;i++)user.tick(1/60,{x:0,z:-1,run:true},world,true)
      totals.approaches++
      check(user.p.y>=-1.975&&Math.abs(user.p.y-land.height(user.p.x,user.p.z))<.0001,
        'Runner beneath grade',user.p.toArray())
      if(user.p.y>-1.7)continue
      totals.arrived++
      if(moved)continue
      // Step back from the soft water stop. Landing rejects the last
      // six millimetres of vertical clearance used as a walking margin.
      for(let i=0;i<20;i++)user.tick(1/60,{x:0,z:1,run:false},world,true)
      const before=user.p.clone()
      check(user.fly(true,world),'Unable to start flight')
      for(let i=0;i<20;i++)user.tick(1/60,{x:0,z:0,vertical:1,run:false},world,true)
      check(user.fly(false,world),'Unable to land above the bank')
      check(user.p.distanceTo(before)<.1,'Unexpected landing movement',user.p.distanceTo(before))
      totals.flights++
      moved=true
    }
  }
  check(!totals.blocked&&totals.down>10000&&totals.wet>150&&totals.flights,'Motion probes',totals)
  return totals
}

function differences(a,b){
  let delta=0,peak=0,darker=0,brighter=0
  for(let i=0;i<a.length;i+=4){
    const change=.2126*(b[i]-a[i])+.7152*(b[i+1]-a[i+1])+.0722*(b[i+2]-a[i+2])
    delta+=Math.abs(change);peak=Math.max(peak,Math.abs(change))
    if(change>8)brighter++
    if(change< -8)darker++
  }
  const pct=v=>Math.round(4e4*v/a.length)*.0001
  return {delta:pct(delta),peak:Math.round(peak),dark:pct(darker),bright:pct(brighter)}
}
function lightStudy({app,banks,aim,draw}){
  const gl=app.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
  const read=()=>{
    const image=new Uint8Array(w*h*4)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,image)
    return image
  }
  aim('water');draw();draw()
  const day=read()
  draw()
  const stable=differences(day,read())
  const shared=banks.group.children.at(-1).material.uniforms
  const clock=shared.uTime
  let wind
  try{
    shared.uTime={value:clock.value+1.3}
    draw()
    wind=differences(day,read())
  }finally{shared.uTime=clock}
  const normal=shared.uMineral.value
  let response
  try{
    const neutral=new T.DataTexture(new Uint8Array([128,128,196,255]),1,1)
    neutral.needsUpdate=true
    shared.uMineral.value=neutral
    draw();response=differences(day,read())
    neutral.dispose()
  }finally{shared.uMineral.value=normal}
  aim('sunrise');draw();draw()
  const sunrise=differences(day,read())
  aim('night');draw();draw()
  const after=differences(day,read())
  const study={stable,wind,response,sunrise,after}
  check(wind.peak>20&&wind.delta>stable.delta+.005,'No visible reed movement',study)
  check(response.peak>5&&response.delta>stable.delta,'Rock normal field absent',study)
  check(sunrise.delta>4&&after.delta>12,'Missing day transition',study)
  return study
}

function tiers({app,banks,aim,draw}){
  aim('water')
  const camera=app.camera.clone(),stats=[]
  for(const tier of [0,1,2,3]){
    banks.setQuality(tier)
    banks.update(camera)
    stats.push(banks.stats.triangles)
  }
  check(stats[0]>0&&stats.every((n,i)=>i===0||n>stats[i-1]),'Quality transitions',stats)
  banks.setQuality(app.settings.tier)
  let blends=0,errors=0,maxJump=0,last=0
  for(let i=0;i<90;i++){
    camera.position.y+=.41
    camera.updateMatrixWorld(true)
    banks.update(camera)
    const makeup=new Map()
    for(const mesh of banks.group.children){
      for(let j=0;j<mesh.count;j++){
        const amount=mesh.instanceColor.getX(j)
        if(Math.abs(amount)>.99999)continue
        const q=mesh.instanceMatrix.array
        const key=q[j*16+12]+','+q[j*16+14]
        if(makeup.has(key)){
          if(Math.abs(Math.abs(amount)+Math.abs(makeup.get(key))-1)>.00001)errors++
          blends++
        }
        makeup.set(key,amount)
      }
    }
    if(last)maxJump=Math.max(maxJump,Math.abs(last-banks.stats.active))
    last=banks.stats.active
  }
  check(blends>50&&!errors,'Split coverage', {blends,errors})
  draw()
  return {stats,blends,errors,maxJump}
}

async function timeFrames({app,banks,aim,draw},name){
  const {renderer,camera,time}=app
  const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const cpu=[],test=camera.clone()
  aim(name)
  draw();draw();draw()
  test.copy(camera)
  for(let i=0;i<47;i++){
    test.position.x=camera.position.x+.993*Math.cos(i*.831)
    test.position.z=camera.position.z+.993*Math.sin(i*.831)
    test.updateMatrixWorld(true)
    const start=performance.now()
    banks.update(test)
    cpu.push(performance.now()-start)
  }
  draw()
  const result={cpu:summarize(cpu),triangles:banks.stats.triangles,instances:banks.stats.active}
  time.snap=false
  if(!ext)return result
  const before=renderer.renderBufferDirect,frames=[]
  let frame
  const read=()=>{
    for(const list of frames)for(const stamp of list){
      if(!stamp.query||!gl.getQueryParameter(stamp.query,gl.QUERY_RESULT_AVAILABLE))continue
      stamp.ms=gl.getQueryParameter(stamp.query,gl.QUERY_RESULT)/1e6
      gl.deleteQuery(stamp.query);stamp.query=null
    }
    return frames.every(list=>list.every(s=>!s.query))
  }
  try{
    renderer.renderBufferDirect=function(camera,scene,shape,material,object,group){
      if(!(object.parent===banks.group||object.parent===banks.channel?.k?.group||object.name.startsWith('Riverbank • ')))return before.apply(this,arguments)
      const query=gl.createQuery()
      frame.push({name:object.name,query})
      gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
      try{return before.apply(this,arguments)}
      finally{gl.endQuery(ext.TIME_ELAPSED_EXT)}
    }
    for(let j=0;j<81;j++){
      frame=[]
      frames.push(frame)
      time.elapsed+=.016
      camera.position.x+=.031
      camera.updateMatrixWorld(true)
      draw()
      if(j%3===0){await new Promise(r=>requestAnimationFrame(r));read()}
    }
    for(let j=0;j<180&&!read();j++)await new Promise(r=>requestAnimationFrame(r))
    check(read()&&!gl.getParameter(ext.GPU_DISJOINT_EXT),'Disjoint bank timer')
    result.gpu=summarize(frames.map(list=>list.reduce((total,s)=>total+s.ms,0)))
    result.draws=summarize(frames.map(list=>list.length))
  }finally{
    renderer.renderBufferDirect=before
    for(const list of frames)for(const stamp of list)if(stamp.query)gl.deleteQuery(stamp.query)
  }
  return result
}

export async function verify(options){
  const {app,banks,perf}=options
  const result={bounds:boundary(app,banks?.plan)}
  if(banks){
    result.contact=contact(app,banks)
    if(banks.plan.gardens)result.channel=channelAudit(app)
    result.motion=walking(app,banks)
    result.light=lightStudy(options)
    result.lod=tiers(options)
    if(perf){
      result.cost={}
      for(const name of ['water','bend','east','high'])result.cost[name]=await timeFrames(options,name)
    }
  }
  return result
}

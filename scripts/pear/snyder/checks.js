// Browser-only probes for the real orchard scene. The control sample
// suppresses only the submillimetre depth receiver, in the same draw path.
import * as T from 'three'
import {SNYDER} from '../../../src/pear/snyder.js'

function check(test,message,data){
  if(!test)throw Error(message+' '+JSON.stringify(data))
}

function watch(gl){
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
  const width=Math.floor(.492*Math.min(w,h))
  const pixels=new Uint8Array(width*width*4)
  gl.readPixels((w-width)>>1,(h-width)>>1,width,width,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  check(!gl.getError(),'Pixel read failed')
  return pixels
}
function compare(a,b){
  const light=(p,j)=>.2126*p[j]+.7152*p[j+1]+.0722*p[j+2]
  let delta=0,brighter=0,darker=0,peak=0,ma=0,mb=0
  for(let j=0;j<a.length;j+=4){
    const x=light(a,j),y=light(b,j)
    ma+=x;mb+=y
    delta+=Math.abs(x-y)
    if(y>x+6)brighter++
    if(x>y+6)darker++
    peak=Math.max(peak,Math.abs(x-y))
  }
  const avg=x=>Math.round(4000*x/a.length)*.001
  return {a:avg(ma),b:avg(mb),delta:avg(delta),brighter:avg(brighter),darker:avg(darker),peak:Math.round(peak)}
}
function rounded(v){return v.toArray().map(c=>Math.round(1e6*c)*.001)}
function position(bee){
  return new T.Vector3().setFromMatrixPosition(bee.matrixWorld)
}

export async function validatePlant({app,plant,aim,at,draw,profile}){
  const {camera,rig,renderer,time,actions,settings}=app
  const gl=renderer.getContext()
  const result={}
  const cold=aim('first-pear',true)
  draw()
  check(cold.selected==='first-pear'&&cold.projected==='first-pear','First bloom not selected',cold)
  check(Math.hypot(...cold.centre)<.00001&&camera.position.distanceTo(at(SNYDER.eye))<1e-5,'Drift during approach',cold)
  const focal=camera.position.distanceTo(at(SNYDER.anthers))
  check(Math.abs(cold.focus.distance-focal)<1e-6,'Lens focus',focal)
  for(let j=1;j<cold.frames.length;j++)
    check(cold.frames[j][0]<cold.frames[j-1][0]&&cold.frames[j][1]<=cold.frames[j-1][1],'Inspection path',cold.frames)
  actions.zoom(.183)
  actions.look(-.012,.017)
  actions.frame(.12,67)
  draw()
  check(camera.fov<cold.frames.at(-1)[1]&&Math.abs(actions.focus.pan)>.001,'Zoom and pan failed')
  actions.back()
  for(let j=0;j<7;j++)actions.frame(.1,67)
  check(!actions.focus&&camera.fov===67,'Inspection return')
  result.enter=cold

  aim('day')
  draw();draw()
  const petal=plant.group.children.find(m=>m.isMesh&&m.material.uniforms.uPart.value===1)
  const shared=petal.material.uniforms
  check(shared.uPetalAmount.value>.9&&plant.stats.shadowSize>=384,'Receiver disabled at close range',plant.stats)
  const day=watch(gl)
  draw()
  const baseline=watch(gl)
  result.noise=compare(day,baseline)
  const swaps=[]
  plant.group.traverse(m=>{
    if(!m.isMesh)return
    const u=m.material.uniforms
    if(swaps.some(([other])=>other===u))return
    swaps.push([u,u.uPetalAmount])
    u.uPetalAmount={value:0}
  })
  try{
    draw()
    result.localShadows=compare(baseline,watch(gl))
  }finally{
    for(const [u,v] of swaps)u.uPetalAmount=v
  }
  check(result.localShadows.peak>19&&result.localShadows.brighter>=.001,'Stamen shadow signal',result)
  const breeze=shared.uBreeze.value.clone()
  time.elapsed+=1.59
  draw()
  const wind=shared.uBreeze.value
  result.breeze={from:rounded(breeze),to:rounded(wind),image:compare(baseline,watch(gl))}
  check(breeze.distanceTo(wind)>.0001&&wind.length()<.00145,'Wind displacement',result.breeze)
  aim('morning')
  draw()
  const open=shared.uOpening.value
  result.sunrise=compare(baseline,watch(gl))
  check(open>0&&open<.986&&result.sunrise.delta>4,'Petal opening at sunrise',open)
  aim('night')
  time.elapsed=11.471
  draw()
  result.night=compare(baseline,watch(gl))
  check(!plant.stats.visiting&&plant.stats.shadowSize===0&&result.night.a>result.night.b+15,'Night lighting',result.night)

  aim('flight')
  draw()
  const wing=plant.stats.wing,approach=position(plant.bee)
  check(plant.stats.visiting&&wing>.83,'Inbound beat',plant.stats)
  aim('bee')
  draw()
  const landed=position(plant.bee)
  const bloom=at(SNYDER.flower),arrival=landed.distanceTo(bloom)
  check(plant.stats.visiting&&plant.stats.wing===0&&arrival<.012&&arrival>.006,'Landing',arrival)
  time.elapsed=13.721
  draw()
  const leave=position(plant.bee)
  check(plant.stats.visiting&&plant.stats.wing>.89&&leave.distanceTo(bloom)>.05,'Departure',plant.stats)
  const membrane=plant.bee.children[1],distance=membrane.children[0]
  check(distance.geometry===membrane.geometry&&distance.material.uniforms===membrane.material.uniforms,
    'Optical pass uses different wings')
  check(distance.visible===(settings.tier>0)&&!distance.material.depthWrite,'Wing distance gating',settings.tier)
  result.visitor=[approach,landed,leave].map(p=>rounded(p.sub(bloom)))
  time.elapsed=14.251
  draw()
  check(!plant.stats.visiting&&plant.stats.wing===0,'Bee ongoing after departure',plant.stats)

  aim('day')
  const test=camera.clone(),p=at(SNYDER.flower)
  test.fov=57.621
  test.aspect=16/9
  test.updateProjectionMatrix()
  rig.set(time.hour,time.elapsed)
  const sizes=[]
  for(const tier of [0,1,2,3]){
    plant.setQuality(tier)
    plant.update(camera)
    sizes.push(plant.stats.shadowSize)
  }
  check(sizes.join(',')==='384,512,768,1024','Compact and high shadow targets',sizes)
  result.targets=sizes
  plant.setQuality(2)
  const levels=[]
  for(const d of [.38,3.27,8,15,56,139]){
    test.position.copy(p);test.position.z+=d
    test.updateMatrixWorld()
    const {draws,triangles,shadowSize}=plant.update(test)
    levels.push([d,draws,triangles,shadowSize])
  }
  check(levels.map(v=>v[1]).join(',')==='2,4,2,4,2,0','Geometry levels',levels)
  check(levels[0][2]>levels[2][2]&&levels[2][2]>levels[4][2]&&levels[5][2]===0,'Triangle ordering',levels)
  check(levels.slice(1).every(v=>v[3]===0),'Far receiver leakage',levels)
  result.levels=levels
  plant.setQuality(settings.tier)
  draw();draw()
  if(profile){
    result.timing={}
    for(const name of ['day','bee','approach']){
      aim(name)
      draw();draw()
      result.timing[name]=await gpu(renderer,draw)
    }
  }
  result.error=gl.getError()
  check(!result.error,'WebGL state',result.error)
  return result
}

// Interpose on individual draw calls only in this isolated test tab.
// Include both the blossom pass and cutout shadows in the sum.
async function gpu(renderer,draw){
  const gl=renderer.getContext()
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if(!ext)return {supported:false}
  const before=renderer.renderBufferDirect
  const frames=[]
  let frame
  function read(){
    for(const list of frames){
      for(const stamp of list){
        if(stamp.query&&gl.getQueryParameter(stamp.query,gl.QUERY_RESULT_AVAILABLE)){
          stamp.ms=gl.getQueryParameter(stamp.query,gl.QUERY_RESULT)/1e6
          gl.deleteQuery(stamp.query);stamp.query=null
        }
      }
    }
    return frames.every(list=>list.every(s=>!s.query))
  }
  try{
    renderer.renderBufferDirect=function(camera,scene,shape,material,object,group){
      if(!material.name.startsWith('Snyder · ')&&!(object.parent?.name==='Osmia • wings'))
        return before.apply(this,arguments)
      const query=gl.createQuery()
      frame.push({name:material.name,query})
      gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
      try{return before.apply(this,arguments)}
      finally{gl.endQuery(ext.TIME_ELAPSED_EXT)}
    }
    for(let j=0;j<21;j++){
      frame=[]
      frames.push(frame)
      draw()
      if(j%4===0){await new Promise(r=>requestAnimationFrame(r));read()}
    }
    for(let j=0;j<180&&!read();j++)await new Promise(r=>requestAnimationFrame(r))
    check(read()&&!gl.getParameter(ext.GPU_DISJOINT_EXT),'Disjoint GPU timer')
    const samples=frames.map(list=>list.reduce((total,s)=>total+s.ms,0)).sort((a,b)=>a-b)
    return {msec:'Snyder draw calls only',median:samples[10],p90:samples[18],n:samples.length,calls:frames.at(-1).map(s=>s.name)}
  }finally{
    renderer.renderBufferDirect=before
    for(const list of frames)for(const stamp of list)if(stamp.query)gl.deleteQuery(stamp.query)
  }
}

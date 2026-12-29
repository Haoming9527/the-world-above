import {toXYZ,toSHZ,upAt} from '../../src/base/space.js'

const locations={
  east:[6.27,-63.1,1.62,11,-67,.7,9],
  west:[-9.2,-58.12,1.62,-11.6,-62,.4,10.35],
  lawn:[27,-80,1.62,28,-82,.18,10.35],
  path:[7.3,-79,1.62,7.71,-85,.12,13.55],
  quay:[111,-126,1.62,121,-129,.4,8.1],
  tracks:[-1312,4832,1.62,-1327,4835,NaN,11.5],
  wet:[220.5,172,1.57,223.2,177,-1.34,9.5],
  mud:[222.3,175,1.62,225.8,178,-2.01,10.55],
  daisy:[24.6,-79,.58,24.5,-80,.12,11.25],
  plate:[17,-88,.32,17,-89,.12,8.46],
  sun:[12,-73,1.62,11,-78,.73,6.53],
  dusk:[13,-64,1.62,8,-60,.43,17.55],
  night:[7.76,-62,1.62,11,-65,.36,22],
  meadow:[-252,-117,1.62,-249,-121,.42,11.5],
  flight:[23,-94,7.6,19,-90,0,15],
  verge:[7.285,-67.32,1.62,9.35,-76,.759,8.32],
  pit:[8.51,-76.85,1.62,10.41,-78,.19,9.5],
  strip:[9.16,-84.25,.72,10.18,-89,.375,15],
  stock:[31.659,-78.86,.83,32,-80,.411,15.46],
  hero:[30.25,-73.52,1.62,32,-80,2.764,9.92],
  orchard:[26.2,-84.64,1.62,34.6,-99.33,2.02,8.22],
  pearDawn:[34.6,-73.74,1.63,32.05,-80,2.713,6.53],
  graft:[32.115,-78.806,1.637,32.026,-79.365,1.356,15.14],
  spur:[32.777,-77.26,1.685,32.756,-77.514,1.67,13.13],
  shoot:[32.39,-76.86,1.69,32.56,-77.96,1.798,16.12],
  scion:[33.211,-80.05,1.92,32.731,-80.046,1.593,15.42],
  pearNight:[29.99,-75.23,1.66,32,-80,2.35,21.56]
}
export async function harness(app,{empty=false,verge=false,orchard=false}={}){
  const {camera,land,renderer,time,scene}=app
  const gl=renderer.getContext()
  const hardware=gl.getExtension('WEBGL_debug_renderer_info')
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const options={
    quality:app.settings.tier,
    exclude:[[-34,-58.275,34,12.2],[-66,-58.275,69,-37.764],[-7.064,-118,7.064,-58.275],[-190.02,-132,110.03,-118]],
    lawn:[[-224,-132,174,152]]
  }
  const herbs=empty?null:app.herbs
  if(!empty&&!herbs)throw Error('Understory not installed')
  if(empty&&app.herbs)app.herbs.group.removeFromParent()
  // Optional placement exercise for the public inverse mask. The page
  // closes after the checks, leaving the production layout untouched.
  let pits=0
  if(verge){
    for(let j=0;j<7;j++){
      const s=10.05,z=-67-9.63*j
      if(!herbs.allows(s,z,.49,10.5))continue
      app.woods.plant(j%3?'plane':'pine',s,z,{size:.64+.036*(j%3),theta:j*2.399})
      herbs.verge({s,z,r:1.72})
      for(let i=0;i<5;i++){
        const a=j*1.372+i*2.3999,x=s+1.12*Math.cos(a),y=z+1.41*Math.sin(a)
        if(herbs.allows(x,y,.29)){
          app.woods.plant(i===1?'shrub':'grass',x,y,{size:.537+.058*(i%3),theta:i*1.09})
        }
      }
      pits++
    }
    herbs.verge({s:10.32,z:-88.18,width:2.07,depth:8.6,angle:.187})
    app.woods.commit()
  }
  let pears
  if(orchard&&!app.orchard){
    const {createPears,PEARS}=await import('../../src/pear/index.js')
    const quality=app.settings.tier
    pears=await createPears(app.depot,app.rig,{quality,clouds:app.clouds,shadows:app.shadows})
    scene.add(pears.group)
    function put(s,z,angle,h,kind){
      const base=land.height(s,z),r=PEARS[kind].trunk*h/PEARS[kind].height
      if(!herbs.allows(s,z,r+.17,h))return
      app.barriers.post(s,z,r,base-.31,base+h*.62)
      herbs.verge({s,z,r:.5+r})
      pears.add(toXYZ(s,base,z),angle,h,kind)
    }
    put(32,-80,0,5.6,0)
    for(let j=0;j<5;j++)for(let i=0;i<5;i++){
      const k=i+j*5
      put(32+7.72*(i-2)+.241*Math.cos(k),-87.15-6.38*j+.23*Math.sin(k),
        k*2.399,2.63+2.15*(.5+.5*Math.sin(k*234.171)),1+k%3)
    }
    pears.commit()
  }
  const info=()=>({
    pits,pears:pears?.stats.total,
    renderer:hardware&&gl.getParameter(hardware.UNMASKED_RENDERER_WEBGL),
    size:[gl.drawingBufferWidth,gl.drawingBufferHeight],
    tier:app.settings.tier,samples:app.view.target.samples,timer:!!timer,
    frames:app.ward?.access?.spaces?.length,barriers:app.barriers.items.length,
    heavy:app.barriers.huge.length,ways:!!app.ways,parcels:!!land.city.parcel
  })
  const setCamera=([s,z,height,ts,tz,h,hour])=>{
    time.choose(hour,0);time.elapsed=12.65
    time.snap=time.meter=true
    toXYZ(s,land.height(s,z)+height,z,camera.position)
    upAt(s,camera.up)
    camera.lookAt(toXYZ(ts,Number.isFinite(h)?h:land.height(ts,tz)-3.84,tz))
    camera.updateMatrixWorld()
  }
  const draw=()=>{
    pears?.update(camera)
    app.draw(0)
  }
  const capture=name=>{
    const pose=locations[name]
    if(!pose)throw Error('No pose '+name)
    setCamera(pose)
    draw();draw()
    return {eye:toSHZ(camera.position).toArray(),error:gl.getError(),...herbs?.stats}
  }
  async function measure(){
    if(!timer)throw Error('Requires EXT_disjoint_timer_query_webgl2')
    const count=36
    const results={}
    let row=null
    function begin(key){
      if(!row)return
      const q=gl.createQuery()
      gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
      row.queries.push({key,q})
    }
    function end(){if(row)gl.endQuery(timer.TIME_ELAPSED_EXT)}
    for(let k=0;k<herbs.group.children.length;k++){
      const mesh=herbs.group.children[k]
      mesh.onBeforeRender=()=>begin(k)
      mesh.onAfterRender=end
      mesh.onBeforeShadow=()=>begin(k+herbs.group.children.length)
      mesh.onAfterShadow=end
    }
    const percentile=(values,p)=>+values.slice().sort((a,b)=>a-b)[Math.floor(p*(values.length-1))].toFixed(4)
    const stats=values=>[percentile(values,.5),percentile(values,.95),Math.max(...values)]
    for(const location of ['path','lawn','meadow','wet','flight']){
      const pose=locations[location]
      const measured=[]
      for(let j=-7;j<count;j++){
        const v=j*(location==='flight'?.37:.072)
        const [s,z,h,ts,tz,y,hour]=pose
        setCamera([s+v,z+.11*v,h,ts+v,tz+.11*v,y,hour])
        time.elapsed+=j/60
        time.snap=false
        app.ways?.update(camera)
        land.ground.updateLOD(camera.position)
        const t=performance.now()
        herbs.update(camera)
        const update=performance.now()-t
        if(j>=0)row={update,queries:[],triangles:herbs.stats.triangles,prepared:herbs.stats.prepared}
        app.draw(0)
        if(row)measured.push(row)
        row=null
      }
      gl.flush()
      const last=measured.at(-1).queries.at(-1)
      if(last){
        while(!gl.getQueryParameter(last.q,gl.QUERY_RESULT_AVAILABLE)){
          await new Promise(done=>setTimeout(done,8))
        }
      }
      if(gl.getParameter(timer.GPU_DISJOINT_EXT))throw Error('Disjoint timer')
      const calls=measured.map(record=>{
        const durations=new Array(2*herbs.group.children.length).fill(0)
        for(const {key,q} of record.queries){
          durations[key]+=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
          gl.deleteQuery(q)
        }
        return durations
      })
      const gpu=calls.map(values=>values.reduce((a,b)=>a+b,0))
      const changes=measured.filter(r=>r.prepared)
      const report=results[location]={
        draws:measured.at(-1).queries.length,
        triangles:stats(measured.map(r=>r.triangles)),
        medianByPass:calls[0].map((_,k)=>percentile(calls.map(v=>v[k]),.5)),
        medianAnd95:stats(gpu),
        cpu:stats(measured.map(r=>r.update)),
        preparation:changes.length?stats(changes.map(r=>r.update)):null,
        glError:gl.getError()
      }
      console.log('gpu '+location,JSON.stringify(report))
    }
    return results
  }
  async function validate(){
    const tests=await import('./validation.js')
    return tests.validate({app,herbs,options,locations,setCamera,draw})
  }
  return {info,capture,measure,validate,dispose(){pears?.dispose();if(empty&&app.herbs)scene.add(app.herbs.group)}}
}

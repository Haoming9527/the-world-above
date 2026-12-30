// Measure only leaves that survive the normal camera, depth and display path.
// Removing the colour geometry must leave casting, time and exposure intact.
import {launch} from '../../tests/browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {gardensAtTheBend} from '../../src/land/estate/yards/bend.js'
import {toXYZ} from '../../src/base/space.js'

const output=process.argv.slice(2).find(s=>!s.startsWith('--'))||'../scratch/terrace-site'
const check=process.argv.includes('--check')
const touch=process.argv.includes('--touch')
const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?0:2)
const views={
  loggia:[-.19952,53.9905,-4.72858,-.07403146,.17561771,6.30142],
  west:[-122,35,-213,-208,-399,-.173,6.30142],
  east:[132,32,-196,215,-338,-.18,6.30142],
  bay:[190.451,13.5,-224.452,230.46,-334.82,-.127,6.302],
  express:[303,31,-323,356,-401,-.218,6.301],
  noon:[303,31,-323,356,-401,-.218,12.3],
  approach:[140,43,-220,297,-404,-.148,9.4],
  sunset:[140,43,-220,297,-404,-.148,16.52],
  workyard:[282,3.7,-410,308,-403,-.172,9.23],
  backStreet:[273.152,.1152,-370.645,262.675,-393.734,-.142,8.12],
  inlet2:[340.378,6.6,-364.564,341.838,-362.957,-.471,9.05],
  orchard:[-127,18,-339,-130.7,-368.53,-.612,7.451]
}
const {page,browser,errors}=await launch({width:touch?390:1920,height:touch?844:1080,dpr:touch?2:1,touch,url,wait:false})
try{
  await page.waitForFunction(()=>window.app,null,{timeout:150000})
  await mkdir(output,{recursive:true})
  const plots=[]
  gardensAtTheBend({plant:(kind,s,z,{size})=>{if(kind==='shrub')plots.push({s,z,size})}})
  const roots=await page.evaluate(plots=>[
    ...plots.map(r=>({...r,band:'strand',h:app.land.height(r.s,r.z)})),
    ...app.land.city.service.planting.beds.filter(p=>!p.tree).map(r=>({...r,band:'express',h:r.h-.041*r.size}))
  ],plots)
  const plants=roots.map(({s,z,h,size,band})=>{
    const {x,y}=toXYZ(s,h,z)
    return {x:Math.fround(x),y:Math.fround(y),z:Math.fround(z),size,band}
  })
  const info=await page.evaluate(()=>{
    const {renderer:r,view,settings,home}=app
    settings.adaptive=false;home.state.slide=1
    const gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
    return {gpu:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
      buffer:[r.domElement.width,r.domElement.height],samples:view.target.samples}
  })
  const results={info,plots:plots.length,service:roots.length-plots.length,views:{}}
  for(const [name,view] of Object.entries(views)){
    if(process.env.VIEWS&&!process.env.VIEWS.split(',').includes(name))continue
    const result=await page.evaluate(({view,plants,touch})=>{
      const {renderer:r,woods:{grove},camera,user,time,draw,shadows,view:display}=app
      const [x,h,z]=view
      const [yaw,pitch,hour]=view.length===6?view.slice(3):[Math.atan2(x-view[3],z-view[4]),...view.slice(5)]
      if(!touch)camera.fov=57.79119
      camera.updateProjectionMatrix()
      time.freeze=true;time.meter=true;time.snap=true
      time.hour=hour;time.elapsed=6.74167
      user.pose([x,h,z],yaw,pitch);user.align(0,true)
      shadows.dirty()
      for(let i=0;i<5;i++)draw(0)
      const meter=new Uint8Array(4)
      r.readRenderTargetPixels(display.transport.meter,0,0,1,1,meter)
      const gain=2**((meter[0]+meter[1]/255)*8/255-3)
      time.meter=false;display.u.uGain.value=gain
      const canvas=r.domElement,{width:w,height:H}=canvas
      const ctx=new OffscreenCanvas(w,H).getContext('2d',{willReadFrequently:true})
      const read=()=>{draw(0);ctx.drawImage(canvas,0,0);return ctx.getImageData(0,0,w,H).data}
      const metric=(a,b)=>{
        let total=0,peak=0,pixels=0,strong=0,red=0,green=0,blue=0
        for(let i=0;i<a.length;i+=4){
          const dr=a[i]-b[i],dg=a[i+1]-b[i+1],db=a[i+2]-b[i+2]
          const m=Math.max(Math.abs(dr),Math.abs(dg),Math.abs(db))
          red+=dr;green+=dg;blue+=db
          total+=m;peak=Math.max(peak,m);pixels+=+(m>1);strong+=+(m>10)
        }
        return {total,peak,pixels,strong,red,green,blue}
      }
      const first=read(),before=read()
      const photo=canvas.toDataURL()
      const counts={calls:r.info.render.calls,triangles:r.info.render.triangles,grove:{...grove.stats}}
      const key=(x,y,z)=>x+','+y+','+z
      const targets=new Map(plants.map(p=>[key(p.x,p.y,p.z),p]))
      const drops={express:[],strand:[],casters:[]}
      for(const group of [grove.group,shadows.scene])for(const mesh of group.children){
        if(!mesh.visible||!mesh.instanceMatrix||!mesh.geometry.name.startsWith('shrub')||!mesh.material.colorWrite)continue
        const buffer=mesh.instanceMatrix,cast=group===shadows.scene
        for(let i=0;i<mesh.count;i++){
          const off=i*16+12,a=buffer.array,point=targets.get(key(a[off],a[off+1],a[off+2]))
          if(!point&&mesh.geometry.name==='shrub-border')throw Error('A distance shell escaped the surveyed beds')
          if(!point)continue
          const keep=cast?1:Math.abs(mesh.instanceColor.array[3*i])
          drops[cast?'casters':point.band].push({buffer,off,x:a[off],kind:mesh.geometry.name,keep})
        }
      }
      function difference(items,cast=false){
        const updates=new Set()
        const lod={}
        for(const {buffer,off,kind,keep} of items){
          buffer.array[off]=1e6;updates.add(buffer)
          lod[kind]=(lod[kind]??0)+keep
        }
        for(const attr of updates)attr.needsUpdate=true
        if(cast&&items.length)shadows.dirty()
        const image=read()
        for(const {buffer,off,x} of items){
          if(buffer.array[off]!==1e6)throw Error('Instance update during measurement')
          buffer.array[off]=x
        }
        for(const attr of updates)attr.needsUpdate=true
        if(cast&&items.length)shadows.dirty()
        return {submitted:items.length,lod,signal:metric(before,image)}
      }
      const bands={express:difference(drops.express),strand:difference(drops.strand)}
      const casters=difference(drops.casters,true)
      const control=metric(before,read())
      const error=r.getContext().getError()
      return {photo,yaw,pitch,hour,gain,fov:camera.fov,counts,bands,casters,repeat:metric(first,before),control,error}
    },{view,plants,touch})
    const {photo,...stats}=result
    if(process.argv.includes('--gpu')){
      stats.timing=await page.evaluate(async()=>{
        const {meterShrubs}=await import('/scripts/grove/terrace-timer.js')
        return meterShrubs()
      })
      console.table(stats.timing.summary)
    }
    results.views[name]=stats
    console.log(name,stats.counts.grove.draws,stats.counts.grove.triangles,
      ...[...Object.values(stats.bands),stats.casters].map(b=>b.submitted+'/'+b.signal.pixels+'/'+b.signal.strong),
      stats.control.total)
    await writeFile(output+'/'+name+'.png',Buffer.from(photo.split(',')[1],'base64'))
    assert.equal(result.error,0)
    if(check)assert(stats.control.strong<10&&stats.repeat.strong<10,'Unstable control at '+name)
    if(check&&name==='noon')assert(stats.casters.signal.strong>1000,'Expected a cast shadow at noon')
    if(check&&(name==='approach'||(!touch&&name==='loggia'))){
      for(const {lod,signal} of Object.values(stats.bands)){
        assert(lod['shrub-border']>(touch?100:250),'Incomplete bed at '+name)
        assert(signal.strong>Math.max(100,10*stats.control.strong),'Bed is hidden at '+name)
      }
    }
  }
  if(check||process.argv.includes('--inventory')){
    // Replay culling after the photos. The control edition can emit its
    // same close inventory using --inventory without the distance shell.
    const inventory=await page.evaluate(({plants,check})=>{
      const {camera,woods:{grove}}=app
      const probe=camera.clone(false)
      probe.fov=10;probe.aspect=1;probe.updateProjectionMatrix()
      const batches=grove.group.children.filter(m=>m.material.colorWrite&&m.geometry.name.startsWith('shrub'))
      function read({x,y,z,size},far){
        const aim=y+.88*size
        probe.position.set(x,aim,z+(far?187:.85*size))
        probe.lookAt(x,aim,z)
        grove.update(probe)
        for(const mesh of batches){
          if(!mesh.visible)continue
          const a=mesh.instanceMatrix.array,c=mesh.instanceColor.array
          for(let j=0;j<mesh.count;j++){
            const k=j*16
            if(a[k+12]!==x||a[k+13]!==y||a[k+14]!==z)continue
            const shape=mesh.geometry.name,t=c[3*j+1]
            if(c[3*j]!==1||(far?shape!=='shrub-border':!/^shrub[01]-0$/.test(shape)))
              throw Error('Unexpected layer '+shape+' at '+[x,y,z])
            const variant=far?+(t>1.5):+shape[5]
            return {matrix:Array.from(a.subarray(k,k+16)),variant,age:far?t-variant*3:t+2,shade:c[3*j+2]}
          }
        }
        throw Error('Lost a scheduled root at '+[x,y,z])
      }
      return plants.map(p=>{
        const close=read(p,false)
        if(check){
          const far=read(p,true)
          if(far.variant!==close.variant||far.shade!==close.shade||Math.abs(far.age-close.age)>5e-7||
             far.matrix.some((v,j)=>v!==close.matrix[j]))throw Error('Root changed at '+JSON.stringify(p))
        }
        return {band:p.band,...close}
      })
    },{plants,check})
    console.log(inventory.length,'physical roots',check?'verified against distance shells':'recorded')
    await writeFile(output+'/roots.json',JSON.stringify(inventory)+'\n')
  }
  await writeFile(output+'/report.json',JSON.stringify(results,null,2)+'\n')
  assert.deepEqual(errors,[])
}finally{await browser.close()}

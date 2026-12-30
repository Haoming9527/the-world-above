// Probe local contact in the live room. CONTROL optionally names an earlier
// src/view/contact.js to compare in alternating GPU timer pairs.
import {launch} from '../../tests/browser.mjs'
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
const url=process.env.WORLD_URL||'http://127.0.0.1:5178/'
const touch=process.argv.includes('--touch')
const out=resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))||'../private/checks/lacquer',touch?'touch':'desktop')
const count=Number(process.env.COUNT||0)
const control=process.env.CONTROL?await readFile(process.env.CONTROL,'utf8'):null
const shader=control?.match(/const evaluate=screenPass\(uniforms,\/\*glsl\*\/\x60([\s\S]*?)\x60\);/)?.[1]
if(control)assert.ok(shader,'Expected the earlier contact shader')
const {page,browser,errors}=await launch({url:new URL('?freeze&q='+(touch?0:2),url).href,touch,
  width:touch?390:1920,height:touch?844:1080,dpr:touch?2:1})
try{
  await mkdir(out,{recursive:true})
  const meta=await page.evaluate(async({touch,shader})=>{
    const {rays}=await import('/src/view/rays.js')
    const T=await import('/tests/engine.js')
    const {view,renderer:r,settings,time,camera,user,home,visitor,draw,indirect}=app
    settings.freeze=settings.adaptive=settings.reduce=false
    app.display.resize()
    time.freeze=time.snap=time.meter=true
    user.reset();time.choose(6.3,0)
    const gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const {target}=view.relief
    let material=null
    const render=r.render
    r.render=function(mesh,...args){
      if(r.getRenderTarget()===target)material=mesh.material
      return render.call(this,mesh,...args)
    }
    draw(0)
    r.render=render
    const source=material.fragmentShader
    const reference=shader&&'varying vec2 vT;'+shader.replace('$'+'{rays}',rays)
    const baseFov=camera.fov
    const variants=[],meters=[]
    let jobs=null,active=null
    function watch(name,object){
      const start=object.onBeforeRender,end=object.onAfterRender
      object.onBeforeRender=function(...args){
        start.apply(this,args)
        if(jobs&&args[2]===camera&&args[4]===object.material){
          active=gl.createQuery()
          gl.beginQuery(ext.TIME_ELAPSED_EXT,active)
          jobs.push({name,q:active})
        }
      }
      object.onAfterRender=function(...args){
        if(active){gl.endQuery(ext.TIME_ELAPSED_EXT);active=null}
        end.apply(this,args)
      }
    }
    const contactPass=view.relief.render
    view.relief.render=(...args)=>{
      if(!jobs)return contactPass(...args)
      const q=gl.createQuery()
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
      contactPass(...args)
      gl.endQuery(ext.TIME_ELAPSED_EXT)
      jobs.push({name:'contact',q})
    }
    for(const o of indirect.fixed.group.children){
      const m=o.material
      if(!m?.customProgramCacheKey().includes('-lacquer-'))continue
      const old=m.clone()
      old.onBeforeCompile=m.onBeforeCompile
      old.defines={...m.defines,LACQUER_OFF:1}
      old.customProgramCacheKey=()=>m.customProgramCacheKey()+'-control'
      variants.push({o,m,old})
      watch(m.name,o);meters.push(m.name)
    }
    function toggle(mode){
      const selected=mode===0&&reference?reference:source
      if(selected!==material.fragmentShader){material.fragmentShader=selected;material.needsUpdate=true}
      for(const {o,m,old} of variants)o.material=mode===1?m:old
    }
    function chair([x,y,z]){
      const c=Math.cos(-.75),s=Math.sin(-.75)
      return [2.336+c*x+s*z,.0095+y,-2.2-s*x+c*z]
    }
    const origin=visitor.body.getWorldPosition(new T.Vector3())
    const poses={
      seat:[[2.68,1.5,-1.48],[3.85,.56,-1.69]],
      return:[[1.423,1.545,-2.915],[4.2,1.17,-1.4]],
      step:[[-.768,1.62,-1.36],[0,.02,-3.8]],
      deck:[[.145,.652,-6.168],[0,.019,-3.77]],
      cuff:[chair([.712,.643,.693]),chair([.401,.461,.281]),touch?36.92:26],
      sparrow:[[origin.x+.032,origin.y-54+.41,origin.z+.67],[origin.x,origin.y-54+.047,origin.z],touch?41:29],
      pulls:[[2.675,.57,-.722],[3.57,.24,-1.296]],
      night:[[1.423,1.545,-2.915],[4.2,1.17,-1.4],baseFov,22.12]
    }
    window.lacquerPose=key=>{
      home.state.slide=key==='deck'?1:.789
      camera.fov=poses[key]?.[2]||baseFov;camera.updateProjectionMatrix()
      time.choose(poses[key]?.[3]||6.3,0);time.snap=true
      if(key==='bed'||key==='again')user.reset()
      else{
        const [[x,y,z],[a,b,c]]=poses[key]
        user.pose([x,54,z],Math.atan2(x-a,z-c),Math.atan2(b-y,Math.hypot(a-x,c-z)),y)
      }
      user.align(0,true);toggle(1);draw(0)
      const p=user.p.clone();user.barriers.resolve(p)
      return {eye:camera.position.toArray(),fov:camera.fov,blocked:user.p.distanceTo(p)}
    }
    window.lacquerShot=(key,mode,keep)=>{
      toggle(mode);draw(0)
      const {width:w,height:h}=target
      const fp=target.texture.type===T.HalfFloatType
      const pixels=fp?new Uint16Array(2*w*h):new Uint8Array(4*w*h)
      r.readRenderTargetPixels(target,0,0,w,h,pixels)
      const sample=(x,y)=>{
        const i=(h-y-1)*w+x
        return fp?T.DataUtils.fromHalfFloat(pixels[i*2]):pixels[i*4]/255
      }
      function read(l,t,bottom,right){
        let n=0,s=0,v=0,min=1
        for(let y=Math.ceil(t*h/1080);y<Math.floor(bottom*h/1080);y++)
          for(let x=Math.ceil(l*w/1920);x<Math.floor(right*w/1920);x++){
            const a=sample(x,y)
            if(!(a>=0&&a<=1))throw Error('Nonfinite contact')
            s+=a;v+=a*a;min=Math.min(min,a);n++
          }
        const mean=s/n
        return {n,min,mean,sd:Math.sqrt(Math.max(0,v/n-mean*mean))}
      }
      const stats={frame:read(0,0,1080,1920)}
      if(!touch&&key==='bed'){
        stats.bare=read(1680,166,400,1770)
        stats.shelf=read(1834,205,250,1919)
        stats.floor=read(780,700,850,970)
      }
      if(!touch&&key==='return'){
        stats.bare=read(290,200,450,608)
        stats.shelf=read(700,350,450,955)
      }
      if(gl.getError())throw Error('Invalid contact results')
      return {stats,image:keep?r.domElement.toDataURL().split(',')[1]:null}
    }
    window.lacquerTime=async n=>{
      const pairs=[]
      for(const mode of [1,0,1,0,0,1]){toggle(mode);draw(0)}
      gl.finish();gl.getParameter(ext.GPU_DISJOINT_EXT)
      for(let i=0;i<n;i++)for(const mode of i%2?[1,0]:[0,1]){
        toggle(mode)
        jobs=[];draw(0);pairs.push({mode,i,jobs});jobs=null
      }
      gl.finish()
      const waiting=()=>pairs.some(p=>p.jobs.some(e=>!gl.getQueryParameter(e.q,gl.QUERY_RESULT_AVAILABLE)))
      for(let i=0;i<180&&waiting();i++)await new Promise(resolve=>requestAnimationFrame(resolve))
      if(waiting()||gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('GPU interval unavailable')
      const result={sum:[Array(n).fill(0),Array(n).fill(0)]}
      for(const {mode,i,jobs} of pairs)for(const {name,q} of jobs){
        const t=gl.getQueryParameter(q,gl.QUERY_RESULT)*1.e-6
        result[name]??=[Array(n).fill(0),Array(n).fill(0)]
        result[name][mode][i]+=t;result.sum[mode][i]+=t
        gl.deleteQuery(q)
      }
      if(active||gl.getError())throw Error('Invalid timer queries')
      toggle(1);return result
    }
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    return {device:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'',timer:!!ext,hash:indirect.hash,stale:!!indirect.stale,
      touch,control:!!reference,meters,frame:[view.target.width,view.target.height],contact:[target.width,target.height]}
  },{touch,shader})
  console.log(meta)
  assert.ok(meta.hash&&!meta.stale)
  assert.equal(meta.meters.length,4)
  const shots={},median=a=>a.toSorted((a,b)=>a-b)[a.length>>1]
  const poses=(process.env.POSES||'bed,seat,return,step,deck,cuff,sparrow,pulls,night,again').split(',')
  for(const key of poses){
    const shot=shots[key]=await page.evaluate(k=>lacquerPose(k),key)
    assert.ok(shot.blocked<1.e-6,key+" overlaps a collision barrier")
    for(const mode of control?[0,1]:[1]){
      const {stats,image}=await page.evaluate(args=>lacquerShot(...args),[key,mode,!!process.env.PICTURES])
      if(image)await writeFile(resolve(out,key+'-'+mode+'.png'),Buffer.from(image,'base64'))
      shot[mode]=stats
    }
    if(shot[1].bare){
      assert.ok(shot[1].bare.mean>.999&&shot[1].bare.sd<.001)
      assert.ok(shot[1].shelf.min<.9)
    }
    console.log(key,shot.eye,shot.blocked,shot[1].bare||shot[1].frame)
    if(count&&['seat','return','bed'].includes(key)){
      assert.ok(meta.timer)
      const times=shot.times=await page.evaluate(n=>lacquerTime(n),count)
      for(const [name,[a,b]] of Object.entries(times)){
        const t=[median(a),median(b),median(b.map((v,i)=>v-a[i]))]
        console.log(key,name,t.map(v=>v.toFixed(5)))
      }
    }
  }
  if(shots.bed&&shots.again)assert.deepEqual(shots.bed.eye,shots.again.eye)
  await writeFile(resolve(out,'report.json'),JSON.stringify({meta,shots,errors},null,2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}

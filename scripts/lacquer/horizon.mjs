// Depth rays on a tilted plane alone, then an exposed 12 cm step in front of it.
import {strict as assert} from 'node:assert'
import {launch} from '../../tests/browser.mjs'
const url=process.env.WORLD_URL||'http://127.0.0.1:5178/'
const {page,browser,errors}=await launch({width:800,height:600,url:null})
try{
  await page.route('**/lacquer-test.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}))
  await page.goto(new URL('lacquer-test.html',url).href)
  const report=await page.evaluate(async()=>{
    const T=await import('/tests/engine.js')
    const {screenPass,hdrTarget}=await import('/src/view/film.js')
    const {contacts}=await import('/src/view/contact.js')
    const {lens}=await import('/src/view/rays.js')
    const rows=[]
    for(const reversed of [true,false]){
      const canvas=document.createElement('canvas')
      const gl=canvas.getContext('webgl2',{antialias:false})
      if(reversed&&!gl.getExtension('EXT_clip_control'))continue
      const r=new T.WebGLRenderer({canvas,context:gl,reversedDepthBuffer:reversed,logarithmicDepthBuffer:!reversed})
      const d=lens(),contact=contacts(r,screenPass,d,2)
      const width=839,height=517,frame=hdrTarget(r,width,height,0)
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,width/height,.015,12000)
      const material=new T.MeshBasicMaterial()
      const plane=new T.Mesh(new T.PlaneGeometry(180,180),material)
      const step=new T.Mesh(new T.BoxGeometry(.34,.38,.12),material)
      plane.add(step);scene.add(plane);step.position.z=.06;plane.position.z=-1.87
      function sample(tier,angle){
        plane.rotation.set(.14,angle,0)
        r.setRenderTarget(frame);r.render(scene,camera)
        d.update(camera,frame);contact.render(frame,tier)
        const {target:t}=contact,fp=t.texture.type===T.HalfFloatType
        const count=t.width*t.height,bytes=fp?new Uint16Array(2*count):new Uint8Array(4*count)
        r.readRenderTargetPixels(t,0,0,t.width,t.height,bytes)
        let min=1,dark=0,total=0
        for(let i=0;i<count;i++){
          const value=fp?T.DataUtils.fromHalfFloat(bytes[2*i]):bytes[4*i]/255
          if(!Number.isFinite(value))throw Error('Invalid contact value')
          min=Math.min(min,value)
          if(value<.99)dark++
          total+=value
        }
        if(gl.getError())throw Error('WebGL failure')
        return {min,dark,mean:total/count,count}
      }
      for(const angle of [-.78,.84])for(let tier=0;tier<4;tier++){
        step.visible=false
        const flat=sample(tier,angle)
        step.visible=true
        const solid=sample(tier,angle)
        rows.push({reversed,tier,angle,flat,solid})
      }
      frame.dispose();contact.target.dispose();step.geometry.dispose();plane.geometry.dispose()
      material.dispose();r.dispose()
    }
    return rows
  })
  assert.deepEqual(errors,[])
  assert.ok(report.length>=8)
  for(const {reversed,tier,angle,flat,solid} of report){
    console.log(reversed?'reversed':'log',tier,angle,flat,solid)
    assert.equal(flat.min,1,'A free plane must not occlude itself')
    assert.ok(solid.min<.9&&solid.dark>0,'Raised blocker must still occlude its support')
  }
}finally{await browser.close()}

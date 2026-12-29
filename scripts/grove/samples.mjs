// Use the real wind, light and cutout program. Isolate the planted group
// from changing reflections and film grain, then compare each component of
// resolved colour, alpha and depth with the ordinary one-pass renderer.
import {launch} from '../../tests/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const url=process.env.WORLD_URL||'http://127.0.0.1:5178/'
const {page,browser,errors}=await launch({width:1920,height:1080,url:url+'?freeze&q=2'})
try{
  const result=await page.evaluate(async()=>{
    const {renderer:r,camera,scene,view,user,time,step,draw,home,settings,display,woods}=window.app
    const {group,surface,stats}=woods.grove
    if(settings.compact||!r.capabilities.reversedDepthBuffer)
      throw Error('This check requires a full desktop drawing buffer and EXT_clip_control.')
    home.state.slide=1
    settings.freeze=false;settings.adaptive=false;time.meter=false;display.resize()
    const linked=group.children.filter(o=>o.material.uniforms?.uCoverageOnly?.value)
    if(!linked.length)throw Error('No coverage pairs in this edition.')
    for(const o of linked){
      const m=group.children.find(t=>t.geometry===o.geometry&&t.material===surface)
      if(!m||m.instanceMatrix!==o.instanceMatrix||m.instanceColor!==o.instanceColor||
         o.castShadow||o.receiveShadow||o.material.colorWrite||!o.material.depthWrite||
         o.renderOrder>=m.renderOrder)
        throw Error('Mismatched sample pass for '+o.name)
    }

    const gl=r.getContext(),target=view.target,{width:w,height:h}=target
    // Resolve the actual float depth texture into bytes without quantising
    // it. Use the constructors from this build so published bundles work.
    const probe=new target.constructor(w,h,{depthBuffer:false})
    const plate=new scene.constructor()
    const shape=linked[0].geometry,triangle=new shape.constructor()
    const points=new Float32Array([-1,-1,0, 3,-1,0, -1,3,0])
    triangle.setAttribute('position',new shape.attributes.position.constructor(points,3))
    const pass=new surface.constructor({
      uniforms:{zMap:{value:target.depthTexture}},
      vertexShader:'void main(){gl_Position=vec4(position,1.);}',
      fragmentShader:`
        uniform highp sampler2D zMap;
        void main(){
          uint b=floatBitsToUint(texelFetch(zMap,ivec2(gl_FragCoord.xy),0).r);
          uvec4 bytes=uvec4(b,b>>8u,b>>16u,b>>24u)&uvec4(255u);
          gl_FragColor=vec4(bytes)/255.;
        }`,
      depthWrite:false,depthTest:false,toneMapped:false
    })
    const mesh=new linked[0].constructor(triangle,pass,1)
    mesh.frustumCulled=false;plate.add(mesh)
    const Pixel=r.extensions.has('EXT_color_buffer_float')||
      r.extensions.has('EXT_color_buffer_half_float')?Uint16Array:Uint8Array
    const before=new Pixel(w*h*4),after=new Pixel(before.length)
    const a=new Uint8Array(before.length),b=new Uint8Array(before.length)
    const az=new Uint32Array(a.buffer),bz=new Uint32Array(b.buffer)
    function read(colour,depth){
      r.setRenderTarget(target);r.clear();r.render(scene,camera)
      r.readRenderTargetPixels(target,0,0,w,h,colour)
      r.setRenderTarget(probe);r.render(plate,camera)
      r.readRenderTargetPixels(probe,0,0,w,h,depth)
      r.setRenderTarget(null)
      if(gl.getError()||gl.isContextLost())throw Error('Sample readback failed')
    }

    const tests={
      doorstep:[[8.66,.119,-14.55],.76,-.048,7.4],
      amber:[[-158,0,-335.41],-1.8994675178,-.122950677,16.73],
      market:[[208,0,-324],.3529903878,-.092,8.5],
      shelf:[[-77,-2.2,-322],.405,-.034,9.9],
      night:[[8.66,.119,-14.55],.76,-.048,21.44]
    }
    const report={size:[w,h],samples:target.samples,views:{}}
    let t=12
    for(const [name,[foot,yaw,pitch,hour]] of Object.entries(tests)){
      user.pose(foot,yaw,pitch);time.elapsed=t;t+=.9375
      time.choose(hour,0);time.snap=true;step(1/60);time.snap=false
      draw(0);draw(0)
      const enabled=linked.filter(o=>o.visible)
      if(!enabled.length||enabled.length!==stats.primed||surface.depthWrite)
        throw Error('Coverage pass absent at '+name)
      const hidden=scene.children.filter(o=>o.visible&&o!==group&&!o.isLight)
      const original=surface.depthFunc,bg=scene.background
      const {autoUpdate,needsUpdate}=r.shadowMap
      r.shadowMap.autoUpdate=r.shadowMap.needsUpdate=false
      scene.background=null
      for(const o of hidden)o.visible=false
      try{
        for(const o of enabled)o.visible=false
        surface.depthFunc=enabled[0].material.depthFunc
        surface.depthWrite=true
        read(before,a)
        surface.depthFunc=original;surface.depthWrite=false
        if(name==='doorstep'){
          // Negative control. Leave equal-depth shading enabled but
          // withhold its depth pass and confirm we detect the missing tree.
          read(after,b)
          let missing=0
          for(let i=0;i<az.length;i++)if(az[i]!==bz[i])missing++
          report.negativeControl=missing
        }
        for(const o of enabled)o.visible=true
        read(after,b)
        const first=r.properties.get(enabled[0].material).currentProgram
        const second=r.properties.get(surface).currentProgram
        let occupied=0,colour=0,alpha=0,depth=0
        for(let i=0;i<az.length;i++){
          if(az[i])occupied++
          if(az[i]!==bz[i])depth++
          const j=4*i
          if(before[j]!==after[j]||before[j+1]!==after[j+1]||before[j+2]!==after[j+2])colour++
          if(before[j+3]!==after[j+3])alpha++
        }
        report.views[name]={pairs:enabled.length,shared:!!first&&first===second,occupied,colour,alpha,depth}
      }finally{
        for(const o of enabled)o.visible=true
        for(const o of hidden)o.visible=true
        surface.depthFunc=original;surface.depthWrite=false
        scene.background=bg
        r.shadowMap.autoUpdate=autoUpdate;r.shadowMap.needsUpdate=needsUpdate
      }
    }
    mesh.dispose();probe.dispose();pass.dispose();triangle.dispose()
    return report
  })
  console.log(JSON.stringify(result,null,2))
  if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(result,null,2)+'\n')
  assert.deepEqual(errors,[])
  assert(result.negativeControl>1000)
  for(const [key,row] of Object.entries(result.views)){
    assert(row.shared,key+' used two linked programs')
    assert(row.occupied>1000&&row.occupied<result.size[0]*result.size[1],key+' empty or saturated')
    assert.equal(row.depth+row.colour+row.alpha,0,key+' changed resolved pixels')
  }
}finally{await browser.close()}

/** Browser half of profile.mjs. The test scene is never bundled into the app. */
import * as T from 'three'
import {opticalChecks} from './optical.js'
import {createGrove} from '/src/grove/index.js'
import {getRenderer} from '/src/view/film.js'
import {lightRig} from '/src/base/day.js'
import {groundQuat,toXYZ,Y,bend} from '/src/base/space.js'
import {solar} from '/src/light/solar.js'
import {softenShadows} from '/src/light/penumbra.js'
import {streetShadow,shadowGLSL} from '/src/light/blocks.js'
import {airGLSL} from '/src/land/haze.js'
import {createClouds} from '/src/clouds/index.js'

const now=()=>performance.now()
const waitFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const pct=(arr,p)=>{
  const ranked=arr.slice().sort((a,b)=>a-b)
  return Math.round(ranked[Math.floor((ranked.length-1)*p)]*1000)/1000
}

function placements(grove){
  let state=127663
  function r(){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
  const place=(kind,s,z,size=1,h=0,yaw=6.283*r())=>{
    const rotation=groundQuat(s).multiply(new T.Quaternion().setFromAxisAngle(Y,yaw))
    grove.add(kind,toXYZ(s,h,z),rotation,size)
  }
  place('plane',-4,-6)
  place('willow',7.7,-14.7,.82)
  place('pear',-4.3,7.4,.87)
  place('pine',12,9)
  for(let j=0;j<36;j++){
    const side=j%2?1:-1
    const z=18-j*.97
    place('shrub',side*(3.5+1.3*r()),z,.62+.38*r())
    for(let k=0;k<4;k++)place('grass',side*(2.4+r()),z+k*.45,.57+.63*r())
  }
  for(let j=0;j<10;j++)place('ivy',-9+j*1.32,-17,1,2.42,0)
  const trees=['plane','plane','pine','willow','pear','pine','plane','willow']
  for(let i=0;i<76;i++)for(let j=0;j<84;j++){
    const s=(i-38)*18+8*(r()-.5),z=(j-43)*18+8*(r()-.5)
    if(s*s+z*z<26*26)continue
    place(trees[Math.floor(r()*trees.length)],s,z,.67+.56*r())
  }
  while(grove.stats.total<10000){
    const s=506*(r()-.5),z=474*(r()-.56)
    if(Math.abs(s)<7&&Math.abs(z)<24)continue
    place(r()<.62?'grass':'shrub',s,z,.55+.63*r())
  }
  grove.commit()
}

function testGround(rig,shadows){
  const material=new T.ShaderMaterial({
    uniforms:{...rig.uniforms,...shadows.uniforms,uCheck:{value:0}},
    vertexShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vP;
      void main(){
        vP=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${airGLSL}
      ${shadowGLSL}
      varying vec3 vP;
      uniform float uCheck;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 up=groundUp(vP);
        float visible=shadowVisibility(vP,up);
        float sun=visible*max(dot(up,dirLight(vP)),0.);
        float bank=smoothstep(2.26,2.32,abs(vP.x));
        vec3 reflectance=mix(vec3(.37,.30,.226),vec3(.072,.093,.036),bank);
        vec3 colour=lightThroughAir(reflectance*(uSkylight+sun*uFlux/hPi),vP);
        if(uCheck>.5)colour=vec3(visible);
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const pavement=new T.PlaneGeometry(3100,3100,497,2)
  pavement.rotateX(-Math.PI*.5)
  bend(pavement)
  return new T.Mesh(pavement,material)
}

export async function profile(compact){
  const renderer=getRenderer(document.querySelector('canvas'))
  renderer.setSize(innerWidth,innerHeight)
  renderer.toneMappingExposure=1.32
  const gl=renderer.getContext()
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  const quality=compact?0:2
  softenShadows(quality)
  const scene=new T.Scene(),rig=lightRig()
  const lamp=solar(scene,renderer,rig,quality)
  const clouds=await createClouds({renderer,uniforms:rig.uniforms})
  const shadows=streetShadow(renderer,rig,quality)
  const start=now()
  const grove=await createGrove({compact},rig,{quality,clouds,shadows})
  const loaded=now()-start
  const camera=new T.PerspectiveCamera(compact?77:58,innerWidth/innerHeight,.038,26000)
  const pavement=testGround(rig,shadows)
  scene.add(pavement,grove.group)
  const sill=new T.Mesh(new T.BoxGeometry(17,2.42,.5),new T.MeshStandardMaterial({color:0x716956}))
  sill.position.set(-2.3,1.21,-17.25)
  shadows.add(sill)
  scene.add(sill)
  const optics=opticalChecks(renderer,scene,grove,shadows,rig,pavement,sill,compact)
  const nested=await createGrove({compact},rig,{quality,clouds,shadows,source:grove,range:[42,70]})
  nested.add('willow',new T.Vector3(0,0,-54))
  nested.commit()
  if(nested.canopy!==grove.canopy||nested.update(camera).visible!==1)throw Error('Invalid shared layer')
  camera.position.z=60
  if(nested.update(camera).visible!==0)throw Error('Layer fade range')
  nested.dispose()
  nested.dispose()
  const placed=now()
  placements(grove)
  const planting=now()-placed
  const sprigs=grove.group.children.find(c=>c.material.uniforms.sprigs).material.uniforms.sprigs.value
  const mapSizesOk=sprigs.image.width===(compact?1024:2048)&&grove.canopy.image.width===576&&grove.canopy.image.height===1152
  const pixels=new Uint8Array(4)
  const finish=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  const views={
    bank:[[0,1.62,14],[-1,3.4,-10],8.12],
    wind:[[0,1.62,14],[-1,3.4,-10],8.12],
    night:[[0,1.62,14],[-1,3.4,-10],22.34],
    rooftop:[[7,55.62,26],[-24,4,-66],6.36],
    canal:[[-1,6.42,22],[81,4.3,-62],17.38],
    vertical:[[11,374,68],[5,3,-50],10.26]
  }
  const locate=(name,dt)=>{
    const [origin,target,hour]=views[name]
    rig.set(hour,dt)
    lamp.update(camera.position)
    scene.background=rig.uniforms.uAir.value
    camera.position.copy(toXYZ(origin[0]+Math.sin(dt*.82)*.54,origin[1],origin[2]-Math.cos(dt)*.37))
    camera.lookAt(toXYZ(...target))
  }
  function render(name,dt){
    locate(name,dt)
    const before=now()
    const stats=grove.update(camera)
    const cpu=now()-before
    renderer.info.reset()
    shadows.update(camera)
    renderer.render(scene,camera)
    return {cpu,stats}
  }
  function capture(name){
    render(name,name==='wind'?4.68:1.58)
  }
  locate('bank',1.58)
  grove.update(camera)
  scene.updateMatrixWorld(true)
  await renderer.compileAsync(scene,camera)
  capture('bank')
  finish()

  const small=new T.WebGLRenderTarget(256,192)
  const image=()=>{
    renderer.setRenderTarget(small)
    renderer.render(scene,camera)
    const data=new Uint8Array(256*192*4)
    renderer.readRenderTargetPixels(small,0,0,256,192,data)
    renderer.setRenderTarget(null)
    return data
  }
  const diff=(a,b)=>{
    let changed=0
    for(let i=0;i<a.length;i+=4){
      if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>9)changed++
    }
    return changed
  }
  const sample=image()
  rig.set(8.12,4.68)
  const windPixels=diff(sample,image())
  rig.set(22.34,1.58)
  const hourPixels=diff(sample,image())
  rig.set(8.12,1.58)
  grove.group.visible=false
  sill.visible=false
  pavement.material.uniforms.uCheck.value=1
  const shadow=image()
  let sunlit=0,shaded=0
  for(let p=0;p<shadow.length;p+=4){
    if(shadow[p]>237)sunlit++
    if(shadow[p]<101)shaded++
  }
  sill.visible=grove.group.visible=true
  pavement.material.uniforms.uCheck.value=0
  small.dispose()
  grove.setQuality(3)
  grove.update(camera)
  grove.setQuality(quality)
  grove.update(camera)
  const passes=[]
  for(const name of ['bank','rooftop','vertical']){
    const cpu=[],elapsed=[],submissions=[]
    for(let j=0;j<48;j++){
      const dt=2+j*.043
      const t=now()
      const {cpu:update}=render(name,dt)
      const submitted=now()
      finish()
      const end=now()
      if(j>=8){
        cpu.push(update)
        submissions.push(submitted-t)
        elapsed.push(end-t)
      }
      if(j%4===0)await waitFrame()
    }
    const {total,visible,submitted,triangles,draws,lod,street,activeCells,cells}=grove.stats
    passes.push({
      name,total,visible,submitted,triangles,draws,lod:[...lod],street,activeCells,cells,
      updateMs:[pct(cpu,.5),pct(cpu,.95)],submitMs:[pct(submissions,.5),pct(submissions,.95)],
      completeMs:[pct(elapsed,.5),pct(elapsed,.95)]
    })
  }
  return {data:{gpu,quality,width:innerWidth,height:innerHeight,total:grove.stats.total,mapSizesOk,
    loadMs:Math.round(loaded),plantingMs:Math.round(planting),windPixels,hourPixels,sunlit,shaded,
    passes,optics,glError:gl.getError()},capture}
}

// Invoke through Vite in the actual running world. Render the same GLSL
// and atlas uniforms used by the street materials to a linear byte target.
import * as T from 'three'
import {shadowGLSL} from '../../src/light/blocks.js'

export function floorVisibility(app,pose,hour){
  const {user,time,shadows,renderer,camera}=app
  user.pose(...pose)
  Object.assign(time,{hour,elapsed:12.5,snap:true})
  user.align(0,true)
  shadows.dirty()
  app.draw(0)

  const W=1024,H=192
  const scene=new T.Scene(),view=new T.OrthographicCamera(-1,1,1,-1,.1,3)
  view.position.z=1
  const target=new T.WebGLRenderTarget(W,H,{depthBuffer:false,stencilBuffer:false})
  const uniforms=shadows.uniforms
  const mat=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:shadowGLSL+`
      void main(){
        float a=(-38.5+(gl_FragCoord.x-512.)*.02)/2560.;
        float z=-91.5+(gl_FragCoord.y-96.)*.02;
        float r=2560.-.119;
        vec3 wp=vec3(r*sin(a),2560.-r*cos(a),z);
        vec3 n=vec3(-sin(a),cos(a),0.);
        float light=shadowVisibility(wp,n);
        gl_FragColor=vec4(light,light,light,1.);
      }`
  })
  const plane=new T.PlaneGeometry(2,2)
  scene.add(new T.Mesh(plane,mat))
  const pixels=new Uint8Array(W*H*4)
  const previous=renderer.getRenderTarget()
  const sample=()=>{
    renderer.setRenderTarget(target)
    renderer.render(scene,view)
    renderer.readRenderTargetPixels(target,0,0,W,H,pixels)
    renderer.setRenderTarget(previous)
    const gl=renderer.getContext()
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error in visibility test')
    const data=new Uint8Array(W*H)
    for(let j=0;j<data.length;j++)data[j]=pixels[4*j]
    let out=''
    for(let j=0;j<data.length;j+=8192)out+=String.fromCharCode(...data.subarray(j,j+8192))
    return btoa(out)
  }
  const excluded=[]
  try {
    // First record the fully populated district exactly as it was drawn.
    // Then isolate the same caster set used by the CPU, including the
    // proxy meshes whose coarse index ranges share market vertex stores.
    const city=sample()
    const stock=new Set()
    app.flowers.group.traverse(o=>{
      if(o.isMesh)stock.add(o.geometry.attributes.position)
    })
    let triangles=0
    for(const o of shadows.scene.children){
      if(stock.has(o.geometry?.attributes.position)){
        if(o.visible){
          const g=o.geometry
          const total=g.index?.count??g.attributes.position.count
          const count=Math.min(total-g.drawRange.start,g.drawRange.count)
          triangles+=count*(o.isInstancedMesh?o.count:1)/3
        }
      }else{
        excluded.push([o,o.layers.mask])
        o.layers.mask=0
      }
    }
    shadows.update(camera,true)
    const source=uniforms.sLight.value,foot=uniforms.sFoot.value
    return {city,mask:sample(),triangles,lamp:source.toArray(),metresPerTexel:camera.position.distanceTo(source)*foot.x}
  } finally {
    renderer.setRenderTarget(previous)
    for(const [o,mask] of excluded)o.layers.mask=mask
    if(excluded.length)shadows.update(camera,true)
    target.dispose()
    mat.dispose()
    plane.dispose()
  }
}

import * as T from 'three';

// Axis-aligned silver. The virtual eye moves across the opposite space
// behind the glass. Use the pane edges for an off-axis frustum, so no
// mirror texture is spent on a pixel which could never reach the eye.
export function silver(renderer,scene,home,tier){
  const plate=home.bath.mirror;
  const [w,h]=plate.userData.size;
  const H=[256,480,768,1152][tier];
  const mirror=new T.WebGLRenderTarget(Math.round(w/h*H),H,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    samples:tier>=2?2:0,
  });
  const virtual=new T.PerspectiveCamera();
  virtual.far=18;
  const centre=new T.Vector3();
  plate.getWorldPosition(centre);
  const box=new T.Box3().setFromCenterAndSize(centre,new T.Vector3(w,h,.022));
  const frustum=new T.Frustum(),m=new T.Matrix4();
  plate.material=new T.ShaderMaterial({
    name:'Mercury-free silver',
    uniforms:{panel:{value:mirror.texture}},
    vertexShader:`
      varying vec2 vPlate;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        vPlate=vec2(1.-uv.x,uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      varying vec2 vPlate;
      uniform sampler2D panel;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        vec3 c=texture2D(panel,vPlate).rgb;
        gl_FragColor=vec4(c*vec3(.911,.932,.899),1.);
      }`
  });
  const eye=new T.Vector3();
  virtual.updateProjectionMatrix=function(){
    const x=centre.x-eye.x,y=centre.y-eye.y;
    this.projectionMatrix.makePerspective(x-w*.5,x+w*.5,y+h*.5,y-h*.5,this.near,this.far,T.WebGLCoordinateSystem,this.reversedDepth);
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  };
  let draws=0;
  function render(camera){
    const p=camera.position;
    if(!home.room.visible||p.distanceToSquared(centre)>23||p.z>=centre.z-.04)return;
    const inside=p.x< -1.054&&p.z>2.767;
    if(!inside&&home.state.bath<.035)return;
    frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),T.WebGLCoordinateSystem,camera.reversedDepth);
    if(!frustum.intersectsBox(box))return;
    eye.copy(p);
    virtual.near=centre.z-p.z;
    virtual.position.set(p.x,p.y,2*centre.z-p.z);
    virtual.updateProjectionMatrix();
    virtual.updateMatrixWorld(true);
    const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
    const hidden=scene.children.filter(o=>o.visible&&o!==home.room&&!o.isLight);
    hidden.forEach(o=>o.visible=false);
    plate.visible=false;
    renderer.shadowMap.autoUpdate=false;
    renderer.setRenderTarget(mirror);
    renderer.render(scene,virtual);
    renderer.setRenderTarget(old);
    renderer.shadowMap.autoUpdate=auto;
    plate.visible=true;
    hidden.forEach(o=>o.visible=true);
    draws++;
  }
  return {virtual,mirror,render,setQuality(tier){
    const n=[256,480,768,1152][tier];
    mirror.setSize(Math.round(n*w/h),n);mirror.samples=tier>=2?2:0;
  },get draws(){return draws}};
}


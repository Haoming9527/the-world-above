import * as T from 'three';
import {smooth} from '../base/space.js';

// The district sun covers 28.3 m. Its depth samples are wider than a
// basket wire, a brake lever and some of the springs on the rear rack.
// Fit a second, much smaller orthographic view to the nearest bicycle.
const width=2.64;
// A single sun illuminates both maps. Intersect their visibility instead
// of attenuating the direct lighting twice where both see the same wheel.
export function cycleReceivers(paving,cloth=false){
  const where='cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz';
  // Displace receivers along the actual surface, not the normals of
  // individual strands. The fabric relief is finer than a depth texel.
  const normal=cloth?'nonPerturbedNormal':'geometryNormal';
  const surface=paving?'groundUp('+where+')':'normalize((vec4('+normal+',0.)*viewMatrix).xyz)';
  return T.ShaderChunk.lights_fragment_begin.replace(
    /getShadow\( directionalShadowMap\[ i \][^;]+?vDirectionalShadowCoord\[ i \] \)/,
    match=>'min('+match+',cycleVisibility('+where+','+surface+','+paving+'))');
}
export const cycleGLSL=/*glsl*/`
uniform highp sampler2DShadow uCycleDepth;
uniform mat4 uCycleClip;
uniform vec2 uCycleLight;
#ifdef CYCLE_CLOTH
float clothShadow(vec3 s,float stepSize){
  // A thumb can touch the grip but the shoulder is several decimetres
  // from the forearm. Probe for a remote blocker on both sides of the
  // boundary before widening the penumbra for the latter. The shadow
  // camera spans six metres in depth. No extra depth sampler is needed.
  #ifdef USE_REVERSED_DEPTH_BUFFER
    const float signZ=1.;
  #else
    const float signZ=-1.;
  #endif
  vec3 x=vec3(1.44*stepSize,0.,0.),y=x.yxz;
  vec3 test=s+vec3(0.,0.,signZ*.12/6.);
  float nearCover=min(min(texture(uCycleDepth,test-x),texture(uCycleDepth,test+x)),
                      min(texture(uCycleDepth,test-y),texture(uCycleDepth,test+y)));
  test.z+=signZ*.29/6.;
  float farCover=min(texture(uCycleDepth,test+x*.52),texture(uCycleDepth,test-x*.52));
  // Integrate a separable tent over the source, including the bilinear
  // footprint of each comparison. Keep the extra width in metres when
  // the depth map resolution changes.
  float radius=.87*stepSize+(.00103*(1.-nearCover)+.00059*(1.-farCover))/${width};
  x=vec3(radius,0.,0.);y=x.yxz;
  float corners=texture(uCycleDepth,s-x-y)+texture(uCycleDepth,s+x-y)+
                texture(uCycleDepth,s-x+y)+texture(uCycleDepth,s+x+y);
  float sides=texture(uCycleDepth,s-x)+texture(uCycleDepth,s+x)+
              texture(uCycleDepth,s-y)+texture(uCycleDepth,s+y);
  return (corners+2.*sides+4.*texture(uCycleDepth,s))*.0625;
}
#endif
float cycleVisibility(vec3 place,vec3 normal,bool ground){
  if(uCycleLight.x<=0.)return 1.;
  vec3 offset=normal*(uCycleLight.y*(ground?.59:.86));
  vec3 s=(uCycleClip*vec4(place+offset,1.)).xyz;
  float edge=max(abs(s.x-.5),abs(s.y-.5));
  if(edge>=.5||s.z<0.||s.z>1.)return 1.;
  #ifdef USE_REVERSED_DEPTH_BUFFER
    s.z+=.000071;
  #else
    s.z-=.000071;
  #endif
  float cover=uCycleLight.x*(1.-smoothstep(.45,.5,edge));
  #ifdef CYCLE_CLOTH
    float part=floor(vSurface.x+.5);
    if(part==13.||((part==3.||part==4.)&&vSurface.z>1.))
      return mix(1.,clothShadow(s,uCycleLight.y/${width}),cover);
  #endif
  // Near attachments have a much tighter penumbra than the image of
  // a handlebar cast on the road. Use four bilinear coverage samples.
  vec2 r=vec2(.49,.207)*(ground?1.82:1.)*uCycleLight.y/${width};
  vec2 t=vec2(-r.y,r.x);
  float light=texture(uCycleDepth,s+vec3(r,0.))+texture(uCycleDepth,s-vec3(r,0.))+
              texture(uCycleDepth,s+vec3(t,0.))+texture(uCycleDepth,s-vec3(t,0.));
  return mix(1.,.25*light,cover);
}
`;

export function cycleShadow(renderer,sun){
  const u={uCycleDepth:{value:null},uCycleClip:{value:new T.Matrix4()},uCycleLight:{value:new T.Vector2()}};
  const camera=new T.OrthographicCamera(-width/2,width/2,width/2,-width/2,.1,6.1);
  camera.layers.enableAll();
  const scene=new T.Scene(),plain=new T.MeshDepthMaterial(),oldMaterials=[];
  scene.matrixWorldAutoUpdate=false;
  const centre=new T.Vector3(),axis=new T.Vector3();
  let target;
  function dispose(){
    target?.dispose();target=null;
    u.uCycleDepth.value=null;u.uCycleLight.value.x=0;
    plain.dispose();
  }
  function allocate(size){
    if(target?.width===size)return;
    target?.dispose();
    const depth=new T.DepthTexture(size,size,T.UnsignedShortType);
    depth.compareFunction=renderer.capabilities.reversedDepthBuffer?T.GreaterEqualCompare:T.LessEqualCompare;
    depth.magFilter=depth.minFilter=T.LinearFilter;
    target=new T.WebGLRenderTarget(size,size,{format:T.RedFormat,depthTexture:depth});
    depth.name='Quay • bicycle sun';
    u.uCycleDepth.value=depth;
  }
  function submit(m){
    if(!m?.isMesh||!m.visible||!m.castShadow)return;
    oldMaterials.push(m.material);
    m.material=m.customDepthMaterial||plain;
    // Borrow the fitted rider and the live skinned meshes in place.
    // Keep their parents, world matrices, bounds and bone palettes.
    scene.children.push(m);
  }
  function render(bikes,people,eye,quality){
    u.uCycleLight.value.x=0;
    if(quality===0||!bikes.moved.length||sun.key.color.g<.01)return;
    let bike=bikes.active,d=0;
    if(!bike){
      d=5.8;
      for(const b of bikes.moved){
        if(!b.model?.root.visible)continue;
        const r=b.model.root.position.distanceTo(eye);
        if(r<d){bike=b;d=r}
      }
    }
    if(!bike)return;
    const {root,shadowLayer,caster}=bike.model;
    const bicycle=shadowLayer.children[0],appearance=bicycle.geometry;
    const size=[0,768,1024,1536][quality];
    allocate(size);
    root.updateMatrixWorld();
    centre.set(0,bike.riding?.8:.58,0).applyMatrix4(root.matrixWorld);
    axis.subVectors(sun.key.position,sun.key.target.position).normalize();
    camera.position.copy(centre).addScaledVector(axis,3.1);
    camera.up.copy(sun.key.shadow.camera.up);
    camera.lookAt(centre);
    const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
    try{
      // The view integrates the spokes over a pixel. A stationary
      // wire still casts its true silhouette onto the paving.
      if(caster&&Math.abs(bike.speed)<.15)bicycle.geometry=caster;
      for(const m of shadowLayer.children)submit(m);
      if(bike.riding)submit(people.cyclistShadow);
      renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(target);
      if(!renderer.autoClear)renderer.clear();
      renderer.render(scene,camera);
      const z=camera.reversedDepth?1:.5;
      u.uCycleClip.value.makeScale(.5,.5,z).setPosition(.5,.5,1-z)
        .multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
      u.uCycleLight.value.set(1-smooth(4,5.8,d),width/size);
    }finally{
      bicycle.geometry=appearance;
      for(let i=0;i<oldMaterials.length;i++)scene.children[i].material=oldMaterials[i];
      oldMaterials.length=scene.children.length=0;
      renderer.setRenderTarget(old);
      renderer.shadowMap.autoUpdate=auto;
    }
  }
  return {u,render,dispose};
}

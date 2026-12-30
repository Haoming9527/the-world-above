import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { toXYZ, WATER, L, smooth, clamp } from '../base/space.js';
import { lens } from '../view/rays.js';
import { current, turbulence, waves, wakeField, span } from './fields.js';
import { riverSections } from './crossings.js';
import { rollers } from './rollers.js';
import { maxVessels, minimumWakeSpeed } from './wake.js';
import { waterVertex, waterFragment, radianceFragment } from './light.js';

// Conservative boxes cover each reach, the last few terrain texels at
// its banks and displacement. If the river is entirely outside the view
// there is no need to build the rough reflection pyramid or copy the frame.
export function visibleWater(route){
  const reaches=[],frustum=new T.Frustum(),vp=new T.Matrix4(),p=new T.Vector3();
  for(let i=0;i<route.length;i+=16){
    const box=new T.Box3();
    for(let j=i;j<=i+16 && j<route.length;j++){
      const [s,z,radius]=route[j],reach=radius+24;
      box.expandByPoint(toXYZ(s-reach,WATER,z-reach,p));
      box.expandByPoint(toXYZ(s+reach,WATER,z+reach,p));
      if(Math.abs(s)<reach)box.expandByPoint(toXYZ(0,WATER,z,p));
    }
    reaches.push(box.expandByScalar(1.5));
  }
  return camera=>{
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp,camera.coordinateSystem,camera.reversedDepth);
    for(const box of reaches)if(frustum.intersectsBox(box))return true;
    return false;
  };
}

function bilinear(data,u,width,x,y){
  const v=u+4*width;
  return (1-y)*((1-x)*data[u]+x*data[u+4])+y*((1-x)*data[v]+x*data[v+4]);
}

// Match the shader's bilinear velocity at the hull. A nearest-cell reading
// would change the wavelength suddenly as a boat crossed the cell boundary.
export function relativeSpeed(flow,s,z,ds,dz){
  const {data,width,height}=flow.image;
  const x=clamp((s/span+.5)*width-.5,0,width-1);
  const y=clamp((z/L+.5)*height-.5,0,height-1);
  const a=Math.min(width-2,Math.floor(x)),b=Math.min(height-2,Math.floor(y));
  const xi=x-a,yi=y-b,id=4*(a+b*width);
  const vx=bilinear(data,id,width,xi,yi)-127.5;
  const vz=bilinear(data,id+1,width,xi,yi)-127.5;
  const bank=(bilinear(data,id+2,width,xi,yi)-64)/1.5;
  const halfWidth=bilinear(data,id+3,width,xi,yi)*.5;
  const mid=smooth(0,.82,bank/Math.max(1,halfWidth));
  const flowRate=.43*(100/Math.max(74,halfWidth))*(.42+.58*mid);
  const k=flowRate/(Math.hypot(vx,vz)||1);
  return Math.hypot(ds-k*vx,dz-k*vz);
}

export async function createRiver({renderer,rig,survey,network,clouds,landMap,shadowGLSL,shadowUniforms}){
  const volumePromise=Promise.all([waves(),wakeField()]);
  const flow=current(survey.river),grain=turbulence(),foam=rollers();
  const [volume,wake]=await volumePromise;
  const cameraRay=lens(),visible=visibleWater(survey.river);
  const spans=riverSections(network);
  const uniform={
    ...spans.uniforms,
    ...cameraRay.uniforms,...rig.uniforms,...clouds.shadowUniforms,...shadowUniforms,
    uDEM:{value:survey.land.map},uPort:{value:survey.quay.map},uHorizon:{value:survey.horizon},
    canalFrame:{value:null},canalSoft:{value:null},uClouds:{value:null},
    canalLand:{value:landMap||survey.cover},canalHasLand:{value:!!landMap},
    canalWake:{value:wake},canalWaves:{value:volume},canalCurrent:{value:flow},canalGrain:{value:grain},
    canalFoam:{value:foam},canalQuality:{value:2},retainSamples:{value:false},vesselCount:{value:0},
    vesselShape:{value:Array.from({length:maxVessels},()=>new T.Vector3())},
    vesselPose:{value:Array.from({length:maxVessels},()=>new T.Vector4())},
    vesselHull:{value:Array.from({length:maxVessels},()=>new T.Vector4())},
  };
  const water=new T.ShaderMaterial({
    name:'Tamarind River · reflection and transmission',
    uniforms:uniform,vertexShader:waterVertex,fragmentShader:waterFragment(shadowGLSL),
    depthTest:false,depthWrite:false,depthFunc:T.LessDepth,toneMapped:false,
    // Preserve the separate distance stored for translucent subjects.
    blending:T.NoBlending,blendSrc:T.OneFactor,blendDst:T.ZeroFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  });
  const pass=new FullScreenQuad(water);
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const target=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false});
  target.texture.name='River radiance';
  const softTarget=new T.WebGLRenderTarget(1,1,{
    type:target.texture.type,depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,
  });
  softTarget.texture.name='River · rough incoming rays';
  uniform.canalSoft.value=softTarget.texture;
  const softMaterial=new T.ShaderMaterial({
    name:'River · angular filtering',
    uniforms:uniform,vertexShader:waterVertex,fragmentShader:radianceFragment,
    depthTest:false,depthWrite:false,toneMapped:false,blending:T.NoBlending,
  });
  const filter=new FullScreenQuad(softMaterial);
  let hulls=[];
  const point=new T.Vector3();
  const near=new Array(maxVessels),distances=new Float32Array(maxVessels);
  function setVessels(vessels){
    hulls=vessels||[];
  }
  function updateVessels(camera,quality){
    let count=0;
    for(const v of hulls){
      const d=toXYZ(v.s,WATER,v.z,point).distanceToSquared(camera.position);
      if(d>=2200*2200)continue;
      if(count>=maxVessels && d>=distances[maxVessels-1])continue;
      let i=Math.min(count,maxVessels-1);
      while(i>0 && d<distances[i-1]){
        near[i]=near[i-1];distances[i]=distances[i-1];
        i--;
      }
      distances[i]=d;near[i]=v;
      count=Math.min(count+1,maxVessels);
    }
    // A motionless hull only darkens its narrow contact patch. It
    // should not displace a moving ferry from the compact wake budget.
    let selected=0,moving=0;
    for(let i=0;i<count;i++){
      const {s,z,ds=0,dz=0,beam,length,demiOffset=0,demiBeam=0,entrance=0}=near[i];
      const relative=relativeSpeed(flow,s,z,ds,dz);
      if(quality===0&&relative>minimumWakeSpeed){
        if(moving>=3)continue;
        moving++;
      }
      const j=selected++;
      // Optional demihull offset, half beam and entrance run, in metres.
      // Zero spacing preserves the existing single-body wake.
      uniform.vesselShape.value[j].set(demiOffset,demiBeam*.5,entrance);
      const speed=Math.hypot(ds,dz);
      uniform.vesselPose.value[j].set(s,z,speed>0?ds/speed:1,speed>0?dz/speed:0);
      uniform.vesselHull.value[j].set(beam,length,relative,length+Math.max(17,speed*29));
    }
    uniform.vesselCount.value=selected;
  }
  // Three stores MSAA in renderbuffers and resolves to separate textures.
  // Sample those textures for reflection, refraction and the depth guide.
  // The second colour resolve then includes exactly the water samples that
  // passed the original scene's depth test. Render-to-texture extensions
  // alias these attachments, and Three invalidates colour on Oculus.
  const separate=!renderer.extensions.has('WEBGL_multisampled_render_to_texture')&&
    !/OculusBrowser/.test(globalThis.navigator?.userAgent||'');
  function render(camera,source,cloudMap,quality=2){
    if(!visible(camera))return source.texture;
    const keep=separate&&source.samples>0&&source.storeMultisampledDepthBuffer;
    uniform.retainSamples.value=water.depthTest=keep;
    water.blending=keep?T.CustomBlending:T.NoBlending;
    if(!keep)target.setSize(source.width,source.height);
    cameraRay.update(camera,source);
    uniform.canalFrame.value=source.texture;
    uniform.uClouds.value=cloudMap;
    uniform.canalQuality.value=quality;
    updateVessels(camera,quality);
    spans.update(camera.position);
    const previous=renderer.getRenderTarget();
    const scale=quality===0 ? .25 : .5;
    softTarget.setSize(Math.ceil(source.width*scale),Math.ceil(source.height*scale));
    const output=keep?source:target;
    const auto=renderer.autoClear,depth=source.resolveDepthBuffer;
    try{
      renderer.setRenderTarget(softTarget);
      filter.render(renderer);
      // Keep the unmodified bed depth for the lens and for contact.
      if(keep){renderer.autoClear=false;source.resolveDepthBuffer=false}
      renderer.setRenderTarget(output);
      pass.render(renderer);
    }finally{
      renderer.autoClear=auto;
      source.resolveDepthBuffer=depth;
      renderer.setRenderTarget(previous);
    }
    return output.texture;
  }
  function dispose(){
    spans.dispose();softTarget.dispose();softMaterial.dispose();filter.dispose();
    target.dispose();water.dispose();pass.dispose();flow.dispose();volume.dispose();grain.dispose();wake.dispose();foam.dispose();
  }
  const landscape={canalLand:uniform.canalLand,canalHasLand:uniform.canalHasLand,canalGrain:uniform.canalGrain};
  return {render,setVessels,dispose,landscape,foam:uniform.canalFoam};
}

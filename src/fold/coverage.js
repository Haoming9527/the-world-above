import * as T from 'three';
import {depthLayer} from '../light/rigid.js';

// A 44 mm hanger viewed across the river often intersects a sample but
// misses the pixel centre. Extrapolating a round normal out there can even
// reverse the lit side. Evaluate the finish at a covered point like depth.
export function sampleFinish(mat){
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-spindle-centroid';
  mat.onBeforeCompile=(sh,r)=>{
    before.call(mat,sh,r);
    for(const source of ['vertexShader','fragmentShader']){
      sh[source]=sh[source]
        .replace(/#include <((?:uv|color|normal)_pars_(?:vertex|fragment))>/g,(_,name)=>T.ShaderChunk[name])
        .replace(/varying (vec[234] (?:vNormal|vColor|vMill|vMapUv|vRoughnessMapUv|vNormalMapUv));/g,'centroid varying $1;');
    }
  };
  mat.onBeforeCompile.beforeCivic=before.beforeCivic;
}

// A sensor cell is a rectangle. Project its two widths onto the normal of
// the cable's image-plane silhouette. The coverage between two offsets is
// the difference of the CDF of their sum, including the triangular tails.
const profile=/*glsl*/`
  varying vec4 vCable;
  float coverageCDF(float x,vec2 footprint){
    float a=max(.000001,max(footprint.x,footprint.y));
    float b=min(footprint.x,footprint.y);
    float d=min(abs(x),.5*(a+b));
    float q=max(0.,d-.5*(a-b));
    return .5+sign(x)*(d-.5*q*q/max(.0000001,b))/a;
  }
`;
const vertex=/*glsl*/`
  mat4 rod=modelViewMatrix*instanceMatrix;
  vec3 centre=(rod*vec4(0.,position.y,0.,1.)).xyz;
  vec3 across=cross(centre,rod[1].xyz);
  across*=inversesqrt(max(.000001,dot(across,across)));
  vec3 leg=mat3(rod)*vec3(position.x,0.,position.z);
  float radius=.5*length(rod[0].xyz);
  float pixel=max(.0,-centre.z*uCablePixel/projectionMatrix[1][1]);
  float inc=pixel*dot(leg,across)/radius;
  transformed.xz+=vec2(dot(rod[0].xyz,across),dot(rod[2].xyz,across))*inc/(4.*radius*radius);
  vCable=vec4(dot(leg,across)+inc,radius,pixel*abs(across.xy));
`;
const fragment=/*glsl*/`
  if(uCablePixel>0.){
    float hit=coverageCDF(vCable.x+vCable.y,vCable.zw)-coverageCDF(vCable.x-vCable.y,vCable.zw);
    if(hit<.001)discard;
    diffuseColor.a*=hit;
  }
`;

// The river replaces the colour of the riverbed using the opaque depth.
// A conventional translucent cable in that pass either masks whole pixels
// of water or disappears beneath it. On coarsely sampled targets, blend
// the two PBR meshes after water and cloud transport, before integration.
// The resolved depth still rejects points behind the deck, windows, etc.
const compare=/*glsl*/`
  if(uCablePixel>0.){
    float obstacle=texelFetch(uCableDepth,ivec2(gl_FragCoord.xy),0).r;
    #ifdef USE_REVERSED_DEPTH_BUFFER
      if(gl_FragCoord.z<obstacle)discard;
    #elif defined(USE_LOGARITHMIC_DEPTH_BUFFER)
      if(gl_FragDepth>obstacle)discard;
    #else
      if(gl_FragCoord.z>obstacle)discard;
    #endif
  }
`;

export function filaments({scene,view},group,rods,braid){
  if(!view)return;
  const wires=[rods,braid],uCableDepth={value:null},uCablePixel={value:0};
  for(const mesh of wires){
    const mat=mesh.material,before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-filament';
    mat.alphaToCoverage=true;
    mat.forceSinglePass=true;
    mat.blendSrcAlpha=T.ZeroFactor;mat.blendDstAlpha=T.OneFactor;
    mat.onBeforeCompile=(sh,r)=>{
      before.call(mat,sh,r);
      Object.assign(sh.uniforms,{uCableDepth,uCablePixel});
      const px='uniform float uCablePixel;\n';
      sh.fragmentShader=px+'uniform sampler2D uCableDepth;\n'+sh.fragmentShader
        .replace('#include <logdepthbuf_fragment>','#include <logdepthbuf_fragment>\n'+compare);
      if(mesh===rods){
        sh.vertexShader=px+'varying vec4 vCable;\n'+sh.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertex);
        sh.fragmentShader=profile+sh.fragmentShader
          .replace('#include <color_fragment>','#include <color_fragment>\n'+fragment);
      }
    };
    mat.onBeforeCompile.beforeCivic=before.beforeCivic;
  }

  // A non-owning draw list. Use the main pass's light matrices and shadow
  // textures, without reparenting any object or updating matrices again.
  const list=new T.Group(),layers=wires.map(o=>o.layers.mask);
  list.matrixWorldAutoUpdate=false;
  list.children=scene.children.filter(o=>o.isLight).concat(wires);
  const frustum=new T.Frustum(),vp=new T.Matrix4();
  view.filaments={
    prepare(camera,target){
      // A line segment with both ends below y=640 stays outside the
      // cylindrical cloud volume. For high flights retain hardware depth.
      if(target.samples>=4||camera.position.y>=640||!group.visible||!rods.visible||
        !rods.layers.test(camera.layers))return;
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
        camera.coordinateSystem,camera.reversedDepth);
      if(!wires.some(o=>frustum.intersectsObject(o)))return;
      for(const o of wires)o.layers.set(depthLayer);
      return this;
    },
    restore(){
      wires.forEach((o,i)=>o.layers.mask=layers[i]);
    },
    draw(renderer,camera,target,plate){
      const clear=renderer.autoClear,shadow=renderer.shadowMap.autoUpdate;
      uCableDepth.value=target.depthTexture;uCablePixel.value=2/plate.height;
      renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;
      for(const o of wires)o.material.blending=T.CustomBlending;
      try{
        renderer.setRenderTarget(plate);
        renderer.render(list,camera);
      }finally{
        for(const o of wires)o.material.blending=T.NormalBlending;
        renderer.autoClear=clear;renderer.shadowMap.autoUpdate=shadow;
        uCableDepth.value=null;uCablePixel.value=0;
      }
    }
  };
}

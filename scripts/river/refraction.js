// Browser fixture. The centre camera ray crosses a known water plane above
// an inclined board whose red channel records distance along that board's
// horizontal axis. Its integrated colour and actual depth are rasterized
// together. The probe reads back the real GLSL solver's answer.
import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {lens,rays} from '../../src/view/rays.js';
import {projectionGLSL} from '../../src/river/reflection.js';
import {bedGLSL} from '../../src/river/shore.js';

const vertexShader=/*glsl*/`
varying vec2 filmUV;
void main(){
  filmUV=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`;

const setup=/*glsl*/`
  varying vec2 filmUV;
  uniform vec4 board;
  uniform vec2 post;
  uniform float tilt;
  uniform vec3 uCloudEye;
  ${rays}
`;

const bottom=/*glsl*/`
  ${setup}
  void main(){
    vec3 r=uWorld*viewRay(filmUV);
    float z=min(uRange.y,(1.+board.y-board.z*board.x)/max(.00001,board.z*r.z-r.y));
    // Optional immersed vertical stem. Its physical face is kept
    // straight so a wrong surface angle cannot hide behind the geometry.
    if(post.x>0.&&r.z<0.){
      float wall=-(board.x+post.x)/r.z;
      if(1.+wall*r.y>=-post.y)z=min(z,wall);
    }
    float marker=0.;
    // Insert a dry opaque object in the path of the projected UV.
    if(abs(filmUV.y-board.w)<.006){
      z=.5;
      marker=1.;
    }
    gl_FragColor=vec4(-r.z*z-board.x,0.,marker,1.);
    #if defined(USE_REVERSED_DEPTH_BUFFER)
      gl_FragDepth=uRange.x*(uRange.y/z-1.)/(uRange.y-uRange.x);
    #elif defined(USE_LOGARITHMIC_DEPTH_BUFFER)
      gl_FragDepth=log2(z+1.)/log2(uRange.y+1.);
    #else
      gl_FragDepth=1.-uRange.x*(uRange.y/z-1.)/(uRange.y-uRange.x);
    #endif
  }`;

const probe=/*glsl*/`
  ${setup}
  uniform int canalQuality;
  uniform sampler2D chart;
  ${projectionGLSL}
  ${bedGLSL}
  void main(){
    vec3 rd=uWorld*viewRay(filmUV);
    float size=length(rd);
    rd/=size;
    vec3 up=vec3(0.,1.,0.);
    vec3 normal=vec3(0.,cos(tilt),sin(tilt));
    float t=-1./rd.y;
    vec3 p=uCloudEye+rd*t;
    float first=(size*depth(filmUV)-t)*(-rd.y);
    vec3 transmitted=refract(rd,normal,etaWater);
    float h=board.y-board.z*(p.z+board.x);
    float bed=h-board.z*transmitted.z*(h/-transmitted.y);
    BedReturn hit=traceBed(p,up,transmitted,-transmitted.y,first,h,bed,2.*uLens.y*t/uSize.y);
    vec4 colour=mix(textureLod(chart,filmUV,0.),textureLod(chart,hit.uv,0.),hit.trust);
    gl_FragColor=vec4(colour.r,hit.travel,fresnelWater(dot(-rd,normal)),colour.b);
  }`;

// No actual canal objects are replaced by the fixture. It uses an isolated
// context to exercise the two supported depth encodings independently.
export function verify(reverse=true,quality=2) {
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true});
  if(reverse&&!context.getExtension('EXT_clip_control'))return null;
  const renderer=new T.WebGLRenderer({canvas,context,reversedDepthBuffer:reverse,logarithmicDepthBuffer:!reverse});
  const width=513,height=1025;
  const target=new T.WebGLRenderTarget(width,height,{
    type:T.HalfFloatType,
    depthTexture:new T.DepthTexture(width,height,reverse?T.FloatType:T.UnsignedIntType),
  });
  const result=new T.WebGLRenderTarget(1,1,{type:T.FloatType,depthBuffer:false});
  const camera=new T.PerspectiveCamera(48,width/height,.027,30000);
  camera.position.set(0,1,0);
  const ray=lens();
  const u={
    ...ray.uniforms,board:{value:new T.Vector4()},tilt:{value:0},
    post:{value:new T.Vector2()},chart:{value:target.texture},canalQuality:{value:quality}
  };
  const material=(fragmentShader,write)=>new T.ShaderMaterial({
    uniforms:u,vertexShader,fragmentShader,depthTest:write,depthWrite:write,depthFunc:T.AlwaysDepth,
    toneMapped:false,blending:T.NoBlending
  });
  const plane=material(bottom,true),test=material(probe,false);
  const pass=new FullScreenQuad(plane);
  const pixel=new Float32Array(4);
  const rows=[];
  function check(degrees,column,slope,tilt,block=false,stem=0){
    const angle=degrees*Math.PI/180;
    const reach=Math.tan(angle);
    camera.lookAt(0,0,-reach);
    camera.updateMatrixWorld(true);
    ray.update(camera,target);
    // Independent solution via Snell's law and elementary trigonometry.
    const n=1.333;
    const bent=Math.asin(Math.sin(angle-tilt)/n),theta=bent+tilt;
    const path=stem?stem/Math.sin(theta):column/(Math.cos(theta)-slope*Math.sin(theta));
    const run=path*Math.sin(theta),vertical=path*Math.cos(theta);
    const cos=Math.cos(angle),sin=Math.sin(angle),ci=Math.cos(angle-tilt),ct=Math.cos(bent);
    const f=.5*(((ci-n*ct)/(ci+n*ct))**2+((n*ci-ct)/(n*ci+ct))**2);
    const h=run*cos-vertical*sin,z=1/cos+run*sin+vertical*cos;
    const marker=block ? .5+.5*h/(z*Math.tan(24*Math.PI/180)) : -1;
    u.board.value.set(reach,column,slope,marker);
    u.post.value.set(stem,1.3);
    u.tilt.value=tilt;
    pass.material=plane;
    renderer.setRenderTarget(target);pass.render(renderer);
    pass.material=test;
    renderer.setRenderTarget(result);pass.render(renderer);
    renderer.readRenderTargetPixels(result,0,0,1,1,pixel);
    const [location,dist,reflectance,dry]=pixel;
    rows.push({degrees,column,slope,tilt,block,run,location,path,dist,f,reflectance,dry,stem});
  }
  for(const degrees of [2,20,37,51,64,72]){
    for(const depth of [.045,.18,.41]){
      for(const slope of [-.09,0,.09]){
        for(const tilt of [-.048,0,.064])check(degrees,depth,slope,tilt);
      }
    }
  }
  for(const degrees of [22,38,52,64,72]){
    for(const stem of [.035,.14,.24])check(degrees,3,0,0,false,stem);
  }
  check(54,.24,0,0,true);
  const error=context.getError();
  renderer.setRenderTarget(null);
  pass.dispose();test.dispose();plane.dispose();target.dispose();result.dispose();
  renderer.dispose();
  const active=rows.filter(r=>!r.block&&!r.stem);
  const submerged=rows.filter(r=>!!r.stem);
  const worst=(a,b)=>Math.max(...active.map(r=>Math.abs(r[a]-r[b])));
  return {reverse,quality,samples:active.length,error,
    stems:submerged.length,stemTravel:Math.max(...submerged.map(r=>Math.abs(r.path-r.dist))),
    stemRun:Math.max(...submerged.map(r=>Math.abs(r.run-r.location))),
    travel:worst('path','dist'),run:worst('run','location'),
    fresnel:worst('f','reflectance'),leak:rows.at(-1).dry};
}

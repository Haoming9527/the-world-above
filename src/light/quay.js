import {PerspectiveCamera,WebGLRenderTarget,NearestFilter,Vector3,Vector4,Matrix4} from 'three';
import {solarDepth} from './depth.js';
import {narrowPass} from './selection.js';
import {X,toXYZ} from '../base/space.js';

// A rail on the water side can cast a six-metre shadow on the path. A
// 0.5 m texel in the city survey is 2.8 m long there at first light.
// Reserve a narrow solar view of the pavement and ferry, reusing the
// identical light position, encoded depth and moving tree silhouettes.
export const limits=[-60,88,-143,-113];
const centre=toXYZ(14,0,-128),ray=new Vector3(),corner=new Vector3();
export function fitQuay(camera,source){
  camera.position.copy(source);
  ray.subVectors(source,centre);
  const d=ray.length();
  camera.up.crossVectors(X,ray).normalize();
  camera.lookAt(centre);
  camera.updateMatrixWorld(true);
  camera.near=Math.max(.12,d-5400);
  camera.far=26000;
  let w=0,h=0;
  // Half angles via the support of the curved receiver. Include the
  // slab and the tops of the parapets, plus room for the filter footprint.
  const [a,b,c,e]=limits;
  for(let i=0;i<=8;i++)for(const z of [c,e])for(const y of [-1.58,1.37]){
    toXYZ(a+i*(b-a)/8,y,z,corner).applyMatrix4(camera.matrixWorldInverse);
    w=Math.max(w,Math.abs(corner.x/corner.z));
    h=Math.max(h,Math.abs(corner.y/corner.z));
  }
  w=w*1.063+.48/d;
  h=h*1.063+.48/d;
  camera.fov=360/Math.PI*Math.atan(h);
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
}
export function quayLight(renderer,tier){
  const camera=new PerspectiveCamera();
  const filter=narrowPass();
  const target=new WebGLRenderTarget(1,1,{depthBuffer:true,depthTexture:solarDepth(renderer,1,1),generateMipmaps:false,
    minFilter:NearestFilter,magFilter:NearestFilter});
  target.texture.name='Reed Line • low sun';
  const clip=new Matrix4(),step=new Vector4(0,0,0,0);
  const u={sBerth:{value:target.texture},sBerthVP:{value:clip},sTexel:{value:step}};
  const setQuality=q=>{
    const x=Math.min(renderer.capabilities.maxTextureSize,[2048,2560,3072,4096][q]);
    target.setSize(x,Math.ceil(x/8));
  };
  setQuality(tier);
  const render=(scene,source,eye)=>{
    if(eye.distanceToSquared(centre)>441*441){
      step.x=0;return;
    }
    fitQuay(camera,source);
    const p=camera.projectionMatrix.elements;
    step.set(2/(target.width*p[0]),2/(target.height*p[5]),1/p[0],1/p[5]);
    renderer.setRenderTarget(target);
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.render(filter.off?scene:filter.reduce(scene,camera),camera);
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  };
  return {target,camera,u,render,setQuality,filter};
}

export const lightOnQuay=/*glsl*/`
uniform sampler2D sBerth;
uniform mat4 sBerthVP;
uniform vec4 sTexel;
float berthRead(vec2 uv,float limit,float dz){
  vec3 s=textureLod(sBerth,uv,0.).rgb;
  float travel=dot(s,vec3(65536.,256.,1.))*(255./640.);
  return smoothstep(-dz,dz,travel-limit);
}
float crossingLight(vec3 wp,vec3 n){
  if(sTexel.x<=0.||abs(wp.x-14.)>86.||abs(wp.z+128.)>18.)return shadowVisibility(wp,n);
  vec4 q=sBerthVP*vec4(wp,1.);
  vec2 p=q.xy/q.w;
  float d=max(abs(p.x),abs(p.y));
  if(d>.997)return shadowVisibility(wp,n);
  vec3 ray=sLight-wp;
  float dist=length(ray);
  vec2 pitch=q.w*sTexel.xy;
  vec2 unit=.5*sTexel.xy/sTexel.zw;
  vec2 st=(p*.5+.5)/unit;
  vec2 cell=floor(st)+.5,f=fract(st);
  vec3 wx=townWeights(f.x),wy=townWeights(f.y);
  float cosine=dot(n,ray)/dist;
  float slope=sign(cosine)/max(.055,abs(cosine));
  // Integrate comparisons on the actual receiving plane. Off-axis,
  // moving between adjacent projected points changes path length too.
  vec2 grad=pitch*sTexel.zw*((sBerthVP*vec4(n,0.)).xy*slope+p*(q.w/dist));
  float radius=max(pitch.x,pitch.y);
  float depth=dist-(.32*radius+.0021)+dot(.5-f,grad);
  float v=0.;
  for(int i=0;i<3;i++)for(int j=0;j<3;j++){
    vec2 o=vec2(float(i-1),float(j-1));
    v+=wx[i]*wy[j]*berthRead((cell+o)*unit,depth+dot(o,grad),.239*radius);
  }
  float edge=max(d,max(abs(wp.x-14.)/86.,abs(wp.z+128.)/18.));
  if(edge>.913)v=mix(v,shadowVisibility(wp,n),smoothstep(.913,.997,edge));
  return v;
}
`;


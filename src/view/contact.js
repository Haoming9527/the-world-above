import * as T from 'three';
import {rays} from './rays.js';

// Local relief in view space. The bake carries light into the room and the
// mobile objects use probes. The last few centimetres of occlusion need
// to move with them, particularly at a foot or a door crossing a floor.
export function contacts(renderer,screenPass,ray,quality){
  const float=renderer.extensions.has('EXT_color_buffer_float');
  const target=new T.WebGLRenderTarget(8,8,{
    type:float?T.HalfFloatType:T.UnsignedByteType,format:float?T.RGFormat:T.RGBAFormat,
    depthBuffer:false,generateMipmaps:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter
  });
  target.texture.name='Contact • horizon and depth';
  const uniforms={...ray.uniforms,uCount:{value:14},uRadius:{value:.245}};
  const evaluate=screenPass(uniforms,/*glsl*/`
    ${rays}
    uniform int uCount;
    uniform float uRadius;

    // Resolve the derivatives against the side which belongs to this
    // surface. A foreground outline must not inherit the normal behind it.
    vec3 along(vec2 uv,vec3 p,vec2 d){
      vec3 a=viewPos(uv+d)-p;
      vec3 b=p-viewPos(uv-d);
      if(any(greaterThanEqual(uv+d,vec2(1.))))return b;
      if(any(lessThan(uv-d,vec2(0.))))return a;
      return abs(a.z)<abs(b.z)?a:b;
    }
    void main(){
      // Depth uses nearest filtering. The contact target is smaller than
      // the scene, so its centres usually fall between depth samples.
      // Follow each sampled ray through its own depth texel centre, or
      // an oblique plane casts stripes of shadow onto itself.
      vec2 s=1./uSize;
      vec2 center=floor(vT*uSize)+.5;
      vec2 uv=center*s;
      vec3 p=viewPos(uv);
      float z=-p.z;
      float hint=log2(z+1.)/15.;
      if(z>1410.){gl_FragColor=vec4(1.,hint,0.,1.);return;}
      vec3 n=cross(along(uv,p,vec2(s.x,0.)),along(uv,p,vec2(0.,s.y)));
      n*=inversesqrt(max(dot(n,n),1.e-23));
      float radius=mix(min(uRadius,z*.19),min(13.,.073*z),smoothstep(1.6,14.,z));
      float pitch=max(z,.1)*uLens.y*2.*s.y;
      float reach=clamp(radius/pitch,4.,uSize.y*.097);
      float increment=fract(52.982*(fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))));
      float phi=6.2831853*increment;
      vec2 dir=vec2(cos(phi),sin(phi));
      mat2 spiral=mat2(-.7373689,.6754903,-.6754903,-.7373689);
      float sum=0.,total=0.;
      for(int i=0;i<24;i++){
        if(i==uCount)break;
        float fraction=(float(i)+.17+.61*increment)/float(uCount);
        vec2 pixel=center+round(dir*(1.67+reach*fraction*fraction));
        vec3 q=viewPos(clamp(pixel,vec2(.5),uSize-.5)*s)-p;
        float ds=dot(q,q)+.00000001;
        float soft=min(1.,ds/(pitch*pitch*5.));
        float c=max(.0,(dot(n,q)-pitch*.075)*inversesqrt(ds)-.079);
        float fade=clamp(1.-ds/(radius*radius),0.,1.);
        float w=(1.-fraction*.42);
        sum+=c*fade*soft*w;
        total+=w;
        dir*=spiral;
      }
      float exposure=1.-smoothstep(350.,1400.,z);
      float response=exp2(-exposure*sum/total*3.04);
      gl_FragColor=vec4(clamp(response,.30,1.),hint,0.,1.);
    }
  `);
  const u={
    uContact:{value:target.texture},uOcclusion:{value:.74},uGrid:{value:new T.Vector2()},
    uReject:{value:float?690.:177.}
  };
  function render(frame,quality){
    uniforms.uCount.value=[6,10,16,24][quality];
    const ratio=[.38,.5,.64,.94][quality];
    const w=Math.ceil(frame.width*ratio),h=Math.ceil(frame.height*ratio);
    target.setSize(w,h);
    u.uGrid.value.set(w,h);
    evaluate.draw(renderer,target);
  }
  return {render,target,u,uniforms};
}
export const contactFilter=/*glsl*/`
uniform sampler2D uContact;
uniform float uOcclusion;
uniform float uReject;
uniform vec2 uGrid;
float contactShade(vec2 uv,float z){
  if(uOcclusion<=0.||z>1400.)return 1.;
  vec2 p=uv*uGrid-.5;
  vec2 f=fract(p)-.5;
  vec2 first=floor(p)+.5;
  float t=log2(z+1.)/15.,result=.005,weight=.005;
  for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){
    vec2 d=vec2(float(x),float(y));
    vec2 q=textureLod(uContact,(first+d)/uGrid,0.).rg;
    vec2 delta=d-.5-f;
    float w=exp2(-.81*dot(delta,delta)-uReject*abs(q.y-t));
    result+=w*q.x;
    weight+=w;
  }
  return mix(1.,result/weight,uOcclusion);
}
`;

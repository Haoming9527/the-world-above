// Optical chart rendered by a test browser. Scene geometry is defined by
// analytic ray intersections so the reference needs no depth blur code.
import * as T from 'three';
import {getRenderer,hdrTarget,screenPass} from '/src/view/film.js';
import {lens,rays} from '/src/view/rays.js';
import {cloudGLSL} from '/src/clouds/index.js';
import {contactFilter} from '/src/view/contact.js';
import {createDepthOfField,depthOfFieldGLSL} from '/src/optics/index.js';
const args=Object.fromEntries(new URLSearchParams(location.search)),W=+args.w||1280,H=+args.h||720,Q=+(args.q??2);
const canvas=document.createElement('canvas');
document.body.append(canvas);
const renderer=args.log?new T.WebGLRenderer({canvas,logarithmicDepthBuffer:true}):getRenderer(canvas);
renderer.setSize(W,H);
const camera=new T.PerspectiveCamera(+args.fov||20,W/H,.038,26000);
camera.updateMatrixWorld();
const focus={amount:1,vertical:camera.fov,horizontal:20,eye:camera.position,target:new T.Vector3(0,0,-.30),optics:{fStop:+args.n||8}};
const ray=lens(),frame=hdrTarget(renderer,W,H,0,true);
ray.update(camera,frame);
const u={...ray.uniforms,uClouds:{value:null},uFrame:{value:frame.texture},uContact:{value:null},uOcclusion:{value:0},uReject:{value:690},uGrid:{value:new T.Vector2(1,1)}};
const field=createDepthOfField({renderer,camera,screenPass,hdrTarget,uniforms:u})
const plane = camera.getFocalLength(),d0=.30;
const trueF=plane*(d0*1000)/(d0*1000+plane),D=trueF/focus.optics.fStop;
const slope=.5*D*H*plane/(camera.getFilmHeight()*1000)
const r=+(args.radius||Math.min(12,slope*3.0));
const close=1/(1/d0+r/slope),far=1/(1/d0-r/slope)
const cond={d:{value:new T.Vector3(close,d0,far)},r:{value:r},size:{value:new T.Vector2(W,H)},qualityRef:{value:0},range:{value:new T.Vector2(camera.near,camera.far)},phase:{value:0.},mid:{value:+args.mid||0}}
const sceneShader=`
uniform vec3 d;
uniform float r,phase,mid;
uniform vec2 size,range;
uniform int qualityRef;
float disk(vec2 p,float w){return step(length(p),w);}
float band(float x,float w){return step(abs(x),w);}
float stripe(vec2 p,float w){return step(.5,fract((p.x+phase)/w));}
vec4 ray(vec2 p,vec2 sampleOffset){
 vec2 qn=p+sampleOffset,qf=p-sampleOffset;
 float y=p.y/size.y;
 float W=size.x;
 if(y>.66){
  float cy=.825*size.y;
  if(p.x<W*.25){
   float dot1=disk(qf-vec2(.125*W+phase,cy),4.);
   return vec4(vec3(dot1*3.0),d.z);
  }
  if(p.x<W*.5){
   float dot2=disk(qn-vec2(.375*W+phase,cy),4.);
   return dot2>0.?vec4(3.,3.,3.,d.x):vec4(vec3(0.),d.z);
  }
  if(p.x<W*.75){
   if(p.x<.625*W+phase)return vec4(.67,.22,.14,d.y);
   return vec4(.04,.52,.92,d.z);
  }
  return vec4(vec3(step(.875*W+phase,qf.x)),d.z);
 }
 if(y>.33){
  if(p.x<W*.333){
   if(mid>0.){
    if(p.x-sampleOffset.x*mid/r<.16*W+phase)return vec4(.94,.20,.15,1./mix(1./d.y,1./d.z,mid/r));
    return vec4(.05,.36,.70,d.z);
   }
   if(qn.x<.16*W+phase)return vec4(.94,.20,.15,d.x);
   return vec4(.05,.36,.70,d.y);
  }
  if(p.x<W*.667){
   float clr=band(qn.x-.466*W+.22*qn.y-.102*size.y-phase,9.)+band(qn.x-.563*W+phase,3.);
   if(clr>0.)return vec4(.88,.26,.05,d.x);
   return vec4(vec3(.11+.66*stripe(p,23.)),d.y);
  }
  float ring=band(length(p-vec2(.835*W,.50*size.y))-66.,6.);
  if(ring>0.)return vec4(.08,.79,.16,d.y);
  float dots=disk(mod(qf+phase,vec2(59.,53.))-vec2(29.,26.),5.);
  return vec4(vec3(.005,.03,.06)+dots*vec3(2.,1.15,.38),d.z);
 }
 // A slanted target. Its inverse depth, and thus its shift under an offset
 // sub-aperture, are affine in the pinhole image coordinate.
 float a=2./W;
 float sx=(p.x+sampleOffset.x)/(1.+a*sampleOffset.x);
 float z=1./mix(1./d.x,1./d.z,sx/W);
 float spacing=y<.11?6.:y<.22?13.:32.;
 return vec4(vec3(.08+.84*stripe(vec2(sx,p.y),spacing)),z);
}
void main(){
 vec2 p=gl_FragCoord.xy;
 vec4 c=ray(p,vec2(0.));
 if(qualityRef!=0){
   vec2 direction=vec2(1.,0.);
   vec3 total=vec3(0.);
   for(int i=0;i<513;i++){
     vec2 offset=direction*r*sqrt((float(i)+.5)/513.);
     total+=ray(p,offset).rgb;
     direction=mat2(-.737368879,.675490294,-.675490294,-.737368879)*direction;
   }
   c.rgb=total/513.;
 }
 #ifdef USE_REVERSED_DEPTH_BUFFER
 gl_FragDepth=range.x*(range.y/c.w-1.)/(range.y-range.x);
 #elif defined(USE_LOGARITHMIC_DEPTH_BUFFER)
 gl_FragDepth=log2(1.+c.w)/log2(1.+range.y);
 #else
 gl_FragDepth=1.-range.x*(range.y/c.w-1.)/(range.y-range.x);
 #endif
 gl_FragColor=vec4(c.rgb,1.);
}
`
const scene=screenPass(cond,sceneShader);
scene.mat.depthTest=true;scene.mat.depthWrite=true;scene.mat.depthFunc=T.AlwaysDepth;
const output=screenPass(u,'uniform sampler2D uFrame;\n'+rays+cloudGLSL+contactFilter+depthOfFieldGLSL+'\nvoid main(){gl_FragColor=vec4(throughPupil(vT),1.);}')
const gl=renderer.getContext();
function draw(mode){
  cond.qualityRef.value=mode==='reference'?1:0;
  scene.draw(renderer,frame);
  field.enabled=mode==='lens';
  field.render(frame,Q,focus);
  output.draw(renderer,null);
  const pixels=new Uint8Array(W*H*4);
  gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  return pixels;
}

function impulse(pixels,x){
  let energy=0,sx=0,sy=0,r2=0;
  for(let y=Math.floor(.705*H);y<.945*H;y++){
    for(let i=Math.floor((x-.06)*W);i<(x+.06)*W;i++){
      const v=pixels[(y*W+i)*4],dx=i+.5-x*W,dy=y+.5-.825*H;
      energy+=v;sx+=v*dx;sy+=v*dy;r2+=v*(dx*dx+dy*dy);
    }
  }
  // For a uniform disk the mean square radius is R²/2. Subtract
  // the finite area of the input spot, a disk of radius four.
  return {energy,dx:sx/energy,dy:sy/energy,radius:Math.sqrt(2*r2/energy-16)};
}
function discrepancy(image,ref,x,y,dx,dy){
  let n=0,peak=0,square=0;
  for(let j=Math.floor((y-dy)*H);j<(y+dy)*H;j++){
    for(let i=Math.floor((x-dx)*W);i<(x+dx)*W;i++){
      for(let k=0;k<3;k++){
        const idx=(j*W+i)*4+k;
        const d=Math.abs(image[idx]-ref[idx]);
        square+=d*d;n++;peak=Math.max(peak,d);
      }
    }
  }
  return {rms:Math.sqrt(square/n),peak};
}
window.measure=()=>{
  if(!field.supported)return {supported:false};
  const reference=draw('reference'),candidate=draw('lens');
  const spots=[.125,.375].map(x=>({sampled:impulse(reference,x),measured:impulse(candidate,x)}));
  const edge=discrepancy(candidate,reference,.625,.825,.1,.11);
  const soft=discrepancy(candidate,reference,.16,.5,.1,.1);
  const hidden=discrepancy(candidate,reference,.515,.5,.125,.1);
  return {supported:true,reverse:renderer.capabilities.reversedDepthBuffer,
    radius:r,spots,edge,soft,hidden,error:gl.getError()};
};

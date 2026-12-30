// Independent integration over the apparent diameter of the Sunline head.
// The comparison shader uses the production river BRDF without rendering
// the city. A second chart tests fractional visibility on the real lens.
import {launch} from '../../tests/browser.mjs';
import {SUN_RADIUS} from '../../src/base/space.js';
import {limb} from '../../src/base/beam.js';
import assert from 'node:assert/strict';

const cases=[];
for(const cos of [.14,.18,.29,.51,.81,.997])
  for(const spread of [.00032,.00078,.0018])
    for(let u=-7;u<=7;u++)for(let v=-7;v<=7;v++)
      cases.push([cos,spread,u*Math.sqrt(spread)/4,v*Math.sqrt(spread)/4]);

const {page,browser,errors}=await launch({width:320,height:180,url:null});
let data;
try{
  const url=new URL('/beam-test.html',process.env.WORLD_URL||'http://127.0.0.1:5178/').href;
  await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}));
  await page.goto(url);
  data=await page.evaluate(async inputs=>{
    const T=await import('/tests/engine.js');
    const {screenPass,hdrTarget}=await import('/src/view/film.js');
    const {airGLSL}=await import('/src/land/haze.js');
    const {glintGLSL}=await import('/src/river/sun.js');
    const {bedGLSL}=await import('/src/river/shore.js');
    const {strayTransport}=await import('/src/optics/stray.js');
    const {lightRig}=await import('/src/base/day.js');
    const r=new T.WebGLRenderer();
    const w=225,h=inputs.length/w;
    const map=new T.DataTexture(new Float32Array(inputs.flat()),w,h,T.RGBAFormat,T.FloatType);
    map.needsUpdate=true;
    const out=new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:false});
    const rig=lightRig();
    const fragment=[
      'uniform sampler2D trials;',
      airGLSL,bedGLSL.split('// Trace the refracted')[0],glintGLSL,
      'void main(){',
      '  vec4 q=texelFetch(trials,ivec2(gl_FragCoord.xy),0);',
      '  vec3 l=vec3(sqrt(1.-q.x*q.x),0.,q.x);',
      '  vec3 v=vec3(-l.x,0.,l.z);',
      '  vec3 n=normalize(vec3(q.zw,1.));',
      '  float k=slopeBlur*referenceAngle*referenceAngle;',
      '  float v1=glitter(n,v,l,q.y,k);',
      '  float v0=glitter(n,v,l,q.y+.00000535,.0);',
      '  vec3 ray=normalize(vec3(v.xy,1.));',
      '  vec3 p=cameraPosition+ray*(125.+15.*gl_FragCoord.x);',
      '  vec3 T=lightThroughAir(vec3(1.),p)-lightThroughAir(vec3(0.),p);',
      '  gl_FragColor=vec4(v1,v0,length(T-airTransmission(cameraPosition,p)),1.);',
      '}'
    ].join('\n');
    screenPass({...rig.uniforms,trials:{value:map}},fragment).draw(r,out);
    const a=new Float32Array(w*h*4);
    r.readRenderTargetPixels(out,0,0,w,h,a);
    const camera=new T.PerspectiveCamera(58,16/9,.03,30000);
    camera.position.set(0,55.6,0);camera.lookAt(rig.uniforms.uAperture.value);camera.updateMatrixWorld(true);
    const uniforms={uUseFilm:{value:true},uResolved:{value:null},uClouds:{value:null},uFrame:{value:null}};
    const response=strayTransport({renderer:r,camera,rig,screenPass,hdrTarget,uniforms});
    const v={width:{value:0},x:{value:0},offset:{value:0}};
    const draw=screenPass(v,[
      'uniform float width,x,offset;',
      'void main(){',
      ' vec2 p=gl_FragCoord.xy-vec2(width*.5,width*9./32.);',
      ' float q=clamp(x+.5-p.x,0.,1.)*float(length(p)<width*.003);',
      ' gl_FragColor=vec4(vec3(105.+8000.*q+offset),1.);',
      '}'
    ].join('\n'));
    const pupils=[];
    for(const width of [768,1280,1920,3840]){
      const height=width*9/16;
      const image=hdrTarget(r,width,height,0,false);
      uniforms.uResolved.value=image.texture;
      const half=new Uint16Array(4);
      let values=[];
      for(let step=-14;step<=14;step++){
        v.width.value=width;v.x.value=step;
        draw.draw(r,image);
        response.render();
        r.readRenderTargetPixels(response.optical,0,0,1,1,half);
        values.push(T.DataUtils.fromHalfFloat(half[0]));
      }
      let n=0;
      for(let i=-14;i<14;i++)for(let j=-14;j<14;j++)
        if(Math.hypot(i+.5,j+.5)<width*.003)n++;
      const f=height*.5*camera.projectionMatrix.elements[5];
      pupils.push({width,full:n*8000/(f*f),values});
      image.dispose();
    }
    const gl=r.getContext();
    return {chart:Array.from(a),pupils,gl:gl.getError()};
  },cases);
}finally{await browser.close()}
assert.deepEqual(errors,[]);
assert.equal(data.gl,0);
for(const {width,full,values} of data.pupils){
  console.log(width,'expected',full,'clear',values.at(-1),'half',values[14],'blocked',values[0]);
  assert.equal(values[0],0);
  assert.ok(values.every((v,i)=>!i||v>=values[i-1]));
  assert.ok(Math.abs(values.at(-1)/full-1)<.015);
  assert.ok(Math.abs(values[14]/full-.5)<.01);
}

const N=4096;
const pts=[];
for(let i=0;i<N;i++){
  const r=Math.sqrt((i+.5)/N),a=2.399963229728653*i;
  pts.push([r*SUN_RADIUS*Math.cos(a),r*SUN_RADIUS*Math.sin(a),Math.sqrt(1-(r*SUN_RADIUS)**2),1-limb*(1-Math.sqrt(1-r*r))]);
}
function mask(v,a){
  return v>0?2/(1+Math.sqrt(1+a*(1/v**2-1))):0;
}
function expected([c,a,sx,sy]){
  let sum=0,mass=0;
  const s=Math.sqrt(1-c*c);
  const m=Math.sqrt(1+sx**2+sy**2),nv=(c-s*sx)/m;
  for(let [x,y,z,w]of pts){
    const lx=x*c+z*s,lz=z*c-x*s;
    const nl=(sx*lx+sy*y+lz)/m;
    const d=Math.sqrt((lx-s)**2+y*y+(lz+c)**2);
    const h=(sx*(lx-s)+sy*y+lz+c)/(m*d);
    const cos=(-s*(lx-s)+c*(lz+c))/d;
    const transmitted=Math.sqrt(1-(1-cos*cos)/1.333**2);
    const rs=(cos-1.333*transmitted)/(cos+1.333*transmitted);
    const rp=(1.333*cos-transmitted)/(1.333*cos+transmitted);
    const fresnel=.5*(rs*rs+rp*rp);
    const density=Math.exp((h*h-1)/(a*h*h))/(Math.PI*a*h**4);
    sum+=w*fresnel*mask(nv,a)*mask(nl,a)*density/(4*nv*z);
    mass+=w;
  }
  return Math.min(2200,sum/mass);
}
let x=0,y=0,z=0,worst=0;
for(let i=0;i<cases.length;i++){
  const ref=expected(cases[i]);
  const [now,prior,error,valid]=data.chart.slice(4*i,4*i+4);
  assert.ok(valid===1&&now>=0&&Number.isFinite(now));
  x+=ref**2;y+=(now-ref)**2;z+=(prior-ref)**2;
  worst=Math.max(worst,error);
}
const rms=Math.sqrt(y/x),before=Math.sqrt(z/x);
console.log('Directions',cases.length,'rays per direction',N,'relative RMS',rms,'previous',before,'transmission residual',worst);
assert.ok(worst<2e-5&&rms<before*.15&&rms<.015);

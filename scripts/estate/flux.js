import * as T from 'three';
import {loadWindows,windowGLSL} from '/src/windows/index.js';
import {roomLamps,tenancyTime} from '/src/land/estate/district.js';
import {assets} from '/src/base/assets.js';

const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas')});
const context=renderer.getContext();
if(!context.getExtension('EXT_color_buffer_float'))throw Error('Float readback missing');
const compact=new URLSearchParams(location.search).has('compact');
const depot=assets(()=>{},compact);
const windows=await loadWindows(depot);
const grid=16,cell=16,resolution=grid*cell;
const plane=new T.PlaneGeometry(2,2);
const target=new T.WebGLRenderTarget(resolution,resolution,{type:T.FloatType,depthBuffer:false});
const scene=new T.Scene(),camera=new T.Camera();
const meter={
  ...windows,exact:{value:false},beam:{value:new T.Vector3()},sky:{value:new T.Vector3()},
  width:{value:new T.Vector2()},sill:{value:0},sale:{value:false},viewSlope:{value:new T.Vector2()},
  direction:{value:new T.Vector3()},hour:{value:18},night:{value:0},sampleSize:{value:.16}
};
const material=new T.ShaderMaterial({
  uniforms:meter,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:/*glsl*/`
    ${windowGLSL}
    ${tenancyTime}
    ${roomLamps}
    uniform bool exact,sale;
    uniform vec2 width,viewSlope;
    uniform float sill,hour,night,sampleSize;
    uniform vec3 beam,sky,direction;
    void main(){
      vec2 p=gl_FragCoord.xy/16.;
      vec2 uv=fract(p),window=floor(p);
      float home=(window.y*16.+window.x+.5)/256.;
      float side=mod(window.x+window.y*3.,4.);
      uint key=roomKey(home,window,side);
      float activeNight=roomNight(hour,night,home);
      vec3 col;
      if(exact){
        float tenant=float(key)/16384.;
        vec3 eye=vec3(-viewSlope,1.)*13.;
        vec2 program=vec2(sill,sale?2.+mod(floor(tenant/6.),4.):.0);
        col=behindWindow(uv,width,eye,sky,beam,direction,activeNight,tenant,width*(1./16.),program);
      }else{
        col=roomFlux(uv,width,viewSlope,sky,beam,direction,activeNight,key,width*sampleSize,sill,sale,true);
      }
      gl_FragColor=vec4(col,float(key));
    }
  `
});
scene.add(new T.Mesh(plane,material));
const output=new Float32Array(resolution*resolution*4);
function read(exact,footprint){
  meter.exact.value=exact;
  meter.sampleSize.value=footprint;
  renderer.setRenderTarget(target);renderer.render(scene,camera);
  renderer.readRenderTargetPixels(target,0,0,resolution,resolution,output);
  const byWindow=new Float64Array(grid*grid);
  for(let i=0;i<output.length;i+=4){
    const x=(i/4)%resolution,y=Math.floor((i/4)/resolution);
    const row=Math.floor(y/cell),col=Math.floor(x/cell);
    const key=(Math.round((row*16+col+.5)*64)*251+col*104827+row*917381+((col+3*row)&3)*359137)&8388607;
    if(output[i+3]!==key)throw Error('Window key disagrees with JS');
    byWindow[row*grid+col]+=(output[i]*.2126+output[i+1]*.7152+output[i+2]*.0722)/(cell*cell);
  }
  if(!byWindow.every(v=>Number.isFinite(v)&&v>=0))throw Error('Invalid radiance');
  return byWindow;
}
function report(rows){
  let sum=0,n=0;
  for(const value of rows){sum+=value;if(value>.014)n++}
  rows=rows.slice().sort();
  return {mean:sum/rows.length,p95:rows[Math.floor(.95*rows.length)],max:rows.at(-1),active:n};
}
function campaign(hour,extent,slope,sun){
  const night=hour>18||hour<5;
  meter.width.value.set(extent[0],extent[1]);
  meter.sill.value=extent[2];
  meter.sale.value=extent[3];
  meter.hour.value=hour;meter.night.value=night?1:0;
  meter.viewSlope.value.fromArray(slope);
  meter.direction.value.fromArray(sun).normalize();
  meter.sky.value.fromArray(night?[.019,.028,.052]:[.53,.66,.84]);
  meter.beam.value.fromArray(night?[0,0,0]:[8.7,7.8,6.4]);
  const exact=report(read(true,1/16)),large=report(read(false,.158)),small=report(read(false,.469));
  return {hour,extent,slope,sun,exact,large,small};
}
window.checkFlux=()=>{
  const rows=[];
  for(const hour of [21,2,9]){
    for(const extent of [[1.31,1.63,.88,false],[2.53,2.173,.74,false],[3.17,3.2,.067,true]]){
      for(const slope of [[0.,0.],[.416,-.294],[-.216,.532]]){
        rows.push(campaign(hour,extent,slope,[.2,.78,.54]));
      }
    }
  }
  return {compact,windows:grid*grid,rows,error:context.getError()};
};


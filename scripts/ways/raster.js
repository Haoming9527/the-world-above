// Uses the same compiled terrain function and WebGL data textures as the scene.
import * as T from 'three';
import {C,L} from '../../src/base/space.js';
import {relief} from '../../src/land/survey.js';
import {surfaceGLSL} from '../../src/land/relief.js';
import {crestGLSL} from '../../src/land/foreshore.js';
import {mineralCheck} from './mineral.js';

function readPixels(renderer,w,h,uniforms,fragmentShader){
  const target=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
  const material=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,blending:T.NoBlending,fragmentShader,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}'
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);
  mesh.frustumCulled=false;
  const previous=renderer.getRenderTarget();
  const out=new Uint8Array(w*h*4);
  try{
    renderer.setRenderTarget(target);
    renderer.render(mesh,new T.OrthographicCamera(-1,1,1,-1,0,2));
    renderer.readRenderTargetPixels(target,0,0,w,h,out);
    return out;
  }finally{
    renderer.setRenderTarget(previous);
    target.dispose();mesh.geometry.dispose();material.dispose();
  }
}

function plots({renderer,land}){
  const {uLand}=land.ground.uniforms;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=2048;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(uLand.value.image,0,0);
  const pixels=ctx.getImageData(0,0,2048,2048).data;
  const out=readPixels(renderer,2048,2048,{uLand},`
    uniform sampler2D uLand;
    void main(){
      float code=texelFetch(uLand,ivec2(gl_FragCoord.xy),0).a;
      gl_FragColor=vec4(code,code,code,1.);
    }`);
  const tally=new Uint32Array(256);
  let mismatch=0,invalid=0;
  for(let i=0;i<out.length;i+=4){
    const code=out[i];
    tally[code]++;
    if(code!==pixels[i+3])mismatch++;
    if(code<128)invalid++;
  }
  let worn=0,bare=0;
  for(let i=0;i<8192;i++){
    const s=-1312+(i%128)*.15,z=4832+Math.floor(i/128)*.3;
    const wear=land.survey.fieldTracks(s,z);
    if(!Number.isFinite(wear)||wear<0||wear>1)throw Error('Invalid wheel weight');
    if(wear>.5)worn++;
    if(wear===0)bare++;
  }
  return {pixels:out.length/4,mismatch,invalid,headings:tally.filter((n,i)=>n&&i!==191&&i!==255).length,
    planted:1-(tally[255]+tally[191])/(2048*2048),minerals:tally[191],worn,bare};
}

// Independent reference uses the two original square arrays with their
// original addressing. Reconstruct each half value from the metre survey.
function verifyCodes(sheet){
  const raw=new Uint16Array(sheet.w*sheet.w);
  let mismatches=0;
  for(let j=0,i=0;j<sheet.w;j++)for(let x=0;x<sheet.w;x++,i++){
    raw[i]=T.DataUtils.toHalfFloat(sheet.values[i]);
    if(raw[i]!==sheet.half[j*sheet.stride+x*sheet.pixelStride])mismatches++;
  }
  const map=new T.DataTexture(raw,sheet.w,sheet.w,T.RedFormat,T.HalfFloatType);
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return {map,mismatches};
}

function elevations({renderer,land}){
  const {land:coarse,quay:fine,river}=land.survey;
  const g=verifyCodes(coarse),q=verifyCodes(fine);
  const side=512;
  const sites=new Float32Array(side*side*2);
  let state=2049;
  const noise=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296-.5);
  for(let i=0;i<side*side;i++){
    let s,z;
    if(i<8192){
      const [x,y,h]=river[i%river.length];
      s=x+noise()*2.5*h;z=y+noise()*6;
    }else if(i<65536){
      const d=(i%2?768:672)+(i%3?noise()*.33:0);
      const bound=(i%4<2?d:-d),lateral=noise()*1536;
      s=i%8<4?lateral:bound;z=i%8<4?bound:lateral;
    }else if(i<131072){
      s=noise()*1590;z=noise()*1590;
    }else if(i<163840){
      const end=(i%2?1:-1)*.5;
      s=i%8<4?C*end+noise()*.33:C*noise();
      z=i%8<4?L*noise():L*end+noise()*.33;
    }else{
      s=noise()*C;z=noise()*L;
    }
    sites[2*i]=s;sites[2*i+1]=z;
  }
  const input=new T.DataTexture(sites,side,side,T.RGFormat,T.FloatType);
  input.needsUpdate=true;
  const uniforms={uDEM:land.ground.uniforms.uDEM,sites:{value:input},terrain:{value:g.map},port:{value:q.map}};
  const encoded=readPixels(renderer,side,side,uniforms,`
    ${relief}
    uniform sampler2D terrain,port,sites;
    float separate(vec2 sz){
      float a=max(abs(sz.x),abs(sz.y)),fine=0.;
      if(a<768.){
        fine=textureLod(port,sz/1537.+.5,0.).r;
        if(a<=672.)return fine;
      }
      float coarse=textureLod(terrain,(projectSurvey(sz)*2048.+.5)/2049.,0.).r;
      return mix(fine,coarse,smoothstep(672.,768.,a));
    }
    void main(){
      vec2 sz=texelFetch(sites,ivec2(gl_FragCoord.xy),0).rg;
      uint q=floatBitsToUint(abs(highPoint(sz)-separate(sz)));
      gl_FragColor=vec4(uvec4(q,q>>8u,q>>16u,q>>24u)&255u)/255.;
    }`);
  input.dispose();g.map.dispose();q.map.dispose();
  const view=new DataView(encoded.buffer);
  const delta=new Float32Array(side*side);
  let sum=0,max=0,riverMax=0,nestedMax=0,coarseMax=0;
  for(let i=0;i<delta.length;i++){
    const d=delta[i]=view.getFloat32(i*4,true);
    sum+=d;max=Math.max(max,d);
    if(i<8192)riverMax=Math.max(riverMax,d);
    else if(i<131072)nestedMax=Math.max(nestedMax,d);
    if(Math.max(Math.abs(sites[i*2]),Math.abs(sites[i*2+1]))>=768)coarseMax=Math.max(coarseMax,d);
  }
  delta.sort();
  return {shared:coarse.map===fine.map,rawCells:coarse.w**2+fine.w**2,mismatch:g.mismatches+q.mismatches,
    probes:delta.length,avg:sum/delta.length,p999:delta[Math.floor(.999*delta.length)],max,riverMax,nestedMax,coarseMax};
}
// Probe the exact chart vertices generated by the nearest LOD. The
// independent CPU reference is double precision on the original half
// samples, as used by the herb and outdoor furniture contact tests.
function patchHeights({renderer,land}){
  const side=512,n=side*side;
  const values=new Float64Array(n),uv=new Float32Array(n*2);
  const {land:raw,quay}=land.survey;
  const half=new Float64Array(65536);
  for(let i=0;i<65536;i++)half[i]=T.DataUtils.fromHalfFloat(i);
  const read=(map,x,y)=>{
    const i=Math.min(map.w-2,Math.floor(x)),j=Math.min(map.w-2,Math.floor(y));
    const k=map.pixelStride,p=i*k+j*map.stride,q=p+map.stride;
    const t=x-i,s=y-j,f=map.half;
    return (1-s)*((1-t)*half[f[p]]+t*half[f[p+k]])+s*((1-t)*half[f[q]]+t*half[f[q+k]]);
  };
  const expected=(u,v)=>{
    const s=(u-.5)*C,z=(v-.5)*L;
    const d=Math.max(Math.abs(s),Math.abs(z));
    const full=read(raw,u*2048,v*2048);
    if(d>=768)return full;
    const fine=read(quay,s+768,z+768);
    const a=Math.max(0,(d-672)/96);
    return fine+(full-fine)*a*a*(3-2*a);
  };
  let state=86251;
  const noise=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296-.5);
  for(let i=0;i<n;i++){
    let u,v,resolution=32768;
    if(i<65536){
      u=.5+noise()*1560/C;v=.5+noise()*1560/L;
      resolution=262144;
    }else if(i<131072){
      u=.089+noise()*.12;v=.66+noise()*.65;
    }else if(i<147456){
      u=i%2;v=.5+noise();
    }else{
      u=.5+noise();v=.5+noise();
    }
    u=uv[i*2]=Math.round(u*resolution)/resolution;
    v=uv[i*2+1]=Math.round(v*resolution)/resolution;
    values[i]=expected(u,v);
  }
  const input=new T.DataTexture(uv,side,side,T.RGFormat,T.FloatType);
  input.needsUpdate=true;
  const uniforms={uDEM:land.ground.uniforms.uDEM,sites:{value:input}};
  const obtain=expr=>{
    const encoded=readPixels(renderer,side,side,uniforms,`
      ${relief}
      ${surfaceGLSL}
      uniform sampler2D sites;
      void main(){
        vec2 uv=texelFetch(sites,ivec2(gl_FragCoord.xy),0).rg;
        vec2 sz=scaleSurvey*(uv-.5);
        uint q=floatBitsToUint(${expr});
        gl_FragColor=vec4(uvec4(q,q>>8u,q>>16u,q>>24u)&255u)/255.;
      }`);
    return new DataView(encoded.buffer);
  };
  const current=obtain('surfacePoint(sz,uv,1./2048.)');
  const rawView=obtain('highPoint(sz)');
  input.dispose();
  const error=new Float64Array(n);
  let rawMax=0,peakMax=0,sum=0,peakProbes=0;
  for(let i=0;i<n;i++){
    rawMax=Math.max(rawMax,Math.abs(rawView.getFloat32(4*i,true)-values[i]));
    const d=error[i]=Math.abs(current.getFloat32(4*i,true)-values[i]);
    if(values[i]>510){peakMax=Math.max(d,peakMax);peakProbes++}
    sum+=d;
  }
  error.sort();
  return {probes:n,peakProbes,rawMax,peakMax,avg:sum/n,max:error[n-1],p999:error[Math.floor(.999*n)]};
}

// Sample the same break lines as the vertex shader. A wall can appear to
// meet the water while leaving its upper roots suspended at a coarser LOD.
// Check both crossings and monotonicity of each section in physical metres.
function crestSections({renderer,land}){
  const w=625,levels=6,count=20,h=levels*count;
  function sample(expr){
    const bytes=readPixels(renderer,w,h,{uDEM:land.ground.uniforms.uDEM},`
      ${relief}
      ${surfaceGLSL}
      ${crestGLSL}
      void main(){
        float row=floor(gl_FragCoord.y);
        float span=exp2(-9.-floor(row/20.));
        float pitch=1280.*span;
        vec2 p=vec2(.5*floor(gl_FragCoord.x)-209.5,
                    pitch*(floor(-332./pitch)-2.+mod(row,20.)));
        vec2 uv=projectSurvey(p);
        fitCrest(p,uv,span);
        uint q=floatBitsToUint(${expr});
        gl_FragColor=vec4(uvec4(q,q>>8u,q>>16u,q>>24u)&255u)/255.;
      }`);
    const data=new DataView(bytes.buffer);
    return (i,j)=>data.getFloat32(4*(i+w*j),true);
  }
  const z=sample('p.y'),ground=sample('surfacePoint(p,uv,span)');
  let shift=0,foot=0,drift=0,sections=0;
  for(let i=0;i<w;i++)for(let k=0;k<levels;k++){
    let a,b,bank=NaN,root=NaN;
    for(let j=k*count;j<(k+1)*count;j++){
      const c=z(i,j),d=ground(i,j);
      drift=Math.max(drift,Math.abs(d-land.height(.5*i-209.5,c)));
      if(a!=null){
        if(!(c>a))throw Error('Inverted shoreline facet');
        if(a< -332.04&&c>= -332.04)root=b+(-332.04-a)*(d-b)/(c-a);
        if(b>=-2.5&&d< -2.5)bank=a+(-2.5-b)*(c-a)/(d-b);
      }
      a=c;b=d;
    }
    if(!Number.isFinite(bank+root))throw Error('Missing wall segment');
    shift=Math.max(shift,Math.abs(bank-(-332+2.5/5.5)));
    foot=Math.max(foot,Math.abs(root));
    sections++;
  }
  if(!(foot<.001&&shift<.001&&drift<.001))throw Error('Wall seating mismatch '+JSON.stringify({foot,shift,drift}));
  return {sections,shift,foot,drift};
}

export function verify(app){
  return {elevations:elevations(app),plots:plots(app),stone:mineralCheck(app,readPixels),
    patches:patchHeights(app),crest:crestSections(app),glError:app.renderer.getContext().getError()};
}

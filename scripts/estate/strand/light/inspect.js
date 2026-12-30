// Read the same parcel map as the street and terrace shaders. Probe the
// compiled receiver on the GPU and compare to independent scalar sampling.
import * as T from 'three';
import {basin} from '../../../../src/land/estate/yards/strand/basin.js';
import {reach} from '../../../../src/land/estate/yards/strand/boundary.js';
import {cutting} from '../../../../src/land/estate/yards/strand/scarp.js';

const {width,height,step,u,v}=reach;
const initial=[.235,.218,.176];
const smooth=(a,b,t)=>{
  const f=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return f*f*(3-2*f);
};
const scale=[1.07,.125,.168,.134,.159];
const plate=(s,z)=>[((s-289+z+417)*Math.SQRT1_2-u)/step,
  ((z+417-s+289)*Math.SQRT1_2-v)/step];

function cpu(record,phase,x,y,sx,sy,d){
  const [sky,flux,hour,day]=phase;
  const [a,b]=plate(x,y);
  const margin=Math.min(a,b,width-1-a,height-1-b);
  const weight=smooth(7,39,margin)*(1-smooth(810,1150,d));
  if(!weight)return [...initial,0];
  const out=Array(7).fill(0);
  function gather(x,y){
    const u=Math.floor(x),v=Math.floor(y);
    for(let i=u;i<=u+1;i++)for(let j=v;j<=v+1;j++){
      if(i<0||i>=width||j<0||j>=height)throw Error('Read outside plate');
      const idx=2*(i+width*j),A=record[idx],B=record[idx+1];
      const raw=[A&255,A>>8&255,A>>16,B&255,B>>8&255,B>>20,B>>16&15];
      const k=.5*(1-Math.abs(i-x))*(1-Math.abs(j-y));
      for(let channel=0;channel<7;channel++)
        out[channel]+=k*(channel<5?scale[channel]*(raw[channel]/255)**2:raw[channel]);
    }
  }
  const extent=Math.hypot(sx,sy)/step;
  const k=(extent?Math.min(.268,5/extent):0)*smooth(1.54,2.78,extent)/step;
  const dx=(sx+sy)*k*Math.SQRT1_2,dy=(sy-sx)*k*Math.SQRT1_2;
  gather(a-dx,b-dy);gather(a+dx,b+dy);
  const A=smooth(6.3,7.93,hour),B=smooth(7.93,11.8,hour),C=smooth(12.4,17.7,hour);
  const beam=day*((1-A)*out[1]+(A-B)*out[2]+(B-C)*out[3]+C*out[4]);
  const tint=[1+(out[5]-8)/24,1,1+(out[6]-8)/24];
  const y0=.28*tint[0]+.592+.128*tint[2];
  const rgb=initial.map((base,i)=>{
    const ratio=tint[i]/y0;
    const fill=sky[i]*out[0]*(1+.432*(ratio-1))+beam*flux[i]*ratio;
    return base+weight*(fill-base);
  });
  return [...rgb,weight];
}

// Confirm that no program has accidentally reused constants from a
// different chart. Capture the actual data stores and shader bindings.
export function inspectWaterworks(app){
  const {renderer,scene}=app,gl=renderer.getContext();
  const {light}=app.land.city.conduit;
  const types=[gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_3D,
    gl.SAMPLER_CUBE,gl.SAMPLER_CUBE_SHADOW,gl.INT_SAMPLER_2D,gl.UNSIGNED_INT_SAMPLER_2D];
  let samplers=0,combined=0,housing=0,locations=0,stone=0,panels=0,streets=0,ground=0,programs=0,batches=0;
  for(const {program:p} of renderer.info.programs){
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Shader failed to link');
    let count=0,attributes=0,field=false,bank=false;
    const active=[];
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const t=gl.getActiveUniform(p,i);
      if(types.includes(t.type)){
        count+=t.size;active.push([t.name.replace(/\[0\]$/,''),t.size]);
      }
      if(t.name==='uHouseField')field=true;
      if(t.name==='uBasin')bank=true;
    }
    if(!field&&!bank)continue;
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){
      const {type,name}=gl.getActiveAttrib(p,i);
      attributes+=type===gl.FLOAT_MAT4?4:type===gl.FLOAT_MAT3?3:type===gl.FLOAT_MAT2?2:1;
      if(name==='sheetUV')stone++;
      if(name==='houseChart')panels++;
    }
    // Combined uniforms and the two individual shader stages have
    // different limits. Count array elements in each stage as well.
    for(const shader of gl.getAttachedShaders(p)){
      const source=gl.getShaderSource(shader);
      const n=active.reduce((sum,[key,units])=>sum+(source.includes(key)?units:0),0);
      samplers=Math.max(samplers,n);
      if(field)housing=Math.max(housing,n);
    }
    combined=Math.max(combined,count);locations=Math.max(locations,attributes);programs++;
  }
  const maps=new Set(),addresses=new Set(),programFields=new Map(),pitching=new Set();
  scene.traverse(o=>{
    const m=o.material;
    if(m?.userData?.houseTransfer){
      const props=renderer.properties.get(m),p=props.currentProgram;
      const texture=props.uniforms?.uHouseField?.value;
      if(p&&texture){
        const prev=programFields.get(p);
        if(prev&&prev!==texture)throw Error('Different diffuse transfer bases share a program');
        programFields.set(p,texture);
        if(texture===light.texture)batches++;
      }
    }
    if(!m?.uniforms?.uBasin)return;
    addresses.add(m.uniforms.uBasin.value);
    if(m.uniforms.uPitch)pitching.add(m.uniforms.uPitch.value);
    maps.add(m.uniforms.uLots?.value);
    if(m.fragmentShader.includes('bankRadiance(loc,dx,dy,dist,estateDay,ambient)'))streets++;
    if(m.fragmentShader.includes('bankRadiance(loc,dFdx(loc),dFdy(loc),dist,estateDay,sky)'))ground++;
  });
  if(maps.size!==1||addresses.size!==1)throw Error('Inconsistent parcel bindings');
  const [src]=maps,[base]=addresses,{data,width:columns,height:rows}=src.image;
  const [bank]=pitching;
  if(pitching.size!==1||!bank.isDataArrayTexture||!bank.generateMipmaps||
     bank.image.depth!==2||bank.image.width!==(app.depot.compact?448:896))
    throw Error('Bank material dimensions or bindings');
  const end=base+width*height/2;
  if(columns!==1024||base<=0||end>rows*columns)throw Error('Bank address out of bounds');
  const payload=data.subarray(4*base,4*end);
  for(const t of payload)if(t<0||t>=16777216||!Number.isInteger(t))throw Error('Inexact packed word');
  const probe=verify(renderer,src,base,payload);
  return {columns,rows,base,end,streets,ground,programs,stone,panels,samplers,housing,combined,
    pitchWidth:bank.image.width,stems:app.land.city.conduit.sedges,
    limit:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),locations,batches,
    samples:light.samples,attached:light.attached,revision:light.revision,probe};
}

function verify(renderer,src,base,payload){
  const count=1536;
  const pos=new Float32Array(count*3),delta=new Float32Array(count*2);
  for(let i=0;i<count;i++){
    const x=i*373%(width+21)-10+.392,y=i*113%(height+13)-6+.813;
    const [s,z]=cutting(u+x*step,v+y*step);
    pos.set([s,z,i%7===4?(i%19)*68:397],i*3);
    const footprint=[.002,.54,.8,1.231,2.7,8.11,.32][i%7];
    delta.set([Math.cos(i)*footprint,Math.sin(i)*footprint],i*2);
  }
  const uniforms={uBasin:{value:base},uLots:{value:src},uHour:{value:0},
    uSkylight:{value:new T.Vector3()},uFlux:{value:new T.Vector3()},day:{value:1}};
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  g.setAttribute('axis',new T.BufferAttribute(delta,2));
  const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      attribute vec2 axis;
      flat varying vec2 span;
      flat varying vec3 site;
      void main(){
        site=position;span=axis;
        gl_Position=vec4((float(gl_VertexID)+.5)*2./${count}.-1.,0.,0.,1.);
        gl_PointSize=1.;
      }`,
    fragmentShader:`
      uniform highp sampler2D uLots;
      vec4 parcelAt(int i){return texelFetch(uLots,ivec2(i%1024,i/1024),0);}
      uniform float uHour,day;
      uniform vec3 uSkylight,uFlux;
      flat varying vec2 span;
      flat varying vec3 site;
      ${basin}
      void main(){
        vec3 result=vec3(${initial});
        float mask=bankRadiance(site.xy,span,vec2(0.),site.z,day,result);
        gl_FragColor=vec4(result,mask);
      }`});
  const mesh=new T.Points(g,mat),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,5);
  scene.add(mesh);camera.position.z=1;mesh.frustumCulled=false;
  const prev=renderer.getRenderTarget();
  const target=new T.WebGLRenderTarget(count,1,{type:T.FloatType,depthBuffer:false});
  const result=new Float32Array(count*4);
  const zero=[0,0,0],one=[1,1,1];
  const phases=[[one,zero,0,0],...[6.3,7.93,11.88,17.7].map(h=>[zero,one,h,1]),
    [[.28,.32,.46],[2.851,2.0,1.431],7.11,.729],[[.032,.061,.088],zero,21.15,0]];
  let max=0,total=0,wet=0,edge=0,dark=0;
  try{
    renderer.setRenderTarget(target);
    for(const phase of phases){
      uniforms.uSkylight.value.fromArray(phase[0]);uniforms.uFlux.value.fromArray(phase[1]);
      uniforms.uHour.value=phase[2];uniforms.day.value=phase[3];
      renderer.clear();renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,count,1,result);
      for(let i=0;i<count;i++){
        const j=i*3,k=i*2;
        const sample=cpu(payload,phase,pos[j],pos[j+1],delta[k],delta[k+1],pos[j+2]);
        for(let c=0;c<4;c++){
          const err=Math.abs(result[4*i+c]-sample[c]);
          total+=err**2;max=Math.max(max,err);
        }
        if(sample[3]===1)wet++;
        else if(sample[3]===0)dark++;
        else edge++;
      }
    }
    return {max,rms:Math.sqrt(total/(phases.length*count*4)),wet,edge,dark};
  }finally{
    renderer.setRenderTarget(prev);g.dispose();mat.dispose();target.dispose();
  }
}

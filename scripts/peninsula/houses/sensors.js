// Exercise the material's actual vertex and fragment hooks at arbitrary
// sub-texel positions. The CPU path evaluates the chart coordinates and
// bilinear filtering separately. No test shader ships with the application.
import * as T from 'three';
import {residentialParts} from '../../../src/peninsula/boxes.js';

function locations(parts,count,round){
  let seed=484243;
  const unit=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const batch=parts.filter(item=>!!item.tube===round);
  const geometry=new T.BufferGeometry();
  const attributes={position:3,normal:3,uv:2,houseChart:4};
  for(const [key,size] of Object.entries(attributes)){
    const array=key==='houseChart'?new Uint16Array(size*count):new Float32Array(size*count);
    geometry.setAttribute(key,new T.BufferAttribute(array,size));
  }
  const {position,normal,uv,houseChart}=geometry.attributes;
  const samples=[];
  for(let t=0;t<count;t++){
    const {mesh}=batch[Math.floor(unit()*batch.length)];
    const stream=mesh.geometry.attributes.houseChart;
    const k=4*Math.floor(unit()*stream.count);
    const [x,y,d,e]=stream.array.subarray(k,k+4);
    houseChart.setXYZW(t,x,y,d,e);
    // Include exact corners and half-texel samples to exercise the clamp.
    const s=t%17===1?0:t%17===2?1:t%17===3?.5:unit();
    const f=t%11===1?0:t%11===2?1:t%11===3?.5:unit();
    let u0=x,v0=y,w,h;
    const shape=t%6;
    if(round){
      const cap=(e>>7)&127;
      w=d;h=e&127;
      if(shape>3){
        const sign=shape===4?-1:1;
        normal.setXYZ(t,0,sign,0);
        u0+=shape===4?0:cap;v0+=h;
        w=cap;h=cap;
      }else normal.setXYZ(t,Math.sin(s*2*Math.PI),0,Math.cos(s*2*Math.PI));
      uv.setXY(t,s,f);
    }else{
      const first=(e>>7)%3,second=Math.floor((e>>7)/3),axes=[first,second,3-first-second];
      const a=d&127,b=d>>7,c=e&127;
      const side=shape%2,j=shape>>1;
      const axis=axes[j];
      const i=axes[j===1?0:1],l=axes[j===2?0:2];
      const sign=2*side-1;
      if(j===0){u0+=b*side;w=b;h=c}
      if(j===1){u0+=2*b+a*side;w=a;h=c}
      if(j===2){u0+=b*side;v0+=c;w=b;h=a}
      position.array[t*3+axis]=.5*sign;normal.array[t*3+axis]=sign;
      position.array[t*3+i]=s-.5;position.array[t*3+l]=f-.5;
    }
    const col=round&&shape<=3?s*(w-1):s*(w-.5)-.25;
    const row=f*(h-.5)-.25;
    samples.push([u0+Math.min(w-1,Math.max(0,col)),v0+Math.min(h-1,Math.max(0,row))]);
  }
  return {geometry,samples,material:batch[0].mesh.material};
}

function cpu(map,meta,u,v){
  const i=Math.floor(u),j=Math.floor(v),{data,width}=map.image;
  const raw=[0,0,0,0];
  for(let a=0;a<2;a++)for(let b=0;b<2;b++){
    const p=(i+a+width*(j+b))*4;
    const weight=(a?u-i:1-(u-i))*(b?v-j:1-(v-j));
    if(!weight)continue;
    for(let k=0;k<4;k++)raw[k]+=weight*data[p+k]/255;
  }
  const sky=meta.sky*raw[0]**2;
  const lamp=meta.lamp*(2**(12*raw[1])-1);
  const noon=meta.noon*raw[2]**2;
  const slope=meta.slope*(2*raw[3]-1)*Math.abs(2*raw[3]-1);
  const estimate=meta.solar;
  const sun=estimate[0].map((v,i)=>noon*v+Math.max(0,slope)*estimate[1][i]+Math.max(0,-slope)*estimate[2][i]);
  return [sky,sun[0],lamp,...sun.slice(1)].map((gain,i)=>meta.dye[i].map(k=>gain*k));
}

export function verifyHousing(app,round,count=4096){
  const {renderer,houses:{meta}}=app;
  if(meta.channels!==4)throw Error('A solar atlas is required');
  const {geometry,samples,material}=locations(residentialParts(app.district.residents.kit),count,round);
  const shader={uniforms:{},vertexShader:`
    void main() {
      float pixel=(float(gl_VertexID)+.5)*2./${count}.-1.;
      gl_Position=vec4(pixel,.0,.0,1.);gl_PointSize=1.;
    }
  `,fragmentShader:`
    uniform vec4 uBeamBlend;
    uniform vec3 uSkylight,uFlux;
    uniform float uYardSun,uNight;
    void main() {
      vec3 place=vec3(.0),wNor=vec3(.0,1.,.0);
      gl_FragColor=vec4(receiveYard(place,wNor,ambientAt(place,wNor)),1.);
    }
  `};
  material.onBeforeCompile(shader,renderer);
  const uniform=shader.uniforms;
  shader.uniforms={uHouseField:uniform.uHouseField,
    uBeamBlend:{value:new T.Vector4()},uSkylight:{value:new T.Vector3()},uFlux:{value:new T.Vector3()},
    uYardSun:{value:1},uNight:{value:0}};
  const mat=new T.ShaderMaterial({...shader,depthTest:false,depthWrite:false});
  const draw=new T.Points(geometry,mat);draw.frustumCulled=false;
  const scene=new T.Scene();scene.add(draw);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=1;
  const output=new T.WebGLRenderTarget(count,1,{type:T.FloatType,depthBuffer:false});
  const previous=renderer.getRenderTarget();
  const reference=samples.map(([u,v])=>cpu(uniform.uHouseField.value,meta,u,v));
  const result=[];
  try{
    renderer.setRenderTarget(output);
    const readout=new Float32Array(count*4);
    for(let signal=0;signal<6;signal++){
      const u=shader.uniforms;
      u.uSkylight.value.setScalar(signal===0?1:0);
      u.uFlux.value.setScalar(signal!==0&&signal!==2?1:0);
      u.uNight.value=signal===2?1:-.014/.986;
      u.uBeamBlend.value.set(+(signal===1),+(signal===3),+(signal===4),+(signal===5));
      renderer.clear();renderer.render(scene,camera);
      renderer.readRenderTargetPixels(output,0,0,count,1,readout);
      let worst=0,peak=0,sum=0;
      for(let i=0;i<count;i++){
        if(readout[i*4+3]!==1)throw Error('Missing shaded sample '+i);
        for(let k=0;k<3;k++){
          const target=reference[i][signal][k],v=readout[i*4+k];
          const error=Math.abs(target-v);
          peak=Math.max(peak,target);
          worst=Math.max(worst,error);sum+=error**2;
        }
      }
      result.push({max:worst,peak,rms:Math.sqrt(sum/(3*count))});
    }
    return {result,count,error:renderer.getContext().getError()};
  }finally{
    renderer.setRenderTarget(previous);
    mat.dispose();geometry.dispose();output.dispose();
  }
}

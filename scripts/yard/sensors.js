// In-browser check of the uploaded square planes. The CPU reference follows
// the directional grid in metres and never uses the shader's UV addresses.
import * as T from 'three';
import {rng,clamp,smooth} from '../../src/base/space.js';
import {yardGLSL} from '../../src/light/yard.js';

const coeff=[1.08,.137,.22,.24,.21,.56*(.28*1.326+.592*.937+.128*.631)];
function recover(A,B,x,z,h=0){
  const axes=[x,z,h].map((v,i)=>{
    const limit=[A.width,A.height,A.depth||1][i]-1;
    const p=clamp(v,0,limit),a=Math.floor(p);
    return [[a,1-p+a],[Math.min(limit,a+1),p-a]];
  });
  const values=[0,0,0,0,0,0];
  for(const [i,wi] of axes[0])for(const [j,wj] of axes[1])for(const [k,wk] of axes[2]){
    const weight=wi*wj*wk/255,index=4*(i+A.width*(j+A.height*k));
    for(let c=0;c<6;c++)values[c]+=weight*(c<4?A:B).data[index+(c&3)];
  }
  return values.map((v,c)=>coeff[c]*v*v);
}

function measure(yard,ground,[x,y,z],n){
  const empty=[0,0,0,0,0,0];
  const edge=smooth(0,4,Math.min(35-Math.abs(x),40-Math.abs(z+24)));
  if(edge<=.001)return empty;
  const A=yard.u[ground?'uWalkA':'uYardA'].value.image;
  const B=yard.u[ground?'uWalkB':'uYardB'].value.image;
  const col=(x+35)*(A.width-1)/70,row=(z+64)*(A.height-1)/80;
  if(ground)return recover(A,B,col,row).map(v=>v*edge);
  const H=yard.meta.height;
  if(y<-.86||y>H*1.21)return empty;
  const altitude=y-.311-x*x/5120;
  const high=4.2+1.2*(H-8);
  const weight=edge*(1-smooth(high-2,high,altitude));
  if(weight<=.001)return empty;
  const gap=.6*(1+smooth(3.8,5.5,altitude));
  const sample=altitude+gap*n[1]*.613;
  const layer=clamp(sample<=4.2?sample/.6:7+(sample-4.2)/1.2,0,H-1);
  for(let axis=0;axis<3;axis++){
    const scale=n[axis]**2;
    if(scale<.0015)continue;
    const id=axis+(n[axis]<0?3:0);
    const data=recover(A,B,col+n[0]*.668,row+n[2]*.668,H*id+layer);
    for(let c=0;c<6;c++)empty[c]+=weight*scale*data[c];
  }
  return empty;
}

export function verifyYard({yard,renderer},ground,count=4096){
  const random=rng(574009);
  const points=new Float32Array(count*3),normals=new Float32Array(count*3),expected=[];
  for(let i=0;i<count;i++){
    const point=[random(-36,36),ground?.15:random(-1,18),random(-65,17)];
    const normal=new T.Vector3(0,1,0);
    if(!ground){
      if(i%4===0)normal.set(0,0,0).setComponent((i>>2)%3,(i>>2)%6<3?1:-1);
      else normal.set(random(-1,1),random(-1,1),random(-1,1)).normalize();
    }
    points.set(point,i*3);normal.toArray(normals,i*3);
    expected.push(measure(yard,ground,point,normal.toArray()));
  }
  const uniforms={...yard.u,uSkylight:{value:new T.Vector3()},uFlux:{value:new T.Vector3(1,1,1)},
    uBeamBlend:{value:new T.Vector4()},uNight:{value:0},uYardWeight:{value:1},uYardSun:{value:1}};
  const shader=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec3 probePos,probeNormal;
      void main(){
        probePos=position;probeNormal=normal;
        gl_Position=vec4((float(gl_VertexID)+.5)*2./${count}.-1.,0.,0.,1.);
        gl_PointSize=1.;
      }`,
    fragmentShader:`
      varying vec3 probePos,probeNormal;
      uniform vec3 uSkylight,uFlux;
      uniform float uNight;
      ${yardGLSL(ground)}
      void main(){
        vec3 energy=receiveYard(probePos,probeNormal,vec3(0.));
        gl_FragColor=vec4(dot(energy,vec3(.28,.592,.128)),0.,0.,1.);
      }`});
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(points,3));
  geo.setAttribute('normal',new T.BufferAttribute(normals,3));
  const mesh=new T.Points(geo,shader);mesh.frustumCulled=false;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,1);
  scene.add(mesh);
  const previous=renderer.getRenderTarget();
  const output=new T.WebGLRenderTarget(count,1,{type:T.FloatType,depthBuffer:false});
  const data=new Float32Array(4*count),result=[];
  try{
    renderer.setRenderTarget(output);
    for(let c=0;c<6;c++){
      uniforms.uSkylight.value.setScalar(c===0?1:0);
      uniforms.uNight.value=c===5?1:-.014/.986;
      uniforms.uBeamBlend.value.set(0,0,0,0);
      if(c>0&&c<5)uniforms.uBeamBlend.value.setComponent(c-1,1);
      renderer.render(scene,camera);renderer.readRenderTargetPixels(output,0,0,count,1,data);
      let max=0,sum=0,peak=0,bad=0;
      for(let i=0;i<count;i++){
        if(!Number.isFinite(data[4*i])||data[4*i+3]!==1)bad++;
        const error=Math.abs(data[4*i]-expected[i][c]);
        max=Math.max(max,error);sum+=error*error;peak=Math.max(peak,expected[i][c]);
      }
      result.push({bad,max,peak,rms:Math.sqrt(sum/count)});
    }
    return {ground,count,result,error:renderer.getContext().getError()};
  }finally{
    renderer.setRenderTarget(previous);
    geo.dispose();output.dispose();shader.dispose();
  }
}

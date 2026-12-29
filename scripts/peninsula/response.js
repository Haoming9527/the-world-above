// Run inside Vite. Probe the application's actual uploaded atlas and generated
// fragment shader, with an independently indexed reference on the CPU.
import * as T from 'three';
import {toXYZ,groundQuat,clamp,mix,rng} from '../../src/base/space.js';
import {fieldGLSL} from '../../src/peninsula/field.js';
import {dockHeight} from './receivers.js';
import {COURT} from '../../src/quay/address.js';

function reference(meta,image,compact){
  const q=compact?2:1,data=image.data,w=image.width;
  function sample(c,k,s,z){
    const [a,b,l,r]=c.bounds;
    const px=clamp((((s-a)/(b-a))*(c.w-1)+.5)/q-.5,0,c.w/q-1);
    const pz=clamp((((z-l)/(r-l))*(c.h-1)+.5)/q-.5,0,c.h/q-1);
    const x=(c.x+(k%c.cols)*c.w)/q+px;
    const y=(c.y+Math.floor(k/c.cols)*c.h)/q+pz;
    const i=Math.floor(x),j=Math.floor(y);
    const read=(plane,ch)=>{
      const start=4*(i+(j+plane*w/2)*w)+ch;
      const a=mix(data[start],data[start+4],x-i);
      const b=mix(data[start+4*w],data[start+4*w+4],x-i);
      return (mix(a,b,y-j)/255)**2;
    };
    const glow=read(1,1);
    return [...meta.scale.map((v,k)=>v*read(k>>2,k&3)),meta.lampK*glow/Math.max(.052,1-glow)];
  }
  return (c,s,h,z,n)=>{
    if(!c.levels)return sample(c,0,s,z);
    const [a,b,l,r]=c.bounds,levels=c.levels;
    const axis=st=>Math.min(compact?1.23:.96,st*(compact?.849:.563));
    s+=axis((b-a)/(c.w-1))*n[0];
    z+=axis((r-l)/(c.h-1))*n[2];
    h+=clamp((levels[1]-levels[0])*.446,.145,.85)*n[1];
    let first=0;
    while(first<levels.length-2&&h>levels[first+1])first++;
    const t=clamp((h-levels[first])/(levels[first+1]-levels[first]),0,1);
    const result=Array(6).fill(0);
    let total=0;
    for(let i=0;i<3;i++){
      const weight=n[i]**2;
      if(weight<(compact?.007:.0024))continue;
      const key=6*first+i+(n[i]<0?3:0);
      const a=sample(c,key,s,z),b=sample(c,key+6,s,z);
      for(let j=0;j<6;j++)result[j]+=weight*mix(a[j],b[j],t);
      total+=weight;
    }
    return result.map(v=>v/total);
  };
}

function points(meta,evaluate,mode){
  const random=rng(7419);
  const lookup=Object.fromEntries(meta.layout.map(c=>[c.name,c]));
  const result=[];
  for(const [keys,volume] of [[meta.beds,false],[meta.air,true]]){
    if((mode==='bed'&&volume)||(mode==='air'&&!volume))continue;
    for(const key of keys){
      const c=lookup[key], [s0,s1,z0,z1]=c.bounds;
      let left=72;
      for(let u=0;u<2000&&left;u++){
        const s=random(s0+.4,s1-.4),z=random(z0+.4,z1-.4);
        if(s< -219||s>169||z< -141.8||z>147)continue;
        if(keys.slice(keys.indexOf(key)+1).some(id=>{
          const [a,b,l,r]=lookup[id].bounds;
          return s>a-.02&&s<b+.02&&z>l-.02&&z<r+.02;
        }))continue;
        const floor=z< -132&&s> -7&&s<48?dockHeight(s,z):COURT;
        const h=volume?random(floor+.31,4.75):floor;
        const index=(72-left)%9;
        const N=new T.Vector3();
        if(!volume)N.set(0,1,0);
        else if(index<6)N.setComponent(index%3,index<3?1:-1);
        else N.set(random(-1,1),random(-1,1),random(-1,1)).normalize();
        const wanted=evaluate(c,s,h,z,N.toArray());
        const p=toXYZ(s,h,z),normal=N.applyQuaternion(groundQuat(s));
        if(p.y>17.99){continue}
        result.push({p,normal,wanted,key,s,h,z});left--;
      }
      if(left>0)throw Error('Insufficient probes for '+key);
    }
  }
  return result;
}

export function respond(app,mode){
  const {renderer,peninsula,depot}=app,{u,meta}=peninsula;
  const compact=!!depot.compact;
  const expected=reference(meta,u.uPenField.value.image,compact);
  const rows=points(meta,expected,mode),size=rows.length;
  const material=new T.ShaderMaterial({
    uniforms:{...u,uPenSky:{value:new T.Color()},uPenBeam:{value:new T.Color()},
      uPenSeason:{value:new T.Vector4()},uPenGlow:{value:0},uPenWeight:{value:1}},
    depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec3 vP,vN;
      void main(){
        vP=position;vN=normal;
        gl_Position=vec4((float(gl_VertexID)+.5)*2./${size}.-1.,0.,0.,1.);
        gl_PointSize=1.;
      }`,
    fragmentShader:fieldGLSL(meta,compact,mode)+`
      varying vec3 vP,vN;
      void main(){
        vec3 result=penReceive(vP,vN,vec3(0.));
        gl_FragColor=vec4(dot(result,vec3(.28,.592,.128)),0.,0.,1.);
      }`
  });
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(rows.flatMap(r=>r.p.toArray()),3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(rows.flatMap(r=>r.normal.toArray()),3));
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,2);
  const mesh=new T.Points(geometry,material);mesh.frustumCulled=false;
  scene.add(mesh);
  const target=new T.WebGLRenderTarget(size,1,{type:T.FloatType,depthBuffer:false});
  const previous=renderer.getRenderTarget();
  const pixels=new Float32Array(size*4),summary=[];
  try{
    renderer.setRenderTarget(target);
    for(let i=0;i<6;i++){
      const a=material.uniforms;
      a.uPenSky.value.setScalar(i===0?meta.scale[0]:0);
      a.uPenBeam.value.setScalar(1);
      a.uPenSeason.value.set(0,0,0,0);
      if(i>0&&i<5)a.uPenSeason.value.setComponent(i-1,meta.scale[i]);
      a.uPenGlow.value=i===5?meta.lampK:0;
      renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,size,1,pixels);
      let worst=-1,bad=0,record;
      const error=[];
      for(let j=0;j<size;j++){
        const {wanted,key,s,h,z}=rows[j];
        const value=pixels[4*j];
        if(!Number.isFinite(value)||pixels[4*j+3]!==1)bad++;
        const delta=Math.abs(value-wanted[i]);
        error.push(delta);
        if(delta>worst){worst=delta;record={key,s,h,z,wanted:wanted[i],value}}
      }
      error.sort((a,b)=>a-b);
      summary.push({max:worst,p99:error[Math.floor(.99*size)],bad,record});
    }
    return {mode,compact,size,summary,error:renderer.getContext().getError()};
  }finally{
    renderer.setRenderTarget(previous);
    geometry.dispose();material.dispose();target.dispose();
  }
}

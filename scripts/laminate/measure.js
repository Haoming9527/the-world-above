import * as T from 'three';
import {screenPass} from '../../src/view/film.js';
import {prepareGuard,laminateGLSL} from '../../src/home/laminate.js';

// Evaluate the same slab function as the balustrade in an RGBA32F target.
// The independent calculation steps through individual internal reflections.
export function slab(renderer){
  const n=2048,w=n+3;
  const target=new T.WebGLRenderTarget(w,2,{type:T.FloatType,depthBuffer:false});
  const shader=screenPass({},laminateGLSL+`
    void main(){
      vec3 farReturn,through;
      float internal,front;
      laminate((floor(gl_FragCoord.x)-1.)/${n}.,internal,front,farReturn,through);
      gl_FragColor=gl_FragCoord.y<1.?vec4(through,internal):vec4(farReturn,front);
    }`);
  const before=renderer.getRenderTarget(),data=new Float32Array(w*8);
  try{
    shader.draw(renderer,target);
    renderer.readRenderTargetPixels(target,0,0,w,2,data);
  }finally{renderer.setRenderTarget(before);target.dispose();shader.mat.dispose()}
  const depths=[630,550,460].map((nm,k)=>4*Math.PI*[1.534e-7,4.632e-8,3.351e-8][k]*16e6/nm+.002);
  let maximum=0,energy=0;
  const samples=[];
  for(let i=0;i<w;i++){
    const mu=Math.min(1,Math.max(0,(i-1)/n));
    const a=Math.acos(mu),b=Math.asin(Math.sin(a)/1.52);
    const pol=a?[(Math.sin(a-b)/Math.sin(a+b))**2,(Math.tan(a-b)/Math.tan(a+b))**2]:
        Array(2).fill((.52/2.52)**2);
    const row={degrees:a*180/Math.PI,transmission:[],reflection:[]};
    for(let k=0;k<3;k++){
      const pass=Math.exp(-depths[k]/Math.cos(b));
      let transmit=0,reflect=0;
      for(const r of pol){
        reflect+=.5*r;
        let ray=.5*(1-r),across=true;
        while(ray>1e-14){
          ray*=pass;
          if(across)transmit+=ray*(1-r);else reflect+=ray*(1-r);
          ray*=r;across=!across;
        }
      }
      const t=data[4*i+k],f=data[4*(w+i)+3]+data[4*(w+i)+k];
      maximum=Math.max(maximum,Math.abs(f-reflect),Math.abs(t-transmit));
      energy=Math.max(energy,t+f);
      row.transmission.push(t);row.reflection.push(f);
    }
    if([1,513,1025,2049].includes(i))samples.push(row);
  }
  return {rays:w,maximum,energy,samples};
}

function current(a){
  const g=prepareGuard(a.scene,a.camera);
  if(!g)throw Error('The guard is outside this view');
  g.restore();
  return g;
}

// The two renders share eye, aperture, hour, exposure and everything
// behind the glass. Compare lamp and sky movement separately below.
export function measure(a,pose,checkDepth){
  const {user,renderer:r,home,time,view:v}=a;
  user.pose(...pose);
  home.state.slide=1;
  time.meter=false;time.snap=true;
  a.draw(0);
  const guard=current(a),render=guard.draw;
  const {width:w,height:h}=v.target;
  const snapshot=new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:false,format:T.RedFormat});
  const probe=screenPass({z:{value:v.target.depthTexture}},`
    uniform sampler2D z;
    void main(){gl_FragColor=vec4(texelFetch(z,ivec2(gl_FragCoord.xy),0).r);}
  `);
  const rgba=rt=>{
    const pixels=new Uint16Array(4*w*h);
    r.readRenderTargetPixels(rt,0,0,w,h,pixels);
    return pixels;
  };
  const depth=()=>{
    const pixels=new Float32Array(w*h),target=r.getRenderTarget();
    probe.draw(r,snapshot);r.readRenderTargetPixels(snapshot,0,0,w,h,pixels);
    r.setRenderTarget(target);
    if(!pixels.some(x=>x!==pixels[0])||!pixels.every(x=>x>=0&&x<=1))
      throw Error('Invalid or uniform depth readback');
    return pixels;
  };
  const record={size:[w,h,v.target.samples],pixels:w*h,alpha:0,depth:0,changed:0,bad:0};
  guard.draw=function(renderer,camera,source,plate,...rest){
    const before=rgba(plate),z0=checkDepth&&depth(),stats={...r.info.render};
    render.call(this,renderer,camera,source,plate,...rest);
    record.draws=r.info.render.calls-stats.calls;
    record.triangles=r.info.render.triangles-stats.triangles;
    const after=rgba(plate),z1=checkDepth&&depth();
    for(let i=0;i<w*h;i++){
      const j=i*4;
      if(before[j+3]!==after[j+3])record.alpha++;
      if(checkDepth&&z0[i]!==z1[i])record.depth++;
      if(before[j]!==after[j]||before[j+1]!==after[j+1]||before[j+2]!==after[j+2])record.changed++;
      for(let k=0;k<3;k++)if((after[j+k]&0x7c00)===0x7c00)record.bad++;
    }
  };
  try{a.draw(0)}finally{guard.draw=render;snapshot.dispose();probe.mat.dispose()}
  return record;
}

// Track the right sliding stile while the observer also moves sideways.
// The expected intercept is the line from the eye to the reflected stile.
// Temporarily mark the existing metal emissive so the scan identifies the
// physical frame independently of local shadows and the interior behind it.
export function motion(a){
  const {renderer:r,user,home,time}=a;
  const door=home.room.getObjectsByProperty('name','Argon cassette').find(o=>o.userData.dynamic&&o.position.x>0);
  const samples=[];
  const stile=door.children.find(o=>o.material?.name==='oil'&&o.position.x<-.64);
  const metal=stile.material,original=metal.emissive.clone();
  metal.emissive.setRGB(0,8,0);
  time.snap=false;time.hour=6.3;
  home.state.slider=true;home.state.slide=.08;
  try{for(let i=0;i<17;i++){
    const x=-.27+.031*i;
    user.pose([x,54,-4.825],-.23,0,.52);
    a.draw(1/40);
    const g=current(a),v=g.view,eye=a.camera.position;
    const p=door.localToWorld(new T.Vector3(-.641,.52,-.021));
    const t=(eye.z-g.z)/(eye.z+p.z-2*g.z);
    const hit=eye.x+(p.x-eye.x)*t;
    const expected=(g.bounds.y-hit)/(g.bounds.y-g.bounds.x)*v.width-.5;
    const y=Math.floor((p.y-g.bounds.z)/(g.bounds.w-g.bounds.z)*v.height);
    const pixels=new Uint16Array(v.width*4);
    r.readRenderTargetPixels(v,0,y,v.width,1,pixels);
    const scale=Math.max(1,.016*t*v.width/(g.bounds.y-g.bounds.x));
    const centre=Math.round(expected);
    let sum=0,mass=0;
    for(let k=centre-Math.ceil(scale*2);k<=centre+Math.ceil(scale*2);k++){
      const green=T.DataUtils.fromHalfFloat(pixels[4*k+1]);
      const w=green>4?1:0;
      sum+=k*w;mass+=w;
    }
    samples.push({slide:home.state.slide,x,expected,observed:mass?sum/mass:null,radius:scale});
  }}finally{metal.emissive.copy(original)}
  return samples;
}

export async function timing(a,n){
  const g=current(a),{camera,view:v,renderer:r,settings,rig}=a;
  const gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!ext)return;
  const pending=[],ms=[];
  for(let i=-12;i<n;i++){
    const q=i>=0&&gl.createQuery();
    if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
    try{g.draw(r,camera,v.target,v.field.targets.frame,settings.tier,rig,v.river.landscape)}
    finally{if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q)}}
  }
  const deadline=performance.now()+30000;
  while(pending.length){
    if(performance.now()>deadline)throw Error('GPU timer unavailable');
    await new Promise(requestAnimationFrame);
    if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('Disjoint GPU timer');
    while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
      const q=pending.shift();
      ms.push(gl.getQueryParameter(q,gl.QUERY_RESULT)*1.e-6);gl.deleteQuery(q);
    }
  }
  ms.sort((a,b)=>a-b);
  return {n,median:ms[n>>1],p95:ms[Math.floor(n*.95)]};
}

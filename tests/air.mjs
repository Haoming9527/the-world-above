// Run the same GLSL used on the city and hills. Compare with independent
// numerical path integrals in double precision, including a diameter, a
// near-tangent and an axial ray a few metres above the ground.
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,browser,errors}=await launch({width:320,height:180,url:null});
try{
 const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'air-fixture.html';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}));
 await page.goto(url);
 const report=await page.evaluate(async()=>{
   const T=await import('/tests/engine.js');
   const {airGLSL}=await import('/src/land/haze.js');
   const {lightRig}=await import('/src/base/day.js');
   const w=200,h=100,n=w*h,R=2560,TAU=2*Math.PI;
   const eyes=new Float32Array(n*4),points=new Float32Array(n*4);
   let seed=84414687;
   const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
   const rig=lightRig(),u=rig.uniforms;
   rig.set(6.3,1.625);
   function place(buffer,i,angle,distance,z,last=0){
     const r=R-distance;
     buffer.set([r*Math.sin(angle),R-r*Math.cos(angle),z,last],4*i);
   }
   for(let i=0;i<n;i++){
     const angle=TAU*random(),da=random()*Math.PI;
     place(eyes,i,angle,random()<.62?random()*2528:random()*2,(random()-.5)*20475,Math.cos(10**(random()*4.48-4)));
     place(points,i,angle+da,random()<.62?random()*2528:random()*2,(random()-.5)*20475,random());
   }
   function pair(i,angle,alt,along){
     eyes.set([0,alt,0,.9999998],i*4);place(points,i,angle,alt,along,.99999);
   }
   pair(0,Math.PI,0,0);pair(1,.00023,1.64,0);pair(2,0,3,9972);pair(3,Math.PI*.64,44,-4307);
   const r=new T.WebGLRenderer(),out=new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:false});
   const data=a=>{const t=new T.DataTexture(a,w,h,T.RGBAFormat,T.FloatType);t.needsUpdate=true;return {value:t}};
   const material=new T.ShaderMaterial({
     uniforms:{...u,eyes:data(eyes),points:data(points),mode:{value:0},scale:{value:1.4}},
     vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
     fragmentShader:`
       uniform sampler2D eyes,points;
       uniform int mode;
       uniform float scale;
       vec3 viewer;
       ${airGLSL.replaceAll('cameraPosition','viewer')}
       void main(){
         ivec2 coord=ivec2(gl_FragCoord.xy);
         vec4 e=texelFetch(eyes,coord,0),p=texelFetch(points,coord,0);
         viewer=e.xyz;
         vec2 mean=airColumn(e.xy,p.xy);
         vec3 base=lightThroughAir(vec3(0.),p.xyz);
         vec3 tr=lightThroughAir(vec3(1.),p.xyz)-base;
         if(mode==0)gl_FragColor=vec4(mean,tr.r,tr.g);
         else if(mode==1)gl_FragColor=vec4(base,tr.b);
         else{
           vec3 m=pathAngles(e.w,1.-e.w*e.w,p.w);
           vec3 weights=pathWeights(p.w*scale);
           gl_FragColor=vec4(dot(lobeAir(.861,m),weights),dot(lobeAir(.951,m),weights),airColumn(p.xy,e.xy));
         }
       }`
   });
   r.setRenderTarget(out);
   const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material),camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
   function measure(mode,scale=1.4){
     material.uniforms.scale.value=scale;
     material.uniforms.mode.value=mode;
     r.render(mesh,camera);
     const a=new Float32Array(n*4);
     r.readRenderTargetPixels(out,0,0,w,h,a);
     return a;
   }
   const a=measure(0),b=measure(1);
   const density=[.015,.44,.98,1.4,2.64],runs=density.map(t=>measure(2,t)),c=runs[0];
   const hist={};
   function check(name,diff){
     if(!Number.isFinite(diff))throw Error('invalid '+name);
     (hist[name]??=[]).push(Math.abs(diff));
   }
   const N=512,A=192;
   const g0=9.80665,gas=287.05,T0=295.15;
   const mfp=u.uExtinction.value;
   const extinction=[.584,.751,1.033];
   const HG=(g,mu)=>{
     const y=1+g*g-2*g*mu;
     return (1-g*g)/(4*Math.PI*y*Math.sqrt(y));
   };
   let maxHaze=0,minHaze=Infinity;
   const rays=[];
   for(let k=0;k<n;k++){
     const j=k*4,x=eyes[j],y=eyes[j+1]-R;
     const dx=points[j]-x,dy=points[j+1]-R-y,dz=points[j+2]-eyes[j+2];
     const d=Math.hypot(dx,dy,dz);
     let wet=0,dry=0;
     for(let q=0;q<N;q++){
       const f=(q+.5)/N;
       const height=Math.max(0,R-Math.hypot(x+f*dx,y+f*dy));
       dry+=Math.exp(-g0/(gas*T0)*height*(1.-height/(2*R)));
       wet+=Math.exp(-Math.LN2*height*.0064);
     }
     wet/=N;dry/=N;
     if(k<4)rays.push({d,dry,wet,measured:[a[j],a[j+1]],transmission:[a[j+2],a[j+3],b[j+3]]});
     check('dry',dry-a[j]);check('water',wet-a[j+1]);
     check('reciprocity',Math.max(Math.abs(a[j]-c[j+2]),Math.abs(a[j+1]-c[j+3])));
     for(let u0=0;u0<3;u0++){
       const aerosol=.38+u.uMist.value*.83;
       const trueTr=Math.exp(-d*mfp*(extinction[u0]*dry+wet*aerosol));
       const tr=Math.exp(-d*mfp*(extinction[u0]*a[j]+a[j+1]*aerosol));
       const actual=u0<2?a[j+2+u0]:b[j+3];
       check('transmission',actual-trueTr);check('beer',actual-tr);
       maxHaze=Math.max(maxHaze,b[j+u0]);minHaze=Math.min(minHaze,b[j+u0]);
     }
     const mu=eyes[j+3],length=points[j+3],off=1-mu*mu;
     for(let l=0;l<density.length;l++){
       const tau=density[l]*length;
       let first=0,second=0,weight=0;
       for(let q=0;q<A;q++){
         const frac=(q+.5)/A;
         const z=mu-frac*length,local=z/Math.sqrt(z*z+off);
         const reach=Math.exp(-tau*frac);
         first+=HG(.861,local)*reach;second+=HG(.951,local)*reach;
         weight+=reach;
       }
       check('broad',runs[l][j]*weight/first-1);check('narrow',runs[l][j+1]*weight/second-1);
     }
   }
   const residuals={};
   for(const [name,v] of Object.entries(hist)){
     v.sort((x,y)=>x-y);
     residuals[name]=[.5,.95,.99,1].map(q=>v[Math.floor((v.length-1)*q)]);
   }
   const gl=r.getContext().getError();
   out.dispose();material.dispose();r.dispose();
   return {n,N,A,gl,residuals,rays,minHaze,maxHaze};
 });
 console.log(JSON.stringify(report,null,1));
 assert.deepEqual(errors,[]);assert.equal(report.gl,0);
 const e=report.residuals;
 assert.ok(report.minHaze>=-1e-7&&report.maxHaze>1);
 assert.ok(e.dry[3]<.00105);assert.ok(e.water[3]<.00091);
 assert.ok(e.reciprocity[3]<.000005);
 assert.ok(e.beer[3]<.00003);assert.ok(e.transmission[3]<.0011);
 for(const key of ['broad','narrow']){
   assert.ok(e[key][2]<.018,key+' p99');assert.ok(e[key][3]<.032,key+' worst');
 }
}finally{await browser.close()}

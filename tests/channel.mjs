// Compare the shader's small blockers with ray intersections against the
// actual bevel triangles of the clamp and the continuous EPDM gasket.
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const {browser,page,errors}=await launch({url:null,width:192,height:128});
try{
 const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'channel-fixture.html';
 await page.route(url,p=>p.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}));
 await page.goto(url);
 const report=await page.evaluate(async()=>{
   const T=await import('/tests/engine.js');
   const {box}=await import('/src/base/form.js');
   const {lightRig}=await import('/src/base/day.js');
   const {contactSection}=await import('/src/home/shoe.js');
   const parts=new T.Group(),m=new T.MeshBasicMaterial();
   box(parts,m,[0,.101,0],[8.543,.03,.052],.003);
   for(let i=-2;i<=2;i++)for(const s of [-1,1])
     box(parts,m,[i*1.675+s*.623,.142,0],[.096,.067,.044],.004);
   parts.updateMatrixWorld(true);
   const rig=lightRig(),ray=new T.Raycaster();
   const r=new T.WebGLRenderer();
   const w=256,h=192,n=w*h;
   const input=new Float32Array(n*4),normals=new Float32Array(n*4);
   const reference=new Uint8Array(n),set=new Uint8Array(n);
   let seed=16426;
   const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
   const angles=[6.3,6.57,7.27,8.5,10.38,11.74,12.29,15.21,16.9,17.7];
   const source=new T.Vector3();
   for(let i=0;i<n;i++){
     const hour=angles[Math.floor(random()*angles.length)];
     rig.set(hour);
     const sun=rig.uniforms.uSun.value;
     const side=random()<.5?-1:1;
     const x=i%2===1?1.675*(Math.floor(random()*5)-2)+side*.623+(random()-.5)*.124:8.368*(random()-.5);
     const z=(random()*.0258+.0261)*(random()<.5?-1:1);
     source.set(x,.113,z);
     source.toArray(input,4*i);sun.toArray(normals,4*i);
     ray.set(source,sun);
     const contact=ray.intersectObjects(parts.children,false);
     reference[i]=contact.length?1:0;set[i]=i%2;
   }
   const tex=data=>{const t=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);t.needsUpdate=true;return {value:t}};
   const rt=new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:false});
   const mat=new T.ShaderMaterial({uniforms:{p:tex(input),d:tex(normals)},
     vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
     fragmentShader:contactSection+`
       uniform sampler2D p,d;
       void main(){
         ivec2 pt=ivec2(gl_FragCoord.xy);
         float shadow=coverChannel(texelFetch(p,pt,0).xyz,texelFetch(d,pt,0).xyz);
         gl_FragColor=vec4(shadow,shadow,shadow,1.);
       }`});
   const q=new T.Mesh(new T.PlaneGeometry(2,2),mat),cam=new T.OrthographicCamera(-1,1,1,-1,0,2);
   r.setRenderTarget(rt);r.render(q,cam);
   const bytes=new Float32Array(n*4);
   r.readRenderTargetPixels(rt,0,0,w,h,bytes);
   const results=['rail','clamps'].map(name=>({name,count:0,blocked:0,falsePositive:0,missed:0,abs:0}));
   for(let j=0;j<n;j++){
     const a=results[set[j]],b=bytes[4*j];
     a.count++;a.blocked+=reference[j];
     if(reference[j]===1&&b<.5)a.missed++;
     if(reference[j]===0&&b>=.5)a.falsePositive++;
     a.abs+=Math.abs(reference[j]-b);
   }
   const gl=r.getContext().getError();
   r.dispose();
   return {results,gl};
 });
 console.log(report);assert.deepEqual(errors,[]);assert.equal(report.gl,0);
 for(const a of report.results){
   assert.ok(a.blocked>0);
   assert.ok(a.abs/a.count<.02,a.name);
 }
}finally{await browser.close()}

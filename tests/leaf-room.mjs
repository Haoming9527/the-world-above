// The leaf material has its own optical test. This one inserts the room's
// horizon, curtain and probe grid, including the reverse side of a sheet.
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const {browser,page,errors}=await launch({url:null,width:144,height:144});
try{
 const base=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'leaf-room.html';
 await page.route(base,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><meta charset="utf-8">'}));
 await page.goto(base);
 const values=await page.evaluate(async()=>{
   const T=await import('/tests/engine.js');
   const {botanicalMaterials}=await import('/src/botany/leaf.js');
   const {attachDiffuse,probeGrid}=await import('/src/light/lobes.js');
   const r=new T.WebGLRenderer({alpha:false,antialias:false});
   const target=new T.WebGLRenderTarget(72,72,{type:T.HalfFloatType});
   const s=new T.Scene(),c=new T.OrthographicCamera(-.2,.2,.2,-.2,.1,20);
   const light=new T.DirectionalLight(0xffffff,0);s.add(light,light.target);
   const texture=(bytes)=>{
     const t=new T.DataTexture(Uint8Array.from(bytes),1,1);
     t.needsUpdate=true;return t;
   };
   const sun={value:new T.Vector3(0,0,-1)};
   const {surface}=botanicalMaterials([texture([23,48,14,255]),texture([128,128,242,255])],{time:{value:0},sun});
   surface.normalScale.set(0,0);
   const cells=17*6*21,n=cells*6,bytes=new Uint8Array(n*12);
   const grid=probeGrid(bytes,0),energy=new T.Color(.35,.35,.35);
   attachDiffuse(surface,{
     sunInRoom:sun,curtainFold:{value:0},movingLight:{value:grid.map},
     uStudio:{value:null},uStudioCenter:{value:new T.Vector3()},uStudioWeight:{value:0}
   },true);
   const sheet=new T.PlaneGeometry(.35,.35);
   const tag=new T.Float32BufferAttribute(new Float32Array(4*4),4);
   sheet.setAttribute('garden',tag);
   sheet.setAttribute('color',new T.Float32BufferAttribute(Array(12).fill(1),3));
   const plant=new T.Mesh(sheet,surface);
   s.add(plant);
   r.setRenderTarget(target);
   function sample({x=0,direction=-1,power=0,reverse=false,tissue=.9,front=0,back=0}={}){
     for(let k=0;k<cells;k++)for(let j=0;j<3;j++){
       bytes[12*(k*6+2)+j]=front;
       bytes[12*(k*6+5)+j]=back;
     }
     grid.update(energy,new T.Color(0,0,0),new T.Vector4(1,0,0,0),0);
     c.position.set(x,55.5,reverse?-2:2);
     c.lookAt(x,55.5,0);c.updateMatrixWorld();
     plant.position.set(x,55.5,0);
     light.target.position.copy(plant.position);
     light.position.copy(plant.position);light.position.z=direction*2;
     light.intensity=power;sun.value.z=direction;
     for(let i=0;i<4;i++)tag.setXYZW(i,0,0,tissue,1);
     tag.needsUpdate=true;
     return read();
   }
   function read(){
     r.render(s,c);
     const area=new Uint16Array(16*16*4),q=[0,0,0];
     r.readRenderTargetPixels(target,28,28,16,16,area);
     for(let i=0;i<area.length;i+=4)for(let j=0;j<3;j++)q[j]+=T.DataUtils.fromHalfFloat(area[i+j])/256;
     return q;
   }
   const v={
     black:sample(),direct:sample({power:4,direction:1}),sunBack:sample({power:4}),
     opaque:sample({power:4,tissue:0}),curtain:sample({power:4,x:2.54}),
     diffuseFront:sample({front:255}),diffuseBack:sample({back:255}),noThin:sample({back:255,tissue:0}),
     flipped:sample({front:255,reverse:true}),outside:sample({back:255,reverse:true}),
     together:sample({front:255,back:255})
   };
   // Use the low western corner where the arrowhead grows. Subtract
   // captures with and without diffuse visibility. This cancels the
   // direct sun, isolating the additional light scattered by linen.
   const held={value:0},black={value:new T.Color(0,0,0)};
   const {surface:vine}=botanicalMaterials(
     [texture([25,48,20,255]),texture([128,128,242,255])],
     {time:{value:0},sun},'heart');
   vine.normalScale.set(0,0);
   vine.defines.ANCHOR_LIGHTS=1;
   for(let i=0;i<3;i++)sheet.setAttribute('gardenGI'+i,new T.Float32BufferAttribute(new Float32Array(16),4));
   attachDiffuse(vine,{
     sunInRoom:sun,curtainFold:held,movingLight:{value:grid.map},
     skyEnergy:black,directEnergy:black,lampGain:{value:0},bounceGain:{value:0},
     positionWeights:{value:new T.Vector4(1,0,0,0)},
     uStudio:{value:null},uStudioCenter:{value:new T.Vector3()},uStudioWeight:{value:0}
   },true);
   bytes.fill(0);
   grid.update(energy,black.value,new T.Vector4(1,0,0,0),0);
   plant.material=vine;
   plant.position.set(-3.4,54.6,-2.54);
   light.target.position.copy(plant.position);
   function panel({reverse=false,fold=0,tissue=.78,power=4,sky=0,visibility=1}={}){
     c.position.copy(plant.position);
     c.position.z+=reverse?-2:2;
     c.lookAt(plant.position);
     c.updateMatrixWorld();
     light.intensity=power;
     sun.value.set(0,sky,-1).normalize();
     light.position.copy(plant.position).addScaledVector(sun.value,2);
     held.value=fold;
     function radiance(w){
       for(let i=0;i<4;i++)tag.setXYZW(i,0,0,tissue,w);
       tag.needsUpdate=true;
       return read();
     }
     const a=radiance(0),b=radiance(visibility);
     return b.map((x,i)=>x-a[i]);
   }
   Object.assign(v,{
     through:panel(),reflected:panel({reverse:true}),half:panel({visibility:.5}),
     parted:panel({fold:.5}),gathered:panel({fold:1}),pot:panel({tissue:0}),noon:panel({sky:1}),night:panel({power:0})
   });
   target.dispose();r.dispose();
   return v;
 });
 console.log(values);
 assert.equal(errors.length,0);
 const g=(id)=>values[id][1];
 for(const key of ['black','opaque','noThin'])assert.ok(values[key].every(x=>Math.abs(x)<.00001),key);
 assert.ok(g('direct')>.14&&g('sunBack')>.1);
 assert.ok(g('curtain')>.074*g('sunBack')&&g('curtain')<.17*g('sunBack'));
 assert.ok(g('diffuseFront')>.034&&g('diffuseBack')>.012);
 for(let i=0;i<3;i++){
   const {diffuseFront:f,diffuseBack:b,flipped,outside,together}=values;
   assert.ok(Math.abs(f[i]-outside[i])<.00015&&Math.abs(b[i]-flipped[i])<.00015,'two-sided');
   assert.ok(Math.abs(together[i]-f[i]-b[i])<.00015,'linearity');
   const measured=b[i]/f[i];
   const expected=.68*.90*[.73,.89,.41][i];
   assert.ok(Math.abs(measured-expected)<.003,'diffuse spectral response '+i);
 }
 // Independent area integration over 96 × 96 equal rectangles. Use the
 // same end points as the sheet in the fixture. Its diagonal joins bottom
 // left to top right, so these two corners carry most of the interpolation
 // weight in a central crop. The square spans 63 pixels at this scale.
 function reference(fold){
   const m=96,width=2.563*(1-.61*fold),height=2.66;
   function corner(x,y){
     const z=3.408-2.54;
     let total=0;
     for(let j=0;j<m;j++)for(let i=0;i<m;i++){
       const dx=-3.933+(i+.5)*width/m-(-3.4+x);
       const dy=.056+(j+.5)*height/m-(.6+y);
       const r2=dx*dx+dy*dy+z*z;
       const mu2=z*z/r2;
       total+=(.00725+.0332*mu2+.0582*mu2**4)*mu2/r2;
     }
     return total*width*height/(m*m*Math.PI);
   }
   let off=0;
   for(let j=0;j<16;j++)for(let i=0;i<16;i++)off+=Math.max(0,i-j)/(63*256);
   const a=.175;
   const irradiance=(.5-off)*(corner(a,a)+corner(-a,-a))+off*(corner(a,-a)+corner(-a,a));
   return irradiance*4*.898*(1-.89*fold)*.956*Math.exp(-.18*13.15);
 }
 for(const [name,fold] of [['through',0],['parted',.5],['gathered',1]]){
   const target=reference(fold);
   assert.ok(Math.abs(g(name)/target-1)<.035,'panel integral '+JSON.stringify({name,target,observed:g(name)}));
 }
 for(const key of ['pot','noon','night'])assert.ok(values[key].every(x=>Math.abs(x)<.00001),key);
 assert.ok(g('through')>.002&&g('reflected')>.003,'west panel is dark');
 assert.ok(g('gathered')>0&&g('gathered')<.18*g('through'),'curtain gathering');
 for(let i=0;i<3;i++){
   const {through,reflected,half}=values;
   const sheet=[25*.61,48*.91,20*1.04][i]/255;
   const transmittance=.956*Math.exp(-.18*[22,13.15,31][i]);
   assert.ok(Math.abs(through[i]-reflected[i]*transmittance/sheet)<.00012,'panel reversal '+i);
   assert.ok(Math.abs(through[i]-2*half[i])<.00012,'panel occlusion '+i);
 }
}finally{await browser.close()}

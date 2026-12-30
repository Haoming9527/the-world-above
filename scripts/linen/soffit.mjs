// Back the supplementary seam shadow with the actual solid sections.
import * as T from 'three';
import {windowWall,loggia} from '../../src/home/glazing.js';
import {shell,finishes} from '../../src/home/shell.js';
import {lightRig} from '../../src/base/day.js';
import {staveLot} from '../../src/home/timber.js';
import {HOME} from '../../src/base/space.js';

const room=new T.Group(),rig=lightRig();
room.position.y=HOME;
const m=finishes(()=>new T.MeshStandardMaterial());
const {glass}=windowWall(room,m,null,rig.uniforms,{slide:.789},{box:()=>({})});
shell(room,m);
loggia(room,m,null,glass);
room.updateMatrixWorld(true);
const profiles=[],solid=[];
room.traverse(o=>{
 if(!o.isMesh||o.material.transparent)return;
 o.material.side=T.DoubleSide;
 const p=o.getWorldPosition(new T.Vector3());
 if(p.z< -3.1)solid.push(o);
 if(o.material.userData.surface==='exterior-oak'){
   const bounds=o.geometry.userData.jointBounds;
   const [x0,x1,z0,z1]=bounds;
   const [w,h,d]=o.geometry.userData.lmBox;
   const [, ,pull,rip]=staveLot(bounds);
   const row=Math.round((-4.085-z1)/.13);
   if(Math.abs((x0+x1)/2-p.x)>1e-6||Math.abs((z0+z1)/2-p.z)>1e-6||
      Math.abs(p.y-h/2-HOME-2.8335)>1e-6)throw Error('oak seating');
   if(Math.abs(x1-x0-w-.00188-.00032*pull)>1e-6||
      Math.abs(z1-z0-d-.00260-.00062*rip)>1e-6)throw Error('oak gaps');
   profiles.push({o,p,row});
   return;
 }
 if(!o.material.customProgramCacheKey().endsWith('-lining'))return;
 const shader={uniforms:{},vertexShader:'',fragmentShader:''};
 o.material.onBeforeCompile(shader,{});
 const profile=shader.uniforms.liningProfile.value;
 const row=Math.floor((profile.x-p.z)/profile.y);
 const zero=profile.x-(row+.5)*profile.y;
 if(Math.abs(zero-p.z)>.000001||Math.abs(p.y-profile.w-o.geometry.userData.lmBox[1]/2)>.000001)throw Error('profile offset');
 if(Math.abs(profile.y-o.geometry.userData.lmBox[2]-.005)>.000001)throw Error('joint width');
 profiles.push({o,p,row,profile});
});
const boards=profiles.filter(item=>item.o.material.userData.surface==='exterior-oak');
if(boards.length!==51||new Set(boards.map(item=>item.row)).size!==11||profiles.length!==54)
  throw Error('expected 51 oak cuts in eleven courses and three tracks');

const ray=new T.Raycaster();
ray.near=.000002;ray.far=.8;
const a=new T.Vector3(),b=a.clone(),c=a.clone(),point=a.clone(),normal=a.clone();
const stats={};
for(const h of [6.3,6.88,7.7,8.15,9.55,11.8,14.5,16.3,17.7]){
 rig.set(h,0);
 const sun=rig.uniforms.uSun.value;
 for(const {o,p,row,profile} of profiles){
  const id=o.material.name;
  const meter=stats[id]??={samples:0,unblocked:0};
  const {index,attributes:{position}}=o.geometry;
  const others=solid.filter(x=>x!==o);
  for(let i=0;i<index.count;i+=3){
   a.fromBufferAttribute(position,index.getX(i)).applyMatrix4(o.matrixWorld);
   b.fromBufferAttribute(position,index.getX(i+1)).applyMatrix4(o.matrixWorld);
   c.fromBufferAttribute(position,index.getX(i+2)).applyMatrix4(o.matrixWorld);
   T.Triangle.getNormal(a,b,c,normal);
   if(normal.dot(sun)<1.e-4)continue;
   for(const [wa,wb] of [[.333,.333],[.063,.867],[.867,.063],[.071,.071]]){
    point.copy(a).multiplyScalar(wa).addScaledVector(b,wb).addScaledVector(c,1-wa-wb);
    if(point.y>p.y+.000001)continue;
    // Only the exposed oak edge is outside the seam mask. The metal
    // tracks have exposed ends on both sides of the three-track set.
    if(o.material.userData.surface==='exterior-oak'){
      if(point.z< -5.506)continue;
    }else if(point.z>p.z?row===0:row===profile.z)continue;
    meter.samples++;
    ray.set(point,sun);
    if(!ray.intersectObjects(others,false).length)meter.unblocked++;
   }
  }
 }
}
console.log(stats);

if(Object.values(stats).some(row=>!row.samples||row.unblocked))throw Error('Unexpected open joint');

if(process.argv.includes('--motion')){
 const {launch}=await import('../../tests/browser.mjs');
 const url=new URL(process.env.BASE??'http://127.0.0.1:5178/');
 url.search='?freeze&q=0&adaptive=0';
 const {page,browser,errors}=await launch({url:null,width:390,height:844,dpr:2,touch:true});
 try{
  await page.routeWebSocket('**/*',()=>{});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,null,{timeout:120000});
  const check=await page.evaluate(()=>{
    const {user,camera,view,indirect,draw,renderer,time,home}=app;
    if(indirect.stale)throw Error('Lightmaps do not fit');
    Object.assign(app.settings,{freeze:false,adaptive:false,reduce:false});
    app.display.resize();
    Object.assign(time,{elapsed:1.625,hour:6.3,meter:false,snap:true});
    Object.assign(home.state,{slide:.789,slider:true,gather:0,drawn:false});
    camera.fov=79;camera.updateProjectionMatrix();
    user.pose([-2.028,54,1.666],-.188,-.166,.928);
    draw();
    const {width:w,height:h}=view.target;
    if(Math.abs(w/h-390/844)>.002||!renderer.extensions.has('EXT_color_buffer_float'))
      throw Error('Needs a portrait HDR target, got '+w+' by '+h);
    const pitch=2*Math.tan(camera.fov*Math.PI/360)/h;
    const raw=new Uint16Array(w*h*4);
    const linear=new Float16Array(raw.buffer);
    const stats={w,h,count:0,jumps:0,max:0,rms:0,mean:0};
    let prev=null;
    for(let k=0;k<=16;k++){
      user.pitch=-.166+k*pitch/16;
      user.align(0,true);
      draw();
      renderer.readRenderTargetPixels(view.target,0,0,w,h,raw);
      const samples=[];
      // Within the timber, excluding the two vertical stiles and sky.
      for(let x=210;x<334;x++)for(let j=0;j<20;j++){
        const y=Math.floor(h/844*(167.9+.058*(x-210)+j));
        const red=linear[4*(Math.floor(w/390*x)+w*(h-y-1))];
        if(!Number.isFinite(red))throw Error('Nonfinite radiance');
        if(prev){
          const jump=Math.abs(red-prev[samples.length]);
          stats.count++;
          stats.mean+=red;
          stats.rms+=jump*jump;
          stats.max=Math.max(stats.max,jump);
          stats.jumps+=Number(jump>.02);
        }
        samples.push(red);
      }
      prev=samples;
    }
    stats.mean/=stats.count;
    stats.rms=Math.sqrt(stats.rms/stats.count);
    if(renderer.getContext().getError())throw Error('WebGL error');
    return stats;
  });
  console.log(check);
  if(errors.length)throw Error(errors.slice(0,3).join('\n'));
  if(!(check.mean>0&&check.rms/check.mean<.08))throw Error('Check the batten joints under motion');
 }finally{await browser.close()}
}


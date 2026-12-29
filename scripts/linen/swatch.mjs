import * as T from 'three';

// Measure light passing through a 37 × 18.4 cm sample of the live material
// in a black and then white calibration volume. Work in linear half floats.
export function swatch(a){
 const {renderer,rig}=a;
 const set=(h,lamps)=>{
   rig.set(h,1.625);a.home.state.lamps=lamps;
   a.home.update(1.625,0,a.user);
 };
 set(6.3,null);
 const scene=new T.Scene(),sheet=a.home.room.getObjectByName('West curtain');
 const p=new T.Vector3(-1.733,55.355,-3.533);
 const geo=new T.PlaneGeometry(.37,.184);
 geo.translate(0,3,0);
 const {position,normal,uv}=geo.attributes;
 const access=new T.BufferAttribute(new Float32Array(16).fill(1.),4);
 for(const suffix of ['Half','Close']){
  geo.setAttribute('position'+suffix,position);
  geo.setAttribute('normal'+suffix,normal);
 }
 for(const suffix of ['','Half','Close'])geo.setAttribute('reveal'+suffix,access);
 const cloth=new T.Mesh(geo,sheet.material);
 cloth.position.copy(p).y-=3;
 scene.add(cloth);
 const camera=new T.OrthographicCamera(-.025,.025,.025,-.025,.1,10);
 const width=128, target=new T.WebGLRenderTarget(width,width,{type:T.HalfFloatType});
 const pixels=new Uint16Array(width*width*4);
 const fromHalf=T.DataUtils.fromHalfFloat;
 function take(yaw,level=.0,distance=1.457,block=1.,cavity=1.){
  const t=yaw*Math.PI/180;
  camera.position.copy(p).add(new T.Vector3(Math.sin(t)*4.6,0,Math.cos(t)*4.6));
  camera.lookAt(p);camera.updateProjectionMatrix();
  for(let i=0;i<4;i++){
   uv.setXY(i,position.getX(i)+2.17,distance-(position.getY(i)-3));
   access.setXYZW(i,block,block,cavity,cavity);
  }
  uv.needsUpdate=true;access.needsUpdate=true;
  scene.background=new T.Color().setScalar(level);
  renderer.setRenderTarget(target);renderer.render(scene,camera);
  renderer.readRenderTargetPixels(target,0,0,width,width,pixels);
  const buf=[];
  for(let y=18;y<110;y++)for(let x=30;x<98;x++){
   const j=4*(y*width+x);
   buf.push([fromHalf(pixels[j]),fromHalf(pixels[j+1]),fromHalf(pixels[j+2])]);
  }
  if(buf.flat().some(k=>!Number.isFinite(k)))throw Error('non-finite');
  return buf;
 }
 function mean(x){return x.reduce((a,b)=>a+b,0)/x.length}
 function stats(angle,distance=1.457,block=1.,cavity=1.){
  const a=take(angle,0,distance,block,cavity),b=take(angle,1,distance,block,cavity);
  const trans=b.map((val,i)=>val[1]-a[i][1]);
  const scatter=a.map(v=>v[1]);
  const s=mean(scatter);
  return {angle,trans:mean(trans),lo:Math.min(...trans),hi:Math.max(...trans),scatter:s,texture:Math.sqrt(mean(scatter.map(v=>(v-s)**2)))};
 }
 const sight=[0,15,30,45,60,70,80,180].map(k=>stats(k));
 const hem=stats(0,2.894),pocket=stats(0,.039),valley=stats(0,1.457,.066,.88);
 const incoming=[];
 for(const k of [0,15,30,45,60,70,80,90]){
  const s=k*Math.PI/180;
  rig.uniforms.uSun.value.set(Math.sin(s),0,-Math.cos(s));
  incoming.push({...stats(0),incidence:k});
 }
 set(22,false);
 const off=stats(0);
 set(22,true);
 const on=stats(0);
 set(6.3,null);
 renderer.setRenderTarget(null);
 const error=renderer.getContext().getError();
 geo.dispose();target.dispose();
 const result={sight,hem,pocket,valley,incoming,off,on,error};
 if(!(sight[0].trans>.09&&sight[0].trans<.36&&sight[6].trans<.033&&hem.trans<sight[0].trans&&pocket.trans<sight[0].trans&&valley.scatter<sight[0].scatter&&on.scatter>off.scatter&&incoming[0].scatter>incoming.at(-1).scatter&&!error))throw Error(JSON.stringify(result));
 return result;
}

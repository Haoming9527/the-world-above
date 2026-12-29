import * as T from 'three';
import { assets } from '../../src/base/assets.js';
import { lightRig } from '../../src/base/day.js';
import { toXYZ, toSHZ, upAt } from '../../src/base/space.js';
import { getRenderer,film } from '../../src/view/film.js';
import { solar } from '../../src/light/solar.js';
import { streetShadow,shadowGLSL } from '../../src/light/blocks.js';
import { createClouds } from '../../src/clouds/index.js';
import { createRiver } from '../../src/river/index.js';
import { initialLand } from '../../src/land/initial.js';
import { attachLocalSun } from '../../src/forest/ground.js';
import { createFieldSurfaces } from '../../src/fieldmats/index.js';
import { createRailTime } from '../../src/railtime/index.js';
import { createTransit } from '../../src/transit/index.js';
import { createTracks } from '../../src/tracks/index.js';
import { architecture } from '../../src/quay/finish.js';

export async function setup({quality,compact=false,transit=true,river=true}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.038,26000);
  const renderer=getRenderer(document.querySelector('canvas'));
  const gl=renderer.getContext();
  const depot=assets(()=>{},compact);
  depot.field=createFieldSurfaces(depot.loader,{compact});
  const rig=lightRig(),view=film(renderer,scene,camera,rig,quality);
  view.resize(innerWidth,innerHeight);
  const sun=solar(scene,renderer,rig,quality);
  const shadows=streetShadow(renderer,rig,quality);
  const weather=createClouds({renderer,uniforms:rig.uniforms});
  const land=await initialLand(scene,depot,rig,weather,quality,null,shadows);
  const clouds=await weather,net=createRailTime(land.network);
  const landMap=land.ground.uniforms.uLand.value;
  view.clouds=clouds;
  if(river)view.river=await createRiver({renderer,rig,survey:land.survey,clouds,landMap,shadowGLSL,shadowUniforms:shadows.uniforms});
  attachLocalSun(land.ground.uniforms,sun,renderer);
  const app={settings:{tier:quality,freeze:true},quay:{m:architecture(depot)},scene,rig,sun,land,shadows,camera,depot,renderer};
  const tracks=await createTracks(app,net);
  scene.add(tracks.group);
  const fleet=transit?await createTransit(depot,{uniforms:rig.uniforms,clouds,shadows,landMap,quality}):null;
  if(fleet)scene.add(fleet.group);
  await depot.ready();
  const {express,rim}=net.lines;
  const track=(line,d,dir=1,x=-dir*2.15,y=2.72,near=14,dx=0,dy=-.236)=>{
    const f=line.matrix(d,x);
    camera.position.setFromMatrixPosition(f).addScaledVector(camera.up.setFromMatrixColumn(f,1),y);
    camera.lookAt(new T.Vector3(dx,y+dy,near*dir).applyMatrix4(f));
  };
  const point=(s,h,z,x,y,t)=>{
    toXYZ(s,h,z,camera.position);upAt(s,camera.up);camera.lookAt(toXYZ(x,y,t));
  };
  const cab=(id,t,forward=6.25)=>{
    const v=net.train(id,t),m=v.cars[v.leadIndex].matrix;
    camera.position.set(0,2.72,v.dir*forward).applyMatrix4(m);
    camera.up.setFromMatrixColumn(m,1);
    camera.lookAt(new T.Vector3(0,2.41,v.dir*17).applyMatrix4(m));
    return v;
  };
  const views={
    open:()=>track(rim,134),
    stairs:()=>track(rim,61.3,-1,4.43,2.01,4.2,.023,-1.8),
    floor:()=>track(rim,569.8,1,4.58,1.68,6,.843,-.46),
    fan:()=>track(rim,710,1,-2.15,2.72,11,1.6,2.85),
    exitDoor:()=>track(rim,783,1,4.27,1.978,4,1.311,.165),
    bend:()=>track(rim,2342,-1),
    rail:()=>track(rim,156,1,-1.34,.69,3,-.49,-.53),
    arch:()=>track(rim,235),
    side:()=>point(232,12,37,296,12,-19),
    aerial:()=>point(274,102,100,307,11,-12),
    pier:()=>point(-23,1.72,-36,-11,4,-48),
    pier2:()=>point(100,1.72,-39,89,4,-47),
    east:()=>point(490,4.95,-30,490,5.6,-44),
    start:()=>track(rim,532),
    approach:()=>track(rim,540,1,-2.15,2.72,18,1.62,.45),
    high:()=>track(rim,521,1,14,24,38,-14,-17),
    tunnel:()=>track(rim,862),
    deep:()=>track(rim,11254,-1),
    switch:()=>track(express,19846.7+102),
    blade:()=>track(express,express.crossovers[1].d0+18,1,-2.33,.978,6,.171,-.58),
    frog:()=>track(express,express.crossovers[1].d0+52,1,-1.83,.936,5,.47,-.7),
    border:()=>track(express,112,-1),
    bridge:()=>track(express,11408),
    median:()=>track(express,8990,-1,22,-12.47,-35,-23,8.07),
    pile:()=>track(express,9016,1,.27,-13.32,10,-5.26,4),
    fork:()=>track(express,20515,1,4.39,-13.47,-3.54,-9.86,7.34),
    overhead:()=>track(express,9025,1,32,17,75,-32,-18),
    depart:()=>track(rim,1727),
    exit:()=>track(rim,1787,-1),
    cutting:()=>track(rim,1873),
    ridge:()=>track(rim,8852),
    ridgeExit:()=>track(rim,13654,-1),
    rear:()=>cab('L01',106),
    cab:()=>cab('R01',52),
    entryCab:()=>cab('R01',117),
    below:()=>cab('R01',136),
    express:()=>cab('E01',75),
  };
  function render(name,options={}) {
    const {time=107,hour=9.3,fov=58,cars=false,offset=0,dt=.0167}=options;
    camera.fov=fov;camera.updateProjectionMatrix();
    const pose=views[name]();
    const ride=!!pose;
    if(offset)camera.translateZ(-offset);
    camera.updateMatrixWorld(true);
    const seconds=ride?pose.time:time;
    rig.set(hour,seconds);
    sun.update(camera.position);
    land.update(camera);
    const live=tracks.shade(net.update(seconds,camera,{pinned:pose?.id}));
    if(fleet) {
      fleet.group.visible=ride||cars;
      fleet.update(camera,ride||cars?live:[]);
    }
    tracks.update(camera,true);
    rig.inBore=tracks.stats.inBore;
    shadows.update(camera,true);
    view.render(dt,true,true);
    return {id:name,position:toSHZ(camera.position).toArray(),time:seconds,ride:pose?.id,bore:pose?tracks.boreAt(pose.route,pose.d):null,stats:tracks.stats,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,error:gl.getError()};
  }
  const snapshot=(name,options)=>{
    const result=render(name,options);
    result.png=renderer.domElement.toDataURL('image/png');return result;
  };
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  return {snapshot,render,tracks,net,app,fleet,view,track,cab,scenes:Object.keys(views),
    device:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
}

// A neutral scale model of the southern room isolates this set from changes
// elsewhere in the apartment. Nothing in this file is loaded by the world.
import * as T from 'three';
import {TOP} from '../../src/radio/stand.js';
import {createNightstand} from '../../src/radio/index.js';
import {finishes} from '../../src/home/shell.js';
import {HOME} from '../../src/base/space.js';
import {box,group} from '../../src/base/form.js';
import {assets} from '../../src/base/assets.js';
import {lightRig} from '../../src/base/day.js';
import {illuminate,loadCache} from '../../src/light/interior.js';
import {solar} from '../../src/light/solar.js';
import {studioProbe} from '../../src/light/reflection.js';
import {softenShadows} from '../../src/light/penumbra.js';
import {batchRoom} from '../../src/light/batch.js';

export function sample(depot){
  const m=finishes(depot.surface);
  const room=group(null,'Scale study',[0,HOME,0]);
  const kit=createNightstand(depot,m);
  const item=kit.room;
  item.position.set(-1.57,0,2.64);item.rotation.y=Math.PI;
  room.add(item);
  for(let i=0;i<4;i++)box(room,m.oak,[-3.25+i*.723,1.5,2.67],[.721,3,.057],.0017,{u:.237*i});
  for(const x of [-4.3,4.3])box(room,m.plaster,[x,1.5,-.48],[.206,3.01,6.69]);
  box(room,m.plaster,[1.73,1.5,2.818],[5.26,3.01,.134]);
  box(room,m.ground,[0,-.027,-.51],[8.4,.054,6.69]);
  box(room,m.soffit,[0,3.02,-.51],[8.4,.04,6.69]);
  return {room,kit,item,state:{lamps:false,gather:0,drawn:false}};
}

export async function study(bake,compact){
  const canvas=document.createElement('canvas');
  document.body.appendChild(canvas);
  const scene=new T.Scene();
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
  const camera=new T.PerspectiveCamera(50,1,.018,20);
  renderer.toneMapping=T.AgXToneMapping;
  const rig=lightRig(),depot=assets(()=>{},compact),home=sample(depot);
  scene.add(home.room);
  softenShadows(3);
  const sun=solar(scene,renderer,rig,3);
  const studio=studioProbe(renderer,scene,rig,home);
  home.room.updateMatrixWorld(true);
  const {tuner,spectacles}=home.kit.assemblies;
  const local=a=>home.item.worldToLocal(a.clone());
  const pilot=local(tuner.lamp.localToWorld(new T.Vector3(0,.00174,0)));
  const wire=spectacles.g.localToWorld(new T.Vector3(.033+.02428,(.02428+.00109)*.836,.055));
  const lens=tuner.shell.getObjectByName('Lens glass');
  const geo=lens.geometry;
  const crystal=lens.localToWorld(new T.Vector3().fromBufferAttribute(geo.attributes.position,122));
  const normal=new T.Vector3().fromBufferAttribute(geo.attributes.normal,122).transformDirection(lens.matrixWorld);
  const ray=rig.uniforms.uSun.value.clone().negate().reflect(normal);
  function glint(offset){
    const pos=ray.clone().applyAxisAngle(new T.Vector3(0,1,0),offset);
    return {eye:local(crystal.clone().addScaledVector(pos,.43)).toArray(),target:local(crystal).toArray(),fov:30,exposure:1};
  }
  const diffuse=bake?illuminate(home,rig,await loadCache(depot),studio):null;
  if(bake&&diffuse.stale)throw Error('Stale study lighting');
  if(!bake)batchRoom(home.room);
  await depot.ready();
  camera.position.set(0,HOME+1.625,1.);
  camera.lookAt(-1.57,HOME+.6,2.4);
  scene.updateMatrixWorld(true);
  await renderer.compileAsync(scene,camera);
  const {item,kit}=home;
  const world=v=>item.localToWorld(new T.Vector3(...v));
  function draw({eye,target,noCrystal=false,fov=52,size=[1600,1000],hour=6.3,playing=false,lamps=false,exposure=2}){
    const [w,h]=size;
    lens.visible=!noCrystal;
    renderer.setSize(w,h);renderer.toneMappingExposure=exposure;
    camera.position.copy(world(eye));camera.lookAt(world(target));
    camera.aspect=w/h;camera.fov=fov;camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    rig.set(hour,10);
    scene.background=rig.uniforms.uSkylight.value;
    home.state.lamps=lamps;
    kit.update(hour,playing,lamps?1:rig.uniforms.uNight.value,10);
    sun.update(camera.position);
    diffuse?.update();
    studio.refresh();
    renderer.render(scene,camera);
    const image=canvas.toDataURL('image/png');
    if(gl.getError()!==gl.NO_ERROR)throw Error('GL error');
    const screen=v=>{
      const a=world(v.toArray()).project(camera);
      return [(a.x+1)*w*.5,(1-a.y)*h*.5];
    };
    const measure=(v,r=2)=>{
      const [x,y]=screen(v).map(Math.round),n=r*2+1;
      if(x<r||y<r||x+r>=w||y+r>=h)return null;
      const data=new Uint8Array(n*n*4);
      gl.readPixels(x-r,h-y-1-r,n,n,gl.RGBA,gl.UNSIGNED_BYTE,data);
      let total=0;
      for(let i=0;i<data.length;i+=4)total+=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
      return Math.round(10*total/(n*n))/10;
    };
    const L=rig.uniforms.uSun.value;
    const receptor=local(wire.clone().addScaledVector(L,(HOME+TOP-wire.y)/L.y));
    const shade=[-.007,0,.007].map(dx=>measure(receptor.clone().add(new T.Vector3(dx,0,0)),0));
    const wood=new T.Vector3(.407,.864,-.0015);
    const wallRay=world(wood.toArray()).sub(camera.position);
    const wallHits=new T.Raycaster(camera.position,wallRay.clone().normalize()).intersectObject(home.room,true);
    const reachesWall=!!wallHits.length&&wallHits[0].distance>=wallRay.length()-.0002;
    const optics={
      pilot:measure(pilot),crystal:measure(local(crystal)),globe:measure(kit.light),
      spill:reachesWall?measure(wood,5):null,shade,receiver:screen(receptor)
    };
    return {
      optics,image,light:screen(kit.light),radio:screen(kit.radio),
      calls:renderer.info.render.calls,triangles:renderer.info.render.triangles
    };
  }
  return {draw,glint,driver:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
}

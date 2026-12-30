import {blocks} from './plates.js';
import * as T from 'three';
import {assets} from '../base/assets.js';
import {lightRig} from '../base/day.js';
import {createAudio} from '../audio/index.js';
import {createHome} from '../home/index.js';
import {controlsForHome} from '../home/actions.js';
import {solar} from '../light/solar.js';
import {silver} from '../light/silver.js';
import {studioProbe} from '../light/reflection.js';
import {softenShadows} from '../light/penumbra.js';
import {lightComponents} from '../light/components.js';
import {loadCache,illuminate} from '../light/interior.js';
import {createClouds} from '../clouds/index.js';
import {Barriers,Player} from '../controls/physics.js';
import {localWorld,calendar,defaultFov,listening} from '../controls/walk.js';
import {attention} from '../controls/attention.js';
import {inputs} from '../controls/input.js';
import {interfaceFor} from '../ui/panel.js';
import {getRenderer,film} from '../view/film.js';
import {recovery} from '../view/recovery.js';
import {display,profile} from '../view/performance.js';
import {guardedStart} from '../view/interrupted.js';
import {drain,rest} from '../view/pacing.js';
import {residentRooms} from '../view/resident.js';
import {buildGallery} from './gallery.js';

const curtain=document.querySelector('#curtain'),meter=curtain.querySelector('progress');
const prelude=document.getElementById('prelude'),canvas=document.getElementById('world');
const startup=recovery(canvas,curtain);
const settings=profile(new URLSearchParams(location.search));
Object.assign(settings,{compact:true,lean:true,stream:true,parallel:2,pocket:true});
if(startup.retry)Object.assign(settings,{tier:0,safe:true,adaptive:true});

async function enter(mark){
  function stage(fraction,label){
    meter.value=Math.max(meter.value,fraction);
    if(label&&prelude.textContent!==label){
      prelude.textContent=label;
      mark?.(label);
    }
  }
  const renderer=getRenderer(canvas),scene=new T.Scene();
  const aspect=innerWidth/innerHeight;
  const camera=new T.PerspectiveCamera(defaultFov(aspect),aspect,.038,26000);
  const depot=assets((n,total)=>stage(.39*n/(total+1)),true,renderer,settings.parallel);
  depot.loader.nativeBlocks=blocks;
  depot.uploadPlate=t=>renderer.initTexture(t);
  depot.lightComponents=lightComponents(renderer);
  depot.maxTextures=renderer.capabilities.maxTextures;
  const rig=lightRig(),quality=settings.tier;
  const view=film(renderer,scene,camera,rig,quality,true);
  const sun=solar(scene,renderer,rig,quality);
  const time=calendar(settings.freeze),barriers=new Barriers(),user=new Player(camera,barriers);
  const screen=display(settings,camera,view,renderer,[view,sun]);
  softenShadows(quality);
  const sound=createAudio({portable:true});
  sound.setEnabled(settings.sound);
  stage(.03,'Apartment 17D');
  const home=await createHome(scene,depot,rig,barriers);
  await depot.ready();
  if(startup.lost)return;
  stage(.41,'Opening the shutters');
  await rest();
  const cache=await loadCache(depot);
  const reflection=silver(renderer,scene,home,quality);
  screen.engines.push(reflection);
  const studio=studioProbe(renderer,scene,rig,home,camera,time);
  const indirect=illuminate(home,rig,cache,studio);
  // Three faces of the reflection cube can only see the room.
  home.room.traverse(o=>{if(o.layers.mask&1)o.layers.enable(9)});
  for(const o of scene.children)if(o.isLight||o===sun.key.target)o.layers.enable(9);
  const release=residentRooms(scene,renderer.getContext());
  await drain(renderer);
  if(startup.lost)return;
  stage(.5,'Clouds over Aster');
  const clouds=view.clouds=await createClouds({renderer,uniforms:rig.uniforms});
  const app={scene,camera,canvas,home,renderer,user,depot,view,sun,time,draw,rig,barriers,
    indirect,studio,reflection,clouds,sound,settings,display:screen};
  const modules=import.meta.glob(['./arc.js','./park.js','./streets.js']);
  const land=app.land=await (await modules["./arc.js"]()).buildArc(app);
  const world=app.world=localWorld(land,home);
  const actions=app.actions=attention(user,camera,world,sound);
  const points=app.points=controlsForHome(actions,home,rig,sound);
  const listen=app.listen=listening(sound,world,user,camera,actions,home,points,time,app);
  app.trip={status:()=>({active:false}),faster(){},act(){}};
  stage(.59,'Tamarind Quay');
  await depot.ready();
  await rest();
  const quay=app.quay=await buildGallery(app);
  app.streets=await (await modules['./streets.js']()).buildStreets(app);
  await depot.ready();
  await drain(renderer);
  stage(.68,'Planting the riverbank');
  app.park=await (await modules['./park.js']()).buildPark(app);
  await depot.ready();
  if(startup.lost)return;
  const ui=app.ui=interfaceFor(app);
  const input=app.input=inputs(app);
  function prepare(dt){
    rig.set(time.hour,time.elapsed);
    rig.solar=clouds.visibilityAt(sun.key.target.position);
    home.room.visible=camera.position.distanceToSquared(home.room.position)<110**2;
    if(home.room.visible){
      home.update(time.elapsed,dt,user);
      const strike=home.bell.update(time.elapsed,dt);
      if(strike>0&&camera.position.distanceToSquared(home.room.position)<720)
        sound.play('bell',home.bell.room.localToWorld(home.bell.clapper.clone()),.94*strike);
      indirect.update(renderer);
    }
    sun.update(camera.position);
    land.update(camera,dt);
    quay.update(camera,dt);
    app.streets?.update(camera,dt);
    app.park?.update(camera,dt);
  }
  function finish(dt){
    reflection.render(camera);
    view.render(dt,!time.freeze||!!time.meter,time.snap||false,false,actions.focus);
  }
  function draw(dt=0){
    prepare(dt);
    studio.update(time.elapsed);
    finish(dt);
  }
  const step=app.step=(dt,control=input.poll(dt))=>{
    time.advance(dt);
    world.update(dt);
    user.tick(dt,control,world,settings.reduce);
    actions.frame(dt,defaultFov(camera.aspect),settings.reduce);
    draw(dt);
    listen.update();ui.frame();
  };
  user.align(0,true);
  scene.updateMatrixWorld(true);
  stage(.73,'Warming the mirrors');
  prepare(0);
  await drain(renderer);
  if(startup.lost)return;
  await studio.opening(time.elapsed,i=>stage(.74+i*.033));
  if(startup.lost)return;
  stage(.95,'First light');
  finish(0);
  release?.();
  await drain(renderer);
  if(startup.lost)return;
  stage(1);
  window.app=app;
  let prev;
  document.addEventListener('visibilitychange',()=>{prev=undefined});
  renderer.setAnimationLoop(t=>{
    const elapsed=prev?Math.max(0,(t-prev)*.001):0;prev=t;
    if(startup.lost||time.freeze||document.hidden)return;
    screen.account(elapsed,time.changing||!!actions.focus);
    step(Math.min(.095,elapsed));
  });
  curtain.classList.add('ready');ui.start();
}
function launch(mark,clear){
  enter(mark).then(()=>{if(clear)setTimeout(clear,3500)},error=>{
    clear?.();
    startup.problem(error);
  });
}
if(startup.retry)launch();
else guardedStart(curtain,launch);

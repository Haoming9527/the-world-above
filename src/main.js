import {cycling} from './riding/index.js';
import {clearStaging} from './intake/staging.js';
import {drain,rest} from './view/pacing.js';
import {residentRooms} from './view/resident.js';
import {sounding} from './soundings/index.js';
import {lightComponents} from './light/components.js';
import {firstPass,preflight,streetTransfers} from './view/preflight.js';
import * as T from 'three';
import {assets} from './base/assets.js';
import {lightRig,DAWN} from './base/day.js';
import {HOME,clamp} from './base/space.js';
import {threshold} from './view/threshold.js';
import {getRenderer,film} from './view/film.js';
import {display,profile} from './view/performance.js';
import {createClouds} from './clouds/index.js';
import {createRiver} from './river/index.js';
import {streetShadow,shadowGLSL} from './light/blocks.js';
import {solar} from './light/solar.js';
import {silver} from './light/silver.js';
import {loadHouses} from './peninsula/houses.js';
import {loadPeninsula} from './peninsula/index.js';
import {loadYard} from './light/yard.js';
import {studioProbe} from './light/reflection.js';
import {softenShadows} from './light/penumbra.js';
import {loadCache,illuminate} from './light/interior.js';
import {aheadOfStreet} from './base/ahead.js';
import {createHome} from './home/index.js';
import {controlsForHome} from './home/actions.js';
import {createVisitor} from './visitor/index.js';
import {roots} from './land/orchards.js';
import {markPromenade} from './land/estate/routes/sign.js';
import {initialLand} from './land/initial.js';
import {Barriers,Player} from './controls/physics.js';
import {localWorld,calendar,defaultFov,listening} from './controls/walk.js';
import {attention} from './controls/attention.js';
import {inputs} from './controls/input.js';
import {interfaceFor} from './ui/panel.js';
import {createStations} from './stations/index.js';
import {journey} from './mobility/journey.js';
import {connectRoutes} from './mobility/traffic.js';
import {gardenWalks} from './citylife/bank.js';
import {benches} from './citylife/hours.js';
import {neighborhood} from './citylife/index.js';
import {fittingOut} from './quay/common.js';
import {square} from './quay/square.js';
import {loadWindows} from './windows/index.js';
import {createQuay} from './quay/index.js';
import {createFieldSurfaces} from './fieldmats/index.js';
import {createAudio} from './audio/index.js';
import {northBridge} from './fold/index.js';
import {plummet} from './plummet/index.js';
import {flowers} from './flowers/index.js';
import {lido} from './lido/index.js';
import {intake} from './intake/index.js';
import {harbour} from './harbour/index.js';
import {riverside} from './riparian/index.js';
import {quarter} from './quarter/index.js';
import {oldSeedGarden} from './seedgarden/index.js';
import {groundFall} from './fall/index.js';
import {createUnderstory} from './understory/index.js';

const curtain=document.querySelector('#curtain'),meter=curtain.querySelector('progress');
const prelude=document.getElementById('prelude'),start=performance.now();
// Asset totals grow with each new neighbourhood. Give each stage a
// bounded share, advancing only on real work. No timer moves the bar.
function dawn(fraction,message){
  if(fraction<=meter.value)return;
  meter.value=fraction;
  if(message&&message!==prelude.textContent){
    prelude.textContent=message;
    checkpoint?.(message);
  }
}
let checkpoint;
const log=step=>console.info(step,Math.round(performance.now()-start));
const canvas=document.getElementById('world');
export async function enter(startup,gl,mark){
  checkpoint=mark;
  const settings=profile(new URLSearchParams(location.search));
  if(startup.lite)Object.assign(settings,{tier:0,compact:true,adaptive:true,stream:true,lean:true,parallel:2});
  const quality=settings.tier,scene=new T.Scene();
  const renderer=getRenderer(canvas,gl),camera=new T.PerspectiveCamera(defaultFov(innerWidth/innerHeight),innerWidth/innerHeight,.038,26000);
  if(renderer.capabilities.maxTextureSize<4096)settings.compact=true;
  const depot=assets((i,n)=>{
    dawn(.35*i/(n+1),i>18?'Opening the garden':null);
  },settings.compact,renderer,settings.stream?settings.parallel:0);
  // Higher tiers submit more shop finishes together on a steep turn.
  // Keep their original uploads in the first probe, before input starts.
  depot.loader.stageShops=quality===0;
  depot.loader.storefrontReady=settings.stream;
  // A restore can arrive while a deferred room is still decoding. Never
  // upload to the new context or recycle handles from the lost one.
  depot.signal=startup.signal;
  depot.uploadPlate=t=>{if(!startup.lost)renderer.initTexture(t)};
  const packLight=lightComponents(renderer);
  depot.lightComponents=(maps,path)=>startup.lost?maps:packLight(maps,path);
  depot.maxTextures=renderer.capabilities.maxTextures;
  depot.field=createFieldSurfaces(depot.loader,{compact:settings.compact});
  const rig=lightRig(),view=film(renderer,scene,camera,rig,quality,settings.lean);
  const sun=solar(scene,renderer,rig,quality);
  const time=calendar(settings.freeze);
  const barriers=new Barriers(),user=new Player(camera,barriers);
  const shadows=streetShadow(renderer,rig,quality);
  const screen=display(settings,camera,view,renderer,[view,sun,shadows],startup.signal);
  softenShadows(quality);
  const sound=createAudio({portable:settings.compact});sound.setEnabled(settings.sound);
  const weather=createClouds({renderer,uniforms:rig.uniforms});
  const [home,land,cache,clouds,visitor,topCache,windows,yard,peninsula,houses]=await Promise.all([
    createHome(scene,depot,rig,barriers),
    initialLand(scene,depot,rig,weather,quality,barriers,shadows,()=>aheadOfStreet(depot,'valley')),
    loadCache(depot),weather,createVisitor(depot,rig),loadCache(depot,'/light/gallery'),loadWindows(depot),loadYard(depot),loadPeninsula(depot),loadHouses(depot)
  ]);
  if(startup.lost)return;
  land.city.bind?.(depot,windows);
  const forestry=roots(scene,depot,land,rig,clouds,shadows,quality,barriers,sun,renderer);
  visitor.body.position.set(-.6,HOME+1.094,-6.465);scene.add(visitor.body);
  view.clouds=clouds;
  const river=createRiver({renderer,rig,network:land.network,survey:land.survey,clouds,landMap:land.ground.uniforms.uLand.value,shadowGLSL,shadowUniforms:shadows.uniforms});
  const reflection=silver(renderer,scene,home,quality);
  const studio=studioProbe(renderer,scene,rig,home,camera,time);
  let indirect;
  screen.engines.push(land.ground,land.city,reflection);
  // Observe both jobs immediately. A missing forest file also rejects
  // depot.ready(), which used to leave the forest rejection unhandled.
  const [woods,water]=await Promise.all([forestry,river]);
  view.river=water;
  await depot.ready();if(startup.lost)return;
  log('assets ready');
  dawn(.37,'Opening Tamarind Quay');
  aheadOfStreet(depot,'shops');
  const world=localWorld(land,home);world.obstacles=woods.collide;
  const actions=attention(user,camera,world,sound);
  const points=controlsForHome(actions,home,rig,sound);
  const app={
    scene,camera,canvas,home,land,renderer,user,depot,view,sun,time,draw,world,rig,barriers,
    indirect,studio,reflection,shadows,clouds,actions,points,sound,visitor,
    settings,woods,windows,yard,houses,display:screen
  };
  const listen=app.listen=listening(sound,world,user,camera,actions,home,points,time,app);
  await Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,4000))]);
  if(startup.lost)return;
  const quay=app.quay=createQuay(app,quality,topCache);
  markPromenade(app);
  dawn(.4);
  if(settings.stream)await rest();
  const arcade=square(app);
  aheadOfStreet(depot,'water');
  const ward=app.ward=await arcade;
  dawn(.48,'Filling the baths');
  aheadOfStreet(depot,'routes');
  if(settings.stream)await rest();
  const works=app.intake=await intake(app);
  dawn(.51);
  if(settings.stream)await rest();
  const baths=app.lido=await lido(app);
  dawn(.54);
  if(settings.stream)await rest();
  const market=app.flowers=await flowers(app);
  if(settings.stream)await rest();
  const minute=app.plummet=await plummet(app);
  clearStaging();
  dawn(.58,'First trains');
  const pipit=app.sounding=sounding(app);
  const [traffic,crowd]=await Promise.all([connectRoutes(app),neighborhood(app)]);
  Object.assign(app,{traffic,crowd});
  indirect=app.indirect=illuminate(home,rig,cache,studio);
  visitor.setLightField(indirect.uniforms);
  dawn(.65);
  if(settings.stream)await rest();
  if(startup.lost)return;
  aheadOfStreet(depot,'trees');
  const finishUploads=firstPass(app,peninsula);
  const releaseRooms=settings.stream&&settings.compact?residentRooms(scene,renderer.getContext()):null;
  dawn(.69,'Planting the riverbank');
  if(settings.stream)await rest();
  crowd.start();
  works.visitors.forEach(({frame,pose,seated,collide},i)=>crowd.settle(621+i,frame,pose,seated,{collide}));
  baths.visitors.forEach(({frame,pose,seated,collide},i)=>crowd.settle(661+i,frame,pose,seated,{collide}));
  market.visitors.forEach(({frame,pose,seated,collide},i)=>crowd.settle(641+i,frame,pose,seated,{collide,service:i>0&&i<=3}));
  minute.visitors.forEach(({frame,pose,seated,collide},i)=>crowd.settle(681+i,frame,pose,seated,{collide}));
  const trip=app.trip=journey(app);
  const stations=app.stations=createStations(app);
  stations.ensure(stations.get('rim-tamarind'));
  const bridge=app.bridge=northBridge(app);
  const pier=app.harbour=harbour(app);
  const orchard=app.orchard=await oldSeedGarden(app);
  dawn(.73);
  const district=app.district=await quarter(app);
  dawn(.76);
  benches(app);
  const civic=app.civic=await fittingOut(app,[...orchard.streetSites,...district.streetSites]);
  app.northBank=gardenWalks(app);
  screen.engines.push(stations,bridge,pier,orchard,civic,works,baths,market,district,minute);
  const banks=app.riverside=await riverside(app);
  screen.engines.push(banks);
  land.city.plant?.(woods);
  const serviceCuts=[...(land.city.servicePath?.(app)??[]),...(land.city.strand?.(app)??[])];
  woods.commit();
  dawn(.79,'Warming the mirrors');
  if(settings.stream)await rest();
  const herbs=app.herbs=await createUnderstory(app,{
    quality,
    exclude:[[-34,-58.275,34,12.2],[-66,-58.275,69,-37.764],[-7.064,-118,7.064,-58.275],[-190.02,-132,110.03,-118],
      [-63,-110,-14,-73],[-144.04,101.955,-123.96,122.045],[122.61,-18.54,164.67,27.84],[114.98,.92,122.75,7.08],
      [140.78,27.72,145.22,34.05],[140.8,-26.06,145.2,-18.39],[164.47,2.24,169.06,5.76],
      ...orchard.planting.exclude,...district.planting.exclude,...banks.exclude,...serviceCuts],
    verge:[...orchard.planting.verge,...district.planting.verge],
    lawn:[[-224,-132,174,152]]
  });
  scene.add(herbs.group);
  const fall=app.fall=groundFall(app,quality);
  scene.add(fall.group);screen.engines.push(fall);
  screen.engines.push(quay,woods,ward,crowd,herbs);
  app.peninsula=peninsula;peninsula.install(app);
  // Late-built cabins and bridges use the same lighting as static structures.
  quay.light.extend(peninsula.attach);
  const prepareStreet=streetTransfers(app);
  await depot.ready();
  if(startup.lost)return;
  const bikes=app.bikes=world.cycling=cycling(app);
  const ui=app.ui=interfaceFor(app);
  view.cycling={bikes,settings,ui};
  const input=app.input=inputs(app);
  const portals=app.portals=threshold(app);
  function draw(dt=0,opening=false){
    rig.set(time.hour,time.elapsed);
    rig.solar=clouds.visibilityAt(sun.key.target.position);
    traffic.update(camera);stations.update(camera);
    home.update(time.elapsed,dt,user);
    portals.residency();
    const strike=home.bell.update(time.elapsed,dt);
    if(strike>0&&camera.position.distanceToSquared(home.room.position)<720)
      sound.play('bell',home.bell.room.localToWorld(home.bell.clapper.clone()),.94*strike);
    const note=visitor.update(time.elapsed,dt,camera.position);
    if(note)sound.play(note==='call'?'sparrow':'wings',visitor.body.position);
    yard.update(rig);peninsula.update(rig,camera);
    indirect.update(renderer);sun.update(camera.position);land.update(camera);land.city.lightGround?.(renderer,camera);
    app.ways.update(camera);quay.update();ward.update(camera);
    bridge.update(camera);pier.update(camera);orchard.update(camera);
    district.update(camera,dt);civic.update(camera,dt);
    banks.update(camera,dt);woods.update(camera);herbs.update(camera);fall.update(camera);
    bikes.update(dt);
    crowd.update(camera,app.transit?.passengers,app.fleet?.passengers);
    quay.light.detail?.render(bikes,crowd.people,camera.position,settings.tier);
    market.update(camera,dt);minute.update(camera,dt);
    pipit.update();
    shadows.update(camera);
    works.update(camera,dt);
    baths.update(camera,dt);
    if(opening)return firstLight();
    studio.update(time.elapsed);
    finish(dt);
  }
  async function firstLight(){
    await drain(renderer);
    if(startup.lost)return;
    await studio.opening(time.elapsed,i=>dawn(.94+i*.008));
    if(startup.lost)return;
    finish(0);
    await drain(renderer);
  }
  function finish(dt){
    reflection.render(camera);
    if(camera.position.z>4.18||camera.position.y<52){
      const cockpit=crowd.people.cockpit;
      quay.light.next(camera,time.freeze&&time.snap,cockpit?.visible?bikes.active?.model?.root:null,cockpit);
    }
    portals.predraw();
    view.render(dt,!time.freeze||!!time.meter,time.snap||false,portals.stats.enclosed,actions.focus);
    portals.restore();
    prepareStreet(dt);
  }
  const step=app.step=(dt,control=input.poll(dt))=>{
    trip.advance(dt,control);
    world.update(dt);
    if(!trip.ride&&!bikes.advance(dt,control))user.tick(dt,control,world,settings.reduce);
    bikes.refresh();
    actions.frame(dt,bikes.active?camera.fov:defaultFov(camera.aspect),settings.reduce);
    bikes.camera(dt);
    draw(dt);
    listen.update();ui.frame();
  };
  user.align(0,true);
  scene.updateMatrixWorld(true);
  // The forward scene writes linear radiance. Compile for that target,
  // including its sample count, before a vehicle enters the near tier.
  dawn(.83);
  if(settings.stream)await rest();
  if(startup.lost)return;
  await preflight(app,n=>dawn(.87+n*.063));
  if(startup.lost)return;
  finishUploads();
  log('compiled');dawn(.94,'First light');
  if(time.freeze)await land.detail(renderer,true);
  if(startup.lost)return;
  if(settings.stream)await draw(0,true);
  else draw();
  releaseRooms?.();
  log('first frame submitted');dawn(1);
  if(startup.lost)return;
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
  if(!time.freeze)land.detail(renderer).catch(e=>console.warn('Running with base terrain',e));
}

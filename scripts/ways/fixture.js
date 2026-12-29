import '../../src/style.css';
import * as T from 'three';
import {assets} from '../../src/base/assets.js';
import {lightRig} from '../../src/base/day.js';
import {toXYZ,upAt} from '../../src/base/space.js';
import {getRenderer,film} from '../../src/view/film.js';
import {createClouds} from '../../src/clouds/index.js';
import {createRiver} from '../../src/river/index.js';
import {streetShadow,shadowGLSL} from '../../src/light/blocks.js';
import {solar} from '../../src/light/solar.js';
import {initialLand} from '../../src/land/initial.js';
import {roots} from '../../src/land/orchards.js';
import {Barriers,Player} from '../../src/controls/physics.js';
import {localWorld,defaultFov} from '../../src/controls/walk.js';
import {attention} from '../../src/controls/attention.js';
import {architecture} from '../../src/quay/finish.js';
import {decks} from '../../src/quay/plinth.js';
import {civicLight} from '../../src/light/civic.js';
import {createFieldSurfaces} from '../../src/fieldmats/index.js';
import {createWays} from '../../src/ways/index.js';

const params=new URLSearchParams(location.search);
const quality=Number(params.get('q')??2);
const settings={tier:quality,compact:quality===0,freeze:true};
const canvas=document.querySelector('canvas');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(defaultFov(innerWidth/innerHeight),innerWidth/innerHeight,.038,26000);
const renderer=getRenderer(canvas),rig=lightRig();
const view=film(renderer,scene,camera,rig,quality);
const depot=assets(()=>{},settings.compact);
depot.maxTextures=params.has('limited')?16:renderer.capabilities.maxTextures;
depot.field=createFieldSurfaces(depot.loader,{compact:settings.compact});
const sun=solar(scene,renderer,rig,quality);
const shadows=streetShadow(renderer,rig,quality);
const barriers=new Barriers(),user=new Player(camera,barriers);
const weather=createClouds({renderer,uniforms:rig.uniforms});
const land=await initialLand(scene,depot,rig,weather,quality,barriers,shadows);
view.clouds=await weather;
view.river=await createRiver({renderer,rig,survey:land.survey,clouds:view.clouds,landMap:land.ground.uniforms.uLand.value,
  shadowGLSL,shadowUniforms:shadows.uniforms});
const forest=params.has('forest')?await roots(scene,depot,land,rig,view.clouds,shadows,quality,barriers,sun,renderer):null;
const world=localWorld(land);if(forest)world.obstacles=forest.collide;
const light=civicLight(scene,rig,shadows,renderer,sun,quality);
const quay={light,m:architecture(depot)};
const app={settings,rig,renderer,scene,camera,land,depot,world,quay,sun,barriers,shadows,view,user,forest};
app.actions=attention(user,camera,world,{play(){}});
app.woods=forest;
if(!params.has('cold'))user.pose([143.2,.08,52.5],-1.385,-.12);
if(params.has('east'))land.network.bridges=land.network.bridges.filter(b=>b.id==='east');
await Promise.all([document.fonts.load('490 64px Newsreader'),document.fonts.load('640 24px Manrope')]);
const access=decks(app);
if(params.has('cuts')||params.has('tracks')){
  const {createRailTime}=await import('../../src/railtime/index.js');
  const {makePortals,installTrackCuts,createTracks}=await import('../../src/tracks/index.js');
  const railtime=createRailTime(app.land.network);
  if(params.has('tracks')){
    app.tracks=await createTracks(app,railtime);
    scene.add(app.tracks.group);
  }
  else installTrackCuts(app,makePortals(railtime,land.network.rim.tunnels,land.height));
}
const makeWays=async()=>{
  if(!params.has('fallback'))return createWays(app,access);
  const worker=window.Worker;
  try{
    window.Worker=undefined;
    return await createWays(app,access);
  }finally{window.Worker=worker}
};
const ways=await makeWays();
forest?.commit();
Object.assign(app,{ways,access});
await depot.ready();
view.resize(innerWidth,innerHeight);
if(params.has('detail'))await land.detail(renderer,true);
const begin=performance.now();
await renderer.compileAsync(scene,camera);
app.compileMs=performance.now()-begin;
function draw({hour=8,time=0,exposure,probe=false}={}){
  rig.set(hour,time);
  rig.solar=view.clouds.visibilityAt(camera.position);
  sun.update(camera.position);land.update(camera);light.update({motor:{h:54}});
  app.tracks?.update(camera);ways.update(camera);forest?.update(camera);
  shadows.update(camera);
  if(probe)light.next(camera,true);
  if(exposure)view.u.uGain.value=exposure;
  view.render(0,!exposure,true);
}
app.render=(shot={})=>{
  const {id='east',eye,aim,ground,focus,fov=defaultFov(camera.aspect)}=shot;
  const r=ways.routes.find(r=>r.id===id);
  const s=ground?.[0]??r.S(eye[0],eye[1]);
  if(ground)toXYZ(...ground,camera.position);else r.point(...eye,camera.position);
  upAt(s,camera.up);
  const destination=focus?toXYZ(...focus):r.point(...aim);
  camera.lookAt(destination);
  camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  draw(shot);
};
app.draw=draw;
app.render({eye:[7,-2.7,1.62],aim:[23,-2,1.4]});
window.app=app;

// A route on the curved quay using the public light field, sliding doors,
// player dynamics and inspection actions. The fixture replaces the rest of
// the district with a floor plane for movement and two occupied body marks.
import * as T from 'three';
import {assets} from '../../src/base/assets.js';
import {lightRig} from '../../src/base/day.js';
import {toXYZ,groundQuat} from '../../src/base/space.js';
import {Barriers,Player} from '../../src/controls/physics.js';
import {attention} from '../../src/controls/attention.js';
import {architecture} from '../../src/quay/finish.js';
import {createFieldSurfaces} from '../../src/fieldmats/index.js';
import {casement} from '../../src/quay/casement.js';
import {acquireLot} from '../../src/quay/market-light.js';
import {loadCache} from '../../src/light/interior.js';
import {solar} from '../../src/light/solar.js';
import {civicLight} from '../../src/light/civic.js';
import {streetIntegral} from '../../src/light/street-bake.js';
import {streetShadow} from '../../src/light/blocks.js';
import {softenShadows} from '../../src/light/penumbra.js';

function ensure(value,msg){if(!value)throw Error(msg)}
export async function walk(compact){
  await Promise.all([document.fonts.load('477 110px Newsreader'),document.fonts.load('600 34px Manrope')]);
  const quality=compact?1:3,rate=compact?30:60,dt=1/rate;
  const depot=assets(()=>{},compact);
  depot.field=createFieldSurfaces(depot.loader,{compact});
  const m=architecture(depot),block=await acquireLot('grafts',depot,m);
  const {room,frame}=block,inv=frame.mat.clone().invert();
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.toneMapping=T.AgXToneMapping;
  renderer.setSize(innerWidth,innerHeight);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(59,innerWidth/innerHeight,.014,115);
  scene.add(room);
  const barriers=new Barriers(),user=new Player(camera,barriers);
  const sounds=[],sound={play:id=>sounds.push(id)};
  const world={mechanisms:[],support:()=>true};
  const action=attention(user,camera,world,sound);
  for(const [x,z,w,d] of block.blocks){
    const p=frame.intrinsic(x,0,z);
    barriers.box(p.x,p.z,w,d,p.y-.1,p.y+3.95,frame.a);
  }
  for(const [x,y,z] of [...block.staff,block.guest]){
    const p=frame.intrinsic(x,y,z);
    barriers.post(p.x,p.z,.253);
  }
  const door=casement({user,barriers,sound,world,quay:{m}},block,scene,true);
  const up=new T.Vector3(0,1,0).applyQuaternion(frame.q);
  for(const entry of block.inspections){
    const {eye,target}=entry.inspect;
    action.add({...entry,point:frame.point(...entry.point),inspect:{...entry.inspect,
      eye:frame.point(...eye),target:frame.point(...target),up}});
  }
  const rig=lightRig(),sun=solar(scene,renderer,rig,quality);
  softenShadows(quality);
  const shadows=streetShadow(renderer,rig,quality);
  const civic=civicLight(scene,rig,shadows,renderer,sun,quality);
  const cache=await loadCache(depot,'/light/grafts');
  const gi=streetIntegral(block.roots,block.layout,cache,rig,block);
  ensure(!gi.stale,'Production light cache does not fit the current model');
  block.order();
  civic.decorate(room);civic.decorate(door.bound);
  shadows.register(room);shadows.register(door.fixed,o=>!o.material.transparent);
  await depot.ready();
  const maps=new Set();
  room.traverse(o=>{
    for(const key of ['map','normalMap']){
      const map=o.material?.[key];
      if(map?.name.startsWith('/grafts/'))maps.add(map);
    }
  });
  ensure(maps.size===10,'Unexpected number of room textures');
  const dimensions={},scale=compact?2:1;
  let storage=0;
  for(const map of maps){
    const {width,height}=map.image;
    const key=map.name.split('/').pop();
    const [w,h]={bench:[1280,720],register:[2048,2048],bark:[432,848],
      bloom:[768,768],pot:[640,368],boat:[760,1072]}[key.split('-')[0]];
    ensure(width*scale===w&&height*scale===h,'Incorrect texture dimensions for '+map.name);
    dimensions[key]=[width,height];
    for(let i=width,j=height;;i=Math.max(i>>1,1),j=Math.max(j>>1,1)){
      storage+=i*j*4;
      if(i===1&&j===1)break;
    }
  }
  user.pose(frame.intrinsic(0,0,4.81).toArray(),frame.a,-.035);
  const trace={hash:gi.meta.hash,storage,dimensions,rate,sounds,steps:0,waypoints:[],actions:[],crossings:[]};
  function foot(){return toXYZ(user.p.x,user.p.y,user.p.z).applyMatrix4(inv)}
  function step(drive=0,run=false){
    const start=foot();
    for(const move of world.mechanisms)move(dt);
    if(!action.focus)user.tick(dt,{x:0,z:-drive,run},world);
    action.frame(dt,59);
    const p=foot();
    if(start.z*p.z<0){
      trace.crossings.push({x:p.x,travel:door.data.travel});
      ensure(door.data.travel*1.126>Math.abs(p.x)+.235,'Passing through moving panel');
    }
    trace.steps++;
  }
  function idle(seconds){for(let i=0;i<Math.ceil(seconds*rate);i++)step()}
  function approach(x,z,run=false){
    const dest=frame.intrinsic(x,0,z);
    user.pitch=-.098;
    for(let i=0;i<rate*7;i++){
      const d=dest.clone().sub(user.p);
      d.y=0;
      const distance=d.length();
      if(distance<.012)break;
      user.yaw=Math.atan2(-d.x,-d.z);
      step(Math.min(1,distance*(run?1.01:2.93)),run);
    }
    idle(.31);
    const p=foot();
    ensure(Math.hypot(x-p.x,z-p.z)<.03,'Blocked near '+[x,z]+' at '+p.toArray());
    trace.waypoints.push([p.x,p.z]);
  }
  function focus(i){
    const record=block.inspections[i];
    const dir=frame.point(...record.point).sub(camera.position).normalize()
      .applyQuaternion(groundQuat(user.p.x).invert());
    user.yaw=Math.atan2(-dir.x,-dir.z);user.pitch=Math.asin(dir.y);step();
    const pick=compact?action.projected(innerWidth/2,innerHeight/2):action.gaze();
    ensure(pick?.id===record.id&&action.use(pick),'Cannot inspect '+record.id);
    idle(.71);
    ensure(camera.position.distanceTo(frame.point(...record.inspect.eye))<.001,'Missed eye mark');
    trace.actions.push(pick.id);
  }
  function leave(){
    ensure(action.zoom(.16),'Cannot zoom');
    action.look(.044,.023);idle(.13);
    ensure(action.back(),'Cannot step back');idle(.72);
    ensure(!action.focus,'Still in inspection view');
  }
  function capture(hour){
    rig.set(hour);sun.update(camera.position);shadows.update(camera,true);
    gi.update();civic.update({motor:{h:.119}});
    scene.background=rig.uniforms.uSkylight.value;
    renderer.toneMappingExposure=hour>20?3.7:2.8;
    renderer.render(scene,camera);civic.next(camera,true);
    renderer.render(scene,camera);
    const gl=renderer.getContext(),result=renderer.domElement.toDataURL('image/png');
    ensure(gl.getError()===gl.NO_ERROR,'WebGL failure');
    return result;
  }
  function* route(){
    idle(.18);ensure(door.data.travel===0,'Expected closed door');
    yield ['approach',capture(6.3)];
    approach(.122,.464);ensure(door.data.travel>.99,'Door did not open');
    yield ['inside',capture(6.3)];
    approach(.221,-1.444);focus(0);
    yield ['sample',capture(6.3)];
    leave();
    approach(1.495,-1.418);approach(1.484,-2.269);focus(1);
    yield ['ledger',capture(6.3)];
    leave();
    approach(1.519,-3.844);approach(.111,-3.846);idle(.93);
    ensure(door.data.travel===0,'Door did not close from inside');
    user.yaw=frame.a+Math.PI;step();
    yield ['out',capture(22)];
    approach(1.522,-3.84);approach(1.512,-1.414);approach(.206,-1.323);
    approach(.06,4.71,true);idle(3.61);
    ensure(door.data.travel===0,'Door did not close from outside');
    ensure(sounds.join(' ')==='slide paper paper slide slide slide','Unexpected cue sequence '+sounds);
    ensure(trace.crossings.length===2,'Missing doorway traversal');
    trace.metres=user.total;
    return trace;
  }
  return route();
}

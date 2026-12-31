import {Vector3} from 'three';
import {C,R,TAU,wrap,placeOnRim,smooth,mix} from '../base/space.js';
import {HUB} from '../cycles/wheels.js';
import {collectParking} from './parking.js';
import {bikeAccess,pullOut,stepOff} from './access.js';
import {createMotion,indoorTitle} from './motion.js';
import {createBikeCamera} from './camera.js';
import {createBikeModel} from './model.js';
import {tailor,cancelFitting} from './tailor.js';

function atRest(b,site){
  b.p.copy(site.p);
  Object.assign(b,{yaw:wrap(site.yaw,TAU),pitch:site.pitch,lean:0,steer:0,speed:0,
    spin:b.spin??0,frontSpin:b.frontSpin??0,crank:b.crank??0,grounded:true,vy:0,
    pedalling:false,braking:false,hopHeld:false,rest:0,impact:0,distance:0,cadence:0,
    riding:false,bell:0,strikes:0,lastRing:-Infinity,hideRider:true,pickup:null});
}

function pose(b){
  const root=b.model.root;
  const old=b.pickup;
  if(old){
    // Wheel out of a charging shoe before turning into the aisle. Keep
    // this visual handoff separate from the collision-tested riding pose.
    const t=smooth(0,.85,b.mountBlend),turn=smooth(.33,.94,b.mountBlend);
    const x=old.p.x+wrap(b.p.x-old.p.x,C)*t;
    placeOnRim(root,x,mix(old.p.y,b.p.y,t),mix(old.p.z,b.p.z,t),old.yaw+turn*wrap(b.yaw-old.yaw,TAU));
    const roll=(t-old.t)*old.roll;
    b.spin-=roll;b.frontSpin-=roll;old.t=t;
    if(turn===1)b.pickup=null;
  }else placeOnRim(root,b.p.x,b.p.y,b.p.z,b.yaw);
  root.rotateX(b.pitch);root.rotateZ(b.lean);
}

export function cycling(app){
  const {user,actions,world,trip,scene}=app;
  const parked=collectParking(app),moved=[];
  const motion=createMotion(app),access=bikeAccess(app,parked),lens=createBikeCamera(app);
  const controls={x:0,z:0,run:false,hop:false};
  let personal=null,active=null,near=null,pending=null,jump=false,stopping=false;
  const walking=()=>!active&&!user.flight&&!trip.active&&!actions.focus&&!user.sitting;
  const canSummon=()=>{
    if(!walking()||user.local)return false;
    const area=world.describe(user);
    return area.zone==='street'&&!indoorTitle(area.title);
  };
  function refresh(){
    near=walking()&&!user.local?access.find():null;
    if(deferred&&pending&&(!walking()||user.local||app.ui.busy))pending=null;
  }
  function show(b,dt){
    pose(b);
    b.model.root.visible=true;
    b.model.update(b,dt);
  }
  // Compile a real close model without parking, ticking or drawing it.
  // Hand that same model to the first matching pickup. Other finishes
  // share the program, chain geometry, resident mesh and cloth solver.
  let stock=null;
  const deferred=!!(app.settings.compact||app.settings.stream);
  let firstLink=deferred,fitting=null;
  async function fitRider(gl){
    let rider;
    app.crowd.people.prepareCyclist(model=>{rider=model});
    if(!rider)return;
    do{
      await new Promise(resolve=>setTimeout(resolve,0));
      if(gl.isContextLost()||(!pending&&!moved.length)){
        cancelFitting(rider);
        return;
      }
    }while(!tailor(rider,performance.now()+6));
  }
  // Lite has no stock at boot. Submit only the requested model, with the
  // same target and lights as the real draw. Keep the renderer available
  // while the driver links. A cached shader can display the parked bike
  // immediately, even if the outfit is still being fitted.
  async function link(model,b){
    const {renderer,view,camera}=app;
    if(!renderer?.compile||pending?.bike!==b)return;
    const gl=renderer.getContext();
    if(gl.isContextLost())return;
    const before=renderer.getRenderTarget();
    const face=renderer.getActiveCubeFace?.(),level=renderer.getActiveMipmapLevel?.();
    let materials;
    try{
      renderer.setRenderTarget(view.target);
      materials=renderer.compile(model.root,camera,scene);
    }finally{renderer.setRenderTarget(before,face,level)}
    gl.flush();
    if(!fitting)fitting=fitRider(gl)
      .catch(error=>console.warn('Retrying cyclist fit on mount',error))
      .finally(()=>{fitting=null});
    // As in Three's compileAsync, include programs already in flight
    // after a cancelled pickup. Stop polling on cancellation or GL loss.
    const links=Array.from(materials,m=>renderer.properties.get(m).currentProgram);
    while(pending?.bike===b&&!gl.isContextLost()&&links.some(p=>p&&!p.isReady()))
      await new Promise(resolve=>setTimeout(resolve,10));
  }
  async function prepareWorkshop(){
    if(!stock){
      app.crowd.people.prepareCyclist(tailor);
      stock=await createBikeModel(app);
    }
    return stock.root;
  }
  async function assemble(b){
    if(stock&&b.index===0&&!b.load){
      const model=stock;
      stock=null;
      return model;
    }
    const model=await createBikeModel(app,b.index,b.load);
    if(firstLink)try{
      await link(model,b);
    }catch(error){
      model.dispose();
      throw error;
    }
    return model;
  }
  // A bicycle keeps its identity and finish when leaving a batch. Its
  // individual rig is only resident near the visitor, never per city slot.
  function ensure(b){
    if(b.model)return Promise.resolve(b.model);
    if(!b.loading)b.loading=assemble(b).then(model=>{
      model.root.visible=false;
      scene.add(model.root);
      b.model=model;
      return model;
    }).finally(()=>{b.loading=null});
    return b.loading;
  }
  function release(b){
    if(!b.model)return;
    scene.remove(b.model.root);
    b.model.dispose?.();
    b.model=null;
  }
  function prepare(b,finish,summoning=false){
    // Keep the old slot and its collisions until the detailed mesh is ready.
    // A teleport, change of mode or lost target cancels the pending pickup.
    if(pending||app.ui.busy)return false;
    if(b.model&&(summoning||!fitting))return finish()!==false;
    const request=pending={bike:b,summoning};
    ensure(b).then(async()=>{
      if(!summoning&&fitting&&request===pending)await fitting;
      if(request===pending){
        pending=null;
        const lost=deferred&&app.renderer?.getContext().isContextLost();
        if(!lost&&walking()&&!app.ui.busy&&finish()!==false){
          firstLink=false;
          if(request.ride)mount(b);
        }
      }
      if(!b.taken&&b!==personal&&pending?.bike!==b)release(b);
    }).catch(error=>{
      if(request===pending)pending=null;
      console.error('Bicycle unavailable',error);
      actions.notice('Bicycle unavailable');
    });
    return true;
  }
  function summon(){
    if(active){actions.notice('Dismount to call your bicycle');return false}
    if(!canSummon()){
      actions.notice('Walk outside to summon a bicycle');
      return false;
    }
    const b=personal??{index:0,p:new Vector3()};
    function position(){
      if(!canSummon())return false;
      const site=motion.nearestPlacement(user.p,user.yaw,personal);
      if(!site){actions.notice('Find a little more open ground ahead');return false}
      if(personal)access.remove(b);
      else {personal=b;moved.push(b)}
      atRest(b,site);access.park(b);show(b,0);
      near=b;
      return true;
    }
    return prepare(b,position,true);
  }
  function follow(b){
    user.p.copy(b.p);user.yaw=b.yaw;user.pitch=-.285+b.pitch*.9;
    user.velocity.set(-Math.sin(b.yaw)*b.speed,b.vy,-Math.cos(b.yaw)*b.speed);
    user.speed=b.speed;user.distance=0;user.sway=0;
  }
  function mount(b){
    if(!walking()||!b||pending)return false;
    return prepare(b,()=>{
      const d=Math.hypot(wrap(b.p.x-user.p.x,C)*(1-user.p.y/R),b.p.z-user.p.z);
      if(d>3.03||user.local||Math.abs(b.p.y-user.p.y)>.35+d*.53||!access.reachable(b))return false;
      const site=pullOut(b,user,motion);
      if(!site){actions.notice('Try the other side of the bicycle');return false}
      const dx=wrap(site.p.x-b.p.x,C)*(1-b.p.y/R),dz=site.p.z-b.p.z;
      const from=Math.hypot(dx,dz)>.08?{p:b.p.clone(),yaw:b.yaw,t:0,
        roll:-(dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw))/HUB}:null;
      access.remove(b);
      if(!b.taken&&b!==personal){
        b.take();
        moved.push(b);
      }
      atRest(b,site);
      b.riding=true;b.rest=1;b.lean=.133;b.pickup=from;
      lens.mount(b);
      active=b;near=null;jump=stopping=false;
      actions.reset();
      user.firstWalk=null;user.stand=1;user.lean=0;
      follow(b);show(b,0);
    });
  }
  function park(b){
    if(!b.grounded){b.p.y=b.groundY;b.pitch=b.groundPitch}
    atRest(b,b);
    access.park(b);
    show(b,0);
    active=null;stopping=jump=false;
  }
  function leave(){
    const b=active;
    if(!b.grounded||b.speed>.72){stopping=true;return}
    const foot=stepOff(b,motion);
    if(!foot){
      stopping=false;
      actions.notice('Move to a wider spot to dismount');
      return;
    }
    lens.dismount(b);park(b);
    user.pose(foot.toArray(),b.yaw,-.19);
    user.distance=user.speed=0;
    refresh();
  }
  function use(b=near){
    if(active){leave();return true}
    if(deferred&&pending?.summoning&&(!b||b===near)){
      pending.ride=true;
      return true;
    }
    return mount(b);
  }
  function reset(){
    pending=null;near=null;
    lens.reset();
    if(!active)return;
    const b=active;
    park(b);
    user.pose(b.p.toArray(),b.yaw,-.19);
    user.distance=user.speed=0;
  }
  function advance(dt,input){
    if(!active)return false;
    const b=active;
    if(!app.ui.busy){
      controls.x=input.x;controls.z=stopping?1:input.z;
      controls.run=input.run;controls.hop=jump&&!stopping;
      motion.step(b,dt,controls);
      follow(b);
      if(stopping)leave();
    }else{
      b.impact=0;b.pedalling=false;b.cadence=0;
    }
    jump=false;
    return true;
  }
  function update(dt){
    for(const b of moved){
      if(b===active){show(b,dt);continue}
      const d=Math.hypot(wrap(b.p.x-user.p.x,C),b.p.z-user.p.z,b.p.y-user.p.y);
      if(d>200){release(b);continue}
      if(!b.model){
        if(!b.loading&&d<96)ensure(b).catch(e=>console.error('Cycle detail',e));
        continue;
      }
      b.model.root.visible=d<85;
      if(b.model.root.visible)show(b,dt);
    }
  }
  return {
    parked,moved,summon,use,reset,refresh,advance,update,prepareWorkshop,
    get active(){return active},get near(){return near},get personal(){return personal},
    get summoning(){return !!(deferred&&pending?.summoning)},
    get canSummon(){return canSummon()},
    aimed(x,y){return walking()?access.find(x,y):null},
    camera(dt){lens.update(active,dt)},
    toggleCamera(){if(active)lens.toggle(active)},
    look(dx,dy){if(!active)return false;lens.look(dx,dy);return true},
    hop(){if(active?.grounded)jump=true},
    ring(){if(active)active.bell++}
  };
}

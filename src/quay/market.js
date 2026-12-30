import * as T from 'three';
import {group,box} from '../base/form.js';
import {Y,toXYZ} from '../base/space.js';
import {loadCache} from '../light/interior.js';
import {streetIntegral} from '../light/street-bake.js';
import {journal} from '../archive/writing.js';
import {lots,acquireLot} from './market-light.js';
import {casement} from './casement.js';

// Actions are relative to the same surveyed frames used for the cabinet,
// paving and collision volumes. Reach stops at the glazed shopfronts.
function handles(app,block,section){
  const {frame}=block;
  const up=Y.clone().applyQuaternion(frame.q);
  const local=new T.Vector3(),inverse=frame.mat.clone().invert();
  const enabled=({p})=>{
    toXYZ(p.x,p.y,p.z,local).applyMatrix4(inverse);
    return local.z<-.137&&Math.abs(local.y)<.21&&Math.abs(local.x)<(section==='archive'?7.32:2.87);
  };
  const add=({point,inspect,...action})=>{
    const view=inspect&&{up,back:'Step back',...inspect,eye:frame.point(...inspect.eye),target:frame.point(...inspect.target)};
    app.actions.add({enabled,...action,point:frame.point(...point),inspect:view});
  };
  if(section==='workshop'){
    add({id:'loop-wheel',label:'Spin the wheel',radius:.36,reach:1.8,point:block.wheel,
      use:()=>{block.spin()},sound:'click',inspect:block.inspect});
  }else if(section==='archive'){
    add({id:'rainwheel',label:'Turn the handwheel',point:block.wheel.toArray(),
      radius:.272,reach:2.12,use:()=>{block.turn()},sound:'latch'});
    const card=[-.188,1.417,-7.744];
    add({id:'rain-card',label:'Read the rain card',point:card,radius:.454,reach:2.43,
      inspect:{eye:[-.188,1.44,-6.279],target:card,vertical:32,horizontal:57}});
    const [x,z,a]=journal;
    const page=[x,.784,z];
    add({id:'archive-book',label:'Read the observation book',point:page,radius:.305,reach:2.022,sound:'paper',
      inspect:{eye:[x+.154*Math.sin(a),1.358,z+.154*Math.cos(a)],target:page,vertical:28.4,horizontal:39.9,back:'Look up'}});
    const [sx,sy,sz]=block.seats[6];
    add({id:'archive-seat',label:'Sit at the reading table',point:[sx,sy,sz],radius:.381,reach:2.079,
      inspect:{eye:[sx,1.22,sz],target:[5.51,1.36,1.798],turn:1.35,lean:.68,
        vertical:56,horizontal:51,back:'Stand up'}});
  }else for(const a of block.inspections)add(a);
}

async function open(app,access,cycles,section){
  const {depot,quay,rig,shadows}=app;
  const [block,cache]=await Promise.all([
    acquireLot(section,depot,quay.m,cycles),loadCache(depot,'/light/'+section,app.settings.stream)
  ]);
  const {room,distant,frame,base,gain,layout,roots,blocks,name,update:move}=block;
  const parent=group(app.scene,name);
  parent.add(room,distant);
  const transfer=streetIntegral(roots,layout,cache,rig,{base,gain});
  block.order?.();
  const archive=section==='archive';
  // A continuous load-bearing subfloor behind the board joints and
  // the recessed bedding of the tiles. Protect all cut ends with a return
  // up the exterior side of the plaster, independent of the facing panels.
  const sill=frame.align(group(parent,'Gauge hall foundations'));
  const under=quay.m.cinder;
  if(archive)box(sill,under,[0,-.122,-4.838],[15.012,.236,10.337]);
  else{
    box(sill,under,[0,-.151,-2.72],[6,.242,5.34]);
    box(sill,under,[0,.057,-5.316],[5.996,.383,.036]);
  }
  const doors=archive?null:casement(app,block,parent,section==='grafts');
  if(move)app.world.mechanisms.push(dt=>move(dt));
  quay.light.decorate(parent);
  shadows.register(distant,o=>!o.material.transparent);
  if(doors)shadows.register(doors.fixed,o=>!o.material.transparent);
  const a=archive?-10:-5.30,b=archive?.337:.083;
  access.slab(frame,0,0,(a+b)*.5,archive?15:6,b-a,name,'tile',4);
  for(const [x,z,w,d,yaw=0] of blocks){
    const p=frame.intrinsic(x,0,z);
    app.barriers.box(p.x,p.z,w,d,p.y-.049,p.y+2.31,frame.a+yaw);
  }
  handles(app,block,section);
  const center=frame.point(0,1.82,-1.809);
  let quality=app.settings.tier;
  function update(camera){
    const d=camera.position.distanceToSquared(center);
    parent.visible=d<594**2;
    if(!parent.visible)return;
    const limit=[27,38,52,78][quality];
    const lit=transfer.ready?.(app,d,limit)??true;
    room.visible=lit&&d<limit**2;
    distant.visible=!room.visible;
    if(room.visible)transfer.update();
  }
  return {...block,doors,group:parent,transfer,update,setQuality(n){quality=n}};
}

export async function arcades(app,access,cycles){
  const ids=Object.keys(lots);
  const spaces=[];
  if(app.settings.stream){
    for(const key of ids)spaces.push(await open(app,access,cycles,key));
  }else spaces.push(...await Promise.all(ids.map(key=>open(app,access,cycles,key))));
  return {
    ...Object.fromEntries(ids.map((id,i)=>[id,spaces[i]])),
    update(camera){for(const item of spaces)item.update(camera)},
    setQuality(n){for(const item of spaces)item.setQuality(n)}
  };
}


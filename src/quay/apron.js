import * as T from 'three';
import {group} from '../base/form.js';
import {Y} from '../base/space.js';
import {loadCache} from '../light/interior.js';
import {streetIntegral} from '../light/street-bake.js';
import {shop,cafeOrigin as frame,cafeLayout,cafeDeck} from './shop.js';

function orders(app){
  const up=Y.clone().applyQuaternion(frame.q);
  const add=(id,label,target,eye,vertical,horizontal,radius,reach,back,sound,other={})=>{
    const point=frame.point(...target);
    app.actions.add({id:'bloom-'+id,label,point,radius,reach,sound,inspect:{eye:frame.point(...eye),target:point,
       up,vertical,horizontal,back,...other}});
  };
  add('tariff','Read the menu',[-4.985,1.554,.305],[-4.985,1.552,1.562],54,43,.524,2.38,'Step back');
  add('daily','Read the daily special',[1.633,.604,1.846],[1.427,1.049,2.899],43,36,.447,2.29,'Step back');
  add('jar','Read the return notice',[5.31,1.806,.267],[5.31,1.784,1.112],53,37,.361,2.07,'Step back');
  add('breakfast','Look at the breakfast spread',[-3.65,.81,2.82],[-3.611,1.507,3.277],48,57,.492,1.81,'Step back');
  add('seat','Take a seat',[4.50,.46,2.95],[4.50,1.17,2.95],62,61,.348,1.96,'Stand up',null,
    {target:frame.point(3.367,.919,3.198),turn:1.32,lean:.674});
  add('preserves','Inspect the preserves',[-1.319,1.041,.363],[-1.334,1.297,1.042],33,42,.222,1.985,'Look up');
}

export async function secondBloom(app,access){
  const {depot,quay,rig,shadows}=app;
  const [{room,distant,roots,envelope,blocks,guest,seats,staff},cache]=await Promise.all([
    shop(depot,quay.m),loadCache(depot,'/light/cafe',app.settings.stream)
  ]);
  const terrace=group(app.scene,'Second Bloom • Quay Street');
  terrace.add(room,distant,envelope);
  const transfer=streetIntegral(roots,cafeLayout,cache,rig,{gain:1.07,base:.268});
  quay.light.decorate(terrace);
  shadows.register(distant,o=>!o.material.transparent);
  shadows.register(envelope);
  const [x0,x1,z0,z1]=cafeDeck;
  access.slab(frame,0,0,(z0+z1)*.5,x1-x0,z1-z0,'Second Bloom','tile',3);
  const post=(x,z,w,d,yaw=0)=>{
    const p=frame.intrinsic(x,0,z);
    app.barriers.box(p.x,p.z,w,d,p.y-.049,p.y+2.31,frame.a+yaw);
  };
  for(const block of blocks)post(...block);
  for(const dx of [-5.9,5.9])post(dx,-2.45,.202,5.78);
  orders(app);
  const center=frame.point(0,1.53,1.067);
  let quality=app.settings.tier;
  function update(camera){
    const distance2=camera.position.distanceToSquared(center);
    terrace.visible=distance2<755**2;
    if(terrace.visible){
      const limit=[27,38,52,78][quality];
      const lit=transfer.ready?.(app,distance2,limit,true)??true;
      room.visible=lit&&distance2<limit**2;
      distant.visible=!room.visible;
      transfer.update();
    }
  }
  return {group:terrace,room,distant,envelope,transfer,frame,deck:cafeDeck,staff,seats,guest,
    update,setQuality(n){quality=n}};
}


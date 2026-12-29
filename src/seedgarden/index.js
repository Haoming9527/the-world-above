import {toXYZ,rng} from '../base/space.js';
import {avenue} from '../quay/street.js';
import {fittingReach} from '../ways/reach.js';
import {createSnyder,SNYDER} from '../pear/snyder.js';
import {createPears} from '../pear/index.js';
import {lane,lastTwig,title,centre,frame,orchard,plantPears,west,east,north,south} from './site.js';
import {signed47} from './press.js';
import {remember} from './names.js';
import {borders,drift} from './verge.js';
import {shift,leadIn} from './shift.js';
import {moonRoom} from './pavilion.js';
import {nursery} from './training.js';
import {enclose} from './wall.js';
import {projectedCourse} from './coverage.js';
import {alleys,beds} from './ground.js';

export async function oldSeedGarden(app){
  const {depot,rig,clouds,shadows,scene,camera,world}=app;
  let quality=app.settings.tier;
  const pears=await createPears(depot,rig,{quality,clouds,shadows});
  scene.add(pears.group);
  const m=app.quay.m;
  const trees=orchard();
  const street=avenue(app,frame,366177,title);
  const K=street.kit,letters=street.letters;
  const course=projectedCourse(camera);
  const ctx={app,K,m,letters,street,course,rand:rng(348715)};
  const alleysMade=alleys(app,K,m);
  const gate=enclose(ctx);
  plantPears(app,pears,trees);
  const stock=frame(...lastTwig,0,.0505);
  const snyder=await createSnyder(depot,rig,{pears,quality,clouds,shadows,renderer:app.renderer});
  scene.add(stock.align(snyder.group));
  app.barriers.post(...lastTwig,.149,.012,1.657);
  const flower=stock.point(...SNYDER.flower),eye=stock.point(...SNYDER.eye);
  const distance=stock.point(...SNYDER.anthers).distanceTo(eye);
  app.actions.add({id:'first-pear',label:'Check the new blossom',point:flower,radius:.143,reach:1.85,
    enabled:user=>user.p.z>lastTwig[1]+.29,
    inspect:{eye,target:flower,up:stock.point(0,1,0).sub(stock.p),vertical:SNYDER.vertical,
      horizontal:SNYDER.horizontal,back:'Look up',optics:{distance,fStop:8}}});
  const planting=beds(app,K,m,trees);
  const shed=moonRoom(ctx,planting);
  const ramp=leadIn(ctx,planting);
  const mei=shift(app,shed.bell);
  const whips=nursery(ctx,pears);
  remember(ctx,trees);
  signed47(ctx,stock);
  // The drinking fountain stands clear of the workbench. A hand cart
  // left by the seed exchange is large enough to carry the empty trays.
  function furnishing(kind,x,z,yaw=0,id){
    const p=shed.f.intrinsic(x,0,z);
    return {kind,s:p.x,h:p.y,z:p.z,yaw,id,slopeX:-x/2560};
  }
  const streetSites=[furnishing('fountain',4.096,2.408,-Math.PI/2,'moon-water'),
    furnishing('cart',3.77,-1.137,-.733),
    {kind:'bicycle',s:56.449,z:-94.631,h:0,yaw:-.27,load:true},
    {kind:'bench',s:43.431,z:-88.304,h:0,yaw:Math.PI,id:'shade-seat'},
    {kind:'bench',s:18.143,z:-94.733,h:0,yaw:0,id:'landing-seat'}];
  borders(ctx,planting);
  const fall=drift(app,trees);
  const district=street.finish();
  const coverage=course.build(K);
  const select=fittingReach(K);
  const earth={surface:'grass',zone:'street',title};
  world.places.push({describe:({x,y,z})=>x>=west&&x<=east&&z>=north&&z<=south&&y<.2?earth:null});
  const centrePoint=toXYZ(centre,1.22,lane);
  const update=camera=>{
    const d=camera.position.distanceToSquared(centrePoint);
    K.group.visible=alleysMade.p.root.visible=d<2150**2;
    planting.ground.visible=d<480**2;
    gate.group.visible=d<228**2;
    if(K.group.visible){
      district.update(camera);select(camera,quality);coverage();
    }else letters.visible=false;
    ramp.visible=d<478**2;
    if(app.time.freeze&&app.time.snap)mei.place(0,true);
    fall.update(camera,quality);
    shed.update(camera);
    snyder.update(camera);
    whips.update(camera);
    pears.update(camera);
  };
  function setQuality(n){
    quality=n;snyder.setQuality(n);district.setQuality(n);pears.setQuality(n);
  }
  update(camera);
  return {title,gate,streetSites,mei,fall,ramp,whips,snyder,shed,pears,trees,planting,street,kit:K,group:K.group,alleys:alleysMade,update,setQuality};
}

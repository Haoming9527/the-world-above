import {Y} from '../base/space.js';
import {createCivic,civicTap,civicSeats,civicFrame} from '../civic/index.js';

// Keep furniture coordinates, seated heights and the press point on
// the same tangent as the artist's placement, even on inclined roads.
export async function fittingOut(app,local=[]){
  const sites=[...local,...(app.land.city.amenities??[])];
  const manager=await createCivic(app,{sites});
  manager.sites=sites;
  manager.seatKeys=new WeakMap();
  let seats=0,fountains=0;
  for(const site of sites){
    const bench=site.kind==='bench',table=site.kind==='cafe';
    if(!bench&&!table&&site.kind!=='fountain')continue;
    const f=civicFrame(site);
    if(site.kind==='fountain'){
      const point=f.point(...civicTap.press),jet=f.point(...civicTap.drain);
      app.actions.add({id:site.id||'drink-'+(++fountains),label:'Press the water button',point,
        fixed:true,reach:1.82,radius:.267,use(){
          if(!manager.pour(site))return false;
          app.sound.play('fountain',jet);
        }});
      continue;
    }
    // Give the visitor the end nearest them, unless someone is there.
    const occupied=new Set(site.occupied??[]);
    const front=f.point(0,0,1).sub(f.p),cutoff=front.dot(f.p)-.082;
    for(const [i,pose] of civicSeats[site.kind].entries()){
      if(occupied.has(i))continue;
      const g=f.offset(...pose);
      const eye=g.point(0,.769,.012),target=g.point(.116,.67,4.713);
      const up=Y.clone().applyQuaternion(g.q);
      const seatKey=(site.id||'seat-'+(++seats))+'-'+i;
      let keys=manager.seatKeys.get(site);
      if(!keys)manager.seatKeys.set(site,keys=[]);
      keys[i]=seatKey;
      app.actions.add({id:seatKey,
        label:bench?'Rest on the bench':'Sit at the table',point:g.point(0,.132,.008),
        fixed:true,reach:2.11,radius:table?.382:.476,weight:.89,
        enabled:()=>!site.neighbours?.[i]?.present&&(!bench||app.camera.position.dot(front)>cutoff),
        inspect:{eye,target,up,seatKey,vertical:60,horizontal:51,back:'Stand up',turn:2.089,lean:1.03}});
    }
  }
  return manager;
}

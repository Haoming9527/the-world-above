// Find an actual unobstructed standing position, gaze at each table
// place, enter the seated camera, then release it for the next visitor.
export async function tables(page){
  return page.evaluate(async ()=>{
    const {actions,camera,time,user,world,barriers,crowd,civic}=app;
    const {civicFrame,civicSeats}=await import('/src/civic/sites.js');
    const {places}=app.land.city.riverFront.courts,pads=[],unreachable=[],hours=[];
    const hour=time.hour;
    time.hour=2.63;user.reset();crowd.update(camera);
    const publicSeats=places.slice(-4);
    if(publicSeats.some(p=>p.kind!=='bench'))throw Error('Clock and shelter benches missing');
    for(const site of [...places.filter(p=>p.kind==='cafe'),...publicSeats]){
      const base=civicFrame(site),ids=civic.seatKeys.get(site);
      for(const [j,offset] of civicSeats[site.kind].entries()){
        const seat=base.offset(...offset);
        const id=ids[j],action=actions.all.get(id);
        const visitor=site.neighbours?.[j];
        if(visitor&&visitor.seatKey!==id)throw Error('Mismatched seat '+id);
        if(!action)throw Error('Missing seat '+id);
        const p=seat.intrinsic(0,0,0);
        let pose;
        for(let i=0;i<34&&!pose;i++){
          const angle=Math.PI*Math.ceil(i*.5)*(i%2?1:-1)/17;
          for(const r of [.914,1.067,1.283,1.446,1.674,1.903,2.061]){
            const {x,z}=seat.intrinsic(r*Math.sin(angle),0,r*Math.cos(angle));
            const y=world.height(x,z),pt={x,y,z};
            if(!Number.isFinite(y))continue;
            barriers.resolve(pt,world.obstacles(pt));
            if(Math.hypot(pt.x-x,pt.z-z)>.0001)continue;
            const view=[[x,y,z],Math.atan2(x-p.x,z-p.z),Math.atan2(p.y+.132-1.62-y,r)];
            user.pose(...view);
            if(!action.enabled()||actions.gaze()!==action||!actions.use(action))continue;
            if(actions.focus?.seatKey!==id)throw Error('Missing focus '+id);
            if(visitor){
              const [a,b]=visitor.hours;
              time.hour=(a+.05)/60;crowd.update(camera);
              if(visitor.present)throw Error('Reoccupied visitor seat '+id);
              const rise=Math.abs(visitor.h+.45-p.y);
              if(rise>.002)throw Error('Detached sitter '+id+' '+rise);
              hours.push({key:id,id:visitor.id,open:a,close:b,rise});
            }
            actions.frame(1,68);actions.back(true);
            if(visitor){
              crowd.update(camera);
              if(!visitor.present||action.enabled()||actions.use(action))throw Error('Occupied seat available '+id);
              time.hour=(visitor.hours[1]+.1)/60;crowd.update(camera);
              if(visitor.present||!action.enabled())throw Error('Empty seat locked '+id);
              time.hour=2.63;crowd.update(camera);
            }
            pose=view;break;
          }
        }
        if(!pose)unreachable.push(id);
        pads.push({id,kind:site.kind,x:p.x,y:p.y,z:p.z,pose});
      }
    }
    if(pads.length!==38||hours.length!==6)throw Error('Incomplete café, public seat or occupancy register');
    if(new Set(pads.map(p=>p.id)).size!==pads.length)throw Error('Duplicate café or public place');
    user.reset();time.hour=hour;crowd.update(camera);
    return {pads,hours,unreachable};
  });
}

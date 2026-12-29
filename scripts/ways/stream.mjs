import {launch} from '../../tests/browser.mjs';
import assert from 'node:assert/strict';

const base=(process.argv[2]||'http://127.0.0.1:5527/')+'scripts/ways/fixture.html?cold&forest&tracks&';
for(const query of ['q=2&detail','q=0&limited&fallback']){
  const touch=query.startsWith('q=0');
  const {browser,page,errors}=await launch({url:base+query,width:touch?390:1260,height:touch?844:710,touch,wait:false});
  try{
    await page.waitForFunction(()=>window.app,{},{timeout:60000});
    const report=await page.evaluate(async()=>{
      const {user,land,camera,ways,draw,world,renderer}=window.app;
      const {toXYZ,toSHZ}=await import('/src/base/space.js');
      const {makeSurface}=await import('/src/understory/habitat.js');
      const {streetAt}=await import('/src/ways/survey.js');
      const surface=makeSurface(land.survey);
      const {map,curb}=ways.roads;
      const {mesh,stats}=curb;
      const basis=mesh.matrix.clone(),place=camera.position.clone();
      const dem=[0,0,0],span=[Infinity,-Infinity];
      const timings=[];
      let stones=0,peak=0,stepped=0,offRoute=0;
      // Every foundation vertex on every casting should penetrate the
      // terrain at the nearest LOD, including the highest gravel roads.
      const feet={sites:0,probes:0,gaps:0,lowest:Infinity,highest:-Infinity};
      for(const {mesh,matrices} of ways.verge.assemblies){
        const points=mesh.geometry.attributes.position;
        let low=Infinity;
        for(let p=0;p<points.count;p++)low=Math.min(low,points.getY(p));
        for(let j=0;j<matrices.length;j+=16){
          basis.fromArray(matrices,j);
          feet.sites++;
          for(let p=0;p<points.count;p++){
            if(points.getY(p)>low+.0001)continue;
            place.fromBufferAttribute(points,p).applyMatrix4(basis);
            toSHZ(place,place);
            surface(place.x,place.z,dem);
            const rise=place.y-dem[0];
            feet.probes++;
            if(rise>0)feet.gaps++;
            feet.lowest=Math.min(feet.lowest,rise);
            feet.highest=Math.max(feet.highest,rise);
          }
        }
      }
      const inspect=()=>{
        peak=Math.max(peak,mesh.count);
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,basis);
          place.setFromMatrixPosition(basis);
          toSHZ(place,place);
          surface(place.x,place.z,dem);
          const d=place.y-dem[0];
          span[0]=Math.min(span[0],d);span[1]=Math.max(span[1],d);
          stones++;
          if(streetAt(map,place.x,place.z)!==1)offRoute++;
        }
      };
      // Move along a continuous 9.4 m street. The camera must stay level
      // at the verge and the collision shape of a dropped kerb is flush.
      const ds=.82240435736,dz=-.56890339514;
      const s=-814,z=-380-2/3,yaw=Math.atan2(-ds,-dz);
      user.pose([s,land.height(s,z),z],yaw,0);
      user.align(0,true);
      for(let j=0;j<780;j++){
        user.tick(1/40,{x:0,z:-1,run:true},world,false);
        if(j%30===0){
          draw({hour:7.8,time:j/40});
          stepped+=mesh.count>0?1:0;
          inspect();
        }
      }
      const travel=(user.p.x-s)*ds+(user.p.z-z)*dz;
      const drift=Math.abs((user.p.x-s)*dz-(user.p.z-z)*ds);
      // Force every tier and move over leases, holding fields and roads.
      for(let q=0;q<=3;q++){
        curb.setQuality(q);
        for(let i=0;i<172;i++){
          const x=-1237+i*3.94,b=-239-i*.414;
          toXYZ(x,land.height(x,b)+1.62,b,camera.position);
          const start=performance.now();
          curb.update(camera);
          timings.push(performance.now()-start);
          inspect();
        }
      }
      toXYZ(s,275,z,camera.position);
      curb.update(camera);
      timings.sort((a,b)=>a-b);
      return {travel,drift,stepped,stones,span,peak,offRoute,feet,hidden:!mesh.visible,
        ms95:timings[Math.floor(timings.length*.95)],ms50:timings[Math.floor(timings.length*.5)],stats,
        error:renderer.getContext().getError()};
    });
    console.log(query,JSON.stringify(report));
    assert.equal(report.error,0);assert.deepEqual(errors,[]);
    assert.equal(report.offRoute,0);assert.equal(report.stats.overflow,0);
    assert.equal(report.feet.gaps,0);
    assert.ok(report.feet.sites>1500&&report.feet.probes>100000);
    assert.ok(report.feet.highest<-.009&&report.feet.lowest>-.32);
    assert.ok(report.travel>78&&report.drift<.35&&report.stepped>=19);
    assert.ok(report.stones>1000&&report.hidden);
    assert.ok(report.span[0]>-.02&&report.span[1]<.062);
  }finally{await browser.close()}
}

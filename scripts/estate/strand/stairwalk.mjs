// Run against the development world to include the old service passage,
// neighbouring barriers, public decks, valve houses and orchard collisions.
import {strict as assert} from 'node:assert';
import {mkdir,writeFile} from 'node:fs/promises';
import {launch,capture} from '../../../tests/browser.mjs';

const touch=process.argv.includes('--touch');
const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?0:2);
const out=(process.env.OUT||'../private/conduit')+(touch?'/touch':'/desktop');
await mkdir(out,{recursive:true});
const {page,browser,errors}=await launch({width:touch?390:1600,height:touch?844:900,touch,dpr:touch?2:1,url});
try{
  const result=await page.evaluate(async()=>{
    const {cutting}=await import('/src/land/estate/yards/strand/scarp.js');
    const {Player}=await import('/src/controls/physics.js');
    const {makeSurface}=await import('/src/understory/habitat.js');
    const {time,settings,land,barriers,world}=app;
    time.meter=time.snap=true;settings.adaptive=false;
    const player=new Player(app.camera.clone(),barriers);
    const terrain=makeSurface(land.survey),sample=[0,0,0];
    const {route}=land.city.service;
    const trips=[],issues=[],shots={};
    const report={probes:0,intrusion:-1,walking:0,steps:0,grates:0,guards:0,maxRise:0,stalls:0};
    function fail(...why){if(issues.length<14)issues.push(why)}
    function point(u,v){
      const [s,z]=cutting(u,v);
      return {s,z,h:land.height(s,z)};
    }
    function walk(name,points,run,hz){
      const nodes=[points[0]],end=points.at(-1),dt=1/hz;
      for(let i=1;i<points.length;i++){
        const {s,z}=points[i-1],ds=points[i].s-s,dz=points[i].z-z;
        const n=Math.ceil(Math.hypot(ds,dz)/.093);
        for(let j=1;j<=n;j++)nodes.push({s:s+ds*j/n,z:z+dz*j/n});
      }
      const start=nodes[0];
      player.pose([start.s,start.h,start.z],0,0);
      const {p}=player,surfaces={};
      const distance=a=>Math.hypot(a.s-p.x,a.z-p.z);
      let i=1,seconds=0,metres=0,worst=0,rise=0,stalls=0,steps=0,grates=0,onMetal=false;
      while(i<nodes.length&&seconds<70){
        while(i<nodes.length-1&&distance(nodes[i+1])<=distance(nodes[i]))i++;
        if(i===nodes.length-1&&distance(end)<.082)break;
        worst=Math.max(worst,distance(nodes[i]));
        const aim=nodes[Math.min(i+(run?6:3),nodes.length-1)];
        player.yaw=Math.atan2(p.x-aim.s,p.z-aim.z);
        const y=p.y;
        player.tick(dt,{x:0,z:-1,run},world);
        const diff=Math.abs(p.y-y);
        rise=Math.max(rise,diff);
        if(diff>.11)steps++;
        const {surface,title}=world.describe(player);
        surfaces[surface]=(surfaces[surface]??0)+1;
        const metal=surface==='metal'&&title==='Conduit steps';
        if(metal&&!onMetal)grates++;
        onMetal=metal;
        if(title==='Conduit steps'){
          terrain(p.x,p.z,sample);
          report.intrusion=Math.max(report.intrusion,sample[0]-p.y);
          report.probes++;
          if(surface!=='metal'&&surface!=='concrete')fail('sound',name,surface);
        }
        if(player.distance<.002&&++stalls>8)break;
        metres+=player.distance;
        seconds+=dt;
      }
      const offset=distance(end);
      const rises=name.startsWith('gate')?15:name.startsWith('keeper')?20:38;
      if(stalls||offset>.084||worst>.49||rise>.161||steps<rises)
        fail('walk',name,run,hz,i,p.toArray(),offset,worst,rise,steps,stalls);
      if((!run||hz>30)&&grates<(name.startsWith('return')?4:2))fail('channels',name,run,hz,grates);
      report.walking+=metres;report.steps+=steps;report.grates+=grates;
      report.maxRise=Math.max(report.maxRise,rise);report.stalls+=stalls;
      trips.push({name,hz,run,metres,seconds,steps,grates,offset,worst,rise,surfaces});
    }
    // Include both orthogonal turns onto the viaduct gallery. The
    // switchback uses mitred offsets to check the inside of every bend.
    const paths=[];
    for(const origin of [-1,1])for(const o of [-.36,0,.36]){
      const t=145.955+o;
      paths.push(['gate '+origin+' '+o,[route.bed(t+origin*4.56),route.bed(t),route.bed(t,-1.904),
        point(3.12+o,5.74),point(3.12+o,-4.35)]]);
    }
    for(const o of [-.79,0,.79]){
      paths.push(['return '+o,[point(116.6+o,5.4),point(116.6+o,22.124+o),
        point(98.83+o,22.124+o),point(98.83+o,29.329-o),point(106.65+o,29.329-o),point(106.65+o,39.1)]]);
    }
    for(const o of [-.375,0,.375]){
      paths.push(['keeper '+o,[point(94.071+o,7.461),point(94.071+o,19.836)]]);
    }
    for(const [name,points] of paths)for(const run of [false,true]){
      walk(name,points,run,60);
      walk(name+' reverse',[...points].reverse(),run,30);
    }
    // Sample the rendered relief across the width of each run. This
    // includes shoulders on the turns missed by the walking lines.
    const footprint=[[3.12,-4.35,3.12,6.82,.50],[116.6,5.4,116.6,22.124,1.05],
      [116.6,22.124,98.83,22.124,1.05],[98.83,22.124,98.83,29.329,1.05],
      [98.83,29.329,106.65,29.329,1.05],[106.65,29.329,106.65,39.1,1.05],
      [94.071,7.461,94.071,19.836,.761]];
    for(const [u,v,x,y,w] of footprint){
      const d=Math.hypot(x-u,y-v);
      for(let k=-8;k<=8;k++)for(let i=0;i<=d;i+=.029){
        const o=k*w/8;
        const [s,z]=cutting(u+((x-u)*i+(y-v)*o)/d,v+((y-v)*i-(x-u)*o)/d);
        const deck=app.ward.access.floor(s,z,9,true);
        if(deck?.title!=='Conduit steps')continue;
        terrain(s,z,sample);
        report.probes++;
        report.intrusion=Math.max(report.intrusion,sample[0]-deck.h);
        if(sample[0]>=deck.h)fail('soil',s,z,sample[0],deck.h);
      }
    }
    // Drive straight at the two balustrades on each sloping flight and
    // at every level link. The body should stop before its centre reaches
    // the coping, while its feet stay on the Conduit support.
    for(const [u,v,w,along] of [[3.12,1.56,2.08],[116.6,17,3.28],[106.65,33,3.28],
      [110,22.124,3.28,true],[98.83,25.69,3.28],[102,29.329,3.28,true],
      [94.071,13.786,2.216]]){
      for(const sign of [-1,1]){
        const {s,z}=point(u,v),q=point(u+(along?0:sign),v+(along?sign:0));
        player.pose([s,world.surface(s,z,9),z],Math.atan2(s-q.s,z-q.z),0);
        for(let j=0;j<30;j++)player.tick(1/30,{x:0,z:-1,run:true},world);
        const delta=w*.5-Math.hypot(player.p.x-s,player.p.z-z);
        if(delta<.414||delta>.57||world.describe(player).title!=='Conduit steps')fail('rail',u,v,sign,delta);
        report.guards++;
      }
    }
    for(const [name,u,v,x,y,angle,hour] of [
      ['gate',3.035,8.65,3.12,-1,-.115,8.03],['reach',116.1,11.876,116.5,24,-.344,8.21],
      ['rise',106.35,39.24,106.65,30,.003,8.4],
      ['overflow',94.25,8.72,94.36,17.42,-.469,9.4],['keeper',94.071,19.811,94.071,13,.051,8.958]
    ]){
      const {s,z}=point(u,v),target=point(x,y);
      shots[name]={pose:[[s,world.surface(s,z,9),z],Math.atan2(s-target.s,z-target.z),angle],
        time:{hour,elapsed:6.74167}};
    }
    return {report,trips,shots,issues};
  });
  if(process.argv.includes('--views')){
    result.frames={};
    for(const [key,shot] of Object.entries(result.shots)){
      await page.evaluate(shot=>{
        app.user.pose(...shot.pose);Object.assign(app.time,shot.time);
        for(let i=0;i<5;i++)app.draw(0);
      },shot);
      result.frames[key]=await capture(page,out+'/'+key+'.png',shot);
    }
  }
  await writeFile(out+'/stairwalk.json',JSON.stringify({...result,errors},null,2));
  console.log({trips:result.trips.length,...result.report,issues:result.issues,errors});
  assert.deepEqual(errors,[]);assert.deepEqual(result.issues,[]);
  assert.ok(result.report.probes>5000&&result.report.intrusion<0);
}finally{await browser.close()}

import {launch,capture} from '../../../tests/browser.mjs';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
const out=process.env.OUT||'../private/estate/strand';
const touch=process.argv.includes('--touch');
const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(process.env.Q??(touch?0:2));
const {page,browser,errors}=await launch({width:+(process.env.WIDTH||(touch?390:1920)),height:+(process.env.HEIGHT||(touch?844:1080)),touch,dpr:touch?2:1,url:null});
await mkdir(out,{recursive:true});
try{
 if(process.argv.includes('--inventory'))await page.route(/\/src\/land\/orchards\.js(?:\?.*)?$/,async route=>{
  const response=await route.fetch();
  const body=(await response.text()).replace('const spec=GROVE[species];',`const spec=GROVE[species];
   if(s>-296&&s<442&&z>=-550&&z<=-159&&h<16)(window.auditStems??=[]).push({species,s,z,h,size,theta,r:size*spec.trunk,height:size*spec.height,solid});`);
  await route.fulfill({response,body});
 });
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.app||document.getElementById('curtain')?.innerText?.includes('Unable'),{},{timeout:68000});
 const {shots,solids,plants,river,diagnostics}=await page.evaluate(()=>{
  const shots={},diagnostics=[];
  const {land,time,barriers,scene,settings,home}=app;
  time.meter=true;time.snap=true;home.state.slide=1;
  settings.adaptive=false;
  function pose(n,x,z,tx,tz,dy=0,angle=-.076,hour=6.30142,fov=57.791){
   const level=land.height(x,z);
   shots[n]={pose:[[x,dy>23?dy:level+dy,z],Math.atan2(x-tx,z-tz),angle],fov,time:{hour,elapsed:6.74167}};
  }
  shots.loggia={pose:[[-.19952,53.9905,-4.72858],-.07403146,.17561771],fov:57.79119,time:{hour:6.30142,elapsed:6.74167}};
  pose('west',-122,-213,-208,-399,35,-.173);
  pose('east',132,-196,215,-338,32,-.18);
  pose('mid',174,-259,235,-332,11,-.146,8.25);
  pose('park',101,-340,161,-338,0,-.072,8.32);
  pose('charge',149.132,-343.35,152.37,-336.649,0,-.096,8.722);
  pose('chargeEnd',158.054,-341.81,151.132,-336.917,0,-.119,11.594);
  pose('millrack',-211.483,-370.615,-211.226,-376.81,0,-.096,8.105);
  pose('millwalk',-202.21,-373.316,-211.226,-376.816,0,-.074,14.17);
  pose('slip',254.993,-303.056,251.389,-309.069,0,-.05,7.437);
  pose('slipEnd',245.745,-307.593,251.38,-309,0,-.123,9.008);
  pose('slipClose',250.327,-306.98,251.346,-309.116,0,-.199,9.984);
  pose('trade',238.083,-320.965,232.786,-324.687,0,-.085,7.46);
  pose('gardenGate',-149,-341,-150,-348,0,-.084,7.862);
  pose('cup',191.701,-333.763,192.003,-336.287,0,-.086,6.38);
  pose('after',191.701,-333.763,192.003,-336.287,0,-.086,10.35);
  pose('pavilion',189.362,-332.536,193.772,-336.334,0,.061,8.038);
  pose('awning',193.389,-340.244,193.512,-336.324,0,.074,10.566);
  pose('canvas',193.144,-334.282,193.512,-336.324,0,.315,7.416);
  pose('wicket',-153.072,-345.125,-150.151,-348.41,0,.041,12.7);
  pose('wicketBack',-150.374,-353.982,-150.151,-348.41,0,.051,6.192);
  pose('wicketCross',-148.796,-344.024,-151.377,-349.659,0,.044,16.356);
  pose('wicketHigh',-143,-326,-150,-356,16,-.42,6.301);
  pose('chargeBoard',152.244,-339.389,152.44,-336.42,0,.034,7.384);
  pose('slipFull',248.214,-305.382,251.379,-309.04,0,-.103,9.137);
  pose('mast',245.117,-303.852,250.646,-306.938,0,.437,8.151);
  pose('tripod',250.041,-302.952,250.466,-306.672,0,-.161,8.61);
  pose('breeze',250.496,-303.516,251.135,-307.084,2.806,.353,7.421);
  shots.gust={...shots.breeze,time:{...shots.breeze.time,elapsed:8.45}};
  shots.lull={...shots.breeze,time:{...shots.breeze.time,elapsed:9.709}};
  pose('arm',244.967,-308.775,251.87,-309.771,3.303,.213,16.568);
  pose('eastern',218,-201,278,-307,13,-.109);
  pose('greenroom',269.19,-292.935,275.283,-316.336,0,-.001,7.64);
  pose('westTables',-189.663,-344.4,-191.469,-349.289,0,-.112,8.104);
  pose('bend',145.775,-297.186,175.362,-344.352,14,-.177,6.302);
  pose('bay',190.451,-224.452,230.46,-334.82,19,-.127,6.302);
  pose('bridge',82.65,-331,93,-347,.11,-.023,7.95);
  shots.bridge.pose[0][1]=.119;
  pose('fork',82.1,-345,83,-355,.105,-.085,7.06);
  shots.fork.pose[0][1]=.12;
  pose('tow',156,-340,184,-333,0,-.069,9.12);
  pose('market',208,-324,201,-343,0,-.092,8.5);
  pose('stake',223,-319,237,-327,0,-.09,9.03);
  pose('kitchen',275,-283,287,-308,0,-.02,16.57);
  pose('western',-201,-341,-192,-388,0,-.052,10.32);
  pose('mill',-227,-365,-205,-397,0,-.053,6.85);
  pose('lane',-174,-374,-208,-420,0,-.09,15.72);
  pose('inn',205.86,-326.34,203,-337,0,-.003,7.3);
  pose('lobby',204.386,-332.818,203.1,-336.22,0,-.078,8.9);
  pose('cafe',-184.739,-349,-187,-354,0,-.04,13.3);
  pose('winter',179.236,-355.2,188,-359,0,-.135,9.67);
  pose('grocer',221,-326.22,229,-330,0,-.071,7.01);
  pose('amber',208.628,-325.606,202,-335,0,-.041,19.97);
  pose('millSeat',-213.47,-382.566,-211,-394,0,-.046,6.31);
  pose('veranda',-179.52,-341.985,-186,-354,0,-.015,6.523);
  pose('upper',206.66,-321.135,204,-336,0,-.022,6.875);
  pose('sail',242.191,-307.48,250,-315,0,-.034,9.6);
  pose('counter',226.41,-327.77,228.89,-328.276,0,-.217,7.98);
  pose('studio',284.76,-286.13,287.7,-294.2,0,-.054,8.227);
  pose('hallFront',-201.336,-379.442,-210.42,-395.38,0,.174,10.73);
  pose('bistro',-187.748,-352.109,-185.32,-356.37,0,-.059,9.525);
  pose('school',299.25,-299.109,303,-305,0,-.039,11.24);
  pose('hall',-208.467,-383.172,-211,-396,0,.033,7.63);
  pose('landing',-248.29,-387.571,-254.89,-402.647,0,.005,8.377);
  pose('canopy',-253.77,-399.788,-254,-405,0,-.011,8.235);
  pose('orchard',-245.87,-351.826,-241,-362,0,-.056,7.641);
  pose('eastYard',121.792,-341.172,113,-346,0,-.093,6.42);
  pose('westHill',-206.4,-302.546,-196.22,-397.01,18,-.144,6.30142);
  pose('potting',275.659,-311.115,275.738,-316.727,0,-.113,8.65);
  pose('glass',-128.87,-363.628,-130.705,-368.521,0,-.058,7.691);
  pose('baskets',-125.146,-361.949,-124.54,-362.631,0,-.071,9.747);
  pose('openFrame',263.637,-331.627,261,-336.03,0,-.131,9.844);
  pose('rear',290.611,-306.636,294.36,-323.545,0,-.098,8.971);
  pose('glasslot',-127,-339,-130.7,-368.53,18,-.612,7.451);
  pose('mapW',-198,-380,-198,-400,129,-1.56,9.35,50);
  pose('mapE',226,-325,226,-352,158,-1.56,9.35,50);
  pose('easternGate',120,-370,143,-364,0,-.196,6.30);
  pose('spindle',82.667,-347,104,-347,.078,-.17,7.13);
  pose('glow',168,-342,114,-345,0,-.157,16.38);
  pose('marketBend',124,-341,127,-337,0,-.147,7.04);
  pose('openLot',112,-318,125,-350,22,-.879,8.426);
  pose('terraceGreen',119,-348,104,-364,0,-.136,10.67);
  function berth(name,u,v,targetX,targetZ,height,pitch,hour,fov){
    const at=(x,z)=>[237.2+Math.cos(.435)*x-Math.sin(.435)*z,
      -307.24+Math.sin(.435)*x+Math.cos(.435)*z];
    pose(name,...at(u,v),...at(targetX,targetZ),height,pitch,hour,fov);
  }
  berth('haul',2.34,-7.421,0,0,0,.151,8.718);
  berth('hull',-3.76,-3.583,-.613,0,0,.067,9.113);
  berth('castor',4.94,-1.35,3.2,.01,0,-.228,10.479);
  berth('bilge',1.556,-2.412,.693,0,0,-.471,8.957);
  berth('lugs',-1.196,-2.614,-.729,-1.016,0,-.676,8.729);
  berth('rig',-2.514,-9.789,.319,0,0,.325,9.115);
  berth('aft',-5.21,-1.634,-2.814,.01,0,.143,7.017);
  berth('stem',5.972,1.53,2.069,.435,0,.147,10.058);
  berth('dry',-3.229,9.314,.371,.14,9.129,-.226,8.791);
  berth('deck',-1.432,3.112,-.772,.03,3.368,-.502,9.495);
  berth('keel',-5.339,2.91,-.319,.03,0,-.091,11.357);
  berth('haulHigh',-4.562,14.887,.273,0,12.132,-.66,9.165);
  berth('bag',-1.315,-3.116,-1.274,.012,1.621,.122,8.427);
  pose('licence',113.341,-342,112.855,-337.14,0,.11,8.374);
  pose('paper',117.078,-337.576,118.013,-336.39,0,-.342,9.733);
  pose('flowerBox',116.884,-337.263,116.79,-336.42,0,-.282,7.685);
  pose('pins',356.225,-384.232,353.21,-383.247,0,-.005,10.86);
  pose('drum',354.891,-385.832,352.881,-384.215,0,-.132,9.56);
  const arc=(x,z)=>[205.75+Math.cos(.244)*x-Math.sin(.244)*z,-320.03+Math.sin(.244)*x+Math.cos(.244)*z];
  pose('reading',...arc(-4.234,1.7),...arc(1.7,.06),0,-.05,8.26);
  pose('exchange',...arc(-2.1,-4.454),...arc(-.135,-.641),0,.02,9.19);
  pose('books',...arc(-.135,-2.1),...arc(-.135,-.741),0,-.143,8.943);
  pose('lee',...arc(2.911,2.053),...arc(0,.11),0,-.12,8.977);
  pose('soffit',...arc(3.59,-2.145),...arc(-1.581,.04),0,.342,9.648);
  pose('lookout',...arc(-1.927,1.393),...arc(-1.92,4.434),0,.03,7.217);
  pose('fly',...arc(-.937,8.483),...arc(-.3,.013),6.063,-.416,10.174);
  function clock(name,u,v,rise,pitch,hour){
    const s=263.8,z=-301.8;
    const x=s+Math.cos(.56)*u-Math.sin(.56)*v;
    const t=z+Math.sin(.56)*u+Math.cos(.56)*v;
    pose(name,x,t,s,z,rise,pitch,hour);
  }
  clock('clock',-3.441,4.572,0,.502,6.301);
  clock('clockWest',-5.384,2.488,0,.593,10.081);
  clock('clockEast',5.436,1.874,0,.554,8.837);
  clock('clockBack',.036,-2.49,0,.934,11.737);
  clock('clockAerial',4.9,8.233,9.157,-.635,9.539);
  clock('midnight',0,4.096,0,.843,0);
  clock('meridian',0,4.096,0,.843,12);
  clock('evening',0,4.096,0,.843,21.639);
  clock('dawn',0,4.096,0,.843,6.301);
  pose('skiffLot',245,-274,263,-310,21,-.695,9.41);
  pose('outfall',332.27,-318.62,345.58,-349,20,-.428,9.913);
  const bay=(u,v)=>[289+(u-v)*Math.SQRT1_2,-417+(u+v)*Math.SQRT1_2];
  const cistern=(u,v)=>bay(-56.44+u,-5.742+v);
  pose('tank',...cistern(8.716,2.164),...cistern(0,0),0,.322,10.137);
  pose('capacity',...cistern(1.268,10.423),...cistern(0,0),.296,.294,7.243);
  pose('manifold',...cistern(-4.028,3.897),...cistern(-2.63,3.116),0,-.18,9.064);
  pose('ladder',...cistern(6.026,-3.333),...cistern(3.6,-1.584),0,.797,10.729);
  pose('gauge',...cistern(.828,4.291),...cistern(.893,3.238),0,1.236,10.64);
  pose('iron',...cistern(5.737,5.472),...cistern(.72,3),4.6,.091,9.672);
  pose('drumDoor',...cistern(5.414,3.993),...cistern(2.926,1.733),0,-.016,8.955);
  pose('oldStep',...bay(-41.06,5.489),...bay(-41.062,1.167),.347,-.436,10.447);
  pose('pear',...cistern(7.941,15.032),...cistern(.888,.091),8.3,-.201,8.63);
  pose('keeper',...bay(94.071,9.6),...bay(94.071,18.77),0,-.52,8.79);
  pose('rubble',...bay(94.071,19.3),...bay(102,14),0,.24,9.16);
  pose('main',...bay(84,16.75),...bay(84,12.5),0,-.027,10.17);
  pose('bywash',...bay(102,19.51),...bay(102,11.5),0,.241,9.42);
  pose('sluice',...bay(102,7.4),...bay(102,10.2),0,.163,10.18);
  pose('masonry',...bay(99,23.116),...bay(102,11.5),0,.187,9.18);
  pose('pink',337.4,-329.52,345.844,-348.191,0,.048,10.16);
  pose('stalls',105,-342,125,-337,0,.054,9.172);
  pose('flowers',110.737,-341.717,115,-336.74,0,.167,7.353);
  pose('nursery',114.88,-338.445,117.442,-336.35,0,-.375,9.916);
  pose('fabric',115.991,-338.172,114.147,-336.631,0,.691,8.024);
  pose('delivery',365.076,-390.251,352.51,-384.014,0,-.127,8.963);
  pose('winders',356.116,-385.78,352.639,-384.473,0,.068,8.963);
  pose('serviceGate',184.779,-371.319,169.882,-376.111,0,-.039,8.527);
  pose('gardenGateE',170.474,-374.094,169.61,-382.031,0,.027,9.117);
  const arch=land.city.riverFront.plan.works.shade;
  function archway(name,u,v,x,z,pitch,hour=9.117,dy=0){
    const eye=arch.intrinsic(u,0,v),target=arch.intrinsic(x,0,z);
    pose(name,eye.x,eye.z,target.x,target.z,dy,pitch,hour);
  }
  archway('gardenPin',1.13,.29,1.919,-.221,.012);
  archway('gardenLatch',1.246,-2.548,1.919,-1.925,-.579);
  archway('gardenBack',.321,-3.892,1.919,-.823,-.126,15.629);
  archway('gardenBlade',.46,-1.354,1.919,-1.299,-.334,11.972);
  archway('gardenGlance',-1.42,.604,-1.919,-1.263,-.077,16.052);
  archway('gardenDusk',.361,2.376,1.919,-.85,-.098,19.14);
  archway('gardenCap',1.328,.678,2.251,0,.384,8.334);
  archway('gardenRun',4.135,-1.773,11,-1.93,.147,8.53);
  archway('gardenPost',4.225,-1.964,3.216,-.675,.455,8.924);
  archway('gardenRafter',6.766,.978,7.365,-.932,.457,9.571);
  archway('gardenEnd',1.46,-1.395,3.295,-.609,.534,10.515);
  archway('gardenShoe',4.021,-1.776,3.074,-.639,-.649,12.19);
  archway('gardenFootPin',1.036,-.214,1.919,-.224,-.934,8.59);
  archway('gardenEscutcheon',1.334,-2.049,1.919,-1.948,-.792,10.245);
  archway('gardenTenon',7.943,-1.663,7.423,-.639,.709,9.27);
  archway('gardenFold',2.721,1.01,2.251,0,.394,12.34);
  pose('gateFloor',170.474,-374.094,169.61,-382.031,0,-.564,9.117);
  pose('lowerBend',318.637,-345.198,337.631,-352.73,0,.075,7.671);
  pose('workyard',282,-410,308,-403,0,-.172,9.23);
  pose('express',303,-323,356,-401,31,-.218,6.301);
  pose('throat',85,-302,77,-356,21,-.322,8.132);
  pose('inlet',289.967,-413.48,291.314,-412.387,0,-.572,8.03);
  pose('inlet2',340.378,-364.564,341.838,-362.957,0,-.471,9.05);
  pose('foot',86.41,-348.785,87.412,-346.23,0,-.429,7.03);
  pose('coating',330.572,-382.285,339.768,-379.11,0,-.274,12.44);
  pose('backStreet',273.152,-370.645,262.675,-393.734,0,-.142,8.12);
  if (land.city.riverFront)diagnostics.push(land.city.riverFront.stats,land.city.riverFront.plan.figures.map(({id,doorway})=>({id,doorway})));
  const shell=scene.getObjectByName('North strand · porches and shops');
  if(shell){
    const bounds=[];
    shell.traverse(o=>{
      if(!o.isMesh)return;
      const box=o.boundingBox??o.geometry.boundingBox;
      if(box)bounds.push({name:o.name,z:box.max.z});
    });
    const z=Math.max(...bounds.map(r=>r.z));
    diagnostics.push({north:-271,z,count:bounds.length,inner:bounds.filter(r=>r.z> -271)});
  }
  const solids=barriers.items.filter(o=>o.x>-285&&o.x<442&&o.z<-188&&o.z>-550&&!o.active);
  const plants=window.auditStems??[];
  const river=app.riverside.plan.trees.filter(p=>p.s>0&&p.s<324&&p.z< -254);
  for(const p of land.city.service?.planting?.beds??[])if(!p.tree)plants.push({...p,species:'shrub'});
  return {shots,solids,plants,river,diagnostics};
 });
 if(process.argv.includes('--device')){
   const fov=await page.evaluate(()=>app.camera.fov);
   for(const shot of Object.values(shots))shot.fov=fov;
 }
 await writeFile(out+'/input.json',JSON.stringify({shots,solids,plants,river,diagnostics}));
 if(process.argv.includes('--inventory')){
   const bounds=diagnostics.find(r=>r&&'north' in r);
   assert.ok(bounds&&bounds.count>0&&Number.isFinite(bounds.z),'Missing constructed extent');
   assert.deepEqual(bounds.inner,[],'Strand geometry reached the district capture');
 }
 if(process.argv.includes('--capacity')){
   const {register}=await import('./register.mjs');
   const report=await register(page);
   await writeFile(out+'/capacity.json',JSON.stringify(report,null,2));
   console.log('packed registers',report);
 }
 if(process.argv.includes('--clock')){
  const {timetable}=await import('./timetable.mjs');
  const schedule=await timetable(page);
  await writeFile(out+'/clock.json',JSON.stringify(schedule,null,2));
  console.log('residents',schedule.ids,'clashes',schedule.duplicates.length);
  assert.deepEqual(schedule.bad,[],'Unregistered identity');
  assert.deepEqual(schedule.duplicates,[],'Duplicate actor');
  assert.deepEqual(schedule.monitored,[],'Visitor seat already occupied');
 }
 if(process.argv.includes('--links')){
  const {inspect}=await import('./links.mjs');
  const walks=await inspect(page);
  await writeFile(out+'/routes.json',JSON.stringify(walks,null,2));
  console.log('route checks',walks.count,'obstructed',walks.hits.length);
  assert.equal(walks.hits.length,0,'Inspect '+out+'/routes.json for the blocked samples');
  assert.ok(walks.count>89000);
 }
 if(process.argv.includes('--doors')){
   const {thresholds}=await import('./doorways.mjs');
   const paths=await thresholds(page);
   await writeFile(out+'/doors.json',JSON.stringify(paths,null,2));
   console.log('door checks',paths.count,'obstructed',paths.hits.length);
   assert.equal(paths.hits.length,0,'Inspect '+out+'/doors.json for the blocked samples');
 }
 if(process.argv.includes('--tables')){
   const {tables}=await import('./tables.mjs');
   const report=await tables(page);
   await writeFile(out+'/tables.json',JSON.stringify(report,null,2));
   console.log('table places',report.pads.filter(s=>s.kind==='cafe').length,'bench',report.pads.filter(s=>s.kind==='bench').length,'unreachable',report.unreachable.length);
   assert.deepEqual(report.unreachable,[]);
 }
 const stats={};
 async function snap(name,shot){
   await page.evaluate(shot=>{
     app.user.pose(...shot.pose);Object.assign(app.time,shot.time);
     app.camera.fov=shot.fov;app.camera.updateProjectionMatrix();
     for(let i=0;i<4;i++)app.draw(0);
   },shot);
   stats[name]=await capture(page,out+'/'+name+'.png',shot);
   console.log(name,stats[name].calls,stats[name].tris);
 }
 const which=process.env.VIEWS&&process.env.VIEWS.split(',');
 for(const [name,shot] of Object.entries(shots))if(!which||which.includes(name))await snap(name,shot);
 if(process.argv.includes('--dial')){
   const dials={};
   for(const name of ['midnight','meridian','evening','dawn']){
     if(!stats[name])await snap(name,shots[name]);
     else{
       await page.evaluate(shot=>{
         app.user.pose(...shot.pose);Object.assign(app.time,shot.time);app.draw(0);
       },shots[name]);
     }
     const data=dials[name]=await page.evaluate(()=>{
       const {scene,time,land,camera}=app;
       const {f}=land.city.riverFront.plan.works.clock;
       const plate=scene.getObjectByName('Promenade clock · four dials');
       const pointers=scene.getObjectByName('Promenade clock · hands');
       const visible=plate.visible&&pointers.visible;
       const matrix=camera.matrixWorld.clone();
       let worst=0;
       for(let i=0;i<4;i++){
         const local=f.offset(0,0,0,Math.PI*i*.5).mat.invert();
         for(let j=0;j<2;j++){
           pointers.getMatrixAt(2*i+j,matrix);
           matrix.premultiply(local);
           const {elements:m}=matrix;
           const angle=Math.atan2(m[4],m[5]);
           const rotation=time.hour*Math.PI/(j?.5:6);
           worst=Math.max(worst,Math.abs(Math.atan2(Math.sin(angle-rotation),Math.cos(angle-rotation))));
         }
       }
       return {hour:time.hour,visible,worst,power:plate.material.emissiveIntensity};
     });
     assert.ok(data.visible&&data.worst<.00001,'Clock setting '+name);
   }
   await writeFile(out+'/hands.json',JSON.stringify(dials,null,2));
   assert.ok(dials.midnight.power>4*dials.meridian.power,'Face backlight');
   console.log('clock',dials);
 }
 for(const test of ['street','sleeve']){
   if(!process.argv.includes('--'+test))continue;
   const measured={};
   const list=test==='street'?['loggia','east','west','bend']:['loggia','east','bay','eastern','mast','arm','breeze'];
   for(const item of list){
     const shot=shots[item],key=(test==='street'?'':'wind-')+item;
     await snap(key+'-settle',shot);
     const meter=await page.evaluate(()=>{
       const bytes=new Uint8Array(4);
       app.renderer.readRenderTargetPixels(app.view.transport.meter,0,0,1,1,bytes);
       const ev=(bytes[0]+bytes[1]/255)*8/255-3;
       app.time.meter=false;
       return {ev,furniture:{...app.civic.stats}};
     });
     measured[key]={...meter};
     const lock={...shot,exposure:2**meter.ev};
     const reference=await capture(page,out+'/'+key+'-with.png',lock);
     const toggle=flag=>page.evaluate(([test,flag])=>{
       const mesh=app.scene.getObjectByName('Reef & Line · lee sleeve');
       if(test==='street')app.civic.group.visible=flag;
       else mesh.material.visible=flag;
       if(flag)app.time.meter=true;
     },[test,flag]);
     await toggle(false);
     const blank=await capture(page,out+'/'+key+'-without.png',lock);
     await toggle(true);
     const frames=await Promise.all(['with','without'].map(k=>readFile(out+'/'+key+'-'+k+'.png','base64')));
     const signal=await page.evaluate(async ([files,shot])=>{
       const px=await Promise.all(files.map(async data=>{
         const image=new Image();
         image.src='data:image/png;base64,'+data;
         await image.decode();
         const w=image.naturalWidth,h=image.naturalHeight;
         const full=shot==='loggia'&&w>=1800;
         const y=full?Math.round(790*h/1080):0,n=full?Math.round(102*h/1080):h;
         const ctx=new OffscreenCanvas(w,n).getContext('2d',{willReadFrequently:true});
         ctx.drawImage(image,0,-y);
         return ctx.getImageData(0,0,w,n).data;
       }));
       const levels=[1,5,10,20,40],above=levels.map(()=>0);
       let peak=0;
       for(let i=0;i<px[0].length;i+=4){
         let m=0;
         for(let j=i;j<i+3;j++)m=Math.max(m,Math.abs(px[0][j]-px[1][j]));
         peak=Math.max(m,peak);
         if(m>1)for(let j=0;j<levels.length;j++)if(m>levels[j])above[j]++;
       }
       return {levels,above,peak};
     },[frames,item]);
     Object.assign(measured[key],{reference,blank,signal});
     assert.equal(reference.exposure,blank.exposure);
   }
   await writeFile(out+'/'+(test==='street'?'comparison':'sleeve')+'.json',JSON.stringify(measured,null,2));
 }
 if(process.argv.includes('--areas')){
  const changes=await page.evaluate(()=>{
    let count=0;
    const seen=new Set();
    app.scene.traverse(o=>{
      const mat=o.material;
      if(!mat?.fragmentShader||seen.has(mat))return;
      seen.add(mat);
      if(mat.fragmentShader.includes('void strandFloor(')&&!mat.fragmentShader.includes('vec3 strandAudit')){
        mat.fragmentShader=mat.fragmentShader
          .replace('void strandFloor(', 'vec3 strandAudit=vec3(.0);\nvoid strandFloor(')
          .replace('sky*=1.-fade*smp.z;',`
            if(edge<.0&&soilLine>0.)strandAudit=central>.5?vec3(.004,.707,.026):
             home>.5?vec3(.027,.512,.889):vec3(.549,.008,.684);
            sky*=1.-fade*smp.z;`);
        const j=mat.fragmentShader.lastIndexOf('}');
        mat.fragmentShader=mat.fragmentShader.slice(0,j)+
          'if(dot(strandAudit,strandAudit)>.0)gl_FragColor=vec4(strandAudit,1.);'+mat.fragmentShader.slice(j);
        mat.needsUpdate=true;count++;
      }
      if(mat.name!=='Surveyed paths'||mat.defines?.DISTANT_PATH)return;
      const fade=mat.fragmentShader.includes('float surfaceFade=')?'surfaceFade':'fade';
      const key='gl_FragColor=vec4(shaded,blend+(1.-blend)*shade)*'+fade+';';
      if(!mat.fragmentShader.includes(key))throw Error('No street anchor');
      const mask=mat.fragmentShader.includes('float replaced=tar')?'||replaced>.5':'';
      if(app.land.city.riverFront&&!mask)throw Error('Missing river junction mask');
      mat.fragmentShader=mat.fragmentShader.replace(key,`
        if(core<0.${mask})discard;
        gl_FragColor=vec4((tar>0.?vec3(.65,.002,.001):stone>.0?vec3(.002,.68,.01):vec3(.02,.032,1.)),1.);
      `);
      mat.needsUpdate=true;count++;
    });
    return count;
  });
  assert.ok(changes);
  for(const key of ['loggia','west','east'])await snap(key+'-paths',shots[key]);
 }
 await writeFile(out+'/report.json',JSON.stringify({stats,errors},null,2));
 assert.deepEqual(errors,[]);
}finally{await browser.close()}


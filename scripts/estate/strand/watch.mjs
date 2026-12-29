import {launch,capture} from '../../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
const out=process.env.OUT||'../private/estate/strand';
const touch=process.argv.includes('--touch');
const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(process.env.Q??(touch?0:2));
const {page,browser,errors}=await launch({width:touch?390:1920,height:touch?844:1080,touch,dpr:touch?2:1,url:null});
await mkdir(out,{recursive:true});
try{
 if(process.argv.includes('--inventory'))await page.route(/\/src\/land\/orchards\.js(?:\?.*)?$/,async route=>{
  const response=await route.fetch();
  const body=(await response.text()).replace('const spec=GROVE[species];',`const spec=GROVE[species];
   if(s>-296&&s<366&&z>=-483&&z<=-159&&h<8)(window.auditStems??=[]).push({species,s,z,h,size,theta,r:size*spec.trunk,height:size*spec.height,solid});`);
  await route.fulfill({response,body});
 });
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.app||document.getElementById('curtain')?.innerText?.includes('Unable'),{},{timeout:68000});
 const {shots,solids,plants,diagnostics}=await page.evaluate(()=>{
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
  if (land.city.riverFront)diagnostics.push(land.city.riverFront.stats,land.city.riverFront.plan.figures.map(({id,doorway})=>({id,doorway})));
  const solids=barriers.items.filter(o=>o.x>-285&&o.x<353&&o.z<-188&&o.z>-465&&!o.active);
  const plants=window.auditStems??[];
  return {shots,solids,plants,diagnostics};
 });
 if(process.argv.includes('--links')){
  const {inspect}=await import('./links.mjs');
  const walks=await inspect(page);
  await writeFile(out+'/routes.json',JSON.stringify(walks,null,2));
  console.log('route checks',walks.count,'obstructed',walks.hits.length);
  assert.equal(walks.hits.length,0,'Inspect '+out+'/routes.json for the blocked samples');
  assert.ok(walks.count>89000);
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
 await writeFile(out+'/input.json',JSON.stringify({shots,solids,plants,diagnostics}));
 const which=process.env.VIEWS&&process.env.VIEWS.split(',');
 for(const [name,shot] of Object.entries(shots))if(!which||which.includes(name))await snap(name,shot);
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


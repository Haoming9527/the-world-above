// An integration fixture for the public street, including the actual light
// cache, window reflections and counter geometry. The optional source
// directory lets an artist compare a new wardrobe without replacing assets.
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launch} from '../../tests/browser.mjs';
const views={
  workshop:{place:'workshop',eye:[.31,1.54,-1.31],target:[1.98,1.36,-1.70],fov:41},
  grafts:{place:'grafts',eye:[.39,1.58,-.98],target:[-.66,1.22,-3.14],fov:41},
  library:{place:'archive',eye:[2.094,1.33,-3.925],target:[3.601,1.016,-2.481],fov:34},
  counter:{eye:[-.16,1.55,1.086],target:[-.16,1.318,-.70],fov:38},
  room:{eye:[-.73,1.44,2.21],target:[.77,1.258,-.672],fov:46},
  urn:{eye:[1.96,1.43,1.35],target:[2.08,1.261,-.74],fov:38},
  onTable:{eye:[-4.21,1.34,3.77],target:[-3.46,1.01,2.78],fov:58},
  converse:{eye:[-3.63,1.254,3.993],target:[-3.65,1.072,2.82],fov:54}
};
const {width=1440,height=900,shots=views,source='',meter=false,touch=false,quality=touch?0:2,directory='../private/residents/cafe'}=JSON.parse(process.argv[2]||'{}');
await mkdir(directory,{recursive:true});
const {browser,page,errors}=await launch({width,height,touch,url:null,wait:false});
try{
  if(source){
    for(const file of ['quay.bin','cloth.webp','weave.webp']){
      await page.route('**/residents/'+file,route=>route.fulfill({path:join(source,file)}));
    }
  }
  page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
  await page.goto('http://127.0.0.1:5178/?freeze&q='+quality,{waitUntil:'domcontentloaded'});
  if(errors.length)throw Error(errors[0]);
  await page.waitForFunction(()=>window.app,null,{timeout:120000});
  for(const [name,config] of Object.entries(shots)){
    const {img,summary}=await page.evaluate(({eye,target,place='cafe',frameAt,follow,actors=[],atGate=false,meter=false,fov=49,time=1.07,hour=8.61,gain=1.36})=>{
      const {ward,camera,user,renderer,draw,view,time:clock,crowd}=window.app;
      let frame=frameAt?new (ward.cafe.frame.constructor)(...frameAt):
        (place==='cafe'?ward.cafe:ward.market[place]).frame;
      Object.assign(clock,{freeze:true,snap:true,elapsed:time,hour,meter});
      let following=null;
      if(follow){
        // Follow a live commuter near the chosen anchor. Keep the
        // physical route and steering state intact for this image.
        const origin=frame.intrinsic(0,0,0);
        user.pose(origin.toArray(),0,0,1.62);
        crowd.advance(time);
        let best=Infinity;
        for(const {actor} of crowd.cycles){
          if(!actor.present||actor.cycle.trike!==(follow==='trike'))continue;
          const d=(actor.s-origin.x)**2+(actor.z-origin.z)**2;
          if(d<best){
            best=d;
            const {s,h,z,yaw,id,cycle}=actor;
            following={id,s,h,z,yaw,speed:cycle.speed};
          }
        }
        if(!following)throw Error('No '+follow+' on duty near anchor');
        const {s,h,z,yaw}=following;
        frame=new (ward.cafe.frame.constructor)(s,h,z,yaw);
      }
      const [x,y,z]=eye;
      user.pose(frame.intrinsic(x,0,z).toArray(),0,0,y);
      if(atGate)window.app.orchard.mei.place(0,true);
      camera.position.copy(frame.point(...eye));
      camera.up.set(0,1,0).applyQuaternion(frame.q);
      camera.lookAt(frame.point(...target));
      camera.fov=fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      view.u.uGain.value=gain;
      // Optional test placements are present only for this draw. They do
      // not change the world’s routes or the stored population.
      crowd.table.push(...actors);
      try{
        draw(0);
        if(meter)draw(0);
      }finally{crowd.table.splice(crowd.table.length-actors.length,actors.length)}
      const list=crowd.group.children.filter(m=>m.visible&&m.layers.isEnabled(0)&&m.geometry?.attributes.finish);
      return {img:renderer.domElement.toDataURL('image/png'),summary:{following,calls:list.length,
        people:list.reduce((n,m)=>n+m.count,0),camera:camera.position.toArray(),gain:view.u.uAuto.value?'metered':view.u.uGain.value}};
    },{meter,...config});
    console.log(name,summary);
    await writeFile(join(directory,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
  }
}finally{await browser.close()}
if(errors.length)throw Error(errors.join(', '));

import {launch,capture} from './browser.mjs';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {boards,pin} from '../src/quarter/register.js';
const dir=process.argv[2]||'../private/atlas/inspect';
await mkdir(dir,{recursive:true});
const touch=process.argv.includes('--touch');
const {browser,page,errors}=await launch({
  touch,width:touch?390:1600,height:touch?844:900,dpr:touch?2:1,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?'0':'2')
});
try{
  for(const place of boards){
    const [id,x,z]=place;
    const q=await page.evaluate(([id,x,z])=>{
      const {time,user,camera,actions,ward}=app;
      time.snap=time.meter=true;
      const h=ward.access.floor(x,z,.34,true).h;
      const key='atlas-'+id,a=actions.all.get(key);
      user.pose([x,h,z+1.45],0,-.13);user.align(0,true);
      const seen=actions.gaze()?.id,tapped=actions.projected(innerWidth*.5,innerHeight*.5)?.id;
      const origin=camera.position.clone();
      const active=actions.use(a);
      actions.frame(.7,camera.fov);
      const ray=camera.position.clone().sub(a.point).normalize();
      const facing=-camera.getWorldDirection(origin).dot(ray);
      const gap=a.point.distanceTo(camera.position),sy=2*gap*Math.tan(camera.fov*Math.PI/360),sx=sy*camera.aspect;
      return {active,h,facing,sx,sy,seen,tapped,focus:!!actions.focus};
    },place);
    assert.equal(q.seen,'atlas-'+id);assert.equal(q.tapped,q.seen);
    assert.ok(q.focus&&q.active&&q.facing>.99999&&q.sx>1.63&&q.sy>1.024,id+' '+JSON.stringify(q));
    const [px,y]=pin(x,z);
    assert.ok(Math.abs(px)<.81&&y>.95&&y<1.94);
    for(const hour of [7.75,21]){
      await capture(page,dir+'/'+id+'-'+hour+'.png',{time:{hour,elapsed:37.72}});
    }
    const r=await page.evaluate(([id,x,z,h])=>{
      const {user,camera,actions}=app;
      const key='atlas-'+id;
      actions.zoom(Math.log(2.25));actions.look(.157,.004);
      actions.frame(.105,camera.fov);
      const zoom=actions.focus.zoom;
      actions.back(true);
      user.pose([x,h,z-1],Math.PI,-.15);user.align(0,true);
      return {zoom,back:actions.gaze()?.id!==key&&!actions.use(key)};
    },[id,x,z,q.h]);
    console.log(id,q.facing,q.sx,q.sy,r.zoom,r.back);
    assert.ok(r.back&&r.zoom>2);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}

import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q=2';
const {page,browser,errors}=await launch({url,width:1220,height:704});
try{
  const cases=[
    ['inside',[-.328,54.055,1.186],54],
    ['balcony',[.211,54.122,-5.681],53.9905],
    ['roof',[1.02,83,-2.6],64.08],
    ['under guideway',[.394,2.49,-42.208],.119],
    ['open channel',[83.8,7.15,-227.2],null],
    ['walkway over channel',[300.5,8.78,23.6],5.4]
  ];
  if(await page.evaluate(()=>!!app.stations)){
    cases.push(['over guideway',[3.138,11.26,-42.025],10.1]);
  }
  if(await page.evaluate(()=>!!app.harbour)){
    cases[4][1][0]=36.837;
    cases.push(['ferry pier',[13,27,-139.18],-1.5]);
  }
  for(const [id,pose,h] of cases){
    await page.evaluate(p=>{app.user.pose(p,0,-.03)},pose);
    await page.keyboard.press('f');
    assert.equal(await page.evaluate(()=>app.user.flight),true,id);
    await page.keyboard.press('f');
    const report=await page.evaluate(()=>{
      const {user,world}=app;
      const {title}=world.describe(user);
      const {x,y,z}=user.p;
      app.step(1/60);
      return {x,y,z,title,flight:user.flight,after:user.p.y};
    });
    console.log(id,JSON.stringify(report));
    if(h===null){assert.equal(report.flight,true,id); continue}
    assert.equal(report.flight,false,id);
    assert.ok(Math.abs(report.y-h)<.032,id+' '+report.y);
    assert.ok(Math.abs(report.after-report.y)<.016,id+' settlement');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}


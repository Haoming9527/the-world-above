// Pull the physical bell twice. Look at the gardener from the bench,
// from across the path, and only after a late turn toward the whistle.
import {launch,capture} from './browser.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const touch=process.argv.includes('--touch');
const size=touch?{width:390,height:844,dpr:2}:{width:1408,height:792};
const out=(process.env.OUT||'../scratch/reply')+(touch?'/touch':'/desktop');
await mkdir(out,{recursive:true});
const {page,browser,errors}=await launch({...size,touch,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?0:2)});
try{
  const report=[];
  await page.evaluate(()=>{
    const {time:t,user:u,orchard:o,actions,camera:c,sound:s}=app;
    t.rate=0;t.meter=true;app.settings.reduce=false;
    const raw=s.play;
    const calls=[],stage=window.signalStudy={};
    s.play=function(name,power,gain){
      if(name==='mei-reply')calls.push([t.elapsed,power.toArray(),gain]);
      return raw.apply(this,arguments);
    };
    function look(v){
      const eye=c.position,dh=v.y-eye.y;
      const a=u.p.x/2560,ca=Math.cos(a),sa=Math.sin(a);
      const x=ca*(v.x-eye.x)+sa*dh,y=ca*dh-sa*(v.x-eye.x),z=v.z-eye.z;
      u.yaw=Math.atan2(-x,-z);u.pitch=Math.atan2(y,Math.hypot(x,z));u.align(0,true);
    }
    function person(){
      const {s,h,z}=o.mei.visitor,r=2560-h-1.517;
      look({x:r*Math.sin(s/2560),y:2560-r*Math.cos(s/2560),z});
    }
    function run(n){for(let i=0;i<n;i++)app.step(1/30)}
    function position(hour){
      t.choose(hour,0);calls.length=0;
      u.pose([53.392,.11392,-108.969],0,-.012);
      o.mei.place(0,true);
      const bar=app.barriers;
      bar.resolve(u.p,app.world.obstacles(u.p));u.align(0,true);
      look(actions.all.get('landing-bell').p());
      t.snap=true;app.draw(0);t.snap=false;
      run(4);
      return {action:actions.current?.id,count:o.shed.bell.count,p:u.p.toArray()};
    }
    function sample(frames,turn){
      run(frames);
      if(turn){person();run(1)}
      const a=o.mei.visitor,mask=[];
      for(const mesh of app.crowd.group.children){
        if(!mesh.visible||!mesh.isInstancedMesh||!mesh.layers.test(c.layers))continue;
        const attr=mesh.geometry.getAttribute('saloon');
        if(!attr)continue;
        for(let i=0;i<mesh.count;i++)if(attr.getW(i)<=-5.999){
          mask.push({mesh:mesh.name,hand:-6-attr.getW(i)});
        }
      }
      return {age:a.replyAge,greet:a.greet,mask,p:u.p.toArray(),yaw:a.yaw,clock:t.elapsed,voices:calls.length};
    }
    Object.assign(stage,{position,sample,run,calls});
  });
  for(const [key,hour,delay] of [['bench',6.3,0],['gate',8,0],['late',7.95,44]]){
    const setup=await page.evaluate(h=>signalStudy.position(h),hour);
    assert.equal(setup.action,'landing-bell');
    for(let i=0;i<2;i++){
      if(touch)await page.touchscreen.tap(size.width/2,size.height/2);
      else await page.keyboard.press('e');
      const count=await page.evaluate(()=>{
        signalStudy.run(26);
        return app.orchard.shed.bell.count;
      });
      assert.equal(count,setup.count+i+1);
    }
    const samples=[];
    for(const [id,n,turn] of [['turn',delay,true],['first',16,false],['second',24,false],['after',92,false]]){
      const result=await page.evaluate(([n,turn])=>signalStudy.sample(n,turn),[n,turn]);
      samples.push({id,...result});
      await capture(page,out+'/'+key+'-'+id+'.png');
    }
    const voices=await page.evaluate(()=>signalStudy.calls);
    report.push({key,setup,samples,voices});console.log(key,JSON.stringify(samples.map(s=>[s.id,s.age,s.greet,s.mask])));
    await writeFile(out+'/samples.json',JSON.stringify(report,null,2));
  }
  for(const {key,samples,voices} of report){
    const [turn,first,second,after]=samples;
    assert.equal(voices.length,1);
    assert.equal(after.greet,0);
    assert.ok([first,second].every(s=>s.mask.length===1));
    if(key==='bench'){
      assert.equal(first.mask[0].mesh,'Mei • whistle');
      assert.equal(second.mask[0].mesh,'Mei • whistle');
      assert.ok(samples.every(s=>s.mask[0].hand===0));
    }else if(key==='gate'){
      assert.ok(second.mask[0].hand>.61);
    }else if(key==='late'){
      assert.ok(turn.age>0);
      assert.ok(first.mask[0].hand<.12&&second.mask[0].hand===0,'Late turn must not start a new wave');
    }
  }
  assert.equal(await page.evaluate(()=>app.renderer.getContext().getError()),0);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}


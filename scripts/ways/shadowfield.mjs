import {launch} from '../../tests/browser.mjs';
import assert from 'node:assert/strict';
const base=process.argv[2]??'http://127.0.0.1:5527/';
const compact=process.argv.includes('--compact');
const path=process.argv.includes('--main')?'?freeze&':'scripts/ways/fixture.html?cuts&cold&';
const {browser,page,errors}=await launch({url:null,width:compact?390:1024,height:compact?844:640,touch:compact,wait:false});
try{
  await page.goto(base+path+'q='+(compact?0:2),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,{},{timeout:85000});
  const result=await page.evaluate(async()=>{
    const {renderer,land,rig}=window.app;
    const {toXYZ,rng}=await import('/src/base/space.js');
    const {streetShadow}=await import('/src/light/blocks.js');
    const atlas=streetShadow(renderer,rig,window.app.settings.tier);
    // This isolated map records the camera matrices only. Keep the
    // empty framebuffer minimal while leaving camera dimensions intact.
    atlas.target.setSize(2,1);
    atlas.setTerrain(land.height);
    const {sTight,sWide}=atlas.uniforms;
    const view={position:toXYZ(0,0,0)};
    const p=toXYZ(0,0,0);
    const project=(s,h,z,m=sTight)=>{
      toXYZ(s,h,z,p).applyMatrix4(m.value);
      if(![p.x,p.y,p.z].every(Number.isFinite))throw Error('Invalid solar transform');
      return Math.max(Math.abs(p.x),Math.abs(p.y));
    };
    const data={};
    function record(key,d,id=''){
      const row=data[key]??={count:0,edge:0,outside:0,max:0,sum:0};
      row.count++,row.sum+=d;
      if(d>.884)row.edge++;
      if(d>.9998)row.outside++;
      if(d>row.max){row.max=d;row.worst=id}
    }
    const tops=[...land.city.high].sort((a,b)=>b.h-a.h);
    for(const hour of [6.3,8.7,12,15.5,17.67]){
      rig.set(hour,0);
      for(const a of tops){
        const arm=Math.max(a.sw,a.sd)*.54+9;
        const steps=Math.max(6,Math.ceil(a.h/10));
        for(let m=0;m<=steps*2;m++){
          const j=m<=steps?m:steps*2-m;
          const theta=3.84+j/steps*1.61;
          const s=a.x+arm*Math.cos(theta),z=a.z+arm*Math.sin(theta);
          const floor=land.height(s,z),h=Math.max(floor,a.level)+1.62+a.h*j/steps;
          const id=[a.id,s,h,z,a.h,hour];
          toXYZ(s,h,z,view.position);
          atlas.update(view,m===0);
          record('towerVisitor',project(s,h,z),id);
          record('towerNear',project(s-9*Math.cos(theta),h,z-9*Math.sin(theta)),id);
          record('towerStreet',project(s,floor,z),id);
          record('towerWide',project(s-9*Math.cos(theta),h,z-9*Math.sin(theta),sWide),id);
        }
      }
      const random=rng(16495);
      for(let i=0;i<270;i++){
        const s=random(-7950,-4420),z=random(-9960,9960),f=land.height(s,z);
        if(f<176)continue;
        for(const add of [1.62,25,74,132,90,42,3.4]){
          const h=f+add;
          const id=[s,h,z,f,add,hour];
          toXYZ(s,h,z,view.position);
          atlas.update(view,add===1.62);
          record('alpineVisitor',project(s,h,z),id);
          record('alpineNear',project(s+12,h,z-12),id);
          record('alpineFoot',project(s,f,z),id);
          record('alpineWide',project(s,f,z,sWide),id);
        }
      }
      // Shore approaches and a low flight past the service quarter.
      // Cross the width transition in both directions without forcing
      // the centre to refresh at every step.
      for(let i=0;i<=512;i++){
        const s=-370+i*1.04,z=63-74*Math.sin(i*.007);
        const f=land.height(s,z);
        const h=f+1.62+31*(1-Math.cos(i*Math.PI/128));
        toXYZ(s,h,z,view.position);
        atlas.update(view,i===0);
        const id=[s,h,z,f,hour];
        record('lowVisitor',project(s,h,z),id);
        record('lowNear',project(s+12,h,z+9),id);
        record('lowStreet',project(s,f,z),id);
      }
      for(const h of [0,9,21,54,59,80,124]){
        toXYZ(0,h,-7.62,view.position);
        atlas.update(view,true);
        record('home',project(0,h,-6.7));
      }
    }
    atlas.target.dispose();
    for(const row of Object.values(data)){
      row.mean=row.sum/row.count;
      delete row.sum;
    }
    return {data,towers:tops.length,error:renderer.getContext().getError()};
  });
  for(const [key,r] of Object.entries(result.data)){
    console.log(key,r.count,r.edge,r.outside,r.max.toFixed(3),r.mean.toFixed(3));
    assert.ok(r.count>0);
    assert.equal(r.edge,0,key+' nearest blend edge at '+JSON.stringify(r.worst));
    assert.equal(r.outside,0);
  }
  assert.ok(result.towers>20);
  assert.equal(result.error,0);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}


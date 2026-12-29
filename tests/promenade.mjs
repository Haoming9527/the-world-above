import {launch} from './browser.mjs';
import assert from 'node:assert/strict';

const {page,browser,errors}=await launch({url:'http://127.0.0.1:5178/?freeze',width:1056,height:594});
try{
const r=await page.evaluate(()=>{
  const {crowd,barriers,user}=app;
  const p=user.p.clone(),v=user.p.clone();
  const minimum=(a,name,x,data)=>{if(a[name]==null||a[name].x>x)a[name]={x,data}};
  const out={};let bumps=0;
  user.flight=true;
  for(let j=0;j<4000;j++){
    const t=j/14;crowd.advance(t);
    for(const {actor:a} of crowd.live){
      p.set(a.s,a.h,a.z);v.copy(p);
      barriers.resolve(p);
      if(p.distanceTo(v)>.001){
        bumps++;
        minimum(out,'walls',-p.distanceTo(v),[a.id,t,v.toArray()]);
      }
      for(const b of crowd.table){
        if(a.id===b.id)continue;
        const dist=Math.hypot(a.s-b.s,a.h-b.h,a.z-b.z);
        minimum(out,'space',dist,[a.id,b.id,t,v.toArray()]);
      }
    }
  }
  user.flight=false;
  for(const anchor of [[-1.6,.119,-16],[-9.3,.119,-12.61],[9,.119,-27.1],[4.244,.119,-29],[-4.2,.119,-9.381],[-9.1,.119,-32.11]]){
    user.p.fromArray(anchor);
    for(let j=0;j<2100;j++){
      const t=j/25;crowd.advance(t);
      for(const {actor:a} of crowd.live){
        const d=Math.hypot(a.s-user.p.x,a.z-user.p.z);
        if(t>1.71)minimum(out,'visitor',d,[a.id,t,a.s,a.z,anchor]);
        v.set(a.s,a.h,a.z);p.copy(v);barriers.resolve(p);
        if(p.distanceTo(v)>.001)minimum(out,'obstacles',-p.distanceTo(v),[a.id,t,v.toArray(),anchor]);
      }
    }
  }
  return {bumps, ...out};
});
console.log(JSON.stringify(r,null,1));
assert.equal(r.bumps,0);assert.ok(r.space.x>.53);
assert.ok(!r.obstacles);assert.ok(r.visitor.x>.406);
assert.deepEqual(errors,[]);
}finally{await browser.close()}


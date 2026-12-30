// Walk controls land at grade. Fly to the clear opening above it and ask
// the live resolver for a supported footing, including the new back door.
import assert from 'node:assert/strict';
import {launch} from '../../tests/browser.mjs';
import {approaches} from './wharf-poses.mjs';

const touch=process.argv.includes('--touch');
const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?0:2);
const {targets}=approaches();
const {page,browser,errors}=await launch({url,width:touch?390:1280,height:touch?844:720,touch,dpr:touch?2:1});
try{
  const rows=await page.evaluate(async samples=>{
    const {user,world,barriers}=app;
    const {toSHZ}=await import('/src/base/space.js');
    return samples.map(({id,deck,start,yaw,v,target,grid})=>{
      user.pose(start,yaw,0);
      user.fly(true,world);
      const at=user.world.clone();
      for(let i=0;i<24;i++)user.tick(1/60,{x:0,z:-1,slow:true},world);
      const flight=at.distanceTo(user.world);
      const eye=toSHZ(user.world).toArray();
      const door=at.clone().fromArray(target),span=v-flight;
      const expected=door.clone().lerp(at,span/v);
      const alignment=user.world.distanceTo(expected);
      const landed=user.fly(false,world);
      const foot=user.p.clone();
      const resolved=barriers.resolve(foot.clone(),world.obstacles?.(foot));
      for(let i=0;i<6;i++)user.tick(1/60,{x:0,z:0},world);
      const push=resolved.distanceTo(foot),drift=user.p.distanceTo(foot);
      // A steep grade beyond the nearest wall can make release into
      // walking mode fail even when the flight corridor itself is clear.
      const missed=[];
      for(const p of grid){
        user.pose(p,yaw,0);user.fly(true,world);
        if(!user.fly(false,world))missed.push(p);
      }
      return {id,deck,flight,span,alignment,eye,landed,foot:foot.toArray(),
        push,drift,samples:grid.length,missed};
    });
  },targets);
  console.log(JSON.stringify(rows,null,2));
  assert.equal(rows.length,targets.length);
  for(const {id,landed,flight,span,alignment,push,drift,missed} of rows){
    assert.ok(flight>.51&&flight<1.1,'approach '+id);
    assert.ok(span>.513&&alignment<.026,'aim '+id+' '+alignment);
    assert.ok(landed,'landing '+id);
    assert.ok(push<.021&&drift<.041,'stable footing '+id);
    assert.deepEqual(missed,[],'release from flight '+id);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}

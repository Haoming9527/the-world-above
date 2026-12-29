/** Static and moving street loads with interleaved bare-paving controls. */
import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const compact=process.argv.includes('--mobile');
const out=process.env.CIVIC_DIR||'../private/civic/profile';
const root=process.env.CIVIC_URL||'http://127.0.0.1:5178';
const kinds='bicycle,rack,bench,bollard,cart,fountain,recycle,parcel,cafe';
const url=root+'/scripts/civic/study.html?kinds='+kinds+(compact?'&mobile':'');
const {browser,page,errors}=await launch({url,wait:false,touch:compact,width:compact?844:1456,height:compact?528:910});
try{
  await mkdir(out,{recursive:true});
  const info=await page.evaluate(()=>window.ready);
  console.log(info);
  await page.evaluate(async()=>{
    const {createCycles}=await import('/src/cycles/index.js');
    const {createRide}=await import('/src/civic/ride.js');
    const {civicFrame}=await import('/src/civic/sites.js');
    const {T,depot,scene,sites,light}=stage;
    depot.manager.itemStart('traffic');
    const loaded=new Promise((resolve,reject)=>{depot.manager.onLoad=resolve;depot.manager.onError=reject;});
    const fleet=new T.Group(),actors=[],cycles=await createCycles(depot);
    scene.add(fleet);
    for(let i=0;i<16;i++){
      const ride=await createRide(cycles,{depot,index:i%6,trike:i%4===0,compact:depot.compact});
      ride.setQuality(depot.compact?1:3);
      const f=civicFrame(sites[0]).offset((i%2-.5)*2.5-.51,0,-Math.floor(i/2)*8,Math.PI*.5);
      f.align(ride.body);fleet.add(ride.body);actors.push(ride);
    }
    fleet.visible=false;
    light.decorate(fleet);
    depot.manager.itemEnd('traffic');await loaded;
    Object.assign(stage,{fleet,actors});
  });
  const rows={};
  for(const [name,location] of Object.entries({
    parking:['rack',[0,1.61,2.57],[0,.6,0],65],
    backToParking:['rack',[0,1.61,2.57],[0,.6,6.42],65],
    street:['rack',[0,1.61,8.33],[0,.59,0],65],
    distance:['fountain',[0,1.61,27.15],[0,.59,0],65],
    traffic:['bicycle',[0,1.56,2.28],[0,1,-2.87],69]
  })){
    const result=await page.evaluate(([name,location])=>{
      const {gl,civic,view,fleet,actors,pose,renderer}=stage;
      const moving=name==='traffic';
      civic.group.visible=!moving;
      fleet.visible=moving;pose(location);
      const pixel=new Uint8Array(4),timer=performance;
      const frame=(warm,n,on)=>{
        const t=timer.now();
        civic.group.visible=on&&!moving;fleet.visible=on&&moving;
        if(on&&moving)for(const [i,ride] of actors.entries()){
          const a=n*.12+i*.73;
          ride.drive({spin:-a*50/22,crank:-a,steer:.1*Math.sin(a*.52),
            rightPitch:.082*Math.cos(a),leftPitch:-.074*Math.cos(a),coverage:.98});
        }
        view.render(1/60,true,false);
        // Force completion and apply the identical read barrier to both runs.
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        const elapsed=timer.now()-t;
        if(!warm){
          const values=on?full:bare;
          values.samples.push(elapsed);
          values.calls=renderer.info.render.calls;values.triangles=renderer.info.render.triangles;
        }
      };
      const full={samples:[]},bare={samples:[]},deltas=[];
      for(let i=-10;i<56;i++){
        frame(i<0,i,i%2===0);frame(i<0,i,i%2!==0);
        if(i>=0)deltas.push(full.samples[i]-bare.samples[i]);
      }
      const summary=values=>{
        values.sort((a,b)=>a-b);
        return {p50:values[Math.floor(values.length*.5)],p90:values[Math.floor(values.length*.9)]};
      };
      for(const row of [bare,full]){row.ms=summary(row.samples);delete row.samples;}
      return {error:gl.getError(),pairs:deltas.length,bare,full,addedMs:summary(deltas),static:moving?null:civic.stats};
    },[name,location]);
    assert.equal(result.error,0);
    rows[name]=result;
    console.log(name,result.full.calls,'calls',result.full.triangles,'tris',result.full.ms,result.addedMs);
  }
  await writeFile(join(out,'timings.json'),JSON.stringify({info,rows},null,2));
  assert.deepEqual(errors,[]);
}finally{await browser.close();}

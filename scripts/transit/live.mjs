import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';

const dir=process.argv[2]||'../private/transit/live';
const phone=process.env.PHONE==='1';
const width=Number(process.env.WIDTH)||(phone?852:1440),height=Number(process.env.HEIGHT)||(phone?405:844);
const quality=Number(process.env.TIER??(phone?0:2));
const url=(process.env.BASE_URL||'http://127.0.0.1:5178')+'/?freeze&adaptive=0&q='+quality;
await mkdir(dir,{recursive:true});
const {browser,page,errors}=await launch({width,height,touch:phone,url});
try{
  const shots=await page.evaluate(async()=>{
    const {toSHZ}=await import('/src/base/space.js');
    const {camera,user,time,traffic,railtime,stations,renderer,transit}=app;
    const st=stations.get('rim-tamarind');
    const poses={
      bore:{},console:{target:[0,1.563,8.58]},
      boreNight:{hour:22.1},consoleNight:{target:[0,1.563,8.58],hour:22.1},phase:{t:136.35},
      near:{eye:[0,2.72,7.32],target:[0,2.47,17]},
      left:{eye:[0,2.72,6.25],target:[-1.32,2.484,7.84]},
      roof:{eye:[0,2.72,6.25],target:[-.14,3.26,7.53]},
      back:{eye:[0,2.72,6.87],target:[0,1.96,-1.63]},
      seats:{eye:[0,2.72,3.45],target:[.39,1.957,-.03]},
      passage:{eye:[0,2.72,-6.27],target:[0,2.42,-11.2]},
      middle:{idx:1,eye:[0,2.72,3.23],target:[.3,1.826,1.35]},
      river:{t:52},sky:{t:52,eye:[0,2.72,6.87],target:[0,1.96,-1.63]},
      dusk:{t:52,hour:17.7},night:{t:52,hour:22.1},
      start:{t:117},entry:{t:122},lounge:{t:13,eye:[0,2.72,6.87],target:[0,1.96,-1.63]},
      arrival:{t:124,platform:0},approach:{t:120.27,platform:0},opening:{t:128.1,platform:0},doors:{t:129.85,platform:1},
      closed:{t:126.64,platform:1},depart:{t:151.12,platform:0},
      shoe:{t:126.64,platform:2},reveal:{t:129.85,platform:2},flank:{t:121.25,platform:3},
      flankNight:{t:121.25,platform:3,hour:22.1},sole:{t:129.85,platform:4}
    };
    const place=({t=136,hour=9.3,eye=[0,2.72,6.25],target=[0,2.41,17],idx,platform,id='R01'})=>{
      Object.assign(time,{elapsed:t,hour,freeze:true,meter:true,snap:true});
      let a;
      if(platform!==undefined){
        traffic.pinned=null;
        const [origin,forward]=[
          [[-5.046,9.76,1.62],[-2.15,-4,1.422]],
          [[-5.128,4.266,1.62],[-2.15,4.25,1.352]],
          [[-3.987,4.266,1.62],[-3.555,4.266,.015]],
          [[-6.84,18.50,1.62],[-2.15,12.57,.364]],
          [[-5.54,24.36,.91],[-3.31,24.28,.001]]
        ][platform];
        const pos=st.point(...origin),focus=st.point(...forward);
        camera.position.copy(pos);
        camera.up.copy(st.point(-5.046,9.76,1.62)).sub(st.point(-5.046,9.76,.62)).normalize();
        camera.lookAt(focus);
      }else{
        traffic.pinned=id;
        a=railtime.train(id,t);
        const M=a.cars[idx??a.leadIndex].matrix;
        camera.position.set(...eye).applyMatrix4(M);
        camera.up.setFromMatrixColumn(M,1);
        camera.lookAt(camera.position.clone().set(...target).applyMatrix4(M));
      }
      user.world.copy(camera.position);
      toSHZ(user.world,user.p);user.p.y-=1.62;
      camera.getWorldDirection(user.forward);
      user.up.set(0,1,0).applyQuaternion(camera.quaternion);
      camera.updateMatrixWorld(true);
      return a;
    };
    const capture=name=>{
      const p=poses[name];
      place(p);
      app.draw(1/60);app.draw(1/60);
      const gl=renderer.getContext();
      if(!transit.stats.cars||!transit.stats.triangles)throw Error('Missing train in '+name);
      return {png:renderer.domElement.toDataURL('image/png'),pose:p,transit:{...transit.stats},
        residents:transit.passengers.length,error:gl.getError(),
        calls:renderer.info.render.calls,tris:renderer.info.render.triangles};
    };
    window.railProof={poses,place,capture};
    return Object.keys(poses);
  });
  const views=process.env.TIMING_ONLY==='1'?[]:process.env.SHOTS?.split(',')||shots;
  const records={};
  for(const name of views){
    if(!shots.includes(name))continue;
    const {png,...meta}=await page.evaluate(k=>window.railProof.capture(k),name);
    await writeFile(dir+'/'+name+'.png',Buffer.from(png.split(',')[1],'base64'));
    records[name]=meta;
    if(meta.error)throw Error('WebGL error '+meta.error+' in '+name);
    console.log(name,meta.transit.draws,meta.transit.triangles,meta.error);
  }
  const rounds=Number(process.env.BENCHMARK_RUNS||1);
  if(!Number.isSafeInteger(rounds)||rounds<1)throw Error('Invalid timing run count');
  for(let run=0;run<rounds;run++){
    let stats=null;
    if(Number(process.env.FRAMES))stats=await page.evaluate(async n=>{
      const {profile}=await import('/scripts/transit/arrival.js');
      return profile(app,window.railProof,n);
    },Number(process.env.FRAMES));
    if(stats){
      console.log('Timing',JSON.stringify(stats.summary));
      if(stats.summary.scene.error||stats.summary.vehicle.error)throw Error('GPU error in timing run');
    }
    const file=run===0?'report.json':'timing-'+(run+1)+'.json';
    await writeFile(dir+'/'+file,JSON.stringify({quality,width,height,phone,records,stats,errors},null,2));
  }
}finally{await browser.close()}
if(errors.length)throw Error(errors.join('\n'));

// Repeat the balcony composition, approach across the canal and low
// pass over the two frontages in the actual running application.
import {parseArgs} from 'node:util';
import {mkdir,writeFile} from 'node:fs/promises';
import {capture,launch} from '../../tests/browser.mjs';
import {estateRoutes} from './routes.mjs';

const views={
  open:{"pose":[[0.245,54,-4.866],-0.031,0.145],"time":{"hour":6.3,"elapsed":17}},
  rail:{"pose":[[0.16,54,-6.11],0,0.248],"time":{"hour":6.3,"elapsed":4}},
  balc:{"pose":[[0.0136,54,-6.136],-0.023,0.1796],"time":{"hour":6.3,"elapsed":20}},
  noon:{"pose":[[-0.012,54,-6.115],-0.185,0.08],"time":{"hour":12.866,"elapsed":60}},
  night:{"pose":[[0.012,54,-6.076],0.001,0.121],"time":{"hour":20.101,"elapsed":63}},
  shore:{"pose":[[30,49,-34],-0.438,-0.127],"time":{"hour":6.3,"elapsed":17}},
  slopes:{"pose":[[30,49,-34],-0.438,-0.127],"time":{"hour":8.35,"elapsed":31}},
  anchor:{"pose":[[-31,50,-123],0.596,-0.19],"time":{"hour":6.8,"elapsed":35}},
  across:{"pose":[[74,27,-189],-0.658,-0.19],"time":{"hour":7.29,"elapsed":45}},
  near:{"pose":[[127,17,-271],-0.868,-0.14],"time":{"hour":7.9,"elapsed":51}},
  front:{"pose":[[218,8,-308],-0.36,-0.04],"time":{"hour":7.81,"elapsed":54}},
  foot:{"pose":[[217,.013,-320.1],.98,.005],"time":{"hour":8.29,"elapsed":57.73}},
  guide:{"pose":[[79.83,.012,-355.70],2.90,.002],"time":{"hour":7.87,"elapsed":57}},
  bower:{"pose":[[115.3,.013,-341.84],-1.29,-.035],"time":{"hour":7.48,"elapsed":57.73}},
  cafe:{"pose":[[161.2,.013,-337.2],-1.396,-.103],"time":{"hour":8.21,"elapsed":57.73}},
  dock:{"pose":[[-193,16,-276],0.544,-0.047],"time":{"hour":8.48,"elapsed":69}},
  uphill:{"pose":[[33,8,-521],-0.768,0.121],"time":{"hour":6.64,"elapsed":75}},
  street:{"pose":[[41.079,0.122,-399.001],-0.999,0],"time":{"hour":7.82,"elapsed":83}},
  far:{"pose":[[-137,127,450],-0.123,-0.046],"time":{"hour":8.61,"elapsed":64}},
  deep:{"pose":[[-201,143,814],-0.169,-0.129],"time":{"hour":6.53,"elapsed":78}},
};
const {values:q}=parseArgs({options:{
  base:{type:'string',default:'http://127.0.0.1:5178/'},
  output:{type:'string',default:'../private/estate/shore'},q:{type:'string',default:'2'},
  width:{type:'string',default:'1920'},height:{type:'string',default:'1080'},
  touch:{type:'boolean'},views:{type:'string'},diagnostics:{type:'boolean'},
  override:{type:'string'},companion:{type:'string'},plan:{type:'string'},barriers:{type:'boolean'},paths:{type:'boolean'}
}});
const {browser,page,errors,requests,log}=await launch({url:null,touch:q.touch,width:+q.width,height:+q.height});
try{
  const url=new URL(q.base);
  url.search='?freeze&q='+q.q;
  await estateRoutes(page,q);
  if(q.companion)await (await import(q.companion)).intercept(page,q);
  await mkdir(q.output,{recursive:true});
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.app,null,{timeout:145000});
  const display=await page.evaluate(()=>{
    const {time,settings,land,camera,renderer}=app;
    time.meter=time.snap=true;
    const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
    return {quality:settings.tier,compact:settings.compact,stats:land.city.stats,fov:camera.fov,
      gpu:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)};
  });
  const report={display,views:{}};
  const shots=q.views?.startsWith('{')?JSON.parse(q.views):q.views?Object.fromEntries(q.views.split(',').map(k=>[k,views[k]])):views;
  for(const [name,shot] of Object.entries(shots)){
    if(!shot)throw Error('Unknown camera '+name);
    const row=await capture(page,q.output+'/'+name+'.png',shot);
    Object.assign(row,await page.evaluate(()=>{
      const {land,renderer,camera,view}=app;
      const b=new Uint8Array(4);
      renderer.readRenderTargetPixels(view.transport.meter,0,0,1,1,b);
      return {ev:(b[0]+b[1]/255)*8/255-3,eye:camera.position.toArray(),axis:camera.quaternion.toArray(),
        gl:renderer.getContext().getError(),city:land.city.stats,submit:land.city.pool.stats};
    }));
    if(row.gl)errors.push('GL '+row.gl+' at '+name);
    row.pose=[...shot.pose,shot.time.hour];
    report.views[name]=row;
    console.log(name,row.ev.toFixed(2),row.calls,row.tris,row.city.landscape?.excess,row.city.fittings?.excess);
  }
  if(q.diagnostics){
    await capture(page,q.output+'/frame.png',views.open);
    const probes=await page.evaluate(async()=>{
      const {toXYZ}=await import('/src/base/space.js');
      const {land,camera,draw}=app;
      const {design}=await import('/src/land/estate/near.js');
      const records=[];
      land.city.parcel.visit(0,-585,710,id=>{
        const {a}=design(land.survey,id);
        if(a.z>=-300||a.z< -1110)return;
        const p=toXYZ(a.x,a.level+a.h*.5,a.z),d=p.distanceTo(camera.position);
        p.project(camera);
        if(Math.abs(p.x)>1.12||Math.abs(p.y)>1)return;
        records.push({id,px:Math.round((p.x+1)*960),py:Math.round((1-p.y)*540),d:Math.round(d),x:a.x,z:a.z,w:a.w,depth:a.d,
           wall:a.use,tile:a.tile,style:a.style,door:a.door,floors:a.floors,seed:a.seed,dim:a.mass.getHexString()});
      });
      return records;
    });
    await writeFile(q.output+'/sites.json',JSON.stringify(probes));
  }
  if(q.barriers){
    const data=await page.evaluate(()=>{
      const {land,barriers}=app;
      const entries=barriers.items.filter(o=>{
         const r=o.r??Math.hypot(o.a,o.b);
         if(o.x+r< -315||o.x-r>430||o.z+r< -492||o.z-r> -162)return false;
         const h=land.height(o.x,o.z);
         return o.high>h+.129&&o.low<h+2.487;
      }).map(({x,z,r,a,b,c,s,high,low})=>({x,z,r,a,b,c,s,high,low}));
      const street=[];
      const {map}=app.ways.roads;
      for(let i=0;i<map.count;i++){
        const [x,z,u,v]=map.xy.subarray(i*4,i*4+4);
        if(x< -315||x>430||z< -492||z> -162)continue;
        street.push([x,z,x+u,z+v]);
      }
      return {entries,street};
    });
    await writeFile(q.output+'/barriers.json',JSON.stringify(data));
  }
  if(q.companion)await (await import(q.companion)).inspect?.(page,q);
  if(q.paths){
    const audit=await page.evaluate(async()=>{
      const {promenade}=await import('/src/land/estate/routes/promenade.js');
      const {createWaysGraph}=await import('/src/land/estate/routes/index.js');
      const graph=await createWaysGraph(app);
      const {walks,edges,seats,shelters,sites,courts}=promenade(app,graph);
      const p=app.user.p.clone();
      let samples=0,worst=0,step=0,dist=0;
      const obstruction=[];
      for(const [name,lane] of Object.entries(walks)){
        for(let i=1;i<lane.length;i++){
          const a=lane[i-1],b=lane[i];
          const x=b.s-a.s,z=b.z-a.z,length=Math.hypot(x,z);
          const n=Math.ceil(length/.194),half=Math.max(.08,a.width*.5-.363);
          dist+=length;
          let prev=a.h;
          for(let j=0;j<=n;j++)for(const lane of [0,-half,half]){
            const t=j/n,s=a.s+x*t-z/length*lane,q=a.z+z*t+x/length*lane;
            const h=app.land.height(s,q);
            if(!lane){
              step=Math.max(step,Math.abs(h-prev));prev=h;
            }
            p.set(s,h,q);
            app.barriers.resolve(p,app.woods.collide(p));
            const ds=Math.hypot(p.x-s,p.z-q);
            if(ds>worst){
              worst=ds;
              obstruction.push({name,i,s,h,z:q,lane,worst});
            }
            samples++;
          }
        }
      }
      return {walks:Object.keys(walks).length,edges:edges.length,sites:sites.length,shelters:shelters.length,
        courts:courts.length,seats:seats.length,dist,samples,worst,step,obstruction:obstruction.slice(-4)};
    });
    report.walks=audit;
    if(audit.worst>.0001||audit.samples<20000||audit.edges!==177||audit.seats!==46)
      errors.push('North walk '+JSON.stringify(audit));
  }
  report.errors=errors;report.requests=requests.length;
  report.warnings=log.filter(s=>/sampler|exceeds|shader error|invalid_operation/i.test(s));
  await writeFile(q.output+'/report.json',JSON.stringify(report,null,2));
  if(errors.length||report.warnings.length)throw Error(errors.join(' ')+' '+report.warnings.join(' '));
}finally{await browser.close()}

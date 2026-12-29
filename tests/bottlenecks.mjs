import {launch} from './browser.mjs';
import {writeFile} from 'node:fs/promises';
const config=JSON.parse(process.argv[2]||'{}'),save=process.argv[3];
const {width=1920,height=1080,q=2,pose=null,hour=null,frames=38,touch=false}=config;
const {page,browser,errors}=await launch({width,height,touch,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?q='+q+'&freeze',unlimited:true});
try{
  const report=await page.evaluate(async({pose,hour,frames})=>{
    const {camera,renderer,user,land,scene,home,quay,time,view,draw}=app;
    if(pose)user.pose(...pose);else user.reset();
    if(Number.isFinite(hour))time.choose(hour,0);
    const gl=renderer.getContext(),ex=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const records={},clock=()=>new Promise(r=>requestAnimationFrame(r));
    const queue=[];
    const collect=()=>{
      const bad=gl.getParameter(ex.GPU_DISJOINT_EXT);
      while(queue.length&&gl.getQueryParameter(queue[0][1],gl.QUERY_RESULT_AVAILABLE)){
        const [record,id]=queue.shift();
        if(!bad)record.gpu.push(gl.getQueryParameter(id,gl.QUERY_RESULT)*.000001);
        gl.deleteQuery(id);
      }
    };
    const sample=(name,draw,active=true)=>{
      if(!active){draw();return}
      const r=records[name]??={cpu:[],gpu:[]};
      const t=performance.now(),query=gl.createQuery();
      gl.beginQuery(ex.TIME_ELAPSED_EXT,query);
      draw();
      gl.endQuery(ex.TIME_ELAPSED_EXT);
      r.cpu.push(performance.now()-t);queue.push([r,query]);
    };
    // Group visible and depth-only work by actual scene parent.
    let tally=null,shadow=false;
    const original=renderer.renderBufferDirect;
    const plain=renderer.shadowMap.render;
    renderer.shadowMap.render=function(...a){shadow=true;const out=plain.apply(this,a);shadow=false;return out};
    renderer.renderBufferDirect=function(c,w,geometry,mat,object,...more){
      if(tally){
        let base=object;
        const name=object.name;
        while(base.parent&&base.parent!==scene)base=base.parent;
        let id=(shadow?'shadow ':'draw ')+(base.name||'screen');
        if(base===home.room)id+=' / '+(object.parent?.name||name);
        const count=(geometry.index?.count??geometry.attributes.position?.count??0)/3*(geometry.isInstancedBufferGeometry?geometry.instanceCount:object.isInstancedMesh?object.count:1);
        const row=tally[id]??={draw:0,faces:0};
        row.draw++;row.faces+=count;
      }
      return original.call(this,c,w,geometry,mat,object,...more);
    };
    time.snap=false;
    for(let i=0;i<12;i++){await clock();time.elapsed+=1/60;draw(1/60)}
    tally={};draw(1/60);const audit=tally;tally=null;
    const tests={
      entire:()=>draw(1/60),
      fixedShadow:()=>{renderer.shadowMap.autoUpdate=false;draw(1/60);renderer.shadowMap.autoUpdate=true},
      dwellings:()=>{const hidden=scene.children.filter(o=>o.visible&&!o.isLight&&o!==home.room);hidden.forEach(o=>o.visible=false);draw(1/60);hidden.forEach(o=>o.visible=true)},
      valley:()=>{home.room.visible=false;draw(1/60);home.room.visible=true},
      color:()=>{renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(view.target);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=true},
      clearSky:()=>{const prev=view.clouds.render;view.clouds.render=()=>view.u.uClouds.value;draw(1/60);view.clouds.render=prev},
      noWater:()=>{const prev=view.river;view.river=null;draw(1/60);view.river=prev},
      visibility:()=>{const g=land.ground.group,c=land.city.group;g.visible=c.visible=false;draw(1/60);g.visible=c.visible=true},
      simple:()=>{const s=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;
        const hidden=scene.children.filter(o=>o.visible&&!o.isLight&&o!==home.room);
        hidden.forEach(o=>o.visible=false);renderer.setRenderTarget(view.target);renderer.render(scene,camera);renderer.setRenderTarget(null);
        hidden.forEach(o=>o.visible=true);renderer.shadowMap.autoUpdate=s}
    };
    const list=Object.entries(tests);
    for(let i=-4;i<frames;i++){
      time.elapsed+=1/60;
      for(let k=0;k<list.length;k++){
        await clock();collect();
        const ix=(i%2===0?k:list.length-1-k)+Math.floor((i+4)/2);
        const [name,draw]=list[ix%list.length];
        sample(name,draw,i>=0);
      }
    }
    const out=new Uint8Array(4);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,out);
    for(let k=0;queue.length&&k<18;k++){await clock();collect()}
    const stats=data=>{data.sort((a,b)=>a-b);return [data.length, ...[.25,.50,.90].map(x=>+data[Math.floor(x*data.length)].toFixed(3))]};
    const timing=Object.fromEntries(Object.entries(records).map(([key,v])=>[key,{gpu:stats(v.gpu),submit:stats(v.cpu)}]));
    return {timing,objects:Object.entries(audit).sort((a,b)=>b[1].faces-a[1].faces),errors:gl.getError()};
  },{pose,hour,frames});
  if(save)await writeFile(save,JSON.stringify({config,...report,errors},null,2));
  console.log(report.timing,report.objects.slice(0,13),errors.slice(0,2));
}finally{await browser.close()}

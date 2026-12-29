import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

// Run this against a built Vite preview to measure the deferred payload.
// DIRECT=1 simulates a first-frame teleport straight to the service roof.
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const q=Number(process.env.Q??2),touch=q===0,direct=process.env.DIRECT==='1';
const out=process.argv[2]||'captures/approach';
await mkdir(out,{recursive:true});
const {page,browser,errors,requests}=await launch({url:base+'?freeze&q='+q,unlimited:process.env.UNLIMITED==='1',
  width:touch?910:1702,height:touch?522:1080,touch});
try{
  assert.equal(requests.filter(p=>p.includes('/sky/shelter')||p.includes('/assets/service-')).length,0);
  const report=await page.evaluate(async direct=>{
    const {renderer,view,user,time,actions,draw,camera,land,canvas}=app;
    const members=land.ceiling.supports.group.children;
    const stock=members.map(m=>m.material);
    app.settings.adaptive=false;
    time.snap=time.meter=true;time.rate=0;
    time.choose(8.18,0);view.emulsion.enabled=false;
    const gl=renderer.getContext(),next=()=>new Promise(requestAnimationFrame);
    const pose=(p,y=.0,t=.0)=>{
      user.pose(p,y,t);user.align(0,true);
      camera.fov=58;camera.updateProjectionMatrix();
    };
    const roof=()=>pose([4045.2385965949347,591,-7891],.5732564005466835,-.7077122057753663);
    const arrivals=[],frames=[];
    const isNew=()=>members[0].material.uniforms.sReady;
    if(!direct){
      pose([0,248,-2122]);
      for(let i=0;i<6;i++){draw(0);await next()}
    }
    const describe=()=>({
      programs:renderer.info.programs.length,textures:renderer.info.memory.textures,
      calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,gl:gl.getError()
    });
    const opening=describe();
    const before=performance.now();
    const elapsed=()=>+(performance.now()-before).toFixed(3);
    const timed=(key,action)=>{
      const raw=renderer[key];
      renderer[key]=function(...args){
        if(!action(...args))return raw.apply(this,args);
        const event={key,start:elapsed()};arrivals.push(event);
        const value=raw.apply(this,args);
        event.returned=elapsed();
        if(value?.then)value.then(()=>event.ready=elapsed());
        return value;
      };
      return ()=>{renderer[key]=raw};
    };
    const freeCompile=timed('compileAsync',mesh=>mesh.material?.uniforms?.sReady);
    const freeUpload=timed('initTexture',image=>image.name.startsWith('Maintenance'));
    performance.clearResourceTimings();
    if(direct)roof();else pose([0,248,-2132]);
    let start=0;
    async function frame(){
      const time=elapsed();
      draw(0);
      frames.push({id:frames.length,start:time,previous:+(time-start).toFixed(3),cpu:+(elapsed()-time).toFixed(3),
        blend:isNew()?.value??null});
      start=time;await next();
    }
    for(let i=0;elapsed()<8000;i++){
      await frame();
      if(arrivals.length===2&&arrivals[0].ready&&elapsed()>arrivals[1].returned+245)break;
    }
    const prepared=describe();
    if(!direct)roof();
    const marker=frames.length;
    for(let i=0;i<14;i++)await frame();
    freeCompile();freeUpload();
    const complete=describe();
    if(isNew()?.value!==1)throw Error('Deferred support finish was not ready');
    draw(0);const image=canvas.toDataURL().split(',')[1];
    const files=performance.getEntriesByType('resource').filter(x=>/shelter|service-|coating|exposure\.js/.test(x.name))
      .map(x=>({name:x.name,bytes:x.encodedBodySize,start:x.startTime-before,complete:x.responseEnd-before}));
    time.choose(11.7,0);draw(0);
    user.pose([1.65,54,-4.638],0,0);user.align(0,true);
    time.snap=time.meter=true;time.rate=0;
    actions.use(actions.all.get('egret'));actions.frame(.64,58);
    time.choose(11.7,0);actions.frame(.08,58);
    for(let i=0;i<5;i++)draw(0);
    const scope=canvas.toDataURL().split(',')[1];
    const resumed=members.every((m,i)=>m.material===stock[i]);
    return {opening,prepared,complete,arrivals,files,frames,marker,resumed,scope,image};
  },direct);
  const {image,scope,frames,...rest}=report;
  await writeFile(out+'/cover.png',Buffer.from(image,'base64'));
  await writeFile(out+'/scope.png',Buffer.from(scope,'base64'));
  await writeFile(out+'/first.json',JSON.stringify({...rest,direct,frames},null,2));
  console.log(JSON.stringify({...rest,total:frames.length,direct,first:frames.find(f=>f.blend!==null),
    last:frames.at(-1),slow:frames.slice(0,report.marker).sort((a,b)=>b.cpu-a.cpu).slice(0,4)}));
  assert.equal(errors.length,0,errors.join('\n'));
  assert.equal(rest.arrivals.length,2);assert.ok(rest.resumed);
  assert.equal(rest.complete.gl,0);
}finally{await browser.close()}

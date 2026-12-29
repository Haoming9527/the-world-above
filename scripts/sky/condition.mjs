// Matched live comparisons with the original switchable inspection finish.
// The camera, mesh, solar atlas, terrain and daylight stay fixed. The same
// automatic exposure meter sees the result of each material change.
import {launch} from '../../tests/browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {strict as assert} from 'node:assert';

const q=+(process.env.Q??2),touch=q===0,samples=+(process.env.N??0);
const root=process.argv[2]||'captures/maintenance';
const address=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const {page,browser,errors,requests}=await launch({width:touch?910:1702,height:touch?522:1080,
  touch,unlimited:!!samples,url:address+'?freeze&q='+q});
const set=process.env.VIEWS?.split(',');
const views=[
 ['cover','A03',[24,41,29],[0,13,0],8.18,true],
 ['service','D06',[21,32,-20],[0,13,0],8.18,true],
 ['gallery','A03',[14,76,-4],[0,73,-8],11.7],
 ['hatch','A03',[18.56,2.52,-22.72],[12.696,4.10,-24.59],11.7],
 ['path','A03',[30,6,45],[10,.84,28],11.7],
 ['low','A03',[-59,12,-87],[0,9,0],6.4],
 ['hood','A04',[-11,14,-17],[-5,12,-9.6],10.03,true],
 ['gland','A03',[10,18,7],[1,14,0],11.7,true],
 ['lid','D06',[-4,16.5,-11],[-1,14,-7],11.7,true],
 ['door','A04',[8,10.5,-13],[4,11,-9.6],10.03,true],
 ['curb','A03',[14,17,-9],[4,13,-5],8.92,true],
 ['duct','D07',[21,13,4],[0,11,2],10.3,true],
 ['locker','A03',[-12,1.84,-42],[-10,3.58,-38],6.54],
 ['high','A03',[-59,12,-87],[0,9,0],17.7],
 ['dark','A03',[-59,12,-87],[0,9,0],21.7],
 ['tie','A03',[7,74,3],[0,76,-9],7.74],
 ['truss','A03',[36,127,-9],[0,113,-15],15.58],
 ['feeder','A04',[49,46,-26],[0,11,0],6.58,true],
 ['portal','A03',[15,14,-10],[4,11,-10],21.58,true],
 ['plinth','A03',[32,3,41],[10,2,32],15.86],
 ['apron','A03',[-37,0,49],[0,9,28],11.7],
 ['crest','D07',[-135,155,78],[0,14,0],11.7],
 ['station','B00',[120,95,95],[-50,4,0],11.7],
 ['twilight','A03',[24,41,29],[0,13,0],17.58,true]
];
try{
  await Promise.all(['old','new'].map(k=>mkdir(root+'/'+k,{recursive:true})));
  const report=await page.evaluate(async()=>{
    const {renderer,time,land,view,user,camera,draw}=app;
    const {supports,rings}=land.ceiling;
    app.settings.adaptive=false;time.meter=time.snap=true;time.rate=0;
    view.emulsion.enabled=false;
    const gl=renderer.getContext();
    const meshes=supports.group.children.concat(rings.flatMap(r=>r.children.filter(m=>m.name.endsWith('rod28_1'))));
    window.stock=meshes.map(m=>[m,m.material]);
    const before={programs:renderer.info.programs.length,size:[view.target.width,view.target.height],
      timing:performance.now(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
    window.pose=async([id,code,[dx,dy,dz],[a,b,c],hour,high])=>{
      const {C,wrap,toXYZ,groundQuat}=await import('/src/base/space.js');
      const n=supports.plan.find(n=>n.code===code);
      const datum=(x,z)=>high?n.elevation:land.height(x,z);
      const x=wrap(n.s+dx,C),z=n.z+dz,y=datum(x,z)+dy;
      const dest=toXYZ(n.s+a,datum(n.s+a,n.z+c)+b,n.z+c);
      const look=dest.clone().sub(toXYZ(x,y+1.62,z)).applyQuaternion(groundQuat(x).invert()).normalize();
      user.pose([x,y,z],Math.atan2(-look.x,-look.z),Math.asin(look.y));user.align(0,true);
      camera.fov=58;camera.updateProjectionMatrix();time.choose(hour,0);
      for(let i=0;i<4;i++)draw(0);
      await new Promise(ok=>setTimeout(ok,176));
      draw(0);draw(0);
      window.fresh=window.stock.map(([m])=>[m,m.material]);
      window.switchCoat=k=>{
        for(const [m,material] of k?fresh:stock)m.material=material;
      };
    };
    // Warm the deferred chunk in an unoccupied zone. The first actual
    // service approach should not have to compile a second program.
    const approach=performance.now();
    user.pose([0,248,-2630],0,.1);user.align(0,true);draw();
    await new Promise(ok=>setTimeout(ok,446));
    const warm=renderer.info.programs.length;
    await window.pose(['start','A03',[24,41,29],[0,13,0],8.18,true]);
    const limit=performance.now()+7000;
    while((supports.group.children[0].material.uniforms.sReady?.value??0)<1){
      if(performance.now()>limit)throw Error('Inspection finish did not load');
      await new Promise(ok=>setTimeout(ok,33));draw(0);
    }
    const mat=supports.group.children[0].material;
    const linked=renderer.properties.get(mat).currentProgram;
    const p=linked.program,uniforms=[];
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const {name,size,type}=gl.getActiveUniform(p,i);
      const cols=[gl.FLOAT_MAT4,gl.FLOAT_MAT4x2,gl.FLOAT_MAT4x3].includes(type)?4:
        [gl.FLOAT_MAT3,gl.FLOAT_MAT3x2,gl.FLOAT_MAT3x4].includes(type)?3:
        [gl.FLOAT_MAT2,gl.FLOAT_MAT2x3,gl.FLOAT_MAT2x4].includes(type)?2:1;
      uniforms.push({name,cost:size*cols,samplers:type===gl.SAMPLER_2D?size:0});
    }
    const dbg=gl.getExtension('WEBGL_debug_renderer_info');
    return {before,warm,programs:renderer.info.programs.length,approach:performance.now()-approach,
      atlas:mat.uniforms.sSky.value.image.width,device:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):null,
      upperBound:uniforms.reduce((a,u)=>a+u.cost,0),samplers:uniforms.reduce((a,u)=>a+u.samplers,0),uniforms,
      valid:gl.getProgramParameter(p,gl.LINK_STATUS),error:gl.getError()};
  });
  console.log(JSON.stringify(report));
  assert.ok(report.valid&&report.upperBound<=224&&report.samplers<=16);
  assert.equal(report.error,0);
  const frames=[];
  for(const view of views){
    const name=view[0];
    if(set&&!set.includes(name))continue;
    const result=await page.evaluate(async ([view,n,save])=>{
      const {renderer,draw,canvas,camera,land}=app;
      await window.pose(view);
      const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      const u=land.ceiling.supports.group.children[0].material.uniforms;
      const side={near:!!u.sReady,datum:u.sDatum?.value.toArray(),socket:u.sSocket?.value.toArray(),
        span:u.sSpan?.value.toArray(),walk:u.sWalk?.value.toArray()};
      function one(k){
        window.switchCoat(k);renderer.info.reset();draw(0);draw(0);
        const {calls,triangles}=renderer.info.render;
        return {calls,triangles,image:save?canvas.toDataURL().split(',')[1]:null};
      }
      const old=one(0),current=one(1);
      function quantiles(a){
        const b=a.slice().sort((a,b)=>a-b);
        return [.1,.5,.9].map(q=>{
          const k=(b.length-1)*q,l=Math.floor(k),h=Math.ceil(k);
          return +(b[l]+(b[h]-b[l])*(k-l)).toFixed(4);
        });
      }
      let timings=null;
      if(n>0){
        if(!ext)throw Error('No WebGL2 timer queries');
        const pending=[],record=[];
        function poll(){
          const bad=gl.getParameter(ext.GPU_DISJOINT_EXT);
          while(pending.length&&gl.getQueryParameter(pending[0].q,gl.QUERY_RESULT_AVAILABLE)){
            const {q,row,k}=pending.shift();
            if(!bad)row[k]=gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6;
            gl.deleteQuery(q);
          }
        }
        for(let i=-4;i<n;i++){
          const row=[];
          if(i>=0)record.push(row);
          for(const k of i%2?[1,0]:[0,1]){
            window.switchCoat(k);
            const q=i>=0?gl.createQuery():null;
            if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
            draw(0);
            if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push({q,row,k})}
          }
          await new Promise(requestAnimationFrame);poll();
        }
        for(let i=0;pending.length&&i<500;i++){await new Promise(ok=>setTimeout(ok,6));poll()}
        window.switchCoat(1);
        const complete=record.filter(row=>row[0]>0&&row[1]>0);
        const raw=complete.map(([old,now])=>now-old),balanced=[];
        for(let i=1;i<record.length;i+=2)if(complete.includes(record[i])&&complete.includes(record[i-1])){
          const [a,b]=record[i-1],[c,d]=record[i];balanced.push(.5*(b+d-a-c));
        }
        timings={count:complete.length,control:quantiles(complete.map(a=>a[0])),
          treatment:quantiles(complete.map(a=>a[1])),paired:quantiles(raw),balanced:quantiles(balanced),samples:record};
      }
      return {old,current,side,timings,gl:gl.getError(),camera:camera.position.toArray()};
    },[view,samples,process.env.SAVE!=='0']);
    assert.equal(result.gl,0);assert.equal(result.old.calls,result.current.calls);
    assert.equal(result.old.triangles,result.current.triangles);
    if(samples)assert.ok(result.timings.count>=samples*.75);
    for(const [key,frame] of [['old',result.old],['new',result.current]]){
      if(frame.image)await writeFile(root+'/'+key+'/'+name+'.png',Buffer.from(frame.image,'base64'));
      delete frame.image;
    }
    frames.push({name,view,...result});
    console.log(name,result.current,result.side.near,result.timings?.balanced);
  }
  const returned=await page.evaluate(()=>{
    const {user,land,draw}=app;
    user.pose([.245,54,-4.866],-.031,.145);user.align(0,true);draw(0);
    return {unchanged:window.stock.every(([m,mat])=>m.material===mat),
      allHidden:land.ceiling.supports.group.children.filter(m=>m.name.startsWith('Maintenance')).every(m=>!m.visible)};
  });
  assert.ok(returned.unchanged&&returned.allHidden);assert.equal(errors.length,0,errors.join('\n'));
  const files=requests.filter(x=>x.includes('shelter')||x.includes('coating.js')||x.includes('service.js'));
  await writeFile(root+'/profile.json',JSON.stringify({q,report,frames,returned,files},null,2));
}finally{await browser.close()}

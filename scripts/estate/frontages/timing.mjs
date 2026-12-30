// Controlled GPU comparison. Both sides keep the current survey, vegetation,
// camera, lighting, triangle counts, AA and display chain. The control
// omits the frontage fragment work. Only the private test page is changed.
import {launch} from '../../../tests/browser.mjs';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const touch=process.env.TOUCH==='1',study=process.env.STRAND_TEST||'streets';
assert.ok(['streets','relief','plate'].includes(study));
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const {page,browser,errors}=await launch({
  width:touch?390:1920,height:touch?844:1080,url:base+'?freeze&q='+(touch?0:2),touch,dpr:touch?2:1,unlimited:true
});
try{
  const result=await page.evaluate(async({count,study})=>{
    const {scene,renderer,camera,user,time,settings,land,home}=app;
    const gl=renderer.getContext(),timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if(!timer)throw Error('Timer queries unavailable');
    const gpu=gl.getExtension('WEBGL_debug_renderer_info');
    settings.freeze=true;settings.adaptive=false;settings.reduce=false;
    home.state.slide=1;
    const roles=new WeakMap(),variants=[],controls=new WeakMap();
    const terrain=new Set(land.ground.parts.map(p=>p.mesh));
    scene.traverse(mesh=>{
      const mat=mesh.material;
      if(!mat?.fragmentShader?.includes('float worksWard('))return;
      const role=mat.fragmentShader.includes('void footprint(')?'land':mat.defines.DISTANT_PATH?'remote':'street';
      roles.set(mesh,role);
      const full=mat.fragmentShader;
      // For the stone test retain the scanned pigment and normals. The
      // control omits sub-block parallax and its local self-shadow only.
      let base=full;
      if(study==='relief')base=full.replace('float deep=1.-smoothstep(.012,.071,pixel);','float deep=0.;');
      else if(study==='plate')base=full.replace('if(uBasin==0||dist>1150.)','if(true)');
      else base=full
        .replace(/float worksWard\(vec2 p\)\{[\s\S]*?\n\}/,'float worksWard(vec2 p){return .0;}')
        .replace(/plantedSlopes\(loc,[^;]*;/,'')
        .replace(/float hard=dressGround\(loc,[^;]*;/,'float hard=.0;');
      if(base===full){
        if(study==='streets'||role==='land'||(role==='street'&&study==='plate'))throw Error('Cannot construct '+study+' control');
        return;
      }
      if(study==='streets'&&role==='land'&&base.includes('dressGround(loc,'))throw Error('Incomplete control');
      if(controls.has(mat))return;
      const uniforms=mat.uniforms;
      let control;
      mat.uniforms={};
      try{control=mat.clone()}finally{mat.uniforms=uniforms}
      control.uniforms=uniforms;
      control.fragmentShader=base;
      controls.set(mat,control);
      variants.push({mat,control,role});
    });
    if(![...terrain].every(mesh=>roles.get(mesh)==='land')||
       (study==='streets'&&(!variants.some(v=>v.role==='street')||!variants.some(v=>v.role==='remote'))))
      throw Error('Unmatched ground and street passes');
    // Swapping mesh materials or updating their version would disable
    // continuous terrain culling. Substitute only at final submission.
    let enabled=true;
    const queue=[],tick=()=>new Promise(requestAnimationFrame);
    let row,active;
    function end(){
      if(!active)return;
      gl.endQuery(timer.TIME_ELAPSED_EXT);queue.push(active);active=null;
    }
    function begin(name){
      if(name===active?.name)return;
      end();
      if(!name)return;
      const query=gl.createQuery();
      gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
      active={name,query,row};
    }
    function read(){
      if(gl.getParameter(timer.GPU_DISJOINT_EXT))throw Error('Disjoint GPU clock');
      while(queue.length&&gl.getQueryParameter(queue[0].query,gl.QUERY_RESULT_AVAILABLE)){
        const {query,name,row:r}=queue.shift();
        const ms=gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6;
        r[name]=(r[name]||0)+ms;
        gl.deleteQuery(query);
      }
    }
    const submit=renderer.renderBufferDirect;
    renderer.renderBufferDirect=function(view,s,g,m,o){
      if(row&&!row.frame)begin(view===camera?roles.get(o):undefined);
      if(!enabled&&controls.has(m))return submit.call(this,view,s,g,controls.get(m),o,arguments[5]);
      return submit.apply(this,arguments);
    };
    const poses=study==='streets'?{
      rail:[-.19952,-4.72858,53.9905,-.07403146,.17561771,6.30142],
      bluff:[318,-448,136,Math.atan2(-160,254),-.394,6.30142],
      pavement:[474,-702,null,Math.atan2(-20,10),-.292,8.51]
    }:{
      rail:[-.19952,-4.72858,53.9905,-.07403146,.17561771,6.30142],
      terraces:[312,-309,20,-.715,-.093,6.30142],
      feet:[342.38656,-338.35558,null,-1.92773,.00772,7.74],
      stone:[334.32554,-325.14683,null,-.52322,-.10343,15.61],
      pear:[337.66016,-361.58048,null,-.44070,.18924,6.3]
    };
    const data={};
    const stat=list=>{
      list.sort((a,b)=>a-b);
      return [.25,.5,.9].map(q=>{
        const x=q*(list.length-1),i=Math.floor(x);
        return Number((list[i]+(list[Math.ceil(x)]-list[i])*(x-i)).toFixed(4));
      });
    };
    try{
      for(const [name,[s,z,h,yaw,pitch,hour]] of Object.entries(poses)){
        user.pose([s,h??land.height(s,z),z],yaw,pitch);user.align(0,true);
        Object.assign(time,{hour,elapsed:6.74166666667,meter:false,freeze:true});
        const records=[];
        for(let i=-16;i<4*count;i++){
          // Reverse control/current order every second pair. Each side
          // sees both the separate draws and the uninterrupted frame.
          enabled=Boolean(i&1)!==Boolean(i&4);
          if(i>=0){
            row={enabled,frame:!!(i&2)};
            if(row.frame)begin('total');
          }
          app.draw(0);
          end();
          if(row){
            row.calls=renderer.info.render.calls;row.triangles=renderer.info.render.triangles;
            records.push(row);row=null;
          }
          if((i&3)===3){await tick();read()}
        }
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        for(let i=0;queue.length&&i<120;i++){await tick();read()}
        if(queue.length||gl.getError()||gl.isContextLost())throw Error('Invalid timer sample');
        const summary={};
        for(const column of ['total','land','street','remote']){
          const frames=records.filter(r=>r.frame===(column==='total'));
          const values=enabled=>frames.filter(r=>r.enabled===enabled).map(r=>r[column]??0);
          const a=values(false),b=values(true);
          if(a.length!==count||b.length!==count)throw Error('Unbalanced sample');
          summary[column]={control:stat(a),current:stat(b)};
        }
        data[name]={summary,records,eye:camera.position.toArray()};
      }
    }finally{
      renderer.renderBufferDirect=submit;
      for(const {control} of variants)control.dispose();
    }
    return {study,device:gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),
      size:[app.canvas.width,app.canvas.height],count,data};
  },{count:Number(process.env.FRAMES||24),study});
  assert.deepEqual(errors,[]);
  if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(result,null,2));
  console.log(result.device,result.size,result.count);
  for(const [name,{records,summary}] of Object.entries(result.data)){
    console.log(name,JSON.stringify(summary));
    assert.ok(summary.land.current[1]>0&&(study!=='streets'||summary.street.control[1]>0));
    assert.equal(new Set(records.map(r=>r.calls)).size,1);
    assert.equal(new Set(records.map(r=>r.triangles)).size,1);
  }
}finally{await browser.close()}

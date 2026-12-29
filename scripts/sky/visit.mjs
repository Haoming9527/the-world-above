import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const root=process.argv[2]||'captures/sky';
const q=Number(process.env.Q??2),touch=q===0;
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
await mkdir(root,{recursive:true});
const {browser,page,errors}=await launch({width:touch?910:1702,height:touch?522:1080,touch,url:base+'?freeze&q='+q});
try{
  const report=await page.evaluate(async()=>{
    const {land,barriers,renderer}=app;
    const {plan}=land.ceiling.supports;
    const levels=plan.filter(n=>!n.station).map(n=>n.z);
    const occupied=barriers.items.filter(b=>!b.primarySeat&&levels.some(z=>Math.abs(b.z-z)<524+(b.r??Math.hypot(b.a,b.b))));
    const gl=renderer.getContext();
    const glLimit=gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS);
    // Count active uniforms in both linked stages. Treat every standalone
    // scalar, vector and sampler as a full vector. Count matrix columns and
    // array elements separately. This gives a stage-independent upper bound.
    const allocations=[];
    for(const mesh of [...land.ground.parts.map(p=>p.mesh),...land.ceiling.supports.group.children]){
      const active=renderer.properties.get(mesh.material).currentProgram;
      if(!active||allocations.some(a=>a.id===active.id))continue;
      const p=active.program;
      const total=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
      const list=[];
      const cols=t=>[gl.FLOAT_MAT4,gl.FLOAT_MAT4x2,gl.FLOAT_MAT4x3].includes(t)?4:
        [gl.FLOAT_MAT3,gl.FLOAT_MAT3x2,gl.FLOAT_MAT3x4].includes(t)?3:
        [gl.FLOAT_MAT2,gl.FLOAT_MAT2x3,gl.FLOAT_MAT2x4].includes(t)?2:1;
      for(let j=0;j<total;j++){
        const {name,type,size}=gl.getActiveUniform(p,j);
        list.push([name,cols(type)*size]);
      }
      allocations.push({id:active.id,material:mesh.material.name,active:total,
        upperBound:list.reduce((a,b)=>a+b[1],0),list});
    }
    const terms=land.ground.parts.map(({mesh})=>{
      const src=mesh.material.fragmentShader;
      return src.split('\n').filter(line=>/estateDay|groundReturn\(|pierVisibility|shelter\.[xy]|localSunVisibility\(vP/.test(line));
    });
    const padCount=barriers.items.filter(b=>b.primarySeat).length;
    return {barriers:occupied,glLimit,padCount,terms,allocations};
  });
  assert.ok(report.allocations.some(a=>a.list.some(([id,n])=>id==='sApron[0]'&&n===96)));
  for(const a of report.allocations)
    assert.ok(a.upperBound<=224,a.material+' exceeds the portable uniform budget');
  for(const terms of report.terms){
    const assembled=terms.join('\n');
    const at=assembled.indexOf('float estateDay=light;');
    assert.ok(at>0&&assembled.indexOf('light*=localSunVisibility(vP')>at);
    assert.ok(assembled.indexOf('vec2 pier=pierVisibility(vP')>at);
    assert.match(assembled,/groundReturn\(sky,estateDay,light\)/);
    assert.match(assembled,/light\*=shelter\.y;sky\*=shelter\.x/);
  }
  assert.ok(report.padCount>=96);
  await writeFile(root+'/survey.json',JSON.stringify(report));
  const shots=[
    ['visitor','A03',[-37,0,49],[0,9,28],11.7],
    ['gallery','A03',[14,76,-4],[0,73,-8],11.7],
    ['path','A03',[30,6,45],[10,.84,28],11.7],
    ['pair','A03',[-80,24,42],[0,18,0],11.7],
    ['hatch','A03',[18.56,2.52,-22.72],[12.696,4.10,-24.59],11.7],
    ['track','A03',[128,67,-10],[5,9,0],11.31],
    ['ladder','A03',[0,0,-46],[0,1.6,-44],6.82],
    ['locker','A03',[-12,1.84,-42],[-10,3.58,-38],6.54],
    ['low','A03',[-59,12,-87],[0,9,0],6.4],
    ['high','A03',[-59,12,-87],[0,9,0],17.7],
    ['dark','A03',[-59,12,-87],[0,9,0],21.7],
    ['town','B00',[120,95,95],[-50,4,0],11.7],
    ['crest','D07',[-135,155,78],[0,14,0],11.7],
    ['bank','D00',[72,41,-75],[4,4,-35],10.77],
    ['woods','A02',[0,50,85],[14,5,-21],9.87],
    ['cover','A03',[24,41,29],[0,13,0],8.18],
    ['curb','A03',[14,17,-9],[4,13,-5],8.92],
    ['service','D06',[21,32,-20],[0,13,0],8.18],
    ['hood','A04',[-11,14,-17],[-5,12,-9.6],10.03],
    ['duct','D07',[21,13,4],[0,11,2],10.3],
    ['cables','A03',[-405,128,160],[0,220,0],11.7]
  ];
  const frames=[];
  for(const shot of shots){
    const data=await page.evaluate(async ([id,code,[dx,dy,dz],[a,b,c],hour])=>{
      const {C,wrap,toXYZ,groundQuat}=await import('/src/base/space.js');
      const {time,user,land,camera,draw,view,renderer,canvas}=app;
      const n=land.ceiling.supports.plan.find(n=>n.code===code);
      const isRoof=['cover','curb','duct','service','hood'].includes(id);
      const datum=(x,z)=>isRoof?n.elevation:land.height(x,z);
      const x=wrap(n.s+dx,C),z=n.z+dz,y=datum(x,z)+dy;
      const dest=toXYZ(n.s+a,datum(n.s+a,n.z+c)+b,n.z+c);
      const look=dest.clone().sub(toXYZ(x,y+1.62,z)).applyQuaternion(groundQuat(x).invert()).normalize();
      user.pose([x,y,z],Math.atan2(-look.x,-look.z),Math.asin(look.y));user.align(0,true);
      time.snap=time.meter=true;time.rate=0;view.emulsion.enabled=false;
      camera.fov=58;camera.updateProjectionMatrix();time.choose(hour,0);
      for(let i=0;i<4;i++)draw(0);
      await new Promise(ok=>setTimeout(ok,176));
      draw(0);draw(0);
      const gl=renderer.getContext();
      return {id,code,pose:[user.p.toArray(),user.yaw,user.pitch],hour,
        gl:gl.getError(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
        image:canvas.toDataURL().split(',')[1]};
    },shot);
    assert.equal(data.gl,0);
    const {image,...meta}=data;
    await writeFile(root+'/'+shot[0]+'.png',Buffer.from(image,'base64'));
    frames.push(meta);
  }
  for(const hour of [11.7,6.3,8.4,13.2,17.7,20.3]){
    const image=await page.evaluate(hour=>{
      const {time,user,actions,draw}=app;
      if(!actions.focus){
        user.pose([1.65,54,-4.638],0,0);user.align(0,true);
        actions.use(actions.all.get('egret'));actions.frame(.64,58);
      }
      time.choose(hour,0);actions.frame(.08,58);draw(0);draw(0);
      return app.canvas.toDataURL().split(',')[1];
    },hour);
    await writeFile(root+'/scope'+(hour===11.7?'':hour)+'.png',Buffer.from(image,'base64'));
  }
  await writeFile(root+'/frames.json',JSON.stringify(frames,null,2));
  assert.equal(errors.length,0,errors.join('\n'));
  console.log(q,root,report.glLimit,report.padCount,report.barriers.length,frames.length);
}finally{await browser.close()}


// Follow the normal morning route. At the final station render four
// diagnostic channel sets from the live estate materials in isolation.
// The observed highlight count is for architecture only, before haze,
// neighbour occlusion by foliage, film exposure and display transfer.
import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const width=1920,height=1080,q=2,cadence=60;
const root=(process.env.OUT||'../private/estate/photometry')+'/desktop';
await mkdir(root,{recursive:true});
const {page,browser,errors}=await launch({width,height,touch:false,dpr:1,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+q});
try{
  await page.evaluate(()=>{
    app.settings.freeze=false;app.settings.adaptive=false;app.settings.reduce=false;
    app.display.resize();app.time.meter=true;
    app.time.snap=true;app.user.reset();app.draw(0);
    app.time.snap=false;app.time.rate=1;
    window.gazeLog=[];
    window.walkFrame=(n,h)=>{
      const {camera:c,view:v,user:p,time:t,renderer:r,home}=app;
      const bytes=new Uint8Array(4);
      for(let i=0;i<n;i++){
        app.step(h);
        if(i===n-1||gazeLog.length%6===0){
          r.readRenderTargetPixels(v.transport.meter,0,0,1,1,bytes);
        }
        gazeLog.push({eye:c.position.toArray(),p:p.p.toArray(),age:v.emulsion?.age,
           step:p.phase,yaw:p.yaw,pitch:p.pitch,fov:c.fov,hour:t.hour,slide:home.state.slide,
           ev:(bytes[0]+bytes[1]/255)*8/255-3,elapsed:t.elapsed,heading:!!p.firstWalk});
      }
      return [r.domElement.toDataURL().slice(22),gazeLog.at(-1),r.getContext().getError()];
    };
  });
  let frames=0;
  const shot=async(name,secs)=>{
    const n=Math.max(1,Math.round(secs*cadence));
    const [data,last,error]=await page.evaluate(([n,h])=>window.walkFrame(n,h),[n,1/cadence]);
    frames+=n;
    assert.equal(error,0);
    console.log(name,frames,last.eye.map(v=>v.toFixed(3)),last.pitch.toFixed(4),last.ev.toFixed(4));
    await writeFile(root+'/'+name+'.png',Buffer.from(data,'base64'));
    return last;
  };
  const first=await shot('bed',.4);
  assert.ok(Math.abs(first.eye[1]-54.928)<.001);
  await page.keyboard.down('w');
  await shot('rising',.36);await shot('stand',.54);
  await shot('approach',1.72);await shot('track',1.22);
  await shot('loggia',.89);
  const report=await page.evaluate(async()=>{
    const WebGLRenderTarget=app.view.target.constructor;
    const {renderer:r,camera,land:{city}}=app;
    const W=app.canvas.width,H=app.canvas.height;
    const target=new WebGLRenderTarget(W,H,{depthBuffer:true});
    const materials=new Set();
    city.group.traverse(o=>{
      if(o.isMesh&&o.material?.fragmentShader?.includes('float coarse='))materials.add(o.material);
      else if(o.isMesh)o.visible=false;
    });
    const state={value:1};let changed=0;
    const infos=[];
    for(const m of materials){
      const anchor='gl_FragColor=vec4(lightThroughAir(max(vec3(0.),col),vP),1.);';
      const source=m.fragmentShader;
      if(!source.includes(anchor))continue;
      m.uniforms.uAudit=state;
      m.fragmentShader=source.replace('void main(){','uniform int uAudit;\nvoid main(){')
        .replace('  float alpha=leaseRand(vec2(key,56.));','  vec2 watch=vec2(.0);\n  float alpha=leaseRand(vec2(key,56.));')
        .replace('    vec3 substrate=base;', '    watch=vec2(coarse,mixFar);\n    vec3 substrate=base;')
        .replace('  if(glass>.002||rough<.631||','  vec3 aBefore=col,indirect=vec3(.0);\n  if(glass>.002||rough<.631||')
        .replace('col+=glass*fr*reflected;', 'indirect=glass*fr*reflected;col+=indirect;')
        .replace(anchor,`
          vec3 specAudit=max(vec3(.0),col-aBefore-indirect);
          if(uAudit==1)gl_FragColor=vec4(float(kind+1)/255.,.333*(1.+plane),glass,min(dist,3500.)/3500.);
          if(uAudit==2)gl_FragColor=vec4(rough,incident,watch);
          if(uAudit==3)gl_FragColor=vec4(vec3(specAudit.r,indirect.r,through.r)/max(col.r,.00001),max(0.,log2(max(.01,col.r))*.077+.53));
          if(uAudit==4)gl_FragColor=vec4(base.r,occ,nv,nl);
        `);
      m.needsUpdate=true;changed++;
    }
    r.shadowMap.autoUpdate=false;
    const probes=[];
    for(let k=1;k<=4;k++){
      state.value=k;
      r.setRenderTarget(target);r.setClearColor(0,0);r.clear();r.render(city.group,camera);
      const bytes=new Uint8Array(W*H*4);
      r.readRenderTargetPixels(target,0,0,W,H,bytes);
      probes.push(bytes);
    }
    const bins={};
    const incoming=[];
    for(let y=120;y<900;y++)for(let x=0;x<W;x++){
      const i=((H-y-1)*W+x)*4;
      const id=probes[0][i]-1;if(id<0||id>29)continue;
      const pane=probes[0][i+1],d=probes[0][i+3]*3500/255;
      const spec=probes[2][i]/255,rad=Math.pow(2,(probes[2][i+3]/255-.53)/.077);
      if(d<320||d>3200)continue;
      let zone=x>1760&&y<300?'twin':x>1615&&x<1700&&y>356&&y<486?'mast':
        x>1660&&x<1720&&y>510&&y<626?'shaft':x>1750&&x<1820&&y>472&&y<580?'sill':
        x>1610&&x<1650&&y>622&&y<681?'mill':x<1520&&x>986&&y>=601&&y<828?'spark':'other';
      if(rad>2&&spec>.4)zone=zone+'-gloss';
      const key=zone+'-'+id+'-'+Math.round(pane/85);
      const a=bins[key]??(bins[key]=[0,0,...Array(16).fill(0)]);
      a[0]++;a[1]+=rad;
      let j=2;for(const bytes of probes)for(let n=0;n<4;n++)a[j++]+=bytes[i+n]/255;
      if(rad>1.1&&zone.startsWith('spark'))incoming.push([x,y,id,Math.round(pane/85),+d.toFixed(),+rad.toFixed(1),+spec.toFixed(2)]);
    }
    for(const a of Object.values(bins))for(let i=1;i<a.length;i++)a[i]=+(a[i]/a[0]).toFixed(3);
    const gl=r.getContext();for(const p of r.info.programs??[]){
      const name=p.name;if(!name?.includes('Housing'))continue;
      const program=p.program,N=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);
      let samplers=[];
      for(let k=0;k<N;k++){const u=gl.getActiveUniform(program,k);
        if([gl.SAMPLER_2D,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_3D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_ARRAY].includes(u.type))samplers.push(u.name)}
      infos.push([name,samplers]);
    }
    return {changed,bins,incoming,infos,errors:gl.getError()};
  });
  await writeFile(root+'/audit.json',JSON.stringify(report));
  const samples=report.incoming.map(r=>r[5]);
  assert.ok(report.changed>0);
  assert.equal(report.errors,0);
  assert.deepEqual(errors,[]);
  console.log('Reflections',{materials:report.changed,bright:samples.length,
    peak:Math.max(0,...samples),sum:+samples.reduce((a,b)=>a+b,0).toFixed(2)});
}finally{await browser.close()}


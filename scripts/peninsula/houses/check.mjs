import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {launch,capture} from '../../../tests/browser.mjs';
import {stage} from '../stage.mjs';
import {stageHouses,housingViews} from './stage.mjs';

const url=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const out=resolve(process.argv[2]||'../private/peninsula/house-check');
const touch=!!process.env.TOUCH;
const mode=process.env.MODE||'sun';
const lit=mode==='sun'||mode==='sky';
const requested=process.env.VIEWS?.split(',');
const testViews=housingViews.filter(v=>!requested||requested.includes(v[0]));
const quality=Number(process.env.QUALITY??(touch?0:2));
await mkdir(out,{recursive:true});
const {page,browser,errors,log}=await launch({url:null,touch,
  width:Number(process.env.WIDTH||(touch?414:1328)),height:Number(process.env.HEIGHT||(touch?868:747))});
try{
  await stage(page,{limited:!!process.env.LIMITED||touch});
  await stageHouses(page,{mode,check:true});
  await page.goto(new URL('?freeze&trace=1&q='+quality,url).href,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.app||document.getElementById('curtain')?.innerText?.includes('Unable'),{},{timeout:75000});
  const status=await page.evaluate(()=>window.app?.houses?.stats??document.getElementById('curtain')?.innerText);
  console.log('Housing',status);
  if(lit)assert.ok(status?.attached>0,'No residential transfer charts installed');
  if(mode==='fallback')assert.match(status.fallback,/geometry changed/);
  const views={};
  for(const [name,p,yaw,pitch,hour] of testViews){
    const config={pose:[p,yaw,pitch],time:{freeze:true,snap:true,meter:true,hour,elapsed:92}};
    views[name]=await capture(page,out+'/'+name+'.png',config);
  }
  const audit=await page.evaluate(()=>{
    const gl=app.renderer.getContext();
    const types=[gl.SAMPLER_2D,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_3D,
      gl.SAMPLER_CUBE,gl.SAMPLER_CUBE_SHADOW,gl.UNSIGNED_INT_SAMPLER_2D,gl.INT_SAMPLER_2D];
    const width=t=>t===gl.FLOAT_MAT4?4:t===gl.FLOAT_MAT3?3:t===gl.FLOAT_MAT2?2:1;
    const programs=[];
    for(const shader of app.renderer.info.programs){
      const p=shader.program,uniforms={},attributes={};
      for(let k=0;k<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);k++){
        const u=gl.getActiveUniform(p,k);if(types.includes(u.type))uniforms[u.name]=u.size;
      }
      if(!uniforms.uHouseField)continue;
      let used=0,high=0;
      for(let k=0;k<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);k++){
        const a=gl.getActiveAttrib(p,k);
        const first=gl.getAttribLocation(p,a.name),count=width(a.type)*a.size;
        attributes[a.name]=[first,count];used+=count;high=Math.max(high,first+count);
      }
      programs.push({name:shader.name,ok:!!gl.getProgramParameter(p,gl.LINK_STATUS),attributes,high,used,
        count:Object.values(uniforms).reduce((s,v)=>s+v,0),uniforms});
    }
    let reordered=0,errors=0,total=0;
    for(const {mesh,stream,matrices} of window.houseInitial??[]){
      const id=(a,i)=>a[i*4]+65536*a[i*4+1];
      const slots=new Map();
      for(let i=0;i<stream.length/4;i++)slots.set(id(stream,i),i);
      const current=mesh.geometry.attributes.houseChart.array;
      for(let i=0;i<current.length/4;i++){
        total++;
        const j=slots.get(id(current,i));
        if(i!==j)reordered++;
        for(let k=0;k<16;k++)if(mesh.instanceMatrix.array[16*i+k]!==matrices[16*j+k]){errors++;break}
      }
    }
    return {programs,limit:app.depot.maxTextures,maxAttributes:gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
      reordered,total,errors,error:gl.getError()};
  });
  await writeFile(out+'/report.json',JSON.stringify({status,views,audit},null,2));
  console.log({programs:audit.programs.length,samplers:Math.max(0,...audit.programs.map(p=>p.count)),max:audit.limit,
    attributes:Math.max(0,...audit.programs.map(p=>p.high)),cap:audit.maxAttributes,reordered:audit.reordered,
    errors:audit.errors,glError:audit.error});
  assert.equal(audit.error,0);assert.deepEqual(errors,[]);
  if(lit){
    assert.ok(audit.programs.length>0&&audit.programs.every(p=>p.ok&&p.high<=16&&p.count<=audit.limit));
    assert.equal(audit.errors,0);
    assert.equal(audit.total,status.attached);
    assert.ok(audit.reordered>0);
  }else assert.equal(audit.programs.length,0);
}finally{
  await writeFile(out+'/console.txt',log.join('\n'));
  await browser.close();
}

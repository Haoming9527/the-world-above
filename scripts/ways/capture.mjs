import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
const out=process.argv[2]||'../private/geography/ways/test';
const opts=JSON.parse(process.argv[3]||'{}');
const views=opts.views??{
  glide:{eye:[83,-2.7,1.62],aim:[98,-1.65,1.42],hour:6.3},
  turn:{eye:[178,2.91,1.62],aim:[180,5.15,.984],hour:11},
  river:{eye:[178,74,1],aim:[132,0,1],hour:17.7}
};
await mkdir(out,{recursive:true});
const url=(opts.url??'http://127.0.0.1:5527/')+'scripts/ways/fixture.html?'+(opts.query??'q=2&east');
const {browser,page,errors}=await launch({url,width:opts.w??1440,height:opts.h??810,debug:!!opts.debug,touch:opts.touch,wait:false});
try{
  await page.waitForFunction(()=>window.app,{}, {timeout:30000});
  const info=await page.evaluate(()=>{
    const a=window.app;
    const gl=a.renderer.getContext();
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    return {gpu:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):null,
      compileMs:a.compileMs,stats:a.ways.stats};
  });
  console.log(info);
  const capture={};
  for(const [id,shot] of Object.entries(views)){
    const [data,result]=await page.evaluate(shot=>{
      const a=window.app,{renderer,ways}=a;
      if(shot.before)Function(shot.before)();
      // First traverse distance thresholds and allocate lazily built pieces.
      a.render({...shot,probe:false});
      let calls=0,tris=0,verts=0,all=0;
      const buffers=new Set();
      const undo=[];
      ways.group.traverse(o=>{
        if(!o.isMesh)return;
        for(const b of [...Object.values(o.geometry.attributes),o.geometry.index,o.instanceMatrix,o.instanceColor]){
          if(b?.array&&!buffers.has(b.array)){all+=b.array.byteLength;buffers.add(b.array)}
        }
        const before=o.onBeforeRender;
        undo.push(()=>{o.onBeforeRender=before});
        o.onBeforeRender=function(r,s,c,g,...rest){
          before.call(this,r,s,c,g,...rest);
          if(c!==a.camera)return;
          calls++;
          const n=o.isInstancedMesh?o.count:g.instanceCount??1;
          tris+=n*((g.index?.count??g.attributes.position.count)/3);
          verts+=n*g.attributes.position.count;
        };
      });
      a.render(shot);
      for(const reset of undo)reset();
      const data=renderer.domElement.toDataURL('image/png');
      return [data,{calls,tris,verts,arraysBytes:all,active:ways.stats.active,detailed:ways.stats.detailed,glError:renderer.getContext().getError()}];
    },shot);
    capture[id]=result;
    console.log(id,result);
    await writeFile(out+'/'+id+'.png',Buffer.from(data.split(',')[1],'base64'));
  }
  await writeFile(out+'/report.json',JSON.stringify({info,views,capture,errors},null,2));
}finally{await browser.close()}
if(errors.length)throw Error(errors.join('\n'));

// For each input frame, compare multiple histories on identical fresh
// radiance and motion. Every eighth frame, stop only the physical clock
// while tracing a grid of independent rays through the same water.
import {walk} from './walk.mjs';
import {resolve} from 'node:path';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const root=resolve(process.argv[2]??'../pulse');
const {devices=['desktop','touch'],n=6,frames=32,every=8,footprint='display',noGuard=false}=JSON.parse(process.argv[3]||'{}');
assert.ok(Number.isInteger(n)&&n>=2&&n<=16&&frames>=1&&every>=1);
assert.ok(['display','live','subcell'].includes(footprint));
for(const mode of devices){
  const folder=resolve(root,mode);
  const prepare=(page,profile)=>page.evaluate(async config=>{
    const bundle=await import('/scripts/optics/ray-bundle.js');
    const {screenPass,hdrTarget}=await import('/src/view/film.js');
    const {renderer:r,canvas,view,time}=app;
    const box=config.touch?[225,736,123,93]:[973,904,184,102];
    const arms={},original=r.render;
    let step=0,water=null;
    const width={value:1};
    r.render=function(mesh,eye){
      const u=mesh.material?.uniforms;
      // The reference integrates at final display size. On a supersampled
      // raster, the water's unresolved wave band has a different cutoff.
      // Probe this separately from the sensor's subpixel sampling.
      if(config.footprint!=='display'&&u?.canalWaves&&mesh.material.fragmentShader.includes('float footprint=max')){
        if(!water){
          water=mesh.material;
          const key='2.*uLens.y*t/uSize.y';
          if(!water.fragmentShader.includes(key))throw Error('Water sampling width changed');
          water.fragmentShader='uniform float probeWidth;\n'+water.fragmentShader.replace(key,'probeWidth*'+key);
          water.uniforms.probeWidth=width;
          water.needsUpdate=true;
        }
        if(water!==mesh.material)throw Error('Multiple water materials');
      }
      if(u?.uMemory&&u?.uPreviousClip){
        const target=this.getRenderTarget();
        if(!step){
          const shader=mesh.material.fragmentShader.replace('varying vec2 vT;','');
          const look=/weight\/=1\.\+\d+\.\*smoothstep\(1\.5,3\.5,bright\)\*jump\*jump;/;
          if(!look.test(shader))throw Error('Unknown history filter');
          for(const gain of ['fresh',0,1,2,6,15]){
            const v={...u,uPrevious:{value:null}};
            if(gain==='fresh')v.uMemory={value:0};
            const frag=gain==='fresh'?shader:shader.replace(look,'weight/=1.+'+gain+'.*smoothstep(1.5,3.5,bright)*jump*jump;');
            const pair=[0,1].map(()=>hdrTarget(r,target.width,target.height,0,false));
            arms[gain]={pair,pass:screenPass(v,frag),v};
          }
        }
        const result=original.call(this,mesh,eye);
        // Bypass the dispatch hook when replaying the exposure pass.
        this.render=original;
        try{
          for(const branch of Object.values(arms)){
            const {pair,pass,v}=branch;
            v.uPrevious.value=pair[step%2].texture;
            branch.out=pair[(step+1)%2];
            pass.draw(r,branch.out);
          }
          step++;
        }finally{
          this.render=hook;
          this.setRenderTarget(target);
        }
        return result;
      }
      return original.call(this,mesh,eye);
    };
    const hook=r.render;
    const status=bundle.prepare(app,{...config,sampleBox:box});
    status.footprint=config.footprint;
    status.laminate=!config.noGuard;
    window.approach=()=>{
      for(let i=Math.round(.4*config.hz);i<config.until-1;i++)app.step(1/config.hz);
      time.snap=false;
      return {state:bundle.settings(),error:r.getContext().getError()};
    };
    window.plates=async k=>{
      if(!k)app.step(1/config.hz);
      else{
        time.elapsed+=1/config.hz;
        app.draw(1/config.hz);
      }
      const prefix='f'+k+'-';
      const glow=view.u.uScattered.value.renderTarget;
      const record={...bundle.settings(),index:k,glow:[glow.width,glow.height],step};
      const queue=[];
      const save=(name,data)=>queue.push(bundle.save(prefix+name,data));
      const live=view.u.uResolved.value.renderTarget;
      save('live.f16',bundle.read(live,box));
      for(const [tag,arm]of Object.entries(arms))save(tag+'.f16',bundle.read(arm.out,box));
      save('glow.f16',bundle.read(glow,[0,0,glow.width,glow.height]));
      const [x,y,w,h]=box;
      const output=new Uint8Array(4*w*h),gl=r.getContext();
      gl.readPixels(x,canvas.height-h-y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,output);
      save('screen.rgba',output);
      await Promise.all(queue);
      if(k%config.every===0){
        if(config.footprint!=='display'&&!water)throw Error('Missing water pass');
        if(config.footprint==='live')width.value=status.h/status.raster[1];
        if(config.footprint==='subcell')width.value=1/config.reference;
        const info=await bundle.measure(prefix);
        info.water=width.value;
        width.value=1;
        if(info.gl||info.n!==config.reference**2)throw Error('Aperture integration error');
        record.reference=info;
      }
      if(gl.getError())throw Error('Camera GL error');
      return record;
    };
    return status;
  },{...profile,reference:n,every,footprint,noGuard});
  const {page,browser,initial,errors}=await walk(mode,folder,{prepare});
  const save=(name,object)=>writeFile(resolve(folder,name+'.json'),JSON.stringify(object));
  try{
    await save('status',initial);
    const approach=await page.evaluate(()=>window.approach());
    assert.equal(approach.error,0);
    console.log(mode,approach.state.eye,initial.raster);
    const movie=[];
    for(let k=0;k<frames;k++){
      const record=await page.evaluate(i=>plates(i),k);
      movie.push(record);
      if(record.reference){
        await save('f'+k+'-reference',record.reference);
        console.log(mode,k,record.step,record.reference.n);
      }
    }
    await save('clock',movie);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}

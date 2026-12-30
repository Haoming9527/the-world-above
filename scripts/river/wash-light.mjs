// Lock the actual camera, incident light and renderer. Compare the HDR
// river return with a single term removed. This uses a development server
// for module access. An optional earlier source tree adds a paired run.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {launch} from '../../tests/browser.mjs';
import {shadowGLSL} from '../../src/light/blocks.js';
import {minimumWakeSpeed} from '../../src/river/wake.js';
const control=process.env.CONTROL;
const previous=control?(await import(pathToFileURL(resolve(control,'src/river/light.js')))).waterFragment(shadowGLSL):null;
const touch=process.argv.includes('--touch');
const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?0:2);
const {page,browser,errors}=await launch({url,touch,width:touch?390:1920,height:touch?844:1080,dpr:touch?2:1});
try{
  const result=await page.evaluate(async ({old,touch})=>{
    const T=await import('/tests/engine.js');
    const {time,home,view,camera,user,settings,renderer:r}=app;
    if(view.target.texture.type!==T.HalfFloatType)return {skipped:'No half-float target'};
    const gl=r.getContext();
    settings.adaptive=false;
    time.snap=true;time.meter=false;time.rate=0;
    const dw=touch?499:1920,dh=1080;
    home.state.slide=1;
    view.resize(dw,dh,touch?1:0);
    if(touch){
      time.choose(6.301435185185126,0);time.elapsed=6.79166666666665;
      user.pose([-.67874911188,53.9905,-4.93280025],-.05665448,.18028174);
      view.u.uGain.value=2**.76605921;camera.fov=79;
    }else{
      time.choose(6.301421296296374,0);time.elapsed=6.74166666666665;
      user.pose([-.199519876,53.9905,-4.72858028],-.07403146,.17561771);
      view.u.uGain.value=2**.94199154;camera.fov=57.791186612;
    }
    camera.updateProjectionMatrix();
    const sheets=[];
    app.fleet.group.traverse(o=>{if(o.name==='Breaking sheets')sheets.push(o)});
    const variants=new Map();
    const render=r.render.bind(r);
    let mode='full',hulls;
    const param='HullWave hull=trailingWaves(sz,pixel,t);';
    r.render=(mesh,c)=>{
      if(mesh===app.scene&&c===camera&&(mode==='old'||mode==='sheet')){
        const keep=sheets.map(o=>o.visible);
        for(const item of sheets)item.visible=false;
        try{return render(mesh,c)}finally{sheets.forEach((item,i)=>item.visible=keep[i])}
      }
      const m=mesh.material;
      if(!m?.name?.startsWith('Tamarind River'))return render(mesh,c);
      const count=m.uniforms.vesselCount;
      if(!hulls){
        const {vesselPose,vesselHull}=m.uniforms;
        hulls=vesselPose.value.slice(0,count.value).map(({x,y},i)=>({
          s:x,z:y,speed:vesselHull.value[i].z
        }));
      }
      if(mode==='full'||mode==='sheet')return render(mesh,c);
      if(!variants.has(mode)){
        const field={drift:'hull.drift=vec2(0.);',slope:'hull.slope=vec2(0.);',
          height:'hull.height=0.;',foam:'hull.foam=0.;'}[mode];
        if(!m.fragmentShader.includes(param))throw Error('Hull shading entry point has moved');
        variants.set(mode,new T.ShaderMaterial({
          uniforms:m.uniforms,vertexShader:m.vertexShader,
          fragmentShader:mode==='old'?old:m.fragmentShader.replace(param,param+field),
          depthTest:m.depthTest,depthWrite:m.depthWrite,depthFunc:m.depthFunc,toneMapped:false,
          blending:m.blending,blendSrc:m.blendSrc,blendDst:m.blendDst,
          blendSrcAlpha:m.blendSrcAlpha,blendDstAlpha:m.blendDstAlpha
        }));
      }
      mesh.material=variants.get(mode);
      const n=count.value;
      if(mode==='old'&&touch)count.value=Math.min(n,3);
      try{return render(mesh,c)}finally{mesh.material=m;count.value=n}
    };
    const crops=touch?{
      heron:[2,802,69,22],egret:[99,783,61,21],front:[2,810,26,16],
      near:[71,801,70,25],far:[19,785,80,20],bank:[151,787,112,40],glitter:[285,783,92,108]
    }:{
      heron:[568,937,108,27],egret:[710,906,96,24],front:[563,944,42,19],
      near:[672,935,103,28],far:[561,907,151,22],bank:[815,907,115,36],glitter:[991,900,140,110]
    };
    const f=T.DataUtils.fromHalfFloat;
    function sample(id,regions=crops){
      mode=id;
      app.draw(0);
      const target=view.u.uFrame.value.renderTarget;
      const result={};
      for(const [name,box] of Object.entries(regions)){
        // Plate supersampling can differ between devices. Convert each
        // display crop to the actual scene-linear target.
        const [x,y,w,h]=box.map((v,i)=>Math.round(v*(i%2?target.height/dh:target.width/dw)));
        const rgba=new Uint16Array(w*h*4),luma=new Float32Array(w*h);
        r.readRenderTargetPixels(target,x,target.height-h-y,w,h,rgba);
        let sum=0,moment=0,maximum=0;
        for(let i=0;i<luma.length;i++){
          let j=i*4;
          const v=.2126*f(rgba[j])+.7152*f(rgba[j+1])+.0722*f(rgba[j+2]);
          if(!Number.isFinite(v))throw Error('Non-finite optical sample');
          luma[i]=v;sum+=v;moment+=v*(x+(i%w));maximum=Math.max(v,maximum);
        }
        result[name]={luma,mean:sum/(w*h),centre:moment/sum,maximum};
      }
      return result;
    }
    function compare(a,b){
      const result={};
      for(const name in a){
        const x=a[name],y=b[name],p=x.luma,q=y.luma;
        let delta=0,active=0,peak=0;
        for(let i=0;i<p.length;i++){
          const d=Math.abs(p[i]-q[i]);
          delta+=d*d;peak=Math.max(d,peak);active+=d>1e-4;
        }
        result[name]={rms:Math.sqrt(delta/p.length),changed:active,peak,
          mean:y.mean,centre:y.centre,max:y.maximum};
      }
      return result;
    }
    // A single extreme glint can move several pixels between samples.
    // Lock the light, advance only mechanics, and measure the entire crop.
    function sequence(frames){
      const regions={glitter:crops.glitter,near:crops.near,far:crops.far};
      const data={old:[],full:[]},dt=touch?1/30:1/60;
      for(let i=0;i<frames;i++){
        if(i)time.elapsed+=dt;
        for(const id of Object.keys(data))data[id].push(sample(id,regions));
      }
      const output={frames,dt};
      for(const [id,run] of Object.entries(data)){
        const out=output[id]={};
        for(const name in regions){
          const samples=run.map(frame=>frame[name]);
          const size=samples[0].luma.length;
          const all=new Float32Array(frames*size);
          let mean=0,centre=0,change=0;
          for(let i=0;i<frames;i++){
            const {luma,centre:x,mean:y}=samples[i];
            all.set(luma,size*i);centre+=x*y;mean+=y;
            if(i)for(let j=0;j<size;j++)change+=(luma[j]-samples[i-1].luma[j])**2;
          }
          all.sort();
          const quantile=q=>all[Math.floor((all.length-1)*q)];
          out[name]={mean:mean/frames,centre:centre/mean,p99:quantile(.99),
            p999:quantile(.999),max:all.at(-1),stepRms:Math.sqrt(change/((frames-1)*size))};
        }
      }
      return output;
    }
    try{
      sample('full');sample('full');
      const baseline=sample('full'),tests={};
      for(const id of ['full','height','slope','drift','foam','sheet',...(old?['old']:[])]){
        tests[id]=compare(baseline,sample(id));
      }
      return {tests,hulls,display:[r.domElement.width,r.domElement.height],series:old?sequence(18):undefined,error:gl.getError(),size:[view.target.width,view.target.height]};
    }finally{for(const m of variants.values())m.dispose();r.render=render}
  },{old:previous,touch});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify(result,null,2));
  if(!result.skipped){
    assert.equal(result.error,0);
    assert.deepEqual(result.display,[touch?499:1920,1080]);
    // Both passing ferries must keep a slot on the compact tier even
    // though the two closest hulls at this moment are moored.
    for(const z of [-270,-306])assert(result.hulls.some(h=>Math.abs(h.z-z)<1&&h.speed>8));
    if(touch){
      assert(result.hulls.filter(h=>h.speed>minimumWakeSpeed).length<=3);
      assert.equal(result.hulls.filter(h=>h.speed<=minimumWakeSpeed).length,2);
    }
    const {tests}=result;
    for(const key of ['heron','egret','near','far']){
      for(const term of ['height','slope','drift','foam',...(touch?[]:['sheet'])])assert(tests[term][key].rms>tests.full[key].rms,
        term+' must reach '+key+' above repeat noise');
    }
  }
}finally{await browser.close()}

// Integrate a distant view of the animated panels in a black calibration
// volume. Use the installed motion, UVs, depth pass, albedo and absorption.
// World occluders are excluded. The path tracer handles those separately.
import {launch} from '../../../tests/browser.mjs';
import {writeFile} from 'node:fs/promises';

const {browser,page,errors}=await launch({
  url:new URL('?freeze',process.env.WORLD_URL??'http://127.0.0.1:5178/').href
});
try{
  const measurements=await page.evaluate(async({resolution,check})=>{
    const T=await import('/tests/engine.js');
    const {renderer:r,home,rig,user}=window.app;
    const rt=new T.WebGLRenderTarget(resolution,resolution,{type:T.HalfFloatType});
    const buf=new Uint16Array(resolution*resolution*4);
    const half=Float32Array.from({length:65536},(_,i)=>T.DataUtils.fromHalfFloat(i));
    const gl=r.getContext();
    const original=r.getRenderTarget();
    r.setRenderTarget(rt);
    r.setClearColor(0,0);
    r.autoClear=true;
    const D=149,field=4.32;
    const camera=new T.PerspectiveCamera(360/Math.PI*Math.atan(.5*field/D),1,D-4,D+4);
    function measure(curve,sign){
      const sheet=home.room.getObjectByName(curve+' curtain');
      const pre=sheet.parent.children.find(o=>o.geometry===sheet.geometry&&o!==sheet);
      const scene=new T.Scene();
      const m=sheet.material.clone();
      m.customProgramCacheKey=()=>curve+'-solo';
      m.onBeforeCompile=function(shader,renderer){
        sheet.material.onBeforeCompile.call(m,shader,renderer);
        const f=shader.fragmentShader;
        const emit=f.indexOf('outgoingLight=colour*finish*floorShade*cover*');
        const last=f.indexOf('#include <opaque_fragment>',emit);
        if(emit<0||last<0||!f.includes('penumbra=getShadowMask();'))throw Error('fabric program');
        shader.fragmentShader=(f.slice(0,emit)+'outgoingLight=colour*finish*floorShade*cover*solar;\n'+
          f.slice(last)).replace('penumbra=getShadowMask();','penumbra=1.;');
      };
      for(const source of [pre,sheet]){
        source.updateWorldMatrix(true,false);
        const o=new T.Mesh(source.geometry,source===pre?pre.material:m);
        o.matrix.copy(source.matrixWorld);
        o.matrixAutoUpdate=false;
        o.renderOrder=source.renderOrder;
        scene.add(o);
      }
      const values=[];
      const angles=Array.from({length:check?16:17},(_,i)=>(check?-75:-80)+i*10);
      for(const hour of [6.3,7.93]){
        for(const fold of check?[0,.25,.5,.75,1]:[0,.5,1]){
          const clock=check?9.62:1.625;
          rig.set(hour,clock);
          home.state.gather=fold;home.state.lamps=false;
          home.update(clock,0,user);
          const sun=rig.uniforms.uSun.value,incident=rig.uniforms.uFlux.value.toArray();
          const span=(3.933-(sign<0?1.37:1.62))*(1-.61*fold);
          const aim=new T.Vector3(sign*(3.933-.5*span),55.455,-3.412);
          for(const face of [-1,1])for(const pitch of angles)for(const yaw of angles){
            const h=yaw*Math.PI/180,v=pitch*Math.PI/180;
            const ray=new T.Vector3(Math.sin(h)*Math.cos(v),Math.sin(v),face*Math.cos(h)*Math.cos(v));
            camera.position.copy(aim).addScaledVector(ray,-D);
            camera.lookAt(aim);
            r.render(scene,camera);
            r.readRenderTargetPixels(rt,0,0,resolution,resolution,buf);
            let n=0,passage=0,peak=0;
            const flux=[0,0,0];
            for(let j=0;j<buf.length;j+=4){
              const alpha=half[buf[j+3]];
              if(!alpha)continue;
              n++;passage+=1-alpha;
              for(let c=0;c<3;c++)flux[c]+=half[buf[j+c]];
              peak=Math.max(peak,half[buf[j]]);
            }
            const radiance=flux.map((x,i)=>x/n/incident[i]);
            if(n<28||!radiance.every(Number.isFinite)||gl.getError())throw Error('invalid swatch '+[n,...flux]);
            values.push({curve,face,hour,fold,clock,yaw,pitch,sun:sun.toArray(),incident,
              ray:ray.toArray(),axis:ray.dot(sun),n,area:n*(field/resolution)**2,
              transmission:passage/n,radiance,peak:peak/incident[0]});
          }
        }
      }
      m.dispose();
      return values;
    }
    const samples=[...measure('West',-1),...measure('East',1)];
    r.setRenderTarget(original);
    rt.dispose();
    return samples;
  },{check:process.argv.includes('--check'),resolution:Number(process.env.RESOLUTION||320)});
  if(errors.length)throw Error(errors.join('\n'));
  await writeFile(process.argv[2],JSON.stringify(measurements));
  console.log('Angular samples',measurements.length,'resolution',process.env.RESOLUTION||320);
  for(const r of measurements)if(!r.yaw&&r.pitch===10&&r.hour<7){
    console.log(r.curve,r.face,r.fold,r.radiance.map(v=>v.toFixed(5)),r.transmission.toFixed(5),r.area.toFixed(5));
  }
}finally{await browser.close()}

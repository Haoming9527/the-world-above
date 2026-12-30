import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,browser,errors}=await launch({url:null,width:256,height:256});
try{
  const url=new URL('reveal.html',process.env.WORLD_URL||'http://127.0.0.1:5178/');
  await page.route(url.href,r=>r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,">'}));
  await page.goto(url.href);
  const records=await page.evaluate(async()=>{
    const T=await import('/tests/engine.js');
    const {lightRig}=await import('/src/base/day.js');
    const {solar}=await import('/src/light/solar.js');
    const {depthLayer}=await import('/src/light/rigid.js');
    const {castJamb,pierDepth}=await import('/src/home/jamb.js');
    const rig=lightRig(),scene=new T.Scene(),renderer=new T.WebGLRenderer();
    const sun=solar(scene,renderer,rig,2);
    const camera=new T.OrthographicCamera(-1,1,1,-1,.1,15);
    camera.position.set(0,55.5,1);
    camera.lookAt(0,55.5,-3.5);
    const width=320,height=192;
    const rt=new T.WebGLRenderTarget(width,height);
    renderer.setRenderTarget(rt);
    const pixels=new Uint8Array(width*height*4);
    const assembly=new T.Group();
    assembly.position.y=54;
    scene.add(assembly);
    const pier=castJamb(assembly,new T.MeshStandardMaterial(),-1);
    pier.layers.set(depthLayer);
    const under=pierDepth(assembly);
    const mat=new T.MeshStandardMaterial({color:0xffffff});
    mat.onBeforeCompile=s=>{
      s.vertexShader=s.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n gl_Position=vec4(uv*2.-1.,0.,1.);');
      s.fragmentShader=s.fragmentShader.replace('#include <shadowmap_pars_fragment>',
        '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
        .replace('#include <opaque_fragment>','outgoingLight=vec3(getShadowMask());\n#include <opaque_fragment>');
    };
    const probe=new T.Mesh(new T.PlaneGeometry(1,1),mat);
    probe.receiveShadow=true;probe.frustumCulled=false;
    scene.add(probe);
    const fixture=[
      ['return',-4.2,-3.533,.098,Math.PI/2,0],
      ['face',-4.09,-4.202,.26,Math.PI,1],
      ['edge',-3.93,-3.892,.56,Math.PI/2,1]
    ];
    const out=[];
    for(const method of ['back','both','core']){
      pier.material.shadowSide=method==='both'?T.DoubleSide:T.BackSide;
      under.visible=method==='core';
      for(const tier of [0,1,2,3]){
        sun.setQuality(tier);
        for(const hour of [6.3,6.83,7.4,7.7,7.94]){
          rig.set(hour);sun.update();
          for(const [name,x,z,w,angle,reference] of fixture){
            probe.position.set(x,55.5,z);
            probe.scale.set(w,2.28,1);
            probe.rotation.y=angle;
            probe.updateMatrix();
            renderer.render(scene,camera);
            renderer.readRenderTargetPixels(rt,0,0,width,height,pixels);
            let total=0,peak=0,count=0,miss=0;
            for(let i=0;i<pixels.length;i+=4){
              const delta=Math.abs(pixels[i]/255-reference);
              total+=delta;peak=Math.max(delta,peak);
              if(delta>.10)count++;
              if(delta>.50)miss++;
            }
            out.push({method,tier,hour,name,mean:total/(height*width),peak,count,miss});
          }
        }
      }
    }
    if(renderer.getContext().getError())throw Error('GL error');
    return out;
  });
  assert.deepEqual(errors,[]);
  for(const method of ['back','both','core'])for(const name of ['return','face','edge']){
    const recordsFor=records.filter(e=>e.method===method&&e.name===name);
    console.log(method,name,'average',recordsFor.reduce((s,r)=>s+r.mean,0)/recordsFor.length,
                'peak',Math.max(...recordsFor.map(r=>r.peak)),'bad',recordsFor.reduce((s,r)=>s+r.count,0),
                'miss',recordsFor.reduce((s,r)=>s+r.miss,0));
  }
  const totals=(method,name)=>records.filter(r=>r.method===method&&r.name===name)
    .reduce((s,r)=>s+r.count,0);
  // Positive controls. A receiver exactly at the backing plane picks up
  // light through the uncovered samples of the back-face depth comparison.
  assert.ok(totals('back','return')>100);
  assert.ok(totals('both','edge')>100);
  for(const row of records.filter(v=>v.method==='core')){
    assert.equal(row.miss,0);
    assert.ok(row.peak<.01,JSON.stringify(row));
  }
}finally{await browser.close()}

// A contact on the riverbed must not darken reflected light. Expose
// the exact pixels chosen by the river pass in a spare alpha channel.
// The test alters the current Playwright page only.
import {launch} from '../../tests/browser.mjs';
import {HalfFloatType} from 'three';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const angles={
  post:[[-51.93,-1.16,-328.37],[-51.96,-2.17,-329.18],11.08,0.749],
  timber:[[-56.36,-1.87,-328.5],[-55.8,-2.31,-329.83],10.5,0.747],
  shelf:[[-77,-0.58,-322],[-80,-0.84,-329],9.9,0.79],
  under:[[-76.9,-1.9,-323.9],[-79,-1.8,-327],10.9,0.76],
  harbor:[[-175.33,-0.81,-322.71],[-165.28,-0.74,-331.48],9.08,0.788],
  dock:[[-165,1.618,-332.49],[-165.31,-1.65,-331.31],7.33,0.891],
  boat:[[-135,0.33,-222],[-53,0.74,-334],8.35,0.8],
  wash:[[-298,1.51,-139.7],[-274,-2,-141.41],7.9,0.74],
  ford:[[-285,-1.63,-144.8],[-278,-2.16,-141.41],9.25,0.81],
  pond:[[218,-0.62,37],[222,-2.1,34],14.3,0.74],
  lido:[[142,1.85,13],[144,0.48,5.4],10.1,0.78],
  intake:[[-119,1.87,-87],[-117,0.36,-94],12.2,0.77],
  garden:[[59.57,1.677,-91.5],[56,1.147,-94.8],8.8,0.86],
  street:[[11.3,1.69,-39.4],[-2.88,1.3,-45],11.88,0.76],
  city:[[15,2.2,-69],[0,1.6,-114],7.15,1.1],
  limb:[[-81,1.6,-124],[-66,4,-101],11.35,0.69],
  night:[[35,0.32,-231],[-28,2,-332],21,2.3]
};
const site=process.env.LOCAL_URL||'http://127.0.0.1:5178/';
const touch=!!process.env.COMPACT;
const out=process.argv[2]?resolve(process.argv[2]):null;
if(out)await mkdir(out,{recursive:true});
const {browser,page,errors}=await launch({url:null,width:touch?499:1920,height:1080,touch,wait:false});
try{
  await page.goto(site+'?freeze&q='+(touch?0:2),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:180000});
  await page.evaluate(async halfFloatType=>{
    const {toXYZ,upAt}=await import('/src/base/space.js');
    const {camera,renderer,user,draw,time,view}=window.app;
    const old=renderer.renderBufferDirect;
    const control={value:1};
    let river=null,optical=false;
    const patched=new Set();
    renderer.renderBufferDirect=function(c,sc,g,m,o,pass){
      if(m.name==='Tamarind River · reflection and transmission')river=this.getRenderTarget();
      if(!patched.has(m)&&m.fragmentShader){
        patched.add(m);
        const mark='gl_FragColor=vec4(mix(source,c,fade),1.);';
        if(m.fragmentShader.includes(mark)){
          m.fragmentShader=m.fragmentShader.replace(mark,'gl_FragColor=vec4(mix(source,c,fade),0.);');
          m.needsUpdate=true;
        }
        if(m.fragmentShader.includes('if(column>.014){')){
          m.fragmentShader='uniform float testAware;\n'+m.fragmentShader.replace(
            'if(column>.014){','if(testAware>.5&&column>.014){');
          m.uniforms.testAware=control;
          m.needsUpdate=true;
          optical=true;
        }
      }
      return old.apply(this,arguments);
    };
    window.probe=({angle,save})=>{
      const [[s,h,z],target,hour,exposure]=angle;
      user.pose([s,h-1.62,z],0,0);
      upAt(s,camera.up);camera.lookAt(toXYZ(...target));camera.updateMatrixWorld(true);
      view.u.uGain.value=exposure;
      Object.assign(time,{hour,elapsed:17,snap:true,freeze:true});
      const gl=renderer.getContext(),w=gl.drawingBufferWidth,hg=gl.drawingBufferHeight,n=w*hg;
      draw(0);draw(0);
      function capture(mode){
        control.value=mode;
        draw(0);
        const raw=new Uint8Array(n*4);
        gl.readPixels(0,0,w,hg,gl.RGBA,gl.UNSIGNED_BYTE,raw);
        const png=save?renderer.domElement.toDataURL().split(',')[1]:null;
        return {raw,png};
      }
      const a=capture(0),b=capture(1);
      const wet=new Uint8Array(n);
      let covered=0,changed=0,outside=0,peak=0,peakAway=0,foreground=0;
      if(river&&river.texture===view.u.uFrame.value){
        const type=river.texture.type===halfFloatType?Uint16Array:Uint8Array;
        const rgba=new type(n*4);
        renderer.readRenderTargetPixels(river,0,0,w,hg,rgba);
        for(let i=0;i<n;i++)if(rgba[4*i+3]===0){wet[i]=1;covered++}
      }
      for(let i=0;i<n;i++){
        const j=i*4;
        const d=Math.max(Math.abs(a.raw[j]-b.raw[j]),Math.abs(a.raw[j+1]-b.raw[j+1]),Math.abs(a.raw[j+2]-b.raw[j+2]));
        if(!d)continue;
        changed++;peak=Math.max(peak,d);
        // The control views have dry land or a separate pool in the
        // lower half of the image. WebGL readback starts at the bottom.
        if(i<n*.5)foreground=Math.max(foreground,d);
        // The optical filter gathers a one-pixel neighbourhood.
        let adjacent=wet[i]===1;
        const x=i%w;
        if(!adjacent)for(let y=-1;y<=1&&!adjacent;y++){
          for(let dx=Math.max(-x,-1);dx<=Math.min(1,w-1-x);dx++)
            if(wet[i+y*w+dx])adjacent=true;
        }
        if(!adjacent){outside++;peakAway=Math.max(peakAway,d)}
      }
      return {stats:{covered,changed,peak,outside,peakAway,foreground,optical,error:gl.getError()},images:[a.png,b.png]};
    };
  },HalfFloatType);
  const stats={};
  for(const [name,angle] of Object.entries(angles)){
    const hit=await page.evaluate(data=>window.probe(data),{angle,save:!!out});
    stats[name]=hit.stats;
    if(out)for(const [i,image] of hit.images.entries())
      await writeFile(resolve(out,name+(i?'-after':'-before')+'.png'),Buffer.from(image,'base64'));
    console.log(name,JSON.stringify(hit.stats));
    assert.ok(hit.stats.optical);
    assert.equal(hit.stats.error,0);
    assert.ok(hit.stats.peakAway<=1,'Change outside water at '+name);
    if(['lido','intake','garden','street'].includes(name))
      assert.ok(hit.stats.foreground<=1,'Change in control foreground at '+name);
  }
  assert.ok(stats.post.covered>10000&&stats.post.peak>=3,'No response at submerged stake');
  assert.deepEqual(errors,[]);
  if(out)await writeFile(resolve(out,'results.json'),JSON.stringify(stats,null,2)+'\n');
}finally{await browser.close()}


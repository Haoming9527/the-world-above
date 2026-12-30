// Compare the projected opacity evaluated on actual receivers with the
// measured alpha from an independent camera looking towards the collector.
// The reference draws both original colour and depth passes in a black room.
import assert from 'node:assert/strict';
import {launch} from '../../../tests/browser.mjs';
import {resolve} from 'node:path';
import {writeFile} from 'node:fs/promises';
const touch=process.argv.includes('--touch');
const {browser,page,errors}=await launch({url:null,touch,width:touch?390:1280,height:touch?844:720});
try{
  if(process.env.FOLDER)await page.route(/\/light\/(?:index\.json|details\.bin|(?:compact\/)?(?:sky|sun|lamp|aux|fold)\.webp)(?:\?.*)?$/,async route=>{
    const path=new URL(route.request().url()).pathname.split('/light/')[1];
    await route.fulfill({path:resolve(process.env.FOLDER,path)});
  });
  const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
  await page.goto(new URL('?freeze&q='+(touch?0:3),base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,{}, {timeout:90000});
  const result=await page.evaluate(async()=>{
    const T=await import('/tests/engine.js');
    const {filterGLSL}=await import('/src/light/window-filter.js');
    const {renderer:r,home,rig,user,indirect}=window.app;
    const {filter}=indirect;
    const gl=r.getContext();
    const origin=new T.Vector3(0,55.47,-3.512);
    const original=r.getRenderTarget();
    const width=1152,height=512;
    const rt=new T.WebGLRenderTarget(width,height);
    const read=()=>{const b=new Uint8Array(width*height*4);
      r.readRenderTargetPixels(rt,0,0,width,height,b);return b};
    const visible=new T.Scene();
    for(const {cover,drape} of home.drape.faces){
      for(const source of [cover,drape]){
        source.updateWorldMatrix(true,false);
        const mesh=new T.Mesh(source.geometry,source.material);
        mesh.matrix.copy(source.matrixWorld);
        mesh.matrixAutoUpdate=false;
        mesh.renderOrder=source.renderOrder;
        visible.add(mesh);
      }
    }
    const camera=new T.OrthographicCamera(-4.5,4.5,2,-2,240,270);
    const screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const right=new T.Vector3(),up=new T.Vector3();
    const sun=rig.uniforms.uSun;
    const test=new T.ShaderMaterial({
      uniforms:{...filter.uniforms,sunInRoom:sun,right:{value:right},up:{value:up},
        centre:{value:origin},distanceFromScreen:{value:0}},
      vertexShader:`varying vec2 st;void main(){st=position.xy;gl_Position=vec4(st,0.,1.);}`,
      fragmentShader:`
        varying vec2 st;
        uniform vec3 right,up,centre,sunInRoom;
        uniform float distanceFromScreen;
        struct ReflectedLight{vec3 directDiffuse;vec3 directSpecular;};
        ${filterGLSL}
        void main(){
          vec3 p=centre+st.x*right+st.y*up;
          p+=sunInRoom*((centre.z-p.z)/sunInRoom.z-distanceFromScreen);
          ReflectedLight c=ReflectedLight(vec3(1.),vec3(1.));
          applyVeil(c,p);
          gl_FragColor=vec4(1.-c.directDiffuse.r,1.-c.directSpecular.r,0.,1.);
        }
      `
    });
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),test);
    quad.frustumCulled=false;
    const rows=[];
    r.setRenderTarget(rt);r.setClearColor(0,0);r.autoClear=true;
    for(const hour of [6.3,7.23,7.93,9.44])for(const g of [0,.25,.5,.75,1]){
      const clock=2.341+g*10;
      home.state.slide=g===.75?0:.789;
      home.state.gather=g;
      rig.set(hour,clock);home.update(clock,0,user);
      indirect.update(r);
      if(r.getRenderTarget()!==rt)throw Error('changed target');
      camera.position.copy(origin).addScaledVector(sun.value,-255);
      camera.lookAt(origin);
      right.set(4.5,0,0).applyQuaternion(camera.quaternion);
      up.set(0,2,0).applyQuaternion(camera.quaternion);
      r.render(visible,camera);
      const reference=read();
      test.uniforms.distanceFromScreen.value=.65;
      r.render(quad,screen);
      const actual=read();
      test.uniforms.distanceFromScreen.value=-.75;
      r.render(quad,screen);
      const outside=read();
      let n=0,ref=0,trans=0,inside=0,mae=0,slip=0,gap=0,error=0,behind=0;
      for(let i=0;i<reference.length;i+=4){
        const a=reference[i+3]/255,b=actual[i]/255;
        ref+=a;trans+=b;
        if(a>0){
          n++;inside+=1-b;mae+=Math.abs(a-b);
          if(b<.36)slip++;
        }else if(b>.36)gap++;
        error+=Math.abs(actual[i]-actual[i+1]);
        behind+=outside[i];
      }
      if(gl.getError()||!n||!trans||!ref)throw Error('Empty reference');
      rows.push({hour,g,n,through:1-ref/n,estimate:inside/n,bias:trans/ref-1,
        abs:mae/n,edge:(slip+gap)/n,behind,error});
    }
    r.setRenderTarget(original);
    return {map:[filter.target.width,filter.target.height],rows};
  });
  console.log(result.map);
  console.table(result.rows.map(v=>Object.fromEntries(Object.entries(v).map(([k,x])=>[k,+x.toFixed(5)]))));
  if(process.env.OUT)await writeFile(process.env.OUT,JSON.stringify(result,null,2));
  assert.deepEqual(errors,[]);
  for(const v of result.rows){
    assert.equal(v.behind,0);
    assert.equal(v.error,0);
    assert.ok(Math.abs(v.bias)<.025);
    assert.ok(v.abs<.05&&v.edge<.02);
  }
}finally{await browser.close()}

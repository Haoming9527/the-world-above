// The quay and the outer valley use the same texel addresses at different
// scales. Read both in the vertex shader, including the first balcony view.
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {launch} from './browser.mjs';

const server=await createServer({configFile:false,server:{host:'127.0.0.1',hmr:false,watch:null}});
await server.listen(0);
let browser;
try{
  const session=await launch({url:null});
  browser=session.browser;
  const {page,errors}=session;
  await page.route('**/__terrain',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}));
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__terrain');
  const rows=await page.evaluate(async()=>{
    const T=await import('/tests/engine.js');
    const {surveys,relief}=await import('/src/land/survey.js');
    const {surfaceGLSL}=await import('/src/land/relief.js');
    const {land,quay}=await surveys({loader:new T.TextureLoader()});
    const sites=[[-140,-120],[0,-120],[140,-120],[0,-220],[0,0],[-104,88],[492,-534],[-582,648]];
    const renderer=new T.WebGLRenderer();
    if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('Float readback required');
    const target=new T.WebGLRenderTarget(sites.length,1,{type:T.FloatType,depthBuffer:false});
    const material=new T.ShaderMaterial({
      uniforms:{uDEM:{value:land.map}},depthTest:false,depthWrite:false,
      vertexShader:`
        ${relief}
        ${surfaceGLSL}
        varying vec4 heights;
        void main(){
          vec2 quay=position.xy;
          vec2 uv=(quay+768.)/2048.;
          vec2 valley=scaleSurvey*(uv-.5);
          heights=vec4(surfacePoint(quay,projectSurvey(quay),1./2048.),highPoint(quay),
                       surfacePoint(valley,uv,1./2048.),highPoint(valley));
          gl_Position=vec4((2.*float(gl_VertexID)+1.)/${sites.length}.-1.,0.,0.,1.);
          gl_PointSize=1.;
        }`,
      fragmentShader:'varying vec4 heights; void main(){gl_FragColor=heights;}'
    });
    const mesh=new T.Points(new T.BufferGeometry().setFromPoints(sites.map(([x,z])=>new T.Vector3(x,z,0))),material);
    mesh.frustumCulled=false;
    renderer.setRenderTarget(target);
    renderer.render(mesh,new T.Camera());
    const pixels=new Float32Array(sites.length*4);
    renderer.readRenderTargetPixels(target,0,0,sites.length,1,pixels);
    if(renderer.getContext().getError())throw Error('Terrain readback failed');
    // Independent of the GPU packing, including changes made by bank grading.
    return sites.map(([x,z],i)=>{
      const height=sheet=>T.DataUtils.fromHalfFloat(T.DataUtils.toHalfFloat(sheet.values[x+768+(z+768)*sheet.w]));
      return {x,z,quay:height(quay),valley:height(land),gpu:[...pixels.slice(i*4,i*4+4)]};
    });
  });
  assert.deepEqual(errors,[]);
  for(const {x,z,quay,valley,gpu} of rows){
    assert.notEqual(quay,valley,'Choose a texel that distinguishes the two surveys');
    for(const [i,h] of [quay,quay,valley,valley].entries()){
      // Explicit fetches are at exact grid points. Linear filtering can
      // round the result by one half-float step near a high summit.
      const tolerance=i%2?Math.max(.01,2**(Math.floor(Math.log2(Math.abs(h)))-10)):.001;
      assert.ok(Math.abs(gpu[i]-h)<=tolerance,`(${x},${z}) ${i<2?'quay':'valley'} ${i%2?'filtered':'vertex'} expected ${h} m, got ${gpu[i]} m`);
    }
  }
  console.log(rows.length*4,'vertex-stage terrain heights verified');
}finally{await browser?.close();await server.close()}

// Resolve the geometric surface in the installed bedroom before exposure.
// The material's own filtered coverage is read at the actual opening pose.
import {launch} from '../../tests/browser.mjs';
import assert from 'node:assert/strict';

const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q=2';
const {page,browser,errors}=await launch({width:1920,height:1080,dpr:1,url});
try{
  const result=await page.evaluate(()=>{
    const {renderer,view,home,user,time,settings}=app;
    settings.freeze=false;
    settings.adaptive=false;
    settings.reduce=false;
    app.display.resize();
    time.meter=true;
    time.snap=true;
    user.reset();
    app.draw(0);
    time.snap=false;
    time.rate=1;
    for(let i=0;i<24;i++)app.step(1/60);
    const m=home.room.getObjectByName('Garden • pachira').material;
    if(!m.defines.ANCHOR_LIGHTS)throw Error('Room receiver data missing');
    const build=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-wake-coverage';
    m.onBeforeCompile=function(shader,renderer){
      build.call(this,shader,renderer);
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=vec3(mainRib,lateral,flecks);
        #include <opaque_fragment>
        gl_FragColor.a=100.*blade;`);
    };
    m.needsUpdate=true;
    app.draw();
    const {width,height}=view.target;
    const raw=new Uint16Array(width*height*4);
    renderer.readRenderTargetPixels(view.target,0,0,width,height,raw);
    const half=x=>x<1024?x*2**-24:(1+(x&1023)/1024)*2**((x>>>10)-15);
    const channels=[0,0,0];
    let pixels=0;
    for(let i=0;i<raw.length;i+=4){
      // Reject uncovered MSAA samples and all opaque or stalk surfaces.
      if(half(raw[i+3])<99)continue;
      pixels++;
      for(let j=0;j<3;j++)if(half(raw[i+j])>.10)channels[j]++;
    }
    return {width,height,pixels,channels,gl:renderer.getContext().getError()};
  });
  console.log('Pachira pixels above 10% coverage (primary, secondary, fleck)',result);
  assert.deepEqual(errors,[]);
  assert.equal(result.gl,0);
  assert.deepEqual([result.width,result.height],[1920,1080]);
  const [rib,secondary,fleck]=result.channels;
  assert.ok(result.pixels>13000&&rib>1000&&secondary>600,'Missing canopy or veins');
  assert.ok(fleck>5&&fleck<.025*result.pixels,'Marks should be sparse and visible');
}finally{await browser.close()}

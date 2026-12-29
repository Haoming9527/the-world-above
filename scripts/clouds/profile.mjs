// Usage and definitions are in docs/clouds.md. Start the local site first.
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launch} from '../../tests/browser.mjs';

const directory=process.argv[2]||'cloud-profile';
const samples=Number(process.argv[3]??52);
if(!Number.isInteger(samples)||samples<0||samples>512)
  throw Error('Expected 0 to 512 samples per quality setting');
const url=new URL(process.env.WORLD_URL||'http://127.0.0.1:5178/');
url.search='?freeze&q=3';

// Arc, altitude, axial position (metres at the eye), yaw and pitch (degrees),
// solar hour and elapsed wind time (seconds). Order matches the published table.
const poses={
  rail:     [.245,55.62,-4.866,1.776169,.145*180/Math.PI,6.3,17],
  above:    [.24,55.62,-6.13,-2.73,30,6.3],
  late:     [.245,55.62,-5.72,10.1,4.6,12],
  sideWarm: [-1662,1251,-1945,6,-8,6.37],
  bank:     [-637,993,-1856,-19.88,3,6.72],
  air:      [15,1100,-1600,-33,-8,8.3],
  glider:   [-1752,1245,-2168,14.6,-13.34,8.21],
  top:      [0,2260,-6.1,16,-30,11.3],
  tangent:  [0,925,0,0,0,8.7],
  sunset:   [197,55.6,-350,177,19,17.7],
  night:    [.18,55.61,-6.1,12,25,22.1]
};

function capture([s,h,z,yaw,pitch,hour,elapsed=1.625]){
  const {user,camera,view,time,draw,home,renderer}=window.app;
  const d=Math.PI/180;
  view.emulsion?.reset();
  user.pose([s,h-1.62,z],-yaw*d,pitch*d,1.62);
  home.state.slide=1;
  Object.assign(time,{hour,elapsed,snap:true,meter:true,freeze:true});
  user.align(0,true);
  draw(0);
  draw(0);
  if(renderer.getContext().getError())throw Error('WebGL error during capture');
  return {png:renderer.domElement.toDataURL('image/png'),eye:camera.position.toArray()};
}

async function profile(count){
  const {camera,clouds,rig,time,renderer,view}=window.app;
  const gl=renderer.getContext(),timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!timer||!count)return [];
  const results=[];
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  // Keep the camera and scene depth unchanged between cloud renders.
  for(let quality=0;quality<4;quality++){
    const queries=[];
    let texture;
    for(let i=-10;i<0;i++){
      rig.set(time.hour,time.elapsed+i/60);
      texture=clouds.render(camera,view.target,quality);
    }
    gl.flush();
    await wait(35);
    gl.getParameter(timer.GPU_DISJOINT_EXT);
    try{
      for(let i=0;i<count;i++){
        rig.set(time.hour,time.elapsed+i/60);
        const q=gl.createQuery();
        gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
        clouds.render(camera,view.target,quality);
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        queries.push(q);
        if(i%8===7)await wait(3);
      }
      gl.flush();
      const end=performance.now()+15000;
      while(!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE)){
        if(gl.isContextLost()||performance.now()>end)throw Error('GPU query timed out');
        await wait(10);
      }
      if(gl.getParameter(timer.GPU_DISJOINT_EXT))throw Error('Disjoint GPU timer. Repeat the run.');
      const ms=queries.map(q=>gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
      if(gl.getError()||!ms.every(Number.isFinite))throw Error('Invalid GPU sample');
      const sorted=[...ms].sort((a,b)=>a-b);
      const p=f=>sorted[Math.round(f*(count-1))];
      results.push({quality,width:texture.image.width,height:texture.image.height,p50:p(.5),p95:p(.95),ms});
    }finally{
      for(const q of queries)gl.deleteQuery(q);
    }
  }
  return results;
}

await mkdir(directory,{recursive:true});
const {browser,page,errors}=await launch({url:url.href,width:1920,height:1080});
try{
  const device=await page.evaluate(()=>{
    const {renderer,view}=window.app;
    const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
    return {gpu:gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
      reversed:renderer.capabilities.reversedDepthBuffer,
      width:view.target.width,height:view.target.height,agent:navigator.userAgent};
  });
  console.log(device);
  const rows=[];
  for(const [name,pose] of Object.entries(poses)){
    const {png,eye}=await page.evaluate(capture,pose);
    await writeFile(join(directory,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
    const tiers=await page.evaluate(profile,samples);
    rows.push({name,pose,eye,tiers});
    console.log(name,tiers.map(v=>v.p50.toFixed(3)).join(' '));
  }
  if(samples&&!rows[0].tiers.length)console.warn('Timer extension unavailable. Saved images only.');
  const mean=rows[0].tiers.map((_,q)=>rows.reduce((s,r)=>s+r.tiers[q].p50,0)/rows.length);
  console.log('Mean of medians (ms)',mean.map(x=>x.toFixed(3)).join(' '));
  const report={device,samples,rows,mean,errors};
  await writeFile(join(directory,'profile.json'),JSON.stringify(report,null,2)+'\n');
  if(errors.length)throw Error(errors.join('\n'));
}finally{
  await browser.close();
}

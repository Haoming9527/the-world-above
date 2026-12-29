import assert from 'node:assert/strict';
import {resolve} from 'node:path';

/** Exercise the installed field on actual hardware and simulated 16-unit tiers. */
export async function stage(page,{limited=false,skip=false}={}){
  // Load measured trial plates into this browser without touching the
  // installed asset set. Only intercept this small list of known files.
  for(const [mount,root,files] of [
    ['peninsula',process.env.PENINSULA_DIR,['field.webp','field.json']],
    ['light/square',process.env.YARD_DIR,['space0.webp','space1.webp','stone0.webp','stone1.webp','probe.json']]
  ])if(root){
    for(const prefix of ['', 'compact/'])for(const file of files){
      if(file==='field.json'&&prefix)continue;
      const path=resolve(root,prefix+file);
      await page.route('**/'+mount+'/'+prefix+file,route=>route.fulfill({path}));
    }
  }
  if(process.env.HOUSING_DIR)for(const tier of ['full','compact']){
    for(const item of ['sun.bin','sun.json']){
      const path=resolve(process.env.HOUSING_DIR,tier,item);
      await page.route('**/peninsula/houses/'+tier+'/'+item,route=>route.fulfill({path}));
    }
  }
  if(limited)await page.addInitScript(()=>{
    const p=WebGL2RenderingContext.prototype,get=p.getParameter;
    p.getParameter=function(id){
      const v=get.call(this,id);
      if(id===this.MAX_TEXTURE_IMAGE_UNITS||id===this.MAX_VERTEX_TEXTURE_IMAGE_UNITS)return Math.min(v,16);
      if(id===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return Math.min(v,32);
      return v;
    };
  });
  if(skip)await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch();
    const source=await response.text();
    const only=[
      ',peninsula,houses]=await Promise.all([',',loadPeninsula(depot)',
      'app.peninsula=peninsula;peninsula.install(app);','peninsula.update(rig,camera);'
    ];
    assert.ok(only.every(marker=>source.includes(marker)),'Baseline unavailable after main.js edit');
    const body=only.reduce((text,marker,i)=>text.replace(marker,i===0?',houses]=await Promise.all([':''),source);
    await route.fulfill({response,body});
  });
}

export const views=[
 ['arcade',[20.38,1.693,-8.74],[19.58,1.824,-4.13],22.08],
 ['mapLamp',[-4.525,1.736,-7.55],[-4.525,1.487,-9.77],22.1],
 ['mapSun',[14.26,1.738,-125.8],[14.0,1.506,-128.0],8.3],
 ['return',[10.46,1.73,-7.1],[19.822,1.25,-4.381],22.08],
 ['lampWest',[-29.74,1.72,-13.81],[-32.24,1.32,-19.2],22.13],
 ['lampEast',[29.48,1.72,-13.81],[32.25,.81,-19.1],22.13],
 ['lampSouth',[-10.9,1.74,8.3],[-14.64,.74,12.43],22.13],
 ['stationLampEast',[14.64,1.74,-44.39],[11.96,1.17,-48.38],22.13],
 ['stationLampWest',[-18.67,1.74,-51.1],[-20.96,1.25,-47.76],22.13],
 ['stationDayEast',[14.64,1.74,-44.39],[11.96,1.17,-48.38],8.75],
 ['stationDayWest',[-18.67,1.74,-51.1],[-20.96,1.25,-47.76],8.75],
 ['yardWalk',[8.66,1.72,-14.55],[.1,.52,-23.6],7.4],
 ['yardNight',[8.66,1.72,-14.55],[.1,.52,-23.6],22.14],
 ['fountain',[55.71318,1.7107,-105.309],[56.55618,1.1077,-105.392],8.21],
 ['cart',[55.72339,1.73117,-106.89277],[56.41108,.74825,-108.937],8.21],
 ['dock',[11.9,.14,-139.15],[17,-.35,-138.0]],
 ['dusk',[11.9,.14,-139.15],[17,-.35,-138.0],21.6],
 ['bench',[16.47,.048,-139.82],[15.82,-1.278,-137.78],18.69],
 ['stairs',[1.644,1.74,-131.4],[.91,-1.08,-136.69],6.38],
 ['ramp',[23.28,.744,-134.44],[36.,.18,-134.48],16.47],
 ['onshore',[2,1.76,-125.5],[1,.7,-137]],
 ['corner',[-35.7,1.72,-125.48],[-4.91,.68,-127.86],20.4],
 ['courtyard',[-25,1.75,-36],[-11,3,-48]],
 ['station',[-46.4,1.76,-36.4],[-42.,4.5,-49.6],7.83],
 ['plots',[46,1.7,-83],[23,3.1,-90]],
 ['moon',[52.6,1.72,-104.56],[52.14,1.37,-109.7],7.3],
 ['moonNight',[52.6,1.72,-104.56],[52.14,1.37,-109.7],21.3],
 ['south',[28,1.75,42],[72,5,48]],
 ['works',[-93.36,1.783,-92.54],[-135.,2.11,-81.36],18.91],
 ['apartment',[.046,55.49,1.18],[.59,55.39,-5.21],6.3]
];

export async function placeCamera(){
  const {toXYZ,toSHZ,upAt}=await import('/src/base/space.js');
  const {camera,time,user}=app;
  window.penPose=([name,p,t,h=9.3])=>{
    Object.assign(time,{freeze:true,snap:true,meter:true,hour:h,elapsed:92});
    toXYZ(...p,camera.position);upAt(p[0],camera.up);camera.lookAt(toXYZ(...t));
    user.world.copy(camera.position);toSHZ(camera.position,user.p);user.flight=true;
    camera.updateMatrixWorld(true);
  };
}

export function audit(){
  const {renderer,depot,peninsula}=app,gl=renderer.getContext();
  const types=[gl.SAMPLER_2D,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_3D,
    gl.SAMPLER_CUBE,gl.SAMPLER_CUBE_SHADOW,gl.UNSIGNED_INT_SAMPLER_2D,gl.INT_SAMPLER_2D];
  const programs=[];
  for(const shader of renderer.info.programs){
    const p=shader.program,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS),samplers=[];
    for(let i=0;i<n;i++){
      const info=gl.getActiveUniform(p,i);
      if(types.includes(info.type))samplers.push({name:info.name,size:info.size});
    }
    if(!samplers.some(item=>item.name==='uPenField'))continue;
    const count=samplers.reduce((n,s)=>n+s.size,0);
    programs.push({name:shader.name,count,ok:!!gl.getProgramParameter(p,gl.LINK_STATUS)});
  }
  return {compact:depot.compact,limit:depot.maxTextures,programs,error:gl.getError(),
    stats:peninsula?.stats,texels:peninsula?.u.uPenField.value.image.data.length};
}

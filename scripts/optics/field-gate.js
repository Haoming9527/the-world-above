// Run the real camera-resolve shader on a fixed impulse chart. Read out
// the three channels in radiance, before glare, exposure and quantization.
import * as T from 'three';
import {getRenderer,hdrTarget,screenPass} from '../../src/view/film.js';
import {lens} from '../../src/view/rays.js';
import {integration} from '../../src/optics/integration.js';
const white=[16,2,.125],dispersion=[-.91,0,1];

export async function measureField(options={}){
  const canvas=document.createElement('canvas'),renderer=getRenderer(canvas);
  const gl=renderer.getContext();
  const camera=new T.PerspectiveCamera(58,1,.038,26000);
  camera.updateMatrixWorld();
  const ray=lens(),u=ray.uniforms;
  let constants;
  const freshOnly=(v,source)=>{
    const pass=screenPass(v,source);
    const draw=pass.draw;
    // Every phase is a separate observation. Bypass only the temporal mix.
    pass.draw=(renderer,target)=>{v.uMemory.value=0;draw(renderer,target)};
    constants=v;
    return pass;
  };
  const chart=screenPass({spots:{value:null}},`
    uniform vec2 spots[5];
    void main(){
      vec3 signal=vec3(0.);
      for(int i=0;i<5;i++){
        vec2 d=gl_FragCoord.xy-spots[i];
        if(dot(d,d)<.25)signal=vec3(16.,2.,.125);
      }
      gl_FragColor=vec4(signal,7.);
    }`);
  const readings=[];
  const render=options.compare?(await import(/* @vite-ignore */ options.compare)).integration:integration;
  const film=render({renderer,camera,screenPass:freshOnly,hdrTarget,uniforms:u});
  const frames=options.frames??9;
  for(const [w,h,samples,tier] of [[499,1080,2,0],[499,1080,0,0],[1920,1080,4,2],[2160,2160,4,3]]){
    const frame=hdrTarget(renderer,w,h,0,false);
    if(frame.texture.type!==T.HalfFloatType)throw Error('Half-float chart unavailable');
    const gate={width:w,height:h,samples};
    const W=Math.max(w,h);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    const spots=[[.5,.5],[.949,.044],[.18,.87],[.28,.26],[.695,.581]].map(
      ([x,y])=>new T.Vector2(Math.floor(x*w)+.5,Math.floor(y*h)+.5));
    chart.uniforms.spots.value=spots;
    chart.draw(renderer,frame);
    film.reset();
    for(let i=0;i<frames;i++){
      if(!film.expose(gate,tier,1/60,false,null))throw Error('Missing exposure');
      ray.update(camera,frame);
      film.develop(frame.texture);
      const {uSpread,uFringe}=constants;
      for(const [index,spot] of spots.entries()){
        const px=new Uint16Array(5*5*4);
        renderer.readRenderTargetPixels(u.uResolved.value.renderTarget,spot.x-2.5,spot.y-2.5,5,5,px);
        const ix=(spot.x*2-w)/W,iy=(spot.y*2-h)/W;
        const r2=ix*ix+iy*iy;
        const sigma=uSpread.value+.052*r2;
        for(let ch=0;ch<3;ch++){
          let energy=0,sx=0,sy=0,xx=0,yy=0,minimum=1;
          for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
            const k=(dy+2)*5+dx+2;
            const weight=T.DataUtils.fromHalfFloat(px[4*k+ch])/white[ch];
            energy+=weight;sx+=dx*weight;sy+=dy*weight;
            xx+=dx*dx*weight;yy+=dy*dy*weight;
            minimum=Math.min(minimum,weight);
          }
          const cx=sx/energy,cy=sy/energy;
          const tracker=(t,dir)=>t-r2*dir*uFringe.value*dispersion[ch];
          const x=tracker(film.phase.x,ix),y=tracker(film.phase.y,iy);
          const spread=t=>Math.sqrt(Math.max(Math.abs(t)-t*t,sigma*sigma));
          const sdX=Math.sqrt(xx/energy-cx*cx),sdY=Math.sqrt(yy/energy-cy*cy);
          readings.push({w,h,samples,i,index,ch,minimum,energy,x,y,cx,cy,sdX,sdY,dx:cx-x,dy:cy-y,
            errorX:sdX-spread(x),errorY:sdY-spread(y)});
        }
      }
    }
    frame.dispose();
  }
  const error=gl.getError();
  film.dispose();chart.mat.dispose();renderer.dispose();
  return {error,readings};
}

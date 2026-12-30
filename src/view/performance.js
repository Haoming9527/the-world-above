import {appleDevice,leanStart} from '../base/budget.js';
export function readPrefs() {
  try{return JSON.parse(localStorage.getItem('aster.prefs')||'{}')||{}}
  catch{return {}}
}
export function storePrefs(o) {
  try{localStorage.setItem('aster.prefs',JSON.stringify(o))}catch{}
}
export function profile(params){
  const prefs=readPrefs();
  const phone=appleDevice().handheld||matchMedia('(pointer:coarse)').matches&&(matchMedia('(max-width:1080px)').matches||innerHeight<800);
  const lowMemory=navigator.deviceMemory&&navigator.deviceMemory<=4;
  const lean=leanStart();
  const stream=!!(lean||phone||lowMemory||matchMedia('(pointer:coarse)').matches);
  // WebKit omits deviceMemory. A missing value is not unlimited memory.
  // Bound work in progress independently of the selected picture quality.
  const parallel=params.has('safe')||lowMemory?2:phone?4:6;
  const auto=phone||lowMemory||lean?0:navigator.hardwareConcurrency<=4?1:2;
  const preferred=Number(params.get('q')??prefs.tier??auto);
  const tier=params.has('safe')?0:[0,1,2,3].includes(preferred)?preferred:auto;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  return {
    tier,lean,stream,parallel,safe:params.has('safe'),compact:lean||phone||lowMemory||tier===0,mobile:phone,freeze:params.has('freeze'),
    adaptive:params.get('adaptive')!=='0'&&prefs.adaptive!==false,
    reduce:prefs.reduce??reduced,sound:prefs.sound??true,
    gestures:true,hints:prefs.hints!==false,
  };
}

// Work in framebuffer pixels, not a reported phone model. A long or
// interrupted frame is discarded. Adaptation has a dead band and refrains
// from reallocating targets while the user is moving a lighting control.
export function display(settings,camera,view,renderer,pipeline){
  let ratio=1,automatic=1,elapsed=0,windowStart=0,streak=0,count=0,slow=0,cooldown=2;
  let w=0,h=0,plate=0,changed=0,scaleLimit=1,restoreAfter=0;
  const transitions=[];
  const engines=pipeline;
  const choose=()=>{
    if(settings.freeze)return 1;
    const n=settings.tier;
    const native=devicePixelRatio||1;
    const maxPixels=[settings.safe?360000:settings.lean?640000:1048576,1695744,3145728,8294400][n];
    const maxDim=renderer.capabilities.maxTextureSize;
    const limit=Math.min(maxDim/innerWidth,maxDim/innerHeight,Math.sqrt(maxPixels/(innerWidth*innerHeight)));
    const maxDensity=settings.mobile?[1.28,1.63,2,2.48][n]:[1,1,1.5,2][n];
    scaleLimit=Math.min(limit,maxDensity,native);
    return scaleLimit*(settings.adaptive?automatic:1);
  };
  function resize(){
    const width=Math.max(1,innerWidth),height=Math.max(1,innerHeight);
    ratio=choose();
    const W=Math.max(1,Math.round(width*ratio)),H=Math.max(1,Math.round(height*ratio));
    const headroom=settings.mobile&&settings.tier<2?(settings.adaptive?automatic:1):0;
    if(w!==W||h!==H||headroom!==plate){
      plate=headroom;
      w=W;h=H;view.resize(w,h,plate);
      changed++;cooldown=1.2;
    }
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
  }
  function remember(){
    const {tier,adaptive,reduce,sound,hints}=settings;
    storePrefs({tier,adaptive,reduce,sound,hints});
  }
  function setTier(n){
    if(n===settings.tier||![0,1,2,3].includes(n))return;
    settings.tier=n;plate=-1;automatic=1;restoreAfter=0;streak=0;cooldown=2;
    for(const engine of engines)engine?.setQuality?.(n);
    remember();resize();
  }
  function toggleAdaptive(on){
    settings.adaptive=!!on;automatic=1;restoreAfter=0;streak=0;cooldown=2;resize();remember();
  }
  function account(dt,deny=false){
    if(settings.freeze||!settings.adaptive||dt<=0||dt>.21||document.hidden||deny)return;
    elapsed+=dt;
    if(cooldown>0){cooldown-=dt;windowStart=elapsed;count=0;slow=0;return}
    const interval=settings.mobile?1/30:1/60;
    if(dt>1.39*interval)slow++;
    count++;
    if(elapsed-windowStart>=1.36&&count>=12){
      const spent=(elapsed-windowStart)/count,over=slow/count;
      // A string of isolated missed refreshes can average 53–55 fps on a
      // 60 Hz display. Require several of them to trim the last few pixels.
      // A single obstructed frame should not trigger this smaller step.
      const heavy=spent>interval*1.28||over>.275;
      const trim=over>.08&&spent>interval*1.083;
      const headroom=spent<interval*1.077&&over<.06;
      const desired=heavy||trim?-1:headroom?1:0;
      if(Math.sign(streak)!==desired)streak=0;
      streak+=desired;
      if(streak<=-1||(streak>=3&&elapsed>=restoreAfter)){
        const current=automatic;
        if(streak<0)automatic=Math.max(.604,automatic*(over>.57?.815:heavy?.886:.938));
        else automatic=Math.min(1,automatic+.087);
        if(Math.abs(automatic-current)>.005){
          // Stay at the slightly lower resolution long enough to avoid
          // oscillating at the load boundary. Large deficits still react fast.
          if(streak<0)restoreAfter=elapsed+(heavy?0:19);
          transitions.push({elapsed,from:current,to:automatic,ms:spent*1000,over});
          if(transitions.length>128)transitions.shift();
          resize();cooldown=streak<0?1.42:3;
        }
        streak=0;
      }
      count=0;slow=0;windowStart=elapsed;
    }
  }
  resize();
  addEventListener('resize',resize);
  return {
    remember,setTier,resize,toggleAdaptive,account,engines,transitions,
    get ratio(){return ratio},get maxRatio(){return scaleLimit},get reallocations(){return changed}
  };
}

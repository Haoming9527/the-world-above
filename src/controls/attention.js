import * as T from 'three';
import {HOME,clamp,mix,smooth,TAU,Y} from '../base/space.js';

// A point or a moving socket is picked by its projected angular extent.
// Eligibility is checked again on the input edge. No action queue survives
// a camera move, a menu, or the closing of a door.
export function attention(user,camera,world,sound) {
  const all=new Map(),v=new T.Vector3(),direction=new T.Vector3(),aim=new T.Vector3();
  const ray=new T.Raycaster();
  // Public seats and drinking points have fixed centres. Register each
  // reachable sphere in world space, including every cell it touches.
  // This also works across the zero meridian and on the far bank above.
  const fixed=new Map(),mobile=[],empty=[];
  const cell=(x,y,z)=>(x*4096+y)*4096+z;
  const index=n=>Math.floor(n/8);
  const now=new T.Vector3();
  let focus=null,current=null,observer=()=>{},event=()=>{},returnLabel='Step back';
  const add=(a)=>{
    if(all.has(a.id))throw new Error('Duplicate control '+a.id);
    const p=typeof a.point==='function'?a.point:()=>Array.isArray(a.point)?now.fromArray(a.point):a.point;
    const entry={radius:.242,reach:2.15,weight:1,enabled:()=>true,...a,p};
    all.set(a.id,entry);
    if(!entry.fixed){mobile.push(entry);return}
    const {x,y,z}=p(),r=entry.reach;
    for(let i=index(x-r);i<=index(x+r);i++)for(let j=index(y-r);j<=index(y+r);j++)
      for(let k=index(z-r);k<=index(z+r);k++){
        const key=cell(i,j,k);
        let bucket=fixed.get(key);
        if(!bucket){bucket=[];fixed.set(key,bucket)}
        bucket.push(entry);
      }
  };
  const label=(a)=>typeof a?.label==='function'?a.label():a?.label||'';
  function pick(axis,extra=0){
    if(user.flight||focus||world.journey?.active||world.cycling?.active)return null;
    let choice=null,score=Infinity;
    const {x,y,z}=camera.position;
    const near=fixed.get(cell(index(x),index(y),index(z)))??empty;
    for(let i=0,n=mobile.length;i<n+near.length;i++){
      const a=i<n?mobile[i]:near[i-n];
      if(!a.enabled(user,world))continue;
      v.subVectors(a.p(),camera.position);
      const d2=v.lengthSq();
      if(d2>a.reach*a.reach)continue;
      const d=Math.sqrt(d2);
      const along=v.dot(axis);
      if(along<.49*d)continue;
      const apart=Math.sqrt(Math.max(0,d2-along*along));
      // A few degrees of tolerance beyond the actual size make a touch
      // gesture possible even when the UI is scaled to a narrow viewport.
      const extent=a.radius+(.065+extra)*d;
      if(apart>extent)continue;
      const value=(apart/extent+.136*d+.09*a.radius)/a.weight;
      if(value<score){choice=a;score=value}
    }
    return choice;
  }
  function gaze(){return pick(camera.getWorldDirection(direction))}
  function projected(x,y,extra=0){
    ray.setFromCamera({x:2*x/innerWidth-1,y:1-2*y/innerHeight},camera);
    return pick(ray.ray.direction,extra);
  }
  const unitCamera=new T.PerspectiveCamera();
  const setFov=fov=>{
    if(Math.abs(camera.fov-fov)>1e-5){camera.fov=fov;camera.updateProjectionMatrix()}
  };
  function inspect(params){
    const {eye,target,vertical=31,horizontal=43,ocular=false}=params;
    if(focus)return;
    unitCamera.position.copy(eye);unitCamera.up.copy(params.up||Y);unitCamera.lookAt(target);
    unitCamera.updateMatrixWorld();
    focus={
      ...params,vertical,horizontal,ocular,pan:0,tilt:0,zoom:1,amount:0,entering:true,
      goal:unitCamera.quaternion.clone(),
      start:camera.quaternion.clone(),origin:camera.position.clone(),
    };
    returnLabel=params.back??(ocular?'Leave telescope':'Look up');
    user.velocity.set(0,0,0);user.sway=0;
  }
  function back(immediate=false){
    if(!focus)return false;
    if(immediate){focus=null;user.align(0,true)}
    else focus.entering=false;
    return true;
  }
  function use(action=current){
    if(focus)return back();
    if(typeof action==='string')action=all.get(action);
    if(!action||user.flight||world.journey?.active||world.cycling?.active||!action.enabled(user,world))return false;
    if(action.p().distanceToSquared(camera.position)>action.reach**2)return false;
    const result=action.use?.(user,world);
    if(result===false)return false;
    if(action.sound)sound.play(action.sound,action.p().clone(),action.volume??1,action.duration);
    if(action.inspect)inspect(typeof action.inspect==='function'?action.inspect():action.inspect);
    if(result?.message)event(result.message);
    current=null;return true;
  }
  const eye=new T.Vector3(),goal=new T.Quaternion(),turn=new T.Quaternion(),offset=new T.Euler(0,0,0,'YXZ');
  function frame(dt,fov,reduce=false){
    const f=focus;
    if(f){
      const d=dt/(reduce?.11:f.ocular?.47:.61);
      f.amount=clamp(f.amount+(f.entering?d:-d),0,1);
      const t=smooth(0,1,f.amount);
      let targetFov=Math.max(f.vertical,360/Math.PI*Math.atan(Math.tan(f.horizontal*Math.PI/360)/camera.aspect));
      targetFov=clamp(targetFov/f.zoom,1.82,106);
      setFov(mix(fov,targetFov,t));
      turn.setFromEuler(offset.set(f.tilt,f.pan,0));
      goal.copy(f.goal).multiply(turn);
      camera.quaternion.copy(f.start).slerp(goal,t);
      eye.copy(f.origin).lerp(f.eye,t);
      if(f.ocular){
        // Contract at the eyepiece and only then place the ray origin at
        // the objective. The housing is never rendered through the lens.
        if(t<.65)eye.copy(f.origin).lerp(f.ocular,smooth(0,.72,t));
        else eye.copy(f.eye);
        observer('iris',Math.max(smooth(.42,.60,t)*(1-smooth(.72,.965,t)),0));
      }
      camera.position.copy(eye);camera.updateMatrixWorld(true);
      if(!f.entering&&f.amount===0){focus=null;observer('iris',0)}
    }else setFov(fov);
    current=gaze();
    observer('target',focus?returnLabel:label(current),focus?'leave':current?.id);
  }
  function look(dx,dy){
    if(focus){
      const factor=focus.ocular?.13:.431,max=focus.ocular?.286:.258;
      const turn=focus.turn??max,lean=focus.lean??max;
      focus.pan=clamp(focus.pan-dx*factor/focus.zoom,-turn,turn);
      focus.tilt=clamp(focus.tilt-dy*factor/focus.zoom,-lean,lean);
    }else user.look(dx,dy);
  }
  function zoom(amount){
    if(!focus)return false;
    focus.zoom=clamp(focus.zoom*Math.exp(amount),.86,focus.ocular?2.15:2.51);
    return true;
  }
  function reset(){
    focus=null;current=null;
    observer('iris',0);observer('target','');
  }
  return {
    user,all,add,use,pick,gaze,projected,label,frame,inspect,back,reset,look,zoom,
    get current(){return current},get focus(){return focus},
    observe(fn,notify){observer=fn;if(notify)event=notify},
    notice(message){event(message)}
  };
}

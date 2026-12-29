import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {OMEGA,R,upAt,smooth,mix} from '../base/space.js';
import {H,S,origin,signs,half} from './works.js';
import {plaque} from './inscriptions.js';

// The launch frame is a tangent plane through the instrument centreline.
// A freely moving sphere in a low pressure case keeps the launch point's
// inertial velocity. Rotate that straight path back into the moving case.
export const test={x:9.422,z:-4.591,span:3.8,bottom:.769,r:.048};
const top=test.bottom+test.span,launchR=R-H-top;
export function trajectory(t,out=new T.Vector3()){
  const a=OMEGA*t,c=Math.cos(a),s=Math.sin(a);
  return out.set(launchR*(a*c-s),top+launchR*(1-c-a*s),0);
}
function fallTime(){
  let t=Math.sqrt(2*test.span/(launchR*OMEGA*OMEGA));
  for(let i=0;i<5;i++){
    const a=OMEGA*t;
    t+=(trajectory(t).y-test.bottom)/(launchR*OMEGA*a*Math.cos(a));
  }
  return t;
}
export const duration=fallTime(),catchX=trajectory(duration).x;
const pre=1.07;
const carriageX=-.264;
export function chamber(k){
  const p=k.p;
  k.frame(test.x,0,test.z,0,()=>{
    k.block(0,0,2.492,.92,-.21,4.927);
    k.shot('experiment',-.112,0,-3.897,0,2.426,0);
    k.shot('gauge',-.692,0,-1.318,-.735,1.34,0);
    k.detail(1,()=>{
      k.box(p.blue,0,.126,0,2.482,.255,.929,{step:.326});
      k.box(p.pale,0,.292,0,2.37,.087,.878);
      k.box(p.green2,0,.491,0,2.271,.318,.713,{step:.321});
      k.box(p.green,0,.639,0,2.354,.053,.756,{step:.39});
      k.box(p.brass,0,.664,0,2.326,.022,.719);
      k.box(p.green2,-.053,2.712,.183,.868,4.167,.195,{step:.244});
      k.box(p.shadow,-.053,2.692,.091,.633,4.116,.03,{step:.281});
      for(const s of signs){
        const x=-.053+s*.376;
        k.box(p.green,x,2.702,-.051,.128,4.101,.362,{step:.317});
        k.rod(p.bronze,[x,.681,-.228],[x,4.751,-.228],.053,{seg:14});
        k.rod(p.brass,[x,.693,-.246],[x,4.748,-.246],.024,{seg:12});
        k.rod(p.green2,[x,.685,-.227],[x,.881,-.227],.079,{seg:14,taper:.762});
        k.rod(p.green2,[x,4.597,-.227],[x,4.776,-.227],.055,{seg:14,taper:1.475});
        k.rod(p.lustre,[x,.829,-.228],[x,.878,-.228],.066,{seg:14});
        k.rod(p.lustre,[x,4.583,-.228],[x,4.627,-.228],.063,{seg:14});
      }
      k.box(p.green,-.053,4.756,0,.994,.167,.589);
      k.box(p.brass,-.053,4.831,0,1.022,.047,.611);
      k.rod(p.green2,[0,4.822,0],[0,4.928,0],.312,{seg:24,taper:.467});
      k.orb(p.brass,0,4.953,0,.058);
      // The pressure-resistant viewing port seats on a continuous
      // gasket. The scale and release magnet are *inside* the case.
      k.quad(p.glass,[.262,.684,-.181],[-.369,.684,-.181],[-.369,4.711,-.181],[.262,4.711,-.181]);
      k.rod(p.iron,[0,top+.044,0],[0,4.716,0],.067,{seg:18});
      k.rod(p.lustre,[0,top+test.r,0],[0,top+.064,0],.061,{seg:18});
      for(const x of [.232,-.333]){
        k.box(p.lamp,x,2.653,-.049,.012,3.722,.027,{step:.31});
        k.box(p.bronze,x+(x<0?-.009:.009),2.653,-.064,.022,3.728,.019,{step:.252});
      }
      k.box(p.lustre,0,2.662,.056,.008,3.945,.009,{step:.269});
      k.box(p.green,-.053,.692,-.02,.664,.039,.463);
      k.rod(p.rubber,[catchX,.703,0],[catchX,test.bottom-test.r,0],.087,{seg:16,taper:1.136});
      k.rod(p.brass,[catchX,.674,0],[catchX,.704,0],.094,{seg:17,taper:.902});
      k.box(p.red,catchX,2.673,.052,.0049,3.931,.008,{step:.196});
      k.rod(p.zinc,[carriageX,.713,.04],[carriageX,4.681,.04],.012,{seg:8});
      k.box(p.dark,carriageX-.029,2.656,.048,.041,3.918,.034);
      // Two linked lecterns share the bedplate. A second hand can
      // read the label without interrupting the lift.
      for(const x of [-.844,.79]){
        k.box(p.green2,x,.904,0,.153,.526,.177);
        k.box(p.green,x,1.353,-.048,.611,.684,.227,{step:.219});
        k.box(p.bronze,x,1.722,-.132,.657,.057,.448);
        k.box(p.green2,x,1.691,-.366,.654,.114,.037);
        k.box(p.lamp,x,1.683,-.295,.48,.023,.04);
      }
      plaque(k,'fall',-.844,1.413,-.181,.561,.391);
      plaque(k,'button',.79,1.488,-.181,.297,.274,true);
      k.rod(p.green2,[.79,1.182,-.175],[.79,1.182,-.263],.115,{seg:24});
      k.rod(p.brass,[.79,1.182,-.258],[.79,1.182,-.292],.099,{seg:24});
      k.ring(p.bronze,.79,1.182,-.295,.081,.014,{seg:20});
    });
    k.detail(2,()=>{
      for(let j=0;j<=38;j++){
        const y=test.bottom+j*.1,w=j%10===0?.052:j%5===0?.036:.019;
        k.box(j%5===0?p.brass:p.creamPaint,.19-w*.5,y,.063,w,.0039,.014);
      }
      for(let j=0;j<=20;j++){
        const x=-.01*j;
        k.box(j%5===0?p.lustre:p.ivory,x,.701,-.261,.0014,j%5===0?.038:.021,.0019);
      }
      for(const s of signs){
        for(let j=0;j<=11;j++){
          const y=.919+j*.322;
          const x=s*.309-.053;
          k.rod(p.brass,[x,y,-.236],[x,y,-.254],.011,{seg:6});
        }
      }
      k.box(p.green,-.053,4.309,.327,.946,.173,.118);
      k.box(p.green,-.053,1.033,.327,.946,.173,.118);
      k.tube(p.bronze,[[.297,.652,.255],[.311,1.11,.275],[.496,1.161,.255],[.783,1.313,.065]],.022,{seg:9,segs:18});
      k.tube(p.bronze,[[.307,4.861,.102],[.411,4.841,.218],[.467,4.531,.255],[.467,.671,.264]],.022,{seg:9,segs:24});
    });
  });
}

function hardware(){
  const g=[];
  const line=(x,y,z,w,h,d)=>g.push(new T.BoxGeometry(w,h,d).translate(x,y,z));
  line(0,0,.041,.05,.102,.042);
  line(.076,0,.057,.168,.025,.021);
  line(.126,0,.05,.044,.047,.023);
  g.push(new T.CylinderGeometry(.036,.034,.022,16).rotateX(half).translate(.126,0,.056));
  const mat=new T.MeshStandardMaterial({color:0xc5aa7d,roughness:.348,metalness:.693});
  return new T.Mesh(mergeGeometries(g),mat);
}
export function experiment(k){
  const {x,z,bottom,r}=test;
  const site=origin(x,0,z);
  const carrier=site.align(new T.Group());carrier.name='The plumb line • working case';
  // An ivory enamel sight band lets the keeper see the brass bob in
  // front of the blackened scale, even when the return rail is in shade.
  const sphere=new T.SphereGeometry(r,42,32);
  const tint=new T.Color(),paint=new Float32Array(sphere.attributes.position.count*3);
  for(let i=0;i<sphere.attributes.position.count;i++){
    const band=Math.abs(sphere.attributes.position.getY(i))<r*.333;
    tint.set(band?0xfff3da:0xf4b057).toArray(paint,i*3);
  }
  sphere.setAttribute('color',new T.BufferAttribute(paint,3));
  const ball=new T.Mesh(sphere,new T.MeshStandardMaterial({
    vertexColors:true,roughness:.26,metalness:.439,
  }));
  const lift=hardware();
  const press=new T.Mesh(new T.CylinderGeometry(.068,.066,.057,28).rotateX(half),
    new T.MeshStandardMaterial({color:0xc94422,roughness:.291,metalness:.122}));
  ball.name='Low-pressure demonstration • brass-clad steel';
  lift.name='Magnetic return carriage';
  press.name='Release plunger';
  for(const o of [ball,lift,press]){carrier.add(o);o.castShadow=o.receiveShadow=true}
  k.out.add(carrier);
  const up=upAt(S+x),limit=pre+duration+4.91;
  let elapsed=Infinity,impacts=0;
  const button=site.point(.79,1.182,-.328);
  const south=({p})=>p.z<button.z;
  const hit=site.point(catchX,bottom,0);
  k.app.actions.add({
    id:'free-fall',label:'Release the ball',radius:.293,reach:2.317,
    point:button,enabled:user=>elapsed>=limit&&south(user),sound:'click',
    inspect:{eye:site.point(-.069,1.728,-3.673),target:site.point(-.06,2.488,0),
      up,vertical:68,horizontal:32,turn:.36,lean:.7,back:'Step back'},
    use(){elapsed=0}
  });
  k.app.actions.add({
    id:'plumb-line',label:'Read about the drop test',radius:.264,reach:1.939,enabled:south,
    point:site.point(-.844,1.413,-.195),
    inspect:{eye:site.point(-.844,1.469,-.97),target:site.point(-.844,1.413,-.195),up,
      vertical:37,horizontal:48,back:'Step back'},
  });
  const dispatch=(id,p,volume)=>k.app.sound?.play(id,p,volume);
  function update(dt,near){
    carrier.visible=near;
    const prev=elapsed;
    elapsed+=dt;
    const t=elapsed-pre;
    if(prev<pre&&elapsed>=pre)dispatch('latch',site.point(0,top,0),.84);
    if(prev<duration+pre&&t>=duration){dispatch('dropHit',hit,1);impacts++}
    if(prev<pre+duration+3.24&&elapsed>=pre+duration+3.24)dispatch('latch',site.point(0,top,0),.48);
    press.position.set(.79,1.182,-.318+.033*(1-smooth(.1,.312,elapsed)));
    // The magnet's pickup arm compresses the elastomer for a short
    // fraction of a second before the return stroke starts.
    const age=t-duration;
    const rise=smooth(.734,3.24,age),reset=smooth(3.324,4.91,age);
    const position=rise-reset;
    const lateral=smooth(.872,.988,position);
    // The carrying arm runs up a vertical guide. A cam shifts it to
    // the centreline at the top. The slide retracts after hand-off.
    lift.position.set(carriageX,bottom+test.span*position,0);
    lift.scale.x=(mix(catchX,0,lateral)-carriageX)/.126;
    if(t<0||age>3.24)ball.position.set(0,top,0);
    else if(age<0)trajectory(t,ball.position);
    else ball.position.set(mix(catchX,0,lateral),bottom+test.span*rise-.005*(1-smooth(.022,.163,age))*smooth(0,.019,age),0);
  }
  update(0,true);
  return {ball,button,carrier,lift,update,get impacts(){return impacts},get elapsed(){return elapsed}};
}

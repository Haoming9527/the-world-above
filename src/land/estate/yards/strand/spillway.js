import {Vector3} from 'three';
import {Frame} from '../../../../quay/works.js';
import {cutting} from './scarp.js';

// Overflow bypass for the filter galleries. At normal pool level the
// penstocks are shut. The ashlar bed falls in a series of broad, shallow
// bows towards a grated return to the underground collector. The older
// exposed pressure main on the west wing remains in service.
const yaw=-Math.PI*.25;
const reach=102.482,start=8.964,stop=18.411,width=8.647;
const gate=3.883,flight=11.345,going=.425,rise=.226,count=14;
const crown=7.157;
const first=76.387,last=91.716,foot=10.732,tail=13.243;
const run=Math.hypot(last-first,tail-foot);
const angle=yaw-Math.atan2(tail-foot,last-first);
const both=[-1,1];

export function bypassPlan(panel){
  const [s,z]=cutting(reach,(start+stop)*.5);
  const [x,t]=cutting((first+last)*.5,(foot+tail)*.5);
  const channel=new Frame(s,0,z,yaw).offset(0,0,-(start+stop)*.5);
  const wing=new Frame(x,0,t,angle);
  panel(6,s,z,width,stop-start,yaw);
  panel(6,x,t,run+.48,2.86,angle);
  panel(10.477,x,t,run,2.012,angle);
  panel(10.425,...cutting(reach,9.392),width,.825,yaw);
  panel(9.38,...cutting(reach,17.972),width,.964,yaw);
  // The same footprints reserve the grout and suppress sedge roots.
  const reserve=[
    {s,z,width,depth:stop-start,angle:yaw,pad:.143},
    {s:x,z:t,width:run+.39,depth:3.552,angle,pad:.063}
  ];
  return {wing,channel,reserve};
}

const iron=0x405a52,bronze=0x977153;
function gateHouse(b,m,paint){
  const lintel=8.527;
  b.box(m.brick,0,7.172,9.44,width-.466,2.47,.731,{tone:.68});
  b.box(m.limestone,0,lintel-.11,9.465,width-.409,.283,.872,{tone:.859});
  b.box(m.rail,0,lintel+.039,9.467,width-.33,.061,.923,{color:iron});
  for(const x of [-gate,0,gate]){
    b.box(m.limestone,x,7.37,9.532,.659,2.783,.982,{tone:.776});
    b.box(m.limestone,x,8.824,9.532,.762,.142,1.137,{tone:.619});
    b.box(m.limestone,x,8.956,9.532,.681,.127,1.041,{tone:.894});
  }
  for(const sign of both){
    const x=sign*gate*.5;
    b.box(paint,x,7.782,9.853,3.308,1.348,.11,{color:iron});
    b.box(m.oil,x,7.777,9.927,3.101,1.123,.053,{tone:.473});
    for(let k=-11;k<=11;k++){
      b.box(paint,x+.136*k,7.762,9.994,.037,1.232,.084,{color:iron,level:2});
    }
    for(const t of [-1,0,1]){
      b.box(paint,x,7.782+t*.524,10.008,3.195,.084,.089,{color:iron});
      b.box(paint,x+t*1.367,7.77,10.072,.097,1.281,.064,{color:iron});
      for(const k of both)b.post(m.steel,x+1.368*k,7.782+t*.524,10.124,.027,.056,
        {seg:12,level:3,rot:[Math.PI*.5,0,0]});
    }
    // Threaded stem and square operating nut above the sluice beam.
    b.post(m.brass,x,8.715,10.027,.044,1.814,{seg:12,level:2});
    b.box(paint,x,8.791,9.902,.418,.31,.574,{color:iron});
    b.box(m.rail,x,8.981,9.902,.439,.079,.616,{color:bronze});
    b.post(paint,x,9.253,10.027,.081,.592,{seg:12,color:0x993c24});
    b.box(m.brass,x,9.586,10.027,.116,.112,.116,{level:2});
  }
}

function overfall(b,m,paint){
  const span=7.408;
  b.box(m.limestone,0,6.173,10.479,span,2.037,1.764,{tone:.761});
  for(let j=0;j<count;j++){
    const h=crown-rise*j,z=flight+going*j,stones=j%2?6:7;
    const pitch=span/stones;
    b.box(m.limestone,0,h-.829,z+.167,span-.024,1.101,going+.131,{tone:.397});
    for(let k=0;k<stones;k++){
      const x=(k+.5-stones*.5)*pitch;
      const bow=.273*(2*x/span)**2;
      // Lap each stone into its predecessor. The underbed shows at the
      // narrow joints. A darker wetted band follows the thalweg.
      const wet=.657+.173*Math.abs(x)/span+.086*Math.sin(2.27*j+k*.911);
      // The last course seats the upstream grate bearer, even in
      // the middle where the curved courses run shortest.
      const lip=j===count-1?.134:0;
      b.box(m.limestone,x,h-.163,z+.132+bow+lip*.5,pitch-.008,.326,going+.221+lip,
        {tone:wet,u:(j%4)+.061,v:.511*k});
      if(!lip)b.box(m.limestone,x,h-.161,z+.244+going*.5+bow,pitch-.014,.201,.011,
        {tone:wet*.731,level:2,u:(j%4)+.061,v:.511*k+.386});
    }
  }
  // The grate intercepts the last drop. Debris is lifted by hooking the
  // short removable sections between the two fixed cast-iron bearers.
  b.box(m.limestone,0,3.336,17.725,span,1.351,1.29,{tone:.474});
  b.box(m.seal,0,4.031,17.792,span,.055,.851,{tone:.55});
  b.box(m.limestone,0,4.046,18.268,span,.529,.25,{tone:.734});
  for(const sign of both)b.box(paint,0,4.119,17.806+sign*.369,span,.154,.094,{color:iron});
  for(let j=-4;j<=4;j++){
    const x=j*span*.11111;
    for(const sign of both)b.box(paint,x+sign*.386,4.115,17.8,.042,.149,.69,{color:iron,level:2});
    for(let i=-5;i<=5;i++)b.box(m.rail,x+i*.067,4.132,17.8,.024,.127,.683,{color:iron,level:3});
  }
  for(const sign of both){
    const x=gate*sign;
    for(const [a,z,h,k] of [[9.878,11.893,8.313,8.284],[11.893,17.783,8.284,5.194],[17.783,18.28,5.194,5.194]]){
      const pitch=Math.atan2(h-k,z-a),c=Math.cos(pitch),len=(z-a)/c;
      const centre=(z+a)*.5,top=(k+h)*.5;
      const rot=[pitch,0,0];
      // Vertical blocks under a sloping course. A stepped backing keeps
      // both vertical end faces below their respective cappings.
      const n=Math.max(1,Math.ceil(len/.669));
      for(let i=0;i<n;i++){
        const end=(i+1)/n,height=h+(k-h)*end;
        const t=a+(z-a)*(i+.5)/n;
        b.box(m.limestone,x,height-1.524,t,.542,2.96,(z-a)/n+.003,{tone:.537+.061*Math.sin(9.1*i)});
        b.box(m.limestone,x,h+(k-h)*(i+.5)/n+.048,t,.659,.144*c,len/n-.009,{rot,tone:.793});
      }
      b.box(m.limestone,x,top-.264,centre,.554,.58*c,len-.017,{rot,tone:.602});
    }
    for(const [z,h] of [[11.937,8.672],[17.929,5.641]]){
      b.box(m.limestone,x,h-1.684,z,.728,3.13,.797,{tone:.716});
      b.box(m.limestone,x,h-.067,z,.866,.159,.934,{tone:.864});
      b.box(m.cinder,x,h+.044,z,.717,.082,.786,{tone:1.19,level:2});
    }
  }
}

function pressureMain(b,m,paint){
  const h=5.419,d=1.396,r=.184,bend=r/.36,end=5.753;
  b.box(m.brick,0,4.995,0,run,2.942,1.842,{tone:.754});
  b.box(m.limestone,0,6.512,0,run+.162,.176,2.032,{tone:.837});
  b.box(m.limestone,0,4.257,.924,run+.04,.63,.166,{tone:.52});
  b.block(0,5.049,.393,run+.345,3.267,2.711);
  for(let i=0;i<6;i++){
    const x=(i/5-.5)*(run-.237);
    b.box(m.limestone,x,5.015,.937,.527,3.212,.394,{tone:.697});
    b.box(m.limestone,x,6.692,.917,.641,.196,.551,{tone:.784});
    b.box(m.limestone,x,6.632,-.115,.542,.088,1.541,{tone:.732});
  }
  const pipe=0x5a796c;
  b.peg(paint,[-end,h,d],[end,h,d],r,{seg:16,color:pipe});
  for(const sign of both){
    const f=b.at(sign*end,h-bend,d,sign<0?Math.PI:0);
    b.item('elbow',paint,f.mat.scale(new Vector3(bend,bend,bend)),{color:pipe});
    const x=sign*(end+bend);
    b.post(paint,x,4.261,d,r,2*(h-bend-4.261),{seg:16,color:pipe});
    b.box(m.limestone,x,4.22,d,.774,.971,.754,{tone:.711});
    b.post(m.rail,x,4.75,d,.269,.137,{seg:12,color:iron});
    for(const station of [2.413,5.43]){
      const x=station*sign;
      for(const k of both)b.peg(paint,[x+.004*k,h,d],[x+.067*k,h,d],.278,{color:iron});
      for(let i=0;i<10;i++){
        const a=i*Math.PI*.2,y=h+.235*Math.cos(a),z=d+.235*Math.sin(a);
        b.peg(m.steel,[x-.088,y,z],[x+.088,y,z],.017,{seg:10,level:3,color:bronze});
      }
    }
  }
  for(const x of [-4.48,-1.58,1.31,4.48]){
    // A flat-backed cleat spans the exposed brick and supports the
    // saddle on a knee. Seat both welds inside the parent members.
    b.box(paint,x,h-.525,.927,.197,.656,.078,{color:iron,level:2});
    b.box(paint,x,h-.272,1.265,.15,.093,.784,{color:iron});
    b.peg(paint,[x,h-.752,.934],[x,h-.293,1.566],.052,{seg:12,color:iron,level:2});
    for(const y of [-.313,-.774])b.post(m.brass,x,h+y,.977,.021,.063,{rot:[Math.PI*.5,0,0],seg:12,level:3});
    b.peg(paint,[x-.041,h,d],[x+.041,h,d],r+.043,{color:iron});
  }
}

export function spillway(app,b,site){
  const m=app.quay.m,paint=m.steel.clone();
  paint.roughness=.904;paint.metalness=.063;
  b.set(site.channel).detail(1);
  b.block(0,5.856,(start+stop)*.5,width,6.859,stop-start);
  gateHouse(b,m,paint);
  overfall(b,m,paint);
  b.set(site.wing);
  pressureMain(b,m,paint);
}

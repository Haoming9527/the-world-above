import * as T from 'three';
import {TAU,upAt} from '../base/space.js';
import {pi,half,signs,here,S} from './works.js';
import {roundel,plaque} from './inscriptions.js';

const base=-9.683,baseZ=-5.33,axis=1.037,volute=-.671;
const co=(i,n)=>Math.cos(i*TAU/n),si=(i,n)=>Math.sin(i*TAU/n);
const east=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-half);
function spin(k,m,x,y,z,curve,segments=28){
  const g=new T.LatheGeometry(curve.map(([t,r])=>new T.Vector2(r,t)),segments);
  k.shape(m,g,x,y,z,east,[1,1,1],{width:TAU*curve[1][1],height:curve.at(-1)[0]-curve[0][0]});
}
function flange(k,x,y,z,r,angle=0,mat=k.p.green2,n=10){
  k.frame(x,y,z,angle,()=>{
    const p=k.p;
    for(const s of signs){
      k.rod(mat,[0,0,s*.005],[0,0,s*.047],r,{seg:24});
    }
    k.rod(p.bronze,[0,0,-.006],[0,0,.006],r*.94,{seg:24});
    k.detail(3,()=>{
      for(let i=0;i<n;i++){
        const x=co(i,n)*r*.835,y=r*.835*si(i,n);
        k.rod(p.zinc,[x,y,-.066],[x,y,.067],r*.066,{seg:6});
      }
    });
  });
}

function voluteCase(k){
  const p=k.p;
  // The two bearing housings are coaxial with the rotating element. The
  // two pipe flanges are carried lower on opposite sides of the casing.
  k.frame(volute,axis,0,0,()=>{
    spin(k,p.green,0,0,0,[[-.358,.036],[-.326,.274],[-.239,.407],[-.095,.467],
      [.081,.467],[.218,.392],[.319,.271],[.357,.039]]);
    for(const s of signs){
      const x=s*.377;
      k.rod(p.green2,[x*.54,0,0],[x*1.19,0,0],.263,{seg:20,taper:.596});
      k.rod(p.green,[x*1.14,0,0],[x*1.472,0,0],.159,{seg:20});
      k.rod(p.bronze,[x*1.455,0,0],[x*1.576,0,0],.139,{seg:18});
      k.rod(p.iron,[x*1.524,0,0],[x*1.619,0,0],.107,{seg:18});
      k.rod(p.brass,[x*1.594,0,0],[x*1.659,0,0],.076,{seg:18});
      k.box(p.green,x*.968,-.109,0,.34,.14,.494);
      k.box(p.green2,x*1.033,-.232,0,.191,.209,.238);
      k.box(p.green,x*.52,-.029,0,.544,.061,.923,{step:.309});
      k.box(p.green,x*.51,.043,0,.529,.073,.927,{step:.309});
      for(const a of signs){
        k.line(p.green,[.16*s,-.267,a*.289],[s*.354,-.707,a*.303],.092,.179);
        k.box(p.green2,s*.355,-.689,a*.296,.266,.069,.219);
        k.rod(p.zinc,[s*.408,-.715,a*.295],[s*.408,-.619,a*.295],.036,{seg:6});
        k.detail(3,()=>{
          for(let j=0;j<4;j++){
            const xx=a*(.038+j*.111);
            k.rod(p.bronze,[xx,-.077,s*.419],[xx,.104,s*.419],.023,{seg:6});
            k.rod(p.zinc,[xx,.102,s*.419],[xx,.122,s*.419],.013,{seg:8});
          }
        });
      }
      k.rod(p.green,[0,-.285,s*.083],[0,-.285,s*.585],.217,{seg:24,taper:.768});
      flange(k,0,-.285,s*.547,.242,0,p.green);
      k.rod(p.green,[0,-.285,s*.543],[0,-.285,s*.972],.164,{seg:24});
    }
    k.rod(p.bronze,[0,.41,0],[0,.518,0],.053,{seg:8});
    k.tube(p.brass,[[-.496,.112,0],[-.469,.384,0],[-.101,.499,0],
      [0,.501,0],[.347,.431,0],[.465,.144,0]],.012,{seg:8,segs:24});
    k.rod(p.brass,[0,.483,0],[0,.691,0],.019,{seg:10});
    for(const a of [-1,1]){
      k.rod(p.green2,[a*.143,.407,0],[a*.143,.499,0],.044,{seg:10});
      k.ring(p.green2,a*.143,.521,0,.042,.013,{seg:16,cross:6});
    }
  });
}

function motor(k){
  const p=k.p;
  k.frame(.869,axis,0,0,()=>{
    k.rod(p.zinc,[-.967,0,0],[-.397,0,0],.062,{seg:12});
    k.rod(p.green,[-.114,0,0],[.521,0,0],.334,{seg:22});
    spin(k,p.green,0,0,0,[[-.56,.086],[-.501,.177],[-.443,.292],[-.401,.328],
      [-.359,.336],[.347,.336],[.42,.296],[.543,.198]]);
    k.rod(p.green2,[.381,0,0],[.61,0,0],.347,{seg:24,taper:.918});
    k.rod(p.shadow,[.59,0,0],[.625,0,0],.297,{seg:24});
    k.rod(p.green2,[-.436,0,0],[-.395,0,0],.36,{seg:22});
    for(let j=0;j<23;j++){
      const a=j*TAU/23;
      k.box(p.green,0,.338*Math.cos(a),.338*Math.sin(a),.743,.082,.018,{rot:[a,0,0],faces:31});
    }
    k.detail(3,()=>{
      for(let i=-7;i<=7;i++){
        const y=i*.037;
        k.box(p.teal,.63,y,0,.026,.022,Math.sqrt(.295**2-y*y)*2);
      }
    });
    k.rod(p.green2,[.626,0,0],[.658,0,0],.099,{seg:16});
    k.box(p.green,0,.368,0,.394,.158,.326);
    k.box(p.green2,0,.458,0,.436,.045,.353);
    k.box(p.green,-.051,.469,.089,.178,.057,.092);
    k.tube(p.rubber,[[.087,.392,.133],[.087,.364,.448],[.331,.271,.568],[.619,-.273,.568],[.619,-.924,.568]],.031,{seg:9,segs:18});
    // Rolled amber coupling cover, fixed to an independent saddle.
    k.rod(p.ochre,[-.96,0,0],[-.494,0,0],.172,{seg:20,taper:1.151});
    for(let i=0;i<8;i++)k.box(p.bronze,-.875+i*.044,.072,-.163,.018,.055,.012,{rot:[.36,0,0],level:3});
    k.box(p.ochre,-.697,-.241,0,.305,.204,.349);
    k.box(p.green2,0,-.523,0,1.039,.364,.761);
    k.box(p.green,0,-.359,0,.953,.147,.68);
    k.box(p.iron,0,-.687,0,1.126,.071,.869);
    for(const s of signs)for(const a of signs){
      k.box(p.green,s*.297,-.287,a*.232,.237,.143,.197);
      k.rod(p.zinc,[s*.297,-.311,a*.285],[s*.297,-.18,a*.285],.028,{seg:6});
    }
    plaque(k,'label',0,-.522,-.398,.514,.248);
  });
}

function dial(k){
  const p=k.p;
  k.rod(p.bronze,[0,0,-.067],[0,0,.051],.198,{seg:64});
  k.rod(p.iron,[0,0,.035],[0,0,.091],.176,{seg:48});
  k.ring(p.lustre,0,0,-.061,.184,.023,{seg:64,cross:11});
  roundel(k,'gauge',0,0,-.071,.172);
  const t=pi*.75-1.5*pi*142/250;
  k.rod(p.red,[-.038*Math.sin(t),-.038*Math.cos(t),-.079],[.148*Math.sin(t),.148*Math.cos(t),-.079],.0041,{seg:6,taper:.651});
  k.rod(p.brass,[0,0,-.075],[0,0,-.088],.016,{seg:24});
  k.rod(p.bronze,[0,0,-.087],[0,0,-.089],.009,{seg:12});
  k.ring(p.iron,0,0,-.084,.168,.0043,{seg:56,cross:7});
  k.detail(3,()=>{
    k.grid(p.glass,36,1,(u,v)=>{
      const a=TAU*u;
      return [[v*.167*Math.cos(a),v*.167*Math.sin(a),-.091],[0,0,-1],[u,v]];
    });
  });
}

export function valveWheel(k,r,m=k.p.red){
  const p=k.p;
  k.ring(m,0,0,0,r,.082*r,{seg:32,cross:8});
  k.rod(m,[0,0,-r*.132],[0,0,.146*r],r*.178,{seg:14});
  k.rod(p.brass,[0,0,-r*.182],[0,0,-.106*r],r*.117,{seg:6});
  for(let i=0;i<5;i++){
    const a=i*TAU/5,x=r*Math.cos(a),y=r*Math.sin(a);
    k.rod(m,[x*.087,y*.087,.043*r],[x,y,0],r*.062,{seg:6,taper:.792});
  }
}

function header(k){
  const p=k.p,x=volute;
  const h=axis-.285;
  // From tank floor through the suction bell. The discharge check valve
  // and hand isolation valve are independent of the pump feet.
  k.tube(p.green,[[x,h,-.936],[x,h,-1.033],[x,h-.046,-1.149],[x,h-.144,-1.237],
    [x,h-.264,-1.272],[x,.287,-1.272],[x,-.157,-1.272]],.164,{seg:20,segs:18});
  k.rod(p.green2,[x,.02,-1.272],[x,.233,-1.272],.241,{seg:20,taper:.853});
  k.rod(p.brass,[x,.073,-1.272],[x,.094,-1.272],.256,{seg:20});
  k.box(p.plinth,x,.068,-1.272,.721,.14,.747);
  k.tube(p.green2,[[x,h,.938],[x,h,1.136],[x,h+.06,1.288],[x,h+.237,1.375],
    [x,h+.411,1.387],[x,1.501,1.387]],.164,{seg:18,segs:17});
  k.rod(p.green2,[x,1.456,1.387],[x,2.746,1.387],.164,{seg:20});
  for(const y of [1.279,2.01,2.603]){
    k.rod(p.green2,[x,y-.047,1.387],[x,y+.047,1.387],.238,{seg:20});
    k.rod(p.brass,[x,y-.01,1.387],[x,y+.01,1.387],.241,{seg:20});
  }
  k.rod(p.green,[x,1.429,1.387],[x,1.909,1.387],.233,{seg:20});
  k.rod(p.green,[x,1.694,1.281],[x,1.694,1.072],.159,{seg:18});
  k.rod(p.bronze,[x,1.694,1.084],[x,1.694,.927],.086,{seg:14});
  k.rod(p.zinc,[x,1.694,.92],[x,1.694,.788],.026,{seg:12});
  k.frame(x,1.694,.799,0,()=>valveWheel(k,.317));
  k.tube(p.green2,[[x,2.742,1.387],[x,2.911,1.387],[x-.092,3.068,1.387],
    [x-.307,3.157,1.387],[x-.731,3.157,1.387],[-2.466,3.157,1.387]],.164,{seg:18,segs:17});
  flange(k,-1.924,3.157,1.387,.222,half);
  k.tube(p.green2,[[-2.358,3.157,1.387],[-2.477,3.157,1.387],[-2.691,3.04,1.387],
    [-2.752,2.849,1.387],[-2.752,2.624,1.387]],.164,{seg:16,segs:12});
  k.rod(p.green2,[-2.752,-.06,1.387],[-2.752,2.673,1.387],.164,{seg:18});
  for(const y of [.295,2.136]){
    k.rod(p.bronze,[-2.752,y,1.387],[-2.752,y+.072,1.387],.207,{seg:20});
    k.box(p.green,-3.081,y+.039,1.387,.536,.081,.249);
  }
  k.box(p.plinth,-2.752,.082,1.387,.591,.178,.579);
  k.block(-2.827,1.387,.745,.615,0,3.04);
  k.box(p.plinth,x,.097,1.387,.652,.209,.629);
  for(const s of signs)k.box(p.green,x+s*.181,.591,1.387,.081,.927,.171);
}

export function pump(k){
  const p=k.p;
  k.frame(base,0,baseZ,0,()=>{
    k.block(.084,0,3.343,1.453);
    k.block(volute,.026,.865,3.453);
    k.shot('delivery',1.588,0,-3.56,-.112,1.114,.173);
    k.shot('manifold',2.736,0,2.952,-.662,1.242,.799);
    k.shot('pressure',volute+.354,0,-1.474,volute,1.837,0);
    k.detail(1,()=>{
      k.box(p.cut,.047,.138,0,3.198,.276,1.438,{step:.229});
      k.box(p.green2,.047,.289,0,3.099,.075,1.355,{step:.213});
      k.box(p.bronze,.047,.281,0,3.127,.027,1.377);
      voluteCase(k);
      motor(k);
      header(k);
      k.frame(volute,1.896,0,0,()=>dial(k));
      // An independently supported maintenance lamp. Its pressed skirt
      // keeps direct glare out of the operator's sight line.
      k.rod(p.bronze,[-1.394,.246,-.49],[-1.394,2.429,-.49],.029);
      k.tube(p.bronze,[[-1.394,2.36,-.49],[-1.394,2.489,-.49],[-1.287,2.568,-.49],
        [-1.129,2.568,-.49],[-.639,2.568,-.49],[-.477,2.559,-.49],[-.397,2.438,-.49]],.029);
      k.rod(p.green2,[-.397,2.282,-.49],[-.397,2.468,-.49],.206,{taper:.269,seg:20});
      k.rod(p.brass,[-.397,2.278,-.49],[-.397,2.306,-.49],.211,{seg:20});
      k.rod(p.lamp,[-.397,2.25,-.49],[-.397,2.281,-.49],.182,{seg:20});
    });
    k.detail(3,()=>{
      for(const a of signs)for(const x of [-1.334,-.588,.38,1.429]){
        k.rod(p.zinc,[x,.32,a*.586],[x,.367,a*.586],.027,{seg:6});
        k.rod(p.bronze,[x,.32,a*.586],[x,.337,a*.586],.041,{seg:12});
      }
    });
  });
}

export function inspection(k){
  const x=base+volute,z=baseZ;
  k.app.actions.add({id:'pressure-dial',label:'Check the delivery pressure',radius:.244,
    reach:2.167,point:here(x,1.899,z-.094),enabled:({p})=>p.z<here(0,0,z-.47).z,
    inspect:{eye:here(x+.052,1.917,z-.881),target:here(x,1.896,z),up:upAt(S+x),vertical:32,horizontal:38,back:'Step back'}});
}

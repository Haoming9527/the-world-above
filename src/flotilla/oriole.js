import { mix, smooth } from '../base/space.js';
import { m, sides, halfPi, Yard, tau } from './yard.js';
import { cleat, lifebuoy, rail, vent, mast } from './hardware.js';

function beam(x){
  return 1.976-.591*Math.max(0,(x-2.713)/2.72)**2-.40*Math.max(0,(-x-3.911)/1.801)**2;
}
const sheer=x=>1.013+.261*smooth(2.067,5.43,x)+.067*smooth(-4,-5.712,x);
const hullX=t=>mix(-5.712,5.43,t);
function hull(y){
  const nx=y.fine?52:y.close?18:8;
  const ribs=y.close?[
    [0,-1.05,m.bilge],[.589,-1.05,m.bilge],[.824,-.921,m.bilge],[.911,-.682,m.seal],
    [.961,-.26,m.oxide],[.975,.079,m.bilge],[.999,.647,m.ochre],[1,1,m.ochre]
  ]:[[0,-1,m.bilge],[.933,-.646,m.bilge],[1,.724,m.ochre],[1,1,m.ochre]];
  const section=(x,h,w,k)=>[x,h+smooth(-.18,1,h)*(sheer(x)-1),beam(x)*w*k];
  for(const side of sides){
    for(let i=1;i<ribs.length;i++){
      const [w0,h0,c]=ribs[i-1],[w1,h1]=ribs[i];
      y.grid(c,nx,y.fine?3:1,(u,v)=>section(hullX(u),mix(h0,h1,v),mix(w0,w1,v),side),side<0);
    }
    for(const t of [0,1]){
      const x=hullX(t);
      for(let i=2;i<ribs.length;i++){
        const [w0,h0,c]=ribs[i-1],[w1,h1]=ribs[i];
        y.grid(c,1,1,(u,v)=>section(x,mix(h0,h1,u),mix(w0,w1,u)*v,side),side*(t-.5)<0);
      }
    }
    if(!y.close)continue;
    for(const [h,r] of [[.707,.133],[.856,.087],[1.335,.061]]){
      const count=y.fine?8:4;
      y.grid(m.rubber,nx,count+2,(u,v)=>{
        const x=hullX(u);
        const a=Math.PI*Math.max(0,Math.min(1,(v*(count+2)-1)/count));
        const flange=v===0||v===1?-.052:.033+r*Math.sin(a);
        return [x,sheer(x)+h-1-r*Math.cos(a),side*(beam(x)+flange)];
      },side<0);
    }
    // Bulwarks with real open freeing ports.
    for(let i=0;i<7;i++){
      const x0=hullX(i/7),x1=hullX((i+1)/7);
      for(const [t0,t1,h] of [[0,.28,0],[.28,.73,.122],[.73,1,0]]){
        const wall=(u,v,r)=>{
          const x=mix(x0,x1,mix(t0,t1,u));
          return [x,sheer(x)+mix(h,.343,v),side*(beam(x)-.026*v-.028*r)];
        };
        y.grid(m.ochre,3,2,(u,v)=>wall(u,v,0),side<0);
        y.grid(m.ochre,3,2,(u,v)=>wall(u,v,1),side>0);
        if(h>0&&y.fine){
          y.grid(m.paint,3,1,(u,v)=>wall(u,0,v),side>0);
          for(const f of [0,1])y.grid(m.paint,1,1,(u,v)=>wall(f,v,u),(f===1)!==(side<0));
        }
      }
      const x=x0+.088,z=side*(beam(x)-.071);
      y.box(m.paint,[x,sheer(x)+.167,z],[.065,.334,.108],.008);
    }
    for(const x of [-4.669,-3.391,-2.113,-.835,2.926,4.191]){
      if(y.fine){
        const z=side*(beam(x)+.106);
        y.rod(m.iron,[x,sheer(x)-.273,z],[x,sheer(x)-.273,z+.041*side],.046,8);
      }
    }
    for(const x of [-4.59,4.61])cleat(y,x,sheer(x)+.003,side*1.403,.884);
    y.box(m.rubber,[-5.7,.774,side*.851],[.098,.26,1.606],.044);
  }
  y.grid(m.deck,nx,y.fine?19:1,(u,v)=>{
    const x=hullX(u);
    return [x,sheer(x),beam(x)*(v*2-1)];
  },true);
  // Replaceable laminated pushing knees project beyond the bow.
  for(const side of sides){
    const z=side*.926;
    y.box(m.iron,[5.447,1.139,z],[.15,1.738,.472],.043);
    y.box(m.rubber,[5.593,1.151,z],[.302,1.682,.422],.074);
    if(y.fine){
      for(let i=0;i<12;i++){
        y.box(m.gasket,[5.746,.444+i*.128,z],[.008,.018,.281]);
      }
      for(const d of sides){
        for(const h of [.637,1.31,1.813]){
          y.rod(m.alloy,[5.431,h,z+d*.217],[5.431,h,z+d*.25],.047,8);
        }
      }
    }
    y.rod(m.iron,[4.835,1.248,z],[5.422,1.886,z],.087,10);
    y.rod(m.tape,[5.477,1.995,z],[5.477,2.067,z],.109,10);
  }
}

function house(y){
  const x=.999;
  const far=!y.close;
  const profile=[
    [-.714,-.881],[-.499,-1.192],[2.063,-1.192],[2.489,-.847],
    [2.489,.847],[2.063,1.192],[-.499,1.192],[-.714,.881]
  ];
  const glass=y.close?m.glass:m.opaqueGlass;
  const end=(i,h)=>{
    const [a,b]=profile[i%8];
    const t=smooth(2.032,3.144,h);
    return [a+(a-x)*t*.119,h,b*(1+t*.104)];
  };
  for(let i=0;i<8;i++){
    const heights=far?[[1.002,2.043,m.porcelain],[2.043,3.143,glass]]:[
      [1.002,1.174,m.marine],[1.174,1.72,m.porcelain],[1.72,1.94,m.marine],
      [1.94,2.073,m.porcelain],[2.073,3.072,glass],[3.072,3.21,m.porcelain]
    ];
    for(const [lo,hi,mat] of heights){
      const p=end(i,lo),q=end(i+1,lo),r=end(i,hi),s=end(i+1,hi);
      y.grid(mat,y.fine?8:1,y.fine?3:1,(a,b)=>[0,1,2].map(k=>
        mix(mix(p[k],q[k],a),mix(r[k],s[k],a),b)),true);
    }
    if(far)continue;
    const a=end(i,2.047),b=end(i,3.144);
    y.rod(m.gasket,a,b,.069,9);
    const roof=end(i+1,3.119);
    y.rod(m.porcelain,b,roof,.084,9);
    const j=(i===1||i===5)?3:(i===3||i===7)?2:1;
    for(let k=1;k<j;k++){
      const t=k/j;
      const p=end(i+1,2.047),q=end(i+1,3.144);
      y.rod(m.charcoal,a.map((v,i)=>mix(v,p[i],t)),b.map((v,i)=>mix(v,q[i],t)),.033,7);
    }
  }
  y.box(m.porcelain,[.905,3.217,0],[3.924,.166,2.852],.082,null,.364);
  y.box(m.marine,[.905,3.27,0],[3.956,.061,2.866],.023);
  if(far)return;
  y.box(m.charcoal,[2.034,1.264,0],[.437,.538,1.452],.021);
  y.box(m.iron,[1.91,1.684,0],[.487,.36,1.726],.028);
  y.box(m.charcoal,[1.911,1.902,0],[.537,.105,1.813],.023,[0,0,.22]);
  for(const d of sides){
    y.box(m.teal,[.66,1.692,d*.47],[.576,.146,.575],.052);
    y.box(m.teal,[.389,2.051,d*.47],[.142,.679,.57],.049,[0,0,.085]);
    y.rod(m.iron,[.655,1.007,.47*d],[.655,1.71,.47*d],.067);
    const z=d*1.2;
    y.sign(m.ink,[.77,1.83,d*1.192],1.718,.173,d,3);
    y.box(m.iron,[.87,3.347,d*1.148],[.573,.144,.285],.038);
    y.box(d>0?m.starboard:m.port,[.986,3.369,d*1.284],[.267,.093,.072],.027);
    y.box(m.chalk,[.236,3.321,d*.669],[.47,.146,.571],.071);
    y.box(m.vent,[.236,3.393,d*.669],[.325,.024,.486],.01);
    const pts=[[-5.39,sheer(-5.39)+.341,d*1.695],
      [-4.074,sheer(-4.074)+.341,d*1.934],[-1.241,1.35,d*1.97]];
    rail(y,pts,{height:.713,cap:m.alloy});
    rail(y,[[.002,1.35,d*1.967],[2.673,1.368,d*1.954],[4.026,1.522,d*1.819],
      [4.693,1.598,d*1.624]],{height:.713,cap:m.alloy});
    lifebuoy(y,1.122,1.646,d*2.032,d);
    if(!y.fine)continue;
    vent(y,1.608,1.44,z,.53,.343,d);
    y.box(m.iron,[-.009,1.46,z],[.617,.461,.042],.019);
    y.box(m.chalk,[-.009,1.46,d*1.226],[.559,.412,.015],.006);
    y.rod(m.brass,[.063,1.522,d*1.225],[.063,1.522,d*1.268],.022);
    y.rod(m.brass,[.063,1.522,d*1.268],[.22,1.522,d*1.268],.022);
    const a=1.922,b=2.803;
    for(const x of [.117,.708])y.box(m.iron,[x,1.319,d*1.914],[.042,.627,.065],.009);
    for(const h of [1.238,1.42,1.602]){
      y.box(m.iron,[.413,h,d*1.833],[.721,.047,.203],.011);
    }
    y.wire(m.alloy,[[a,2.08,d*1.27],[a,2.264,d*1.52],[1.94,2.593,d*1.526],
      [1.962,b,d*1.346]],.019,10);
    y.rod(m.alloy,[a,2.08,d*1.183],[a,2.08,d*1.277],.033);
    y.rod(m.alloy,[1.962,b,d*1.265],[1.962,b,d*1.352],.033);
    for(let j=0;j<4;j++){
      y.box(m.gasket,[.119+.072*j,3.412,d*.669],[.028,.027,.465]);
    }
  }
  mast(y,1.049,3.3,0,1.17);
  y.rod(m.iron,[1.049,4.015,-.782],[1.049,4.015,.782],.033);
  for(const d of sides){
    y.box(m.iron,[1.043,4.036,.649*d],[.165,.146,.254],.032);
    y.box(m.sidelight,[1.137,4.047,.649*d],[.025,.103,.214],.011);
    y.rod(m.bright,[1.049,3.714,0],[1.049,4.015,.687*d],.018,7);
    y.rod(m.iron,[2.712,2.327,.398*d],[2.485,2.028,.324*d],.019,7);
  }
  if(!y.fine)return;
  // Pair of demisters and articulated wiper arms on the wheelhouse face.
  for(const d of sides){
    const v=d*.413;
    y.rod(m.charcoal,[2.559,2.066,v],[2.635,2.582,v-.154],.013,7);
    y.rod(m.gasket,[2.544,2.209,v-.093],[2.682,2.977,v-.131],.019,7);
    y.rod(m.iron,[2.48,2.117,v],[2.618,2.117,v],.052,8);
  }
  vent(y,2.23,3.337,.303,.487,.077,1,3);
}

function serviceGear(y){
  if(!y.close)return;
  // Hydraulic service knuckle folded over the port side of the afterdeck.
  const z=-1.098;
  y.rod(m.iron,[-1.885,1.002,z],[-1.885,1.39,z],.483,18,.369);
  y.rod(m.ochre,[-1.885,1.389,z],[-1.885,1.719,z],.345,18);
  const shoulder=[-1.885,1.517,z],elbow=[-2.438,2.654,z],wrist=[-4.825,2.351,z];
  y.box(m.ochre,[-2.155,2.096,z],[.33,1.339,.323],.036,[0,0,.443],.133);
  y.box(m.ochre,[-3.642,2.507,z],[2.53,.249,.243],.032,[0,0,.125],.124);
  y.box(m.iron,[-4.613,2.194,z],[1.085,.166,.166],.024,[0,0,.125]);
  y.rod(m.gasket,[-2.103,1.487,z+.214],[-2.58,2.001,z+.214],.073);
  y.rod(m.bright,[-2.543,1.961,z+.214],[-2.902,2.4,z+.214],.036);
  for(const p of [shoulder,elbow,wrist]){
    y.rod(m.iron,[p[0],p[1],z-.174],[p[0],p[1],z+.174],.146,12);
    y.rod(m.alloy,[p[0],p[1],z-.187],[p[0],p[1],z+.187],.063,9);
  }
  if(y.fine)for(const d of sides)y.sign(m.letter,[-3.91,2.476,z+d*.122],.674,.115,d,14);
  y.rod(m.line,[-5.095,2.146,z],[-5.095,1.61,z],.013);
  y.rod(m.iron,[-5.095,1.58,z],[-5.095,1.656,z],.033,9);
  y.ring(m.oxide,[-5.098,1.528,z],.087,.023,[0,0,0],-halfPi*2.85,Math.PI*1.85,17,7);
  if(y.fine){
    for(let i=0;i<3;i++){
      const r=z-.132+i*.064;
      y.wire(m.rubber,[[-1.782,1.559,r],[-1.991,2.336,r],[-2.36,2.891,r],
        [-2.734,2.837,r],[-4.403,2.583,r],[-4.872,2.572,r],[-4.943,2.371,r]],.02,24);
    }
    for(let i=0;i<3;i++)y.box(m.charcoal,[-3.31-i*.117,2.546-i*.014,z],[.064,.257,.254],.009,[0,0,.125]);
  }
  // Intake hose reel, bearing saddles and torsion handle.
  const ax=-3.71,az=.732;
  y.rod(m.rubber,[ax-.483,1.641,az],[ax+.483,1.641,az],.446,20);
  for(const d of sides){
    const x=ax+d*.465;
    y.rod(m.marine,[x-.039,1.641,az],[x+.039,1.641,az],.561,22);
    y.rod(m.brass,[x-d*.023,1.641,az],[x+d*.185,1.641,az],.109,10);
    y.box(m.iron,[x+d*.095,1.321,az],[.099,.636,.124],.029);
    for(const k of sides)y.rod(m.iron,[x+d*.095,1.638,az],[x+d*.095,1.036,az+k*.413],.039);
  }
  if(y.fine){
    for(let i=-4;i<=4;i++)y.ring(m.line,[ax+i*.089,1.641,az],.438,.046,[0,halfPi,0],0,Math.PI*2,24,7);
    y.wire(m.rubber,[[ax+.331,1.752,az+.409],[-2.714,1.368,1.213],
      [-2.525,1.138,.829],[-2.327,1.11,.13],[-1.699,1.166,.103]],.055,22);
    y.rod(m.brass,[-1.825,1.16,.103],[-1.629,1.17,.103],.08,12);
    const coil=[];
    for(let i=0;i<=100;i++){
      const angle=i*.05*tau,r=.174+.00217*i;
      const x=3.358+Math.cos(angle)*r;
      coil.push([x,sheer(x)+.0205,.586+Math.sin(angle)*r]);
    }
    y.wire(m.rope,coil,.021,118,6);
  }
  y.box(m.iron,[-1.307,1.225,.825],[.653,.421,1.12],.038);
  y.box(m.oxide,[-1.307,1.45,.825],[.672,.071,1.135],.022);
  if(y.fine)for(const d of sides){
    y.box(m.alloy,[-1.638,1.409,.825+d*.377],[.038,.125,.073],.008);
  }
}

// Replaceable chafing guards at the two forward shoulders. Their lanyards
// are fastened inside the bulwark, out of the pushing pads' working face.
function fenders(y){
  if(!y.close)return;
  for(const d of sides){
    const x=4.461,z=d*1.936;
    y.rod(m.rubber,[x,.376,z],[x+.117,1.155,z],.138,14,.149);
    y.rod(m.charcoal,[x+.117,1.146,z],[x+.131,1.249,z],.138,12,.036);
    if(y.fine){
      for(let j=0;j<6;j++){
        const t=j/5;
        y.ring(m.gasket,[x+.115*t,.42+.684*t,z],.139,.014,[halfPi,0,-.145],0,tau,14,5);
      }
      y.ring(m.iron,[x+.134,1.26,z],.047,.017,[0,0,0],0,tau,12,6);
      y.wire(m.line,[[x+.135,1.268,z],[x+.145,1.494,z],
        [x+.119,1.645,z-d*.203],[x,1.515,d*1.493],[x+.112,1.366,d*1.384]],.017,18,6);
    }
  }
}

function afterdeck(y){
  if(!y.close)return;
  y.box(m.ochre,[-5.623,1.224,0],[.126,.343,3.247],.022,null,.158);
  y.rod(m.rubber,[-5.621,1.402,-1.588],[-5.621,1.402,1.588],.061,10);
  for(const d of sides){
    y.rod(m.iron,[-5.594,1.359,d*1.498],[-5.594,2.108,d*1.498],.034);
    y.rod(m.alloy,[-5.593,2.093,d*1.5],[-5.391,2.081,d*1.695],.03);
  }
  y.wire(m.line,[[-5.594,2.054,-1.496],[-5.559,1.836,-.49],
    [-5.559,1.836,.49],[-5.594,2.054,1.496]],.017,21);
  y.box(m.iron,[-4.926,1.074,0],[.732,.074,1.347],.028,null,.198);
  y.box(m.deck,[-4.922,1.126,0],[.672,.039,1.286],.016,null,.194);
  if(!y.fine)return;
  for(const d of sides){
    y.box(m.gasket,[-4.931,1.148,d*.495],[.219,.026,.076],.012);
    for(const x of [-5.188,-4.66])y.rod(m.alloy,[x,1.136,d*.557],[x,1.158,d*.557],.019,7);
    y.rod(m.iron,[-5.703,.559,d*1.142],[-5.703,1.29,d*1.142],.037);
  }
  for(const z of [.457,.833])y.rod(m.alloy,[-5.726,.449,z],[-5.726,1.176,z],.021,8);
  for(let j=0;j<4;j++){
    y.rod(m.alloy,[-5.737,.481+j*.221,.457],[-5.737,.481+j*.221,.833],.013,7);
  }
  // Damaged rope is re-coiled clear of the intake hose. The turn of each
  // coil rises slightly as it crosses the preceding one.
  const tangle=[];
  for(let i=0;i<=96;i++){
    const a=i/16*tau,r=.135+.00272*i;
    const x=-3.554+Math.cos(a)*r;
    tangle.push([x,sheer(x)+.02,-.474+Math.sin(a)*r]);
  }
  tangle.push([-3.061,1.034,-.473],[-2.855,1.034,-.171],[-2.986,1.034,.017]);
  y.wire(m.rope,tangle,.022,112,6);
  // Vertical access ladder to the navigation instruments.
  for(const x of [-.056,.428]){
    const z=-1.41;
    y.wire(m.alloy,[[x,1.074,z],[x,2.853,z],[x,3.396,z],
      [x,3.551,-1.193],[x,3.309,-.944]],.023,21);
    for(const h of [1.346,2.049,3.14])y.rod(m.iron,[x,h,z],[x,h,-1.177],.019);
  }
  for(let j=0;j<8;j++)y.rod(m.alloy,[-.05,1.289+j*.27,-1.409],[.426,1.289+j*.27,-1.409],.019,7);
  const x=-.957,z=-.774;
  y.rod(m.oxide,[x,1.145,z],[x,1.815,z],.128,14);
  y.rod(m.oxide,[x,1.809,z],[x,1.901,z],.128,14,.034);
  y.rod(m.iron,[x,1.893,z],[x,1.982,z],.033);
  y.rod(m.charcoal,[x,1.969,z-.138],[x,1.969,z+.023],.017);
  for(const h of [1.23,1.727]){
    y.ring(m.iron,[x,h,z],.129,.017,[halfPi,0,0],0,tau,16,6);
    y.box(m.iron,[-.776,h,z],[.144,.042,.119],.008);
  }
  y.wire(m.rubber,[[x,1.927,z],[-1.049,1.91,-.601],[-1.077,1.673,-.606],[-1.081,1.404,-.62]],.014,15);
  // Engine-room access, sill, rubber seals and a horizontal dog.
  y.box(m.gasket,[-.746,2.041,.154],[.097,1.918,.851],.022,null,.174);
  y.box(m.chalk,[-.801,2.039,.154],[.052,1.849,.799],.019,null,.195);
  y.box(m.charcoal,[-.835,2.544,.154],[.023,.637,.584],.009);
  y.box(m.opaqueGlass,[-.848,2.544,.154],[.016,.571,.511],.007);
  for(const h of [1.297,2.718])y.rod(m.iron,[-.839,h,.559],[-.839,h+.158,.559],.02);
  y.rod(m.brass,[-.818,1.935,-.162],[-.921,1.935,-.162],.033);
  y.rod(m.brass,[-.921,1.935,-.162],[-.921,1.935,.016],.022);
}

export function oriole(lod){
  const y=new Yard(lod);
  hull(y);house(y);serviceGear(y);fenders(y);afterdeck(y);
  return y.finish();
}

export function mooring(){
  const y=new Yard();
  for(const d of sides){
    const x=d*4.59,x0=d*8;
    const h=sheer(x)+.114;
    // Set under light tension. The sag clears the bulwark via a fairlead.
    y.rod(m.alloy,[x,h,1.42],[x,sheer(x)+.379,1.776],.028,8);
    y.wire(m.rope,[[x,h,1.399],[x+.067*d,sheer(x)+.391,1.801],
      [x+.186*d,sheer(x)+.378,1.96],[mix(x,x0,.64),1.171,2.511],
      [x0,1.137,2.798]],.024,32,8);
  }
  return y.finish().solid;
}

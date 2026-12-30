import { mix, smooth } from '../base/space.js';
import { carpet,cushion,pan,rowX,rowZ } from './cabin.js';
import { step } from './navigation.js';
import { m, sides, halfPi, Yard } from './yard.js';
import { cleat, lifebuoy, rail, vent, mast } from './hardware.js';

// Two deep, narrow demi-hulls and a shallow bridge deck. The forward
// sections close to fine entries beyond the bridge deck. Rubber landing
// belts lie on the parallel middle body only.
export function twin(y){
  const nx=y.fine?63:y.close?31:13;
  const x0=-11.692,x1=11.8;
  // Keep the fine bow and transom stations. The parallel body between
  // stations 10 and 56 is straight and needs fewer lighting samples.
  const runs=y.fine?49:y.close?20:13;
  const station=(t,a,b,intervals,tail,fore)=>{
    const k=t*intervals;
    return k<tail?mix(a,-8.9,k/tail):k<fore?mix(-8.9,5.46,(k-tail)/(fore-tail)):
      mix(5.46,b,(k-fore)/(intervals-fore));
  };
  const sample=t=>{
    if(y.fine){
      const k=t*runs;
      return mix(x0,x1,(k<=10?k:k>=27?k+29:mix(10,56,(k-10)/17))/78);
    }
    return y.close?station(t,x0,x1,runs,4,9):station(t,x0,x1,runs,3,5);
  };
  const foil=(x,d,f,h)=>{
    const nose=Math.max(0,(x-5.46)/6.34);
    const tail=Math.max(0,(-x-8.9)/2.9);
    const narrow=1-.974*nose**1.96-.123*tail**2;
    const lift=.20*tail*tail+.69*nose**3;
    const z=2.593+.036*tail-.046*nose+f*narrow;
    return [x,mix(h,h+lift,1-smooth(-1,.33,h)),d*z];
  };
  for(const side of sides){
    const panels=y.close?[
      [-.62,-.94,m.bilge],[.61,-.95,m.bilge],[.79,-.81,m.bilge],[.91,-.54,m.seal],
      [.978,-.28,m.marine],[1.018,.115,m.porcelain],[1.045,.206,m.marine],
      [1.055,.568,m.stripe],[1.056,.62,m.porcelain],[1.046,.812,m.porcelain],
      [.966,.889,m.porcelain],[-.946,.889,m.marine],[-1.031,.81,m.marine],
      [-.978,.069,m.bilge],[-.859,-.534,m.bilge],[-.756,-.881,m.bilge],[-.62,-.94]
    ]:[
      [-.62,-.94,m.bilge],[.61,-.95,m.bilge],[.907,-.63,m.marine],[1.02,.116,m.porcelain],
      [1.05,.206,m.marine],[1.055,.568,m.porcelain],[1.04,.87,m.porcelain],
      [-.97,.87,m.marine],[-.978,.069,m.bilge],[-.85,-.666,m.bilge],[-.62,-.94]
    ];
    for(let j=1;j<panels.length;j++){
      const [f0,h0,mat]=panels[j-1],[f1,h1]=panels[j];
      const step=mat===m.bilge?.61:.32;
      y.grid(mat,runs,y.fine?Math.ceil(Math.hypot(h1-h0,f1-f0)/step):1,
        (a,b)=>foil(sample(a),side,mix(f0,f1,b),mix(h0,h1,b)),side<0);
    }
    // Close each transom by horizontal waterlines intersecting the two
    // sides of its section. This carries each paint stripe around the end.
    const heights=[...new Set(panels.map(p=>p[1]))].sort((a,b)=>a-b);
    for(let k=1;k<heights.length;k++){
      const low=heights[k-1],high=heights[k],h=(low+high)*.5;
      const edges=[];
      for(let j=1;j<panels.length;j++){
        const [a,b]=panels[j-1],[c,d]=panels[j];
        if((h>b)!==(h>d))edges.push(v=>mix(a,c,(v-b)/(d-b)));
      }
      edges.sort((a,b)=>a(h)-b(h));
      const mat=h<-.25?m.bilge:h<.115?m.marine:h<.206?m.porcelain:h<.568?m.marine:h<.62?m.stripe:m.porcelain;
      for(const d of sides){
        y.grid(mat,y.fine&&d<0?6:1,1,(u,v)=>{
          const h=mix(low,high,v);
          return foil(d<0?x0:x1,side,mix(edges[0](h),edges.at(-1)(h),u),h);
        },d*side>0);
      }
    }
    if(!y.close)continue;
    const z=side*2.629;
    y.box(m.rubber,[-11.735,.723,z],[.123,.184,1.896],.04,null,.163);
    y.rod(m.iron,[-11.679,.021,z],[-11.784,.021,z],.256,18);
    y.rod(m.vent,[-11.787,.021,z],[-11.799,.021,z],.205,18);
    if(y.fine){
      for(const d of sides){
        y.box(m.iron,[-11.72,.431,z+d*.581],[.066,.204,.154],.024);
        y.rod(m.alloy,[-11.784,.431,z+d*.581],[-11.741,.431,z+d*.581],.049,8);
      }
      for(let j=0;j<5;j++)y.rod(m.iron,[-11.787,.723,z-.758+j*.379],[-11.799,.723,z-.758+j*.379],.024,8);
    }
    for(const [h,dz,w,c] of [[.637,.04,.052,m.alloy],[.715,.056,.091,m.rubber],[.785,.045,.037,m.rubber]]){
      const turns=y.fine?7:5;
      y.grid(c,y.fine?61:15,turns,(f,t)=>{
        const x=y.fine?mix(-11.775,10.88,f):station(f,-11.775,10.88,15,3,7);
        const [px,py,pz]=foil(x,side,1.048,h);
        // The two ends of the section return into the fastening channel.
        const a=Math.PI*Math.max(0,Math.min(1,(turns*t-1)/(turns-2)));
        const base=t===0||t===1?-.033:dz+.049*Math.sin(a);
        return [px,py-w*Math.cos(a),pz+side*base];
      },side<0);
    }
    if(y.fine){
      for(let j=0;j<13;j++){
        const x=-8.8+j*1.19;
        y.rod(m.alloy,[x,.715,side*3.731],[x,.715,side*3.749],.019,8);
      }
    }
  }
  const cheek=x=>3.605-.91*Math.max(0,(x-5.2)/5.36)**2-.16*Math.max(0,(-x-8.75)/2.88)**2;
  const deckX=t=>mix(-11.63,10.56,t);
  y.grid(m.plank,nx,y.fine?28:1,(u,v)=>{
    const x=deckX(u);
    return [x,1,(v*2-1)*cheek(x)];
  },true);
  y.grid(m.bilge,18,1,(u,v)=>[deckX(u),.561,(v*2-1)*cheek(deckX(u))*.96]);
  for(const side of sides){
    y.grid(m.chalk,nx,2,(u,v)=>[deckX(u),mix(.561,1,v),side*cheek(deckX(u))],side<0);
    const edge=(h,x,spread=0)=>[x,h,side*(cheek(x)+spread)];
    // Interrupted toe board at the accessible gangway.
    for(const [a,b] of [[-11.63,-.835],[.835,10.56]]){
      const n=Math.ceil(nx*.5);
      y.grid(m.porcelain,n,1,(u,v)=>edge(.985+.096*v,mix(a,b,u),.009),side<0);
      y.grid(m.porcelain,n,1,(u,v)=>edge(1.081,mix(a,b,u),.009-.10*v),side<0);
      if(y.close){
        y.grid(m.chalk,n,1,(u,v)=>edge(1+.081*v,mix(a,b,u),-.091),side>0);
        for(const x of [a,b])y.grid(m.chalk,1,1,(u,v)=>edge(1+.081*v,x,.009-.10*u),(x===a)!==(side<0));
      }
    }
    if(side<0){
      const x=-11.63,w=cheek(x);
      y.grid(m.porcelain,2,10,(u,v)=>[x,.561+.475*u,(v*2-1)*w],true);
      if(y.close)y.box(m.rubber,[x-.02,.68,0],[.11,.142,w*1.985],.034);
      if(y.fine)for(const k of sides){
        y.box(m.iron,[-11.65,.886,k*1.85],[.062,.153,.57],.029);
        y.box(m.port,[-11.685,.888,k*1.85],[.022,.088,.396],.009);
      }
    }else prow(y);
  }
}

// Cantilevered bow fairing with a downturned leading edge between the
// wave-piercing entries. The anchor roller is below the passenger sightline.
function prow(y){
  const width=2.695;
  const nose=t=>11.553-.82*Math.abs(t)**3.2;
  const nx=y.fine?46:y.close?23:9;
  const bands=[[.558,-.228,m.chalk],[.607,-.118,m.iron],[.619,-.01,m.rubber],
    [.749,.019,m.rubber],[.769,-.026,m.porcelain],[.947,-.085,m.porcelain],
    [1.007,-.123,m.porcelain],[1.025,-.165,m.porcelain]];
  for(let k=1;k<bands.length;k++){
    const [a,b,mat]=bands[k-1],[c,d]=bands[k];
    y.grid(mat,nx,1,(u,v)=>[nose(2*u-1)+mix(b,d,v),mix(a,c,v),width*(2*u-1)],true);
  }
  y.grid(m.chalk,nx,2,(u,v)=>[mix(10.56,nose(2*u-1)-.228,v),.558,width*(2*u-1)],true);
  y.grid(m.porcelain,nx,y.fine?6:1,(u,v)=>[mix(10.56,nose(2*u-1)-.165,v),mix(1,1.025,v),width*(2*u-1)]);
  for(const side of sides){
    for(let k=1;k<bands.length;k++){
      const [a,b,mat]=bands[k-1],[c,d]=bands[k];
      y.grid(mat,1,1,(u,v)=>[mix(10.56,nose(1)+mix(b,d,v),u),mix(a,c,v),width*side],side<0);
    }
    if(!y.close)continue;
    const z=side*1.697;
    y.box(m.charcoal,[10.846,1.119,z],[.361,.247,.542],.071);
    y.box(m.bright,[11.016,1.115,z],[.067,.194,.489],.032);
    y.box(m.headlight,[11.058,1.116,z],[.045,.128,.408],.022);
    y.box(m.chalk,[10.813,1.254,z],[.394,.044,.575],.021);
    y.rod(m.alloy,[10.572,1.039,z-.273],[10.572,1.039,z+.273],.036);
    if(y.fine){
      for(let i=-2;i<=2;i++)y.box(m.gasket,[10.893+i*.045,1.277,z],[.009,.004,.426]);
      y.box(m.iron,[10.681,1.046,2.331*side],[.161,.117,.226],.034);
      y.box(side>0?m.starboard:m.port,[10.716,1.109,2.331*side],[.102,.029,.19],.013);
      y.rod(m.bright,[10.568,1.034,z],[10.679,1.171,z],.016);
    }
  }
  if(!y.close)return;
  y.box(m.iron,[10.967,1.032,.017],[.773,.056,.471],.018);
  y.rod(m.alloy,[11.324,1.19,-.146],[11.324,1.19,.146],.079,13);
  for(const d of sides){
    y.box(m.bright,[11.147,1.169,.163*d],[.528,.254,.043],.021,[0,0,.123]);
    y.rod(m.iron,[11.323,1.191,.146*d],[11.323,1.191,.189*d],.038,8);
  }
  y.rod(m.iron,[10.63,1.096,0],[11.216,1.098,0],.064);
  if(y.fine){
    y.rod(m.alloy,[11.291,1.108,0],[11.551,.767,0],.041,10);
    y.box(m.iron,[11.545,.794,0],[.11,.076,.584],.037);
    for(const d of sides)y.box(m.alloy,[11.542,.859,d*.246],[.112,.188,.109],.039,[d*.28,0,0]);
  }
}

const aft=-8.83,fore=6.64,mid=(aft+fore)*.5;
const radius=2.412,sill=1.532;
export const panoramaRoom=[aft,fore,3.719];
function shell(x,theta,offset=0){
  const h=Math.sin(theta);
  return [x-(x-mid)*h*.147,sill+h*(2.256+offset),Math.cos(theta)*(radius+offset)];
}
function cabin(y){
  const steps=y.fine?18:y.close?9:5;
  const cover=y.close?m.glass:m.opaqueGlass;
  const pane=(mat,x0,x1,a,b,offset=0,ny=1,nx=1)=>{
    y.grid(mat,nx,ny,(u,v)=>shell(mix(x0,x1,u),mix(a,b,v),offset),(b<a)!==(offset<0));
  };
  const frame=[aft,-7.13,-5.44,-3.77,-2.2,-.83,.83,2.21,3.73,5.23,fore];
  for(const side of sides){
    const x=side>0?fore:aft;
    // The bulkhead closes the circular section. Perimeter and central
    // windshield frame stand proud of a laminated, slightly raked screen.
    y.grid(cover,steps*2,1,(u,v)=>{
      const [a,b,c]=shell(x,u*Math.PI);
      return [mix(x,a,v),mix(sill,b,v),c];
    },side<0);
    if(y.close){
      const [p,h]=shell(x,halfPi);
      y.rod(m.gasket,[x,sill,0],[p,h,0],.049,8);
      y.rod(m.bright,[x+.021*side,sill,0],[p+.021*side,h,0],.036,8);
      for(const k of sides){
        const z=k*1.48;
        const [a,b]=shell(x,Math.acos(z/radius));
        y.rod(m.charcoal,[x,sill,z],[a,b,z],.035,7);
      }
    }
    y.box(m.porcelain,[x-side*.041,1.25,0],[.092,.54,radius*2],.02,null,.31);
    y.box(m.marine,[x+side*.005,1.315,0],[.027,.246,radius*1.96],.012);
    for(const [lo,hi] of [[aft,-.842],[.842,fore]]){
      const x=(lo+hi)*.5,w=hi-lo;
      y.box(m.porcelain,[x,1.222,side*(radius-.045)],[w,.46,.093],.024,null,.32);
      y.box(m.marine,[x,1.296,side*(radius+.003)],[w-.033,.258,.027],.011,null,.41);
      y.box(m.chalk,[x,1.475,side*(radius-.043)],[w,.116,.089],.016,null,.38);
      if(y.close){
        y.box(m.wood,[x,1.534,side*(radius-.071)],[w,.066,.204],.024,null,.48);
        y.box(m.brass,[x,1.136,side*(radius+.007)],[w-.048,.024,.014]);
      }
    }
    if(y.close){
      y.sign(m.ink,[-4.04,1.299,side*(radius+.0165)],1.945,.207,side,0);
      y.sign(m.ink,[3.782,1.299,side*(radius+.0165)],1.708,.202,side,1);
    }
    doorway(y,side,cover);
    const a=side>0?0:Math.PI;
    pane(cover,aft,-.83,a,a+side*.813,0,steps,2);
    pane(cover,.83,fore,a,a+side*.813,0,steps,2);
    const stripe=(mat,start,end,n)=>pane(mat,aft-.047,fore+.047,a+side*start,a+side*end,
      .026,n,y.fine?31:1);
    stripe(m.marine,.805,.994,y.close?3:2);
    stripe(m.porcelain,y.close?1.01:.994,1.246,y.close?3:2);
    if(y.close){
      stripe(m.brass,.994,1.01,1);
      pane(m.gasket,aft,fore,a+side*.78,a+side*.817,.013);
      pane(m.gasket,aft,fore,a+side*1.232,a+side*1.255,.029);
      pane(m.porcelain,aft-.041,fore+.041,a+side*.825,a+side*1.255,-.049,4,y.fine?21:1);
      pane(m.sidelight,aft+.19,fore-.19,a+side*1.154,a+side*1.174,-.053,2);
      for(const cap of [.815,1.243]){
        y.grid(m.chalk,y.fine?28:3,1,(u,v)=>shell(mix(aft,fore,u),a+side*cap,mix(-.049,.026,v)),
          (cap>1)!==(side<0));
      }
      for(const x of [aft,fore]){
        y.grid(m.porcelain,1,6,(u,v)=>shell(x,mix(a+side*.815,a+side*1.243,v),mix(-.049,.026,u)),
          (x===fore)!==(side<0));
      }
    }
  }
  pane(cover,aft,fore,1.236,Math.PI-1.236,0,steps,1);
  if(!y.close){
    y.box(m.porcelain,[-6.427,3.769,0],[1.34,.337,1.34]);
    y.box(m.iron,[-6.427,3.951,0],[1.09,.052,1.04]);
    return;
  }
  for(const x of frame){
    const end=x===aft||x===fore;
    const w=end?.104:.061;
    for(const d of sides){
      pane(m.gasket,x-w-.018,x+w+.018,0,Math.PI,.009*d,steps*2);
      pane(end?m.porcelain:m.alloy,x-w,x+w,0,Math.PI,.031*d,steps*2);
    }
    for(const side of sides){
      const bound=x+side*w;
      y.grid(m.alloy,1,steps*2,(u,v)=>shell(bound,v*Math.PI,(u-.5)*.062),side>0);
    }
  }
  for(const d of sides){
    if(y.fine)for(const x of [-7.8,-6.46,5.71])vent(y,x,1.288,2.442*d,.626,.175,d,4);
  }
  mast(y,-3.77,3.783,0,.602);
  y.box(m.porcelain,[-6.427,3.769,0],[1.34,.337,1.34],.16);
  y.box(m.iron,[-6.427,3.951,0],[1.09,.052,1.04],.025);
  if(y.fine)for(let i=-4;i<=4;i++){
    y.box(m.alloy,[-6.427+.104*i,3.986,0],[.031,.028,.964],.011);
  }
}

export function doorway(y,side,glass,flat=false){
  const depth=side*2.403;
  const lip=side*2.446;
  const pitch=step=>flat?.48:step;
  // Splayed cheeks meet the curved glazed saloon exactly. A separate
  // double leaf can slide behind them, leaving a flat, full-height opening.
  for(const d of sides){
    if(!flat)for(const outside of [false,true]){
      y.grid(m.porcelain,y.fine?5:1,y.fine?14:5,(u,v)=>{
        const a=(side>0?0:Math.PI)+side*.814*v;
        const edge=shell(d*.83,a);
        return [mix(edge[0],d*.832,u)+d*(outside?.019:0),edge[1],mix(edge[2],depth,u)];
      },(d*side<0)!==outside);
    }
    y.box(m.porcelain,[d*.855,2.081,depth],[.119,2.158,.149],.021,null,pitch(.233));
    y.box(m.charcoal,[d*.78,2.064,depth],[.052,2.105,.078],.014,null,pitch(.27));
    y.leaf(side>0?d:0);
    y.grid(glass,1,1,(u,v)=>[d*(.016+.745*u),1.15+1.924*v,depth],side*d<0);
    y.box(m.gasket,[d*.011,2.053,depth],[.021,1.948,.046],.006,null,pitch(.235));
    y.box(m.alloy,[d*.389,1.106,depth],[.758,.123,.072],.014,null,pitch(.286));
    y.box(m.charcoal,[d*.756,2.082,depth],[.016,1.912,.038],.006,null,pitch(.197));
    if(y.fine)for(const k of [0,1,2])y.box(m.gasket,[d*(.124+.249*k),1.072,side*2.442],[.14,.024,.01]);
    y.leaf(0);
  }
  y.box(m.porcelain,[0,3.168,side*2.046],[1.912,.168,.886],.047,null,pitch(.216));
  // The boarding-side head contains the plug-door guide. Both leaves
  // move out far enough to clear the fixed button and slide under it.
  const guide=side>0;
  const face=guide?2.647:-2.4575;
  y.box(m.charcoal,[0,3.031,guide?2.497:depth],guide?[3.151,.112,.30]:[1.524,.112,.109],.022,null,pitch(.21));
  if(!y.close)return;
  if(guide)y.box(m.alloy,[0,3.106,2.517],[3.172,.067,.277],.014);
  y.sign(m.ink,[0,3.031,face],.937,.089,side,10);
  y.box(m.iron,[0,1.017,side*2.331],[1.674,.03,.357],.013);
  y.box(m.brass,[0,1.038,side*2.401],[1.533,.016,.043],.006);
  for(const k of sides){
    y.leaf(side>0?k:0);
    for(const h of [1.981,2.341]){
      y.box(m.tape,[.389*k,h,depth+side*.004],[.704,.017,.01]);
      if(y.fine)y.box(m.marine,[.389*k,h-.026,depth+side*.004],[.704,.021,.009]);
    }
    y.rod(m.alloy,[k*.085,1.778,lip],[k*.085,2.118,lip],.017);
    for(const h of [1.801,2.098])y.rod(m.iron,[k*.085,h,depth],[k*.085,h,lip],.017);
    y.leaf(0);
    y.box(m.sidelight,[k*.656,3.068,side*2.285],[.163,.039,.079],.018);
  }
  if(y.fine){
    y.box(m.iron,[.858,2.063,side*2.499],[.119,.319,.043],.019);
    y.box(m.starboard,[.858,2.169,side*2.523],[.081,.027,.01],.004);
    y.rod(m.brass,[.858,2.044,side*2.516],[.858,2.044,side*2.537],.036,12);
    y.leaf(side>0?1:0);
    y.box(m.marine,[.387,2.216,side*2.413],[.608,.091,.023],.011);
    y.sign(m.ink,[.387,2.217,side*2.4245],.556,.071,side,12);
    y.leaf(0);
  }
}

export function saloon(y,back=aft,front=fore,ceiling=3.719){
  if(!y.close)return;
  y.box(m.carpet,[(front+back)*.5,carpet-.0115,0],[front-back-.11,.023,4.69],0,null,.289);
  for(const side of sides){
    for(let row=0;row<13;row++){
      const x=rowX(row);
      if(Math.abs(x)<1.15||x<back+.45||x>front-.72)continue;
      const z=rowZ(side);
      if(!y.fine){
        y.box(m.teal,[x-.247,1.797,z],[.141,.81,1.457]);
        y.box(m.teal,[x+pan.centre,cushion-.056,z],[pan.depth,.112,1.442]);
        y.box(m.iron,[x-.122,1.199,z],[.214,.338,.271]);
        continue;
      }
      const padding=(row<4||row>10)?m.madder:m.teal;
      y.box(m.iron,[x-.157,1.193,z],[.272,.359,.222],.029);
      y.box(m.charcoal,[x-.104,1.309,z],[.43,.116,1.443],.025);
      y.box(m.wood,[x-.319,1.808,z],[.085,.84,1.47],.031,[0,0,.125]);
      for(let col=-1;col<=1;col++){
        const l=z+col*.489;
        y.box(padding,[x+pan.centre,cushion-.056,l],[pan.depth,.112,.467],.044);
        y.box(padding,[x-.258,1.839,l],[.117,.74,.466],.044,[0,0,.122]);
        if(col!==0)y.box(m.leather,[x-.278,2.114,l],[.152,.174,.398],.041,[0,0,.122]);
      }
      y.rod(m.bright,[x-.371,2.286,z-.683],[x-.371,2.286,z+.683],.019,10);
      for(const dz of sides){
        // Return the grab bar into each end of the laminated seat back.
        const returnZ=z+.636*dz;
        y.rod(m.alloy,[x-.37,2.209,returnZ],[x-.371,2.285,returnZ],.015,7,.015,false);
        const f=z+.727*dz;
        y.rod(m.iron,[x-.1,1.341,f],[x-.1,1.639,f],.019,6);
        y.box(m.wood,[x-.068,1.664,f],[.38,.057,.039],.017);
      }
    }
    for(const x of [-1.289,1.297]){
      const z=.646*side;
      y.rod(m.brass,[x,1.04,z],[x,ceiling,z],.021);
      y.rod(m.iron,[x,1.022,z],[x,1.118,z],.055,8);
    }
  }
}

function exterior(y,gate){
  if(!y.close)return;
  for(const d of sides){
    const side=z=>z*d;
    const head=[[.85,1,side(3.49)],[5.96,1,side(3.49)],[7.11,1,side(3.39)],
      [8.31,1,side(3.226)],[9.42,1,side(2.941)],[10.197,1,side(2.548)]];
    const aft=[[-.85,1,side(3.49)],[-8.73,1,side(3.49)],[-10.537,1,side(3.394)],
      [-11.249,1,side(3.103)]];
    rail(y,head);
    rail(y,aft);
    if(d<0||!gate)rail(y,[[-.85,1,side(3.49)],[.85,1,side(3.49)]]);
    y.box(m.marine,[.893,1.512,side(3.487)],[.132,1.017,.126],.03,null,.116);
    y.box(d>0?m.starboard:m.port,[.893,1.926,side(3.487)],[.14,.093,.136],.036);
    y.box(m.porcelain,[.893,1.994,side(3.487)],[.146,.036,.146],.016);
    lifebuoy(y,-3.189,1.552,side(3.612),d);
    for(const k of sides)y.box(m.alloy,[-3.189+k*.235,1.343,side(3.51)],[.052,.036,.071],.007);
    if(y.fine){
      cleat(y,9.741,1,side(2.261));
      cleat(y,-10.631,1,side(2.789));
      for(const x of [-9.755,-2.312,2.213,7.89]){
        const z=x>7?side(3.03):side(3.226);
        y.box(m.alloy,[x,1.008,z],[.564,.023,.261],.008);
        for(let i=0;i<6;i++){
          y.box(m.vent,[x-.205+i*.082,1.02,z],[.042,.007,.181]);
        }
      }
      for(const x of [-6.3,4.143]){
        y.box(m.iron,[x,1.026,side(3.435)],[.273,.06,.046],.011);
        y.box(m.iron,[x,1.13,side(3.435)],[.369,.184,.075],.029);
        y.box(m.sidelight,[x,1.101,side(3.39)],[.287,.047,.011]);
      }
    }
  }
  rail(y,[[10.197,1,-2.548],[10.334,1,-1.4],[10.334,1,1.4],[10.197,1,2.548]],{levels:[.215,.42,.625,.83]});
  rail(y,[[-11.249,1,-3.103],[-11.35,1,-1.14],[-11.35,1,1.14],[-11.249,1,3.103]]);
  threshold(y);
  for(const [x,d] of [[7.059,1],[-9.245,-1]]){
    y.box(m.chalk,[x,1.217,-.192],[.541,.434,3.21],.052,null,.34);
    for(let i=-2;i<=2;i++){
      y.box(m.wood,[x+i*.101,1.46,-.192],[.093,.049,3.215],.019,null,.287);
    }
    if(y.fine){
      for(const z of [-1.31,.94])vent(y,x+d*.271,1.222,z,.154,.21,d,4,true);
      for(const z of [-1.71,-.184,1.334]){
        y.wire(m.bright,[[x-.185,1.474,z],[x-.156,1.652,z],[x+.172,1.652,z],[x+.185,1.474,z]],.023,14);
      }
    }
  }
  if(y.fine){
    y.box(m.iron,[-10.423,1.017,0],[.904,.033,2.063],.014);
    y.box(m.chalk,[-10.423,1.047,0],[.846,.031,2.005],.014);
    for(const d of sides)y.box(m.gasket,[-10.423,1.066,d*.79],[.246,.011,.072],.004);
  }
}

export function threshold(y){
  // The threshold and two bearings remain fixed when the plate rises.
  const {z,h}=step;
  y.box(m.alloy,[0,1.012,z-.099],[1.541,.018,.168],.006,[-.153,0,0]);
  y.box(m.iron,[-.853,1.011,3.42],[3.347,.024,.044],.006);
  y.box(m.gasket,[-.853,1.023,3.42],[3.322,.004,.015]);
  for(const d of sides){
    y.box(m.iron,[.805*d,1.024,z],[.053,.057,.121],.016);
    y.rod(m.bright,[.709*d,h,z],[.836*d,h,z],.021);
  }
}

export function gannet(lod,gate=false){
  const y=new Yard(lod);
  twin(y);
  cabin(y);
  saloon(y);
  exterior(y,gate);
  return y.finish();
}

export function entry(){
  const gate=new Yard(),ramp=new Yard();
  gate.leaf(3);
  const z=3.42;
  for(const side of sides){
    gate.rod(m.alloy,[.77*side,1.044,z],[.77*side,2.048,z],.025);
    gate.box(m.iron,[.77*side,1.052,z],[.091,.056,.055],.011);
  }
  for(const h of [1.103,1.398,1.7,2.035]){
    gate.rod(h>2?m.wood:m.alloy,[-.771,h,z],[.771,h,z],h>2?.032:.019);
  }
  gate.box(m.marine,[0,1.534,z],[1.42,.26,.032],.014);
  gate.sign(m.ink,[0,1.534,z+.018],1.29,.195,1,7);
  gate.sign(m.ink,[0,1.534,z-.018],1.29,.195,-1,7);
  // A hinged boarding plate. The two underside shoes are the only parts
  // bearing on the floating pontoon. Mark the back for the raised position.
  ramp.leaf(2);
  const {h,z:p,run,half}=step;
  ramp.box(m.alloy,[0,h+.009,p+run*.5],[2*half,.015,run],.005);
  ramp.box(m.iron,[0,h+.017,p+.422],[1.441,.002,.806]);
  for(let i=0;i<9;i++)ramp.box(m.rubber,[0,h+.019,p+.061+.09*i],[1.413,.003,.034]);
  for(const d of sides){
    ramp.box(m.ochre,[.746*d,h+.017,p+.422],[.043,.003,.818]);
    ramp.box(m.rubber,[d*(half-.021),h+.001,p+run-.011],[.042,.002,.022]);
  }
  ramp.box(m.marine,[0,h-.005,p+.487],[1.424,.016,.222],.005);
  ramp.grid(m.ink,1,1,(u,v)=>[1.305*(u-.5),h-.015,p+.487+.171*(v-.5)],false,
    null,(u,v)=>[u,(8-v)/16]);
  const rail=gate.finish().solid,plate=ramp.finish().solid;
  // Include the full range of the rigid motion in the visibility tests.
  rail.boundingSphere.radius+=1.696;
  plate.boundingSphere.radius+=run;
  return {gate:rail,ramp:plate};
}

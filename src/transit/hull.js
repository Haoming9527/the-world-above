import {m,halves,railcar,seq,halfPi} from './form.js';

export const join=7.46;
export const rear=8.70;
const glassBottom=1.704,glassTop=3.26;
const central=[-2.67,-.89,.89,2.67];
const portals=[-5,-3.5,3.5,5];
const roofBars=[-join,-5.83,...central,5.83,join];
const up=[0,1,0],down=[0,-1,0];
export const topY=x=>3.754-.048*x*x;

export function path(g,mat,side,crossSection,z0,z1,step=2.2,invert=false,grain=false){
  let arc=0;const run=crossSection.map(([x,y],i)=>{
    if(i){const [a,b]=crossSection[i-1];arc+=Math.hypot(x-a,y-b)}
    return arc;
  });
  const dy=crossSection[1][1]-crossSection[0][1],dx=crossSection[1][0]-crossSection[0][0];
  const sense=(invert?-1:1)*(side<0?-1:1);
  g.grid(mat,crossSection.map((p,i)=>i),seq(Math.ceil((z1-z0)/step),z0,z1),
    (u,z)=>[side*crossSection[u][0],crossSection[u][1],z],
    [sense*dy,-sense*dx*side,0],(u,z)=>grain?[run[u],z]:[z,run[u]]);
}

// Follow the rounded corners of an aperture from outside to inside. Air and
// glass really occupy the opening. Black gasket and metal reveal are solids.
function contour(w,h,r,n){
  const p=[];
  for(let j=0;j<4;j++){
    const x=(j===1||j===2?-1:1)*(w/2-r),y=(j>1?-1:1)*(h/2-r);
    for(let k=0;k<=n;k++){
      const a=halfPi*(j+k/n);
      p.push([x+r*Math.cos(a),y+r*Math.sin(a)]);
    }
  }
  p.push(p[0]);return p;
}
export function window(g,glass,side,z,width,y0,y1,outer,inner,door=false,detail=4){
  const h=y1-y0,y=(y1+y0)/2;
  const section=door?[
    [outer,.001,.002,m.door],[outer,.053,.104,m.black],
    [outer-.006,.062,.096,m.bright],[outer-.014,.071,.089,m.rubber],
    [inner+.016,.073,.089,m.rubber],[inner+.006,.068,.093,m.silver],
    [inner,.055,.103,m.enamel],[inner,.001,.002]
  ]:[
    [outer,.001,.002,m.green],[outer,.049,.123,m.smoke],
    [outer-.009,.055,.116,m.black],[outer-.031,.076,.096,m.rubber],
    [outer-.052,.078,.094,m.rubber],[outer-.059,.09,.088,m.silver],
    [inner+.019,.074,.114,m.enamel],[inner,.059,.126,m.enamel],
    [inner,.001,.002]
  ];
  const curves=section.map(([x,offset,r])=>contour(width+2*(.001-offset),h+2*(.001-offset),r,detail)
    .map(([a,b])=>[side*x,y+b,z+a]));
  const steps=curves[0].map((_,i)=>i);
  let arc=0;
  const scale=steps.map((u,i)=>{
    if(i)arc+=Math.hypot(...curves[1][u].map((n,k)=>n-curves[1][u-1][k]));
    return arc;
  });
  for(let i=1;i<curves.length;i++){
    const c1=curves[i-1],c2=curves[i];
    const depth=Math.hypot(...c1[0].map((n,k)=>c2[0][k]-n));
    const outward=c1[0][0]===c2[0][0]?[i===1?side:-side,0,0]:[0,0,-1];
    g.grid(section[i-1][3],steps,[0,1],(u,v)=>v?c2[u]:c1[u],outward,(u,v)=>[scale[u],v*depth]);
  }
  glass.plane(m.glass,[side*(outer-(door?.024:.044)),y,z],[0,0,-side*(width-.107)],[0,h-.107,0]);
}
function panel(g,s,z0,z1,pocket,high){
  const len=z1-z0,z=(z0+z1)*.5;
  const outer=1.449,inside=1.286;
  const finish=m.green;
  // Sill, body waist and the copper strip aligned with the running board.
  if(!high){
    g.box(finish,[s*1.37,2.18,z],[.156,2.16,len]);
    g.plane(m.cream,[s*1.449,1.389,z],[0,0,-s*len],[0,.410,0]);
    if(Math.abs(z)<4)g.label('express',[s*1.45,2.822,z],[0,0,-s*.575],[0,.119,0],m.line);
    else g.label('car',[s*1.45,2.768,z],[0,0,-s*.172],[0,.219,0],m.car);
    return;
  }
  const lower=[1.1,1.163,1.184,1.53,1.594,1.66,glassBottom];
  for(let j=1;j<lower.length;j++){
    const y0=lower[j-1],y1=lower[j];
    const coat=[null,m.green,m.copper,m.cream,m.cream,m.green,m.green][j];
    g.plane(coat,[s*outer,(y0+y1)*.5,z],[0,0,-s*len],[0,y1-y0,0],Math.ceil(len/.57));
  }
  g.plane(m.enamel,[s*inside,1.402,z],[0,0,s*len],[0,.604,0],Math.ceil(len/.31),3);
  g.box(m.smoke,[s*(inside-.006),1.16,z],[.012,.115,len],.002);
  if(!pocket){
    g.box(m.ash,[s*1.263,1.681,z],[.102,.048,len-.002],.007,null,true);
    g.box(m.bronze,[s*1.212,1.672,z],[.004,.009,len-.002]);
    return;
  }
  const edge=Math.abs(z)<4?1:-1,doorEnd=z+len*.5*edge*Math.sign(z);
  // Recessed leaves run between these two faces. The structural jamb is
  // behind the pocket rather than crossing the moving leaf's path.
  g.plane(finish,[s*outer,(glassBottom+glassTop)*.5,z],[0,0,-s*len],[0,glassTop-glassBottom,0],5,9);
  g.plane(m.enamel,[s*inside,2.482,z],[0,0,s*len],[0,1.556,0],3,4);
  g.box(m.rubber,[s*1.435,2.18,z],[.026,2.158,len]);
  const atJamb=doorEnd-Math.sign(doorEnd-z)*.019;
  g.box(m.smoke,[s*1.447,2.181,atJamb],[.005,2.158,.037]);
  g.box(m.bronze,[s*1.449,2.181,atJamb],[.002,2.158,.006]);
  g.box(m.smoke,[s*1.302,2.18,z],[.030,2.158,len]);
  g.box(m.smoke,[s*1.37,2.18,2*z-doorEnd+Math.sign(doorEnd-z)*.014],[.11,2.154,.026]);
  for(const x of [1.436,1.302]){
    g.box(m.bronze,[s*x,2.18,doorEnd-Math.sign(doorEnd-z)*.018],[.027,2.158,.036],.004);
    g.box(m.rubber,[s*(x>1.37?1.420:1.320),2.18,doorEnd-Math.sign(doorEnd-z)*.012],[x>1.37?.009:.018,2.158,.022],.003);
  }
  const inner=Math.abs(z)<4;
  if(inner){
    g.box(m.cream,[s*1.2856,2.551,z],[.0027,.478,.588]);
    g.label('chart',[s*1.284,2.551,z],[0,0,s*.583],[0,.452,0]);
    for(const t of halves)g.box(m.bronze,[s*1.281,2.551+t*.239,z],[.01,.013,.607],.003);
    g.label('express',[s*1.45,2.822,z],[0,0,-s*.575],[0,.119,0],m.line);
  } else {
    g.box(m.porcelain,[s*1.2851,2.594,z],[.0037,.173,.137],.001);
    g.label('car',[s*1.283,2.594,z],[0,0,s*.131],[0,.167,0],m.car);
    g.label('car',[s*1.45,2.768,z],[0,0,-s*.172],[0,.219,0],m.car);
  }
  if(inner)for(const t of halves)g.box(m.bronze,[s*1.448,2.822+t*.072,z],[.004,.007,.661],.001);
  // Guard the pockets and give standing passengers a handhold. The centre
  // of the tube is 75 mm from the face, continued to a cast base.
  const poleZ=doorEnd-.133*Math.sign(doorEnd-z);
  const x=s*1.191;
  g.rod(m.bronze,[x,1.105,poleZ],[x,3.15,poleZ],.0185,12);
  g.bend(m.bronze,[[x,3.15,poleZ],[x-s*.014,3.211,poleZ],[x-s*.098,3.266,poleZ],[x-s*.098,3.448,poleZ]],.0185,9,11);
  g.rod(m.smoke,[x,1.10,poleZ],[x,1.157,poleZ],.034,14,.023);
  for(const h of [1.241,2.856])g.rod(m.copper,[x,h,poleZ],[x,h+.033,poleZ],.02,12);
}
function side(g,glass,s,level){
  const high=level===0;
  for(const [z0,z1] of [[-join,-5.83],[-2.67,2.67],[5.83,join]]){
    const length=z1-z0,Z=(z0+z1)*.5;
    if(high){
      panel(g,s,z0,z1,false,true);
      const cuts=z0===-2.67?central:[z0,z1];
      for(let j=1;j<cuts.length;j++)
        window(g,glass,s,(cuts[j]+cuts[j-1])*.5,cuts[j]-cuts[j-1],glassBottom,glassTop,1.449,1.286);
      if(z0===-2.67){
        g.label('company',[s*1.45,1.382,Z],[0,0,-s*1.452],[0,.293,0]);
        for(const sign of halves)g.box(m.bronze,[s*1.449,1.382,sign*1.69],[.002,.015,1.58]);
      }
    }else{
      if(level===1)path(g,m.enamel,s,[[1.286,1.10],[1.286,1.765]],z0,z1,20,true);
      path(g,m.cream,s,[[1.449,1.10],[1.449,1.624]],z0,z1,20);
      path(g,m.green,s,[[1.449,1.624],[1.449,1.773]],z0,z1,20);
      const cuts=z0===-2.67?central:[z0,z1];
      if(level===1){
        for(let j=1;j<cuts.length;j++)window(g,glass,s,(cuts[j]+cuts[j-1])*.5,
          cuts[j]-cuts[j-1],1.773,glassTop,1.449,1.286,false,1);
        if(z0===-2.67)g.label('company',[s*1.45,1.382,Z],[0,0,-s*1.452],[0,.293,0]);
      }else{
        g.plane(m.darkGlass,[s*1.399,2.472,Z],[0,0,-s*length],[0,1.59,0]);
        for(const z of cuts)g.box(m.green,[s*1.397,2.464,z],[.102,1.588,.099]);
      }
    }
  }
  for(const z of railcar.doorZ){
    if(level===0){
      for(const t of halves){
        const mid=z+t*1.165;
        panel(g,s,mid-.415,mid+.415,true,true);
      }
      // Level boarding. The sliding pair sits on a ridged stainless track.
      g.box(m.bright,[s*1.342,1.101,z],[.212,.012,1.5],.002);
      for(const x of [1.291,1.321,1.351,1.381,1.411,1.441])
        g.box(m.smoke,[s*x,1.107,z],[.009,.002,1.496]);
      g.box(m.bronze,[s*1.240,1.104,z],[.009,.013,1.501]);
      g.label('edge',[s*1.187,1.1013,z],[0,0,-s*1.454],[-s*.081,0,0]);
      g.box(m.black,[s*1.369,3.293,z],[.158,.066,1.5]);
    }else if(level===1){
      for(const t of halves)panel(g,s,z+t*1.165-.415,z+t*1.165+.415,true,false);
      g.box(m.smoke,[s*1.347,1.102,z],[.18,.018,1.51]);
    }else{
      g.box(m.green,[s*1.357,2.174,z],[.162,2.18,3.162]);
      g.plane(m.door,[s*1.446,2.175,z],[0,0,-s*1.494],[0,2.141,0]);
      g.plane(m.darkGlass,[s*1.448,2.47,z],[0,0,-s*1.335],[0,1.126,0]);
    }
  }
}

// The diffuser sits on the lower lip of a cast lighting rail. Its back
// and the thinner perforated supply grille enter the sloped ceiling.
export function coveUnit(g,s,C,L){
  g.box(m.strip,[s*1.092,3.477,C],[.047,.019,L-.13],.003,[0,0,-s*.39]);
  g.box(m.smoke,[s*1.1008,3.49725,C],[.074,.039,L-.071],.003,[0,0,-s*.39]);
  g.box(m.smoke,[s*1.042,3.536,C],[.064,.018,L-.20],0,[0,0,-s*.383]);
  g.box(m.grate,[s*1.03847,3.52816,C],[.059,.0025,L-.21],0,[0,0,-s*.38051]);
}
function roof(g,glass,level){
  for(const s of halves){
    path(g,m.green,s,[[1.449,3.26],[1.449,3.37],[1.423,3.458]],-join,join,level?20:.65);
    path(g,m.copper,s,[[1.423,3.458],[1.407,3.496]],-join,join,level?20:.93);
    const rim=[[1.407,3.496],[1.349,3.582],[1.255,3.639],[1.115,3.685],[.976,topY(.976)]];
    path(g,m.cream,s,rim,-join,join,level?20:.95);
    if(level===1){
      path(g,m.enamel,s,[[1.286,3.26],[1.273,3.382],[.978,3.568],[.938,3.705]],-join,join,19,true);
      g.box(m.strip,[s*1.092,3.466,0],[.047,.022,14.77]);
      g.box(m.bronze,[s*.935,3.58,0],[.045,.044,14.91]);
    }
    if(level===0){
      g.plane(m.smoke,[s*1.363,3.2598,0],[s*.172,0,0],[0,0,s*join*2],1,22);
      path(g,m.enamel,s,[[1.285,3.26],[1.285,3.316],[1.252,3.391],[1.185,3.462],[1.098,3.512],[.986,3.564]],-join,join,.43,true);
      path(g,m.walnut,s,[[.986,3.564],[.908,3.585],[.903,3.629]],-join,join,.52,true,true);
      path(g,m.rubber,s,[[.903,3.629],[.903,3.688],[.932,3.712],[.976,topY(.976)]],-join,join,1.05,true);
      for(const [a,b] of [[-join,-5.01],[-3.49,3.49],[5.01,join]]){
        const L=b-a,c=(a+b)*.5;
        g.box(m.walnut,[s*1.202,3.433,c],[.097,.047,L],.009,[0,0,-s*.78],true);
        g.box(m.bronze,[s*1.162,3.466,c],[.021,.025,L],.004,[0,0,-s*.78]);
      }
      for(let i=1;i<roofBars.length;i++){
        const L=roofBars[i]-roofBars[i-1],C=(roofBars[i]+roofBars[i-1])*.5;
        coveUnit(g,s,C,L);
      }
      for(const z of railcar.doorZ){
        g.box(m.smoke,[s*1.211,3.345,z],[.164,.167,1.917],.011);
        g.label('route',[s*1.128,3.348,z],[0,0,s*1.509],[0,.141,0],m.route);
      }
    }
  }
  const pane=level<2?glass:g;
  pane.grid(level<2?m.glass:m.darkGlass,seq(level===0?12:4,-.979,.979),[-join,join],
    (x,z)=>[x,topY(x),z],up);
  if(level===1)for(const z of roofBars)g.box(m.enamel,[0,3.695,z],[1.93,.081,.092]);
  if(level===0){
    for(const z of roofBars){
      const h=join===Math.abs(z)?.065:.043;
      for(const [dy,mat,width] of [[.013,m.green,h],[-.059,m.enamel,h]])
        g.grid(mat,seq(10,-.964,.964),[-1,1],(x,k)=>[x,topY(x)+dy,z+k*width],
          dy>0?up:down,(x,k)=>[x,k*width]);
      for(const s of halves){
        g.grid(m.smoke,seq(10,-.964,.964),[-.059,.013],(x,y)=>[x,topY(x)+y,z+s*h],[0,0,s]);
      }
    }
  }
}

function raft(g,level){
  if(level<2){
    // Separate sampling intervals at the door thresholds and seat bases.
    const widths=level===0?seq(14,-1.286,1.286):[-1.286,1.286];
    const cuts=[-join,-5.03,-3.47,3.47,5.03,join];
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i];
      g.grid(i%2?m.floor:m.mat,widths,seq(level?1:Math.ceil((b-a)/.155),a,b),(x,z)=>[x,1.1,z],up);
    }
    if(level===0)for(const s of halves){
      g.box(m.bronze,[s*.40,1.10032,0],[.011,.00065,14.915]);
      for(const z of portals)g.box(m.smoke,[0,1.10031,z],[2.55,.00066,.008]);
    }
  }
  g.box(m.frame,[0,.974,0],[2.878,.251,join*2]);
  for(const s of halves){
    path(g,m.skirt,s,[[1.36,.779],[1.439,.832],[1.449,.91],[1.449,1.099]],-join,join,level?20:.61);
    path(g,m.copper,s,[[1.45,1.065],[1.45,1.086]],-join,join,level?20:1.5);
    if(level===0){
      for(let i=0;i<6;i++){
        const z=(i-2.5)*1.267;
        g.box(m.skirt,[s*1.362,.594,z],[.081,.391,1.258],.015);
        g.box(m.grate,[s*1.403,.624,z],[.008,.164,.958],.003);
        for(const sign of halves)
          g.rod(m.bronze,[s*1.399,.728,z+.554*sign],[s*1.410,.728,z+.554*sign],.016,6);
      }
    }
  }
  g.box(m.blackSteel,[0,.607,0],[2.701,.433,7.689],level===0?.039:0);
  if(level===1)for(const s of halves)g.box(m.skirt,[s*1.357,.594,0],[.081,.391,7.62]);
  if(!level){
    // Diesel-like exhaust staining has no source on an electric train.
    // The removable inverter pans collect brake dust and grit at the sill.
    for(const z of [-3.379,-1.122,1.122,3.379])
      g.box(m.frame,[0,.835,z],[2.627,.084,.116],.009);
    // Shielded secondary coils live between the two banks of storage.
    // A replaceable non-conductive shoe covers each downward-facing pad.
    for(const z of [-2.26,0,2.26]){
      g.box(m.frame,[0,.302,z],[.483,.20,1.881],.016);
      g.box(m.steel,[0,.215,z],[.458,.067,1.818],.012);
      g.box(m.glare,[0,.178,z],[.421,.018,1.775],.007);
      for(const t of halves)for(const s of halves){
        g.box(m.blackSteel,[s*.229,.312,z+t*.712],[.074,.176,.076],.009);
        g.rod(m.smoke,[s*.231,.203,z+t*.712],[s*.231,.233,z+t*.712],.025,6);
      }
    }
    for(const s of halves)for(let i=0;i<3;i++){
      g.box(m.steel,[s*.718,.336,(i-1)*2.26],[.915,.123,2.154],.039);
      for(let j=0;j<5;j++)g.box(m.frame,[s*(.41+j*.15),.261,(i-1)*2.26],[.046,.041,2.02]);
    }
  }
}
export function shell(g,glass,level){
  raft(g,level);side(g,glass,-1,level);side(g,glass,1,level);roof(g,glass,level);
}

// Both halves use the same plane at x=0. A yaw of π puts one complete
// sliding pair on the opposite side without mirroring its inscriptions.
export function leaf(g,glass,sign,level){
  const z=.375*sign;
  if(level){
    g.box(m.door,[0,1.53,z],[.069,.838,.748]);
    g.box(m.door,[0,3.134,z],[.069,.247,.748]);
    for(const a of halves)g.box(m.door,[0,2.481,z+a*.337],[.068,1.14,.073]);
    glass.plane(m.glass,[0,2.491,z],[0,0,-.611],[0,1.142,0]);
    return;
  }
  const skin=(A,B)=>{
    const cuts=[-.373,-.349,-.207,0,.207,.349,.373];
    const levels=B-A>.32?[A,A+.022,A+.137,A+.305,B-.167,B-.035,B]:[A,A+.018,B-.035,B];
    for(const s of halves){
      g.grid(s>0?m.door:m.enamel,cuts,levels,(u,y)=>[s>0?.031:-.034,y,z+u],[s,0,0]);
      g.plane(m.smoke,[-.0015,(A+B)*.5,z+s*.373],[s*.065,0,0],[0,B-A,0]);
      g.plane(m.rubber,[-.0015,s>0?B:A,z],[.065,0,0],[0,0,-s*.746]);
    }
  };
  skin(1.111,1.825);skin(3.051,3.2597);
  window(g,glass,1,z,.746,1.825,3.051,.031,-.034,true);
  g.box(m.rubber,[0,2.181,sign*.007],[.073,2.136,.015],.002);
  g.box(m.smoke,[-.035,1.169,z],[.006,.105,.724],.001);
  g.box(m.bronze,[.032,1.207,z],[.006,.014,.737],.001);
  g.box(m.trace,[.032,3.138,z],[.005,.024,.737]);
  g.box(m.strip,[-.035,3.178,z],[.004,.014,.715]);
  const t=sign*.136;
  for(const side of halves){
    g.rod(m.smoke,[side*.029,1.741,t],[side*.035,1.741,t],.055,22);
    g.rod(m.lock,[side*.035,1.741,t],[side*.037,1.741,t],.044,22);
    g.rod(m.black,[side*.037,1.741,t],[side*.038,1.741,t],.037,20);
    for(const branch of halves)for(const hand of halves){
      g.rod(m.cream,[side*.038,1.741,t+hand*.023],[side*.038,1.741+branch*.013,t+hand*.007],.0026,6);
    }
  }
}

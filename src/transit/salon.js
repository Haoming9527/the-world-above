import {m,halves,seq,tau} from './form.js';
import {join,rear,path,topY,coveUnit} from './hull.js';

const up=[0,1,0],down=[0,-1,0],face=[0,0,-1];
const pow=(x,n)=>Math.sign(x)*Math.pow(Math.abs(x),n);
const at=(t,[y,w,z,d,n=.52])=>[w*pow(Math.sin(t),n),y,z-d*pow(Math.cos(t),n)];

// Closed upholstery skins. The seat and lumbar pad have separately tailored
// sections so that the welt follows the padded section, not an inset decal.
function cap(g,mat,profile,N,top){
  const offset=g.verts.length/3;
  const [y,,z]=profile;
  const normal=top?up:down;
  g.vertex(0,y,z,...normal,0,0,mat);
  for(let i=0;i<N;i++){
    const p=at(i*tau/N,profile);
    g.vertex(...p,...normal,p[0],p[2],mat);
    const a=i+1+offset,b=1+offset+(i+1)%N;
    if(top)g.index.push(offset,b,a);
    else g.index.push(offset,a,b);
  }
}
function cushion(g,mat,profile,N=24){
  const p=seq(N,0,tau);
  let arc=0;
  const trace=p.map((t,i)=>{
    const mid=profile[profile.length>>1];
    if(i)arc+=Math.hypot(...at(t,mid).map((x,j)=>x-at(p[i-1],mid)[j]));
    return arc;
  });
  g.grid(mat,p,profile.map((_,i)=>i),(t,i)=>at(t,profile[i]),face,
    (t,i,k)=>[trace[k],profile[i][0]]);
  cap(g,mat,profile[0],N,false);cap(g,mat,profile.at(-1),N,true);
}

export function chair(g,local,level){
  if(level){
    const cloth=local?m.fabric:m.seat;
    g.box(m.smoke,[0,1.278,.032],[.127,.356,.166]);
    g.box(m.black,[0,1.41,0],[.411,.076,.366]);
    cushion(g,cloth,[[1.442,.219,0,.23],[1.508,.253,-.02,.249],[1.576,.227,-.02,.221]],12);
    const h=local?1.987:2.232;
    cushion(g,cloth,[[1.571,.239,.161,.069],[1.705,.253,.167,.081],
      [h-.09,.251,local?.207:.231,.064],[h,.217,local?.214:.241,.053]],12);
    if(!local){
      cushion(g,m.stripe,[[2.067,.166,.182,.04],[2.147,.203,.181,.048],[2.211,.181,.198,.044]],8);
      g.box(m.ash,[0,1.898,.273],[.398,.483,.041],0,[.124,0,0]);
      g.box(m.leather,[0,1.842,.294],[.331,.276,.019],0,[.124,0,0]);
      for(const t of halves){
        g.box(m.smoke,[t*.269,1.579,.111],[.056,.305,.099]);
        g.box(m.walnut,[t*.272,1.749,-.034],[.066,.053,.437]);
      }
    }else g.box(m.seat,[0,1.963,.212],[.456,.051,.119]);
    return;
  }
  const tint=local?m.fabric:m.seat;
  g.box(m.smoke,[0,1.118,.016],[.293,.036,.287],.009);
  g.box(m.steel,[0,1.258,.043],[.111,.307,.172],.017,[.19,0,0]);
  g.box(m.black,[0,1.416,0],[.403,.062,.374],.018);
  cushion(g,m.leather,[[1.426,.203,0,.189],[1.442,.249,0,.238],[1.473,.252,0,.251],[1.483,.249,0,.249]],16);
  cushion(g,tint,[
    [1.475,.223,-.034,.215],[1.49,.244,-.029,.232],[1.517,.254,-.029,.246],
    [1.549,.252,-.029,.249],[1.568,.242,-.029,.243],[1.584,.212,-.029,.226],[1.587,.18,-.029,.213]
  ]);
  const lumbar=[[1.537,.204,.171,.052],[1.579,.24,.163,.071],[1.642,.249,.162,.081],
    [1.697,.251,.164,.085],[1.744,.249,.174,.081],[1.866,.245,.195,.068]];
  if(local){
    cushion(g,m.fabric,[...lumbar,[1.965,.243,.21,.057],[1.989,.237,.212,.052],[2.003,.213,.214,.035]]);
    cushion(g,m.seat,[[1.949,.246,.21,.062],[1.972,.245,.211,.062]],20);
    return;
  }
  cushion(g,m.seat,[...lumbar,[2.038,.247,.221,.066],[2.115,.255,.232,.07],
    [2.204,.251,.239,.067],[2.225,.244,.239,.065],[2.238,.228,.239,.059],[2.242,.189,.239,.041]],32);
  // Fitted head-cloth and small copper-coloured loop at the seam.
  cushion(g,m.stripe,[[2.061,.177,.183,.029],[2.071,.194,.178,.046],[2.099,.203,.174,.047],
    [2.177,.203,.191,.05],[2.206,.195,.197,.046],[2.217,.177,.201,.039],[2.222,.145,.205,.035]],28);
  cushion(g,m.leather,[[2.058,.171,.175,.038],[2.065,.181,.175,.04]],16);
  g.box(m.ash,[0,1.904,.264],[.403,.482,.044],.016,[.124,0,0]);
  g.box(m.smoke,[0,1.881,.288],[.376,.393,.021],.009,[.124,0,0]);
  g.box(m.leather,[0,1.847,.296],[.362,.269,.024],.009,[.124,0,0]);
  g.box(m.ash,[0,1.851,.307],[.348,.247,.013],.005,[.124,0,0]);
  g.box(m.smoke,[0,2.003,.321],[.054,.062,.018],.006,[.124,0,0]);
  g.box(m.bronze,[0,1.991,.3348],[.035,.031,.014],.003,[.124,0,0]);
  for(const s of halves){
    const x=s*.275;
    g.box(m.smoke,[s*.233,1.458,.112],[.082,.059,.104],.013);
    g.box(m.steel,[x,1.59,.133],[.048,.295,.068],.012,[.091,0,0]);
    g.box(m.leather,[x,1.735,-.033],[.061,.047,.439],.017);
    g.box(m.ash,[x,1.764,-.039],[.066,.023,.42],.009,null,true);
    g.box(m.bronze,[x,1.762,-.221],[.0665,.027,.014],.005);
    g.rod(m.smoke,[s*.163,1.724,.302],[s*.193,1.724,.302],.021,10);
    // A shallow welt runs down each front bolster.
    g.bend(m.stripe,[[s*.193,2.218,.192],[s*.215,2.166,.179],[s*.211,2.052,.166],[s*.209,1.876,.142],
      [s*.213,1.747,.111],[s*.204,1.659,.102],[s*.202,1.593,.109]],.0027,5,12);
  }
}
// One suspension unit per wall, with paired ceiling brackets and loops sewn
// around the rail. The loop bottom clears the heads of seated passengers.
export function straps(g){
  for(const s of halves){
    const x=s*.759;
    for(const [a,b] of [[-2.684,2.684],[-7.091,-5.763],[5.763,7.091]]){
      g.rod(m.silver,[x,3.135,a],[x,3.135,b],.019,14);
      const zs=a<0&&b>0?[-2.499,-.859,.859,2.499]:[a+.107,b-.107];
      for(const z of zs){
        g.bend(m.bronze,[[x,3.135,z],[x,3.205,z],[x+s*.015,3.271,z],[s*.905,3.366,z],[s*1.012,3.555,z]],.016,8,11);
        g.rod(m.smoke,[x,3.135,z-.029],[x,3.135,z+.029],.026,10);
      }
    }
  }
}
export function loop(g){
  g.rod(m.leather,[0,3.135,-.019],[0,3.135,.019],.024,10);
  g.box(m.leather,[0,3.026,0],[.018,.214,.037],.007);
  g.box(m.bronze,[0,3.053,0],[.02,.023,.038],.002);
  g.rod(m.bronze,[0,2.922,-.025],[0,2.922,.025],.024,10);
  g.bend(m.leather,[[0,2.926,.018],[0,2.885,.063],[0,2.822,.085],[0,2.801,.048],[0,2.801,-.048],
    [0,2.822,-.085],[0,2.885,-.063],[0,2.926,-.018]],.012,8,24,true);
  g.rod(m.walnut,[0,2.799,-.065],[0,2.799,.065],.014,12);
}
const end=-rear;
export function vestibule(g,level){
  const Z=-(rear+join)*.5,L=rear-join;
  g.box(m.frame,[0,.976,Z],[2.811,.241,L]);
  // The same extrusions continue over the services bay. A fillet closes
  // the exterior at the rear of the curved roof, beyond the air plenum.
  const curve=[[1.449,3.26],[1.449,3.37],[1.423,3.458],[1.407,3.496],
    [1.349,3.582],[1.255,3.639],[1.115,3.685],[.976,topY(.976)]];
  for(const s of halves){
    const run=(m,p,inside=false)=>path(g,m,s,p,end,-join,level?2:.276,inside);
    run(m.skirt,[[1.36,.779],[1.439,.832],[1.449,.91],[1.449,1.099]]);
    run(m.copper,[[1.45,1.065],[1.45,1.086]]);
    run(m.green,[[1.449,1.099],[1.449,1.163]]);
    run(m.copper,[[1.449,1.163],[1.449,1.184]]);
    run(m.cream,[[1.449,1.184],[1.449,1.595]]);
    run(m.green,[[1.449,1.595],...curve.slice(0,3)]);
    run(m.copper,curve.slice(2,4));
    run(m.cream,curve.slice(3));
    g.grid(m.green,curve.map((v,i)=>i),[0,1],(k,j)=>[s*(j?curve[k][0]:.955),curve[k][1],end],face,
      (k,j)=>[curve[k][0]*j,curve[k][1]]);
    g.box(m.green,[s*1.045,2.059,end+.105],[.805,2.403,.209]);
    if(!level){
      const x=s*1.449;
      // Ventilation grilles in the narrow plant bay behind the end window.
      for(const z of [end+.068,-join-.035])
        g.box(m.rubber,[x,2.108,z],[.002,2.328,.012]);
      for(const y of [1.738,3.161])g.box(m.smoke,[x,y,Z],[.002,.008,1.156]);
      g.box(m.grate,[s*1.448,2.827,Z],[.004,.402,.842]);
      for(const y of [2.617,3.037])g.box(m.bronze,[s*1.448,y,Z],[.004,.014,.866]);
      g.label('builder',[s*1.45,1.951,Z],[0,0,-s*.489],[0,.133,0]);
      run(m.enamel,[[1.285,3.260],[1.285,3.316],[1.252,3.391],[1.185,3.462],[1.098,3.512],[.986,3.564]],true);
      run(m.walnut,[[.986,3.564],[.908,3.585],[.903,3.629],[.851,topY(.851)-.061]],true);
      g.plane(m.enamel,[s*1.285,2.18,Z+.104],[0,0,s*(L-.208)],[0,2.16,0],6,12);
      g.box(m.smoke,[s*1.275,1.17,Z+.103],[.024,.14,L-.206],.003);
      g.box(m.smoke,[s*1.286,2.179,-join-.022],[.017,2.154,.028],.007);
      coveUnit(g,s,Z,L);
      // An insulated access lid with a quarter-turn lock sits below
      // the manufacturer's plate. No duplicate route maps here.
      g.box(m.smoke,[s*1.281,1.816,Z+.059],[.009,.807,.686],.004);
      g.box(m.enamel,[s*1.274,1.816,Z+.059],[.009,.795,.668],.003);
      g.rod(m.smoke,[s*1.272,2.107,Z-.181],[s*1.263,2.107,Z-.181],.026,14);
      g.rod(m.bronze,[s*1.272,2.107,Z-.181],[s*1.261,2.107,Z-.181],.016,6);
      for(let j=0;j<3;j++)g.box(m.grate,[s*1.269,1.564+j*.056,Z+.059],[.004,.031,.552]);
      g.box(s<0?m.bronze:m.walnut,[s*1.2848,s<0?2.395:2.632,Z+.067],
        s<0?[.0027,.143,.496]:[.0027,.354,.677]);
      if(s<0)g.label('builder',[s*1.283,2.395,Z+.067],[0,0,s*.484],[0,.131,0]);
      else g.label('heron',[s*1.283,2.632,Z+.067],[0,0,s*.663],[0,.341,0]);
      g.plane(m.walnut,[s*.963,2.138,end+.214],[.646,0,0],[0,2.076,0],5,11,(u,v)=>[2.076*v,.646*u]);
      g.box(m.smoke,[s*.657,2.144,end+.171],[.074,2.108,.108],.012);
      g.box(m.bronze,[s*.682,2.155,end+.229],[.027,2.106,.017],.006);
      g.box(m.smoke,[s*.965,1.161,end+.214],[.598,.122,.018],.007);
      g.rod(m.bronze,[s*.771,1.58,end+.215],[s*.771,1.58,end+.291],.018,12);
      g.rod(m.bronze,[s*.771,2.447,end+.215],[s*.771,2.447,end+.291],.018,12);
      g.rod(m.bronze,[s*.771,1.573,end+.291],[s*.771,2.454,end+.291],.021,14);
      for(const y of [1.581,2.448])g.rod(m.smoke,[s*.771,y,end+.212],[s*.771,y,end+.228],.039,14);
    }
  }
  const X=seq(level?4:16,-.976,.976);
  g.grid(m.cream,X,[end,-join],(x,z)=>[x,topY(x),z],up);
  g.grid(m.green,X,[0,1],(x,k)=>[x,k?topY(x):3.26,end],face);
  g.box(m.green,[0,3.215,end+.109],[1.369,.089,.214]);
  if(!level){
    g.plane(m.mat,[0,1.10,Z],[2.593,0,0],[0,0,-L],12,8);
    g.grid(m.porcelain,seq(12,-.851,.851),seq(6,end,-join),(x,z)=>[x,topY(x)-.061,z],down);
    g.box(m.enamel,[0,3.363,end+.164],[2.287,.368,.139],.014);
    g.box(m.smoke,[0,3.342,end+.232],[1.738,.216,.037],.012);
    g.box(m.smoke,[0,3.214,end+.235],[1.338,.037,.018],.003);
    g.box(m.strip,[0,3.214,end+.245],[1.294,.026,.013],.004);
    g.label('route',[0,3.343,end+.252],[1.653,0,0],[0,.154,0],m.route);
    g.grid(m.enamel,seq(14,-1.252,1.252),[0,1],(x,k)=>[x,k?Math.min(topY(x)-.059,3.741-.185*x*x):3.26,end+.219],[0,0,1]);
  }
}
// Bellows use a separate frame at the midpoint between two gangway sills.
// A thin sliding apron covers the expansion room on both sides of the gap.
export function bellows(g,level){
  const Z=.415;
  g.box(m.frame,[0,.957,0],[1.416,.27,2*Z]);
  g.box(m.steel,[0,.683,0],[.335,.307,2*Z+.371]);
  if(level>=2){
    g.box(m.bellows,[0,2.166,0],[1.651,2.595,.688]);
    return;
  }
  g.box(m.smoke,[0,1.0985,0],[1.222,.011,.831]);
  if(!level){
    for(let i=-7;i<=7;i++)g.box(m.blackSteel,[0,1.1045,i*.047],[1.217,.002,.008]);
    for(const s of halves)g.box(m.bronze,[s*.574,1.105,0],[.009,.003,.814]);
  }
  const panels=[
    [[.655,2.115,0],[.091,2.07,2*Z]],
    [[.70,3.178,0],[.186,.135,2*Z]]
  ];
  for(const s of halves)for(const [p,b] of panels)g.box(m.bellows,[s*p[0],p[1],0],b);
  g.box(m.bellows,[0,3.225,0],[1.336,.152,2*Z]);
  if(level===1)return;
  const points=seq(20,-.351,.351);
  for(const side of halves){
    g.grid(m.blackSteel,points,[.812,3.338],(z,y,k)=>[side*(.786+.054*(k%2)),y,z],[side,0,0]);
    g.grid(m.rubber,points,[1.115,3.185],(z,y,k)=>[side*(.584+.025*(k%2)),y,z],[-side,0,0]);
  }
  g.grid(m.bellows,[-.824,.824],points,(x,z,i,j)=>[x,3.329+.045*(j%2),z],up);
  for(const s of halves){
    g.box(m.smoke,[s*.761,2.082,0],[.051,2.502,.029]);
    g.box(m.smoke,[s*.621,2.12,0],[.082,2.094,.036]);
  }
}

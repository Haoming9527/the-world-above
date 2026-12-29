import * as T from 'three';
import {Y,rng,TAU} from '../base/space.js';
import {group,material,ball,peg,cyl,box,wire,panel,turn as spin,ring,leaf,paper} from '../base/form.js';
import {line,label,flower,disk,plaque} from '../quay/wayfinding.js';
import {plantAt} from '../quay/street.js';
import {both,half,turn} from './site.js';
import {landingBell,note} from './landing.js';
const bark='#4a392a',rust='#983e2c',ink='#274234',white='#eee2bb';

function crate(ctx,f,width,depth,filled=0,shade=.793){
  const {K,m,app}=ctx;
  K.set(f);
  K.box(m.fumed,0,.018,0,width,.036,depth,{tone:.756,level:2});
  for(const a of both){
    for(const b of both)K.box(m.walnut,a*(width*.5-.034),.143,b*(depth*.5-.037),.047,.263,.046,{tone:.637,level:3});
    K.box(m.fumed,a*(width*.5-.009),.132,0,.018,.243,depth,{tone:shade,level:2});
    for(let j=0;j<3;j++)K.box(m.fumed,0,.07+j*.081,a*(depth*.5-.009),width-.018,.068,.019,
      {tone:shade*(.93+.069*(j%2)),level:2,swap:true});
    for(const b of both)for(let i=0;i<3;i++)K.peg(m.guard,[a*(width*.5-.044),.071+i*.081,b*(depth*.5-.009)],
      [a*(width*.5-.044),.071+i*.081,b*(depth*.5+.001)],.0047,{level:4,seg:6});
    K.box(m.guard,a*(width*.5+.002),.209,0,.009,.035,depth*.445,{level:3});
    K.box(m.rail,a*(width*.5+.011),.224,0,.015,.021,depth*.413,{level:3});
  }
  if(filled){
    const cols=Math.max(2,Math.floor(width/.119)),rows=Math.max(2,Math.floor(depth/.127));
    const rand=rng(filled*1007);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=(i+.5-cols/2)*(width-.062)/cols,z=(j+.5-rows/2)*(depth-.057)/rows;
      K.post(m.resin,x,.15,z,.044,.211,{level:2,seg:12,taper:1.16});
      K.post(m.velvet,x,.249,z,.049,.011,{level:3,seg:12,tone:.441});
      if(rand()>.143)plantAt(app,f,x,.246,z,'shrub',rand(.097,.174),rand(0,TAU),0,rand(.72,1.218));
    }
  }
}

function earthenware(g,m,soil,pos,r,height,full=true){
  const top=r,h=height;
  spin(g,m,pos,[[0,0],[.667*r,0],[.713*r,.06*h],[.94*r,h*.781],[r,h*.79],[r,h*.99],[r*.962,h],
    [r*.934,h],[r*.894,h*.965],[r*.626,h*.109],[0,h*.109]],34);
  if(full)cyl(g,soil,[pos[0],pos[1]+h*.894,pos[2]],r*.872,h*.054,24);
  return h;
}

function sprinkler(g,m,x,y,z){
  const w=group(g,'Galvanised can',[x,y,z],-.594);
  const k=m.steelBlue;
  spin(w,k,[0,0,0],[[0,0],[.127,0],[.131,.012],[.134,.237],[.134,.249],[.126,.251],
    [.054,.273],[.049,.274],[.045,.272],[.045,.262],[.121,.237],[.12,.014],[0,.014]],48);
  for(const d of [.014,.079,.202,.233])ring(w,m.champagne,[0,d,0],.133,.0041);
  wire(w,k,[[.11,.199,0],[.217,.326,0],[.194,.391,0],[.056,.417,0],[-.117,.393,0],[-.125,.264,0]],.0107,10,42);
  wire(w,m.guard,[[.121,.225,0],[.219,.211,0],[.233,.17,0],[.22,.051,0],[.157,.029,0],[.122,.034,0]],.0094,10,35);
  wire(w,m.walnut,[[-.095,.4,0],[-.034,.412,0],[.057,.417,0],[.12,.411,0]],.017,16,20);
  peg(w,k,[-.111,.044,0],[-.393,.299,0],.029,18,.017);
  peg(w,m.brass,[-.397,.296,0],[-.426,.349,0],.023,21,.048);
  peg(w,m.steel,[-.426,.349,0],[-.428,.352,0],.049,23,.046);
  peg(w,m.guard,[-.121,.212,0],[-.278,.193,0],.004,10);
}

function hanging(ctx,g){
  const {m,K}=ctx;
  // A garden fork, a spade and a hand hoe hung from their handles.
  for(const [i,x] of [2.541,3.002,3.437].entries()){
    const anchor=group(g,'Hand tool',[x,2.437,-2.974],(i-1)*.12);
    anchor.rotation.z=[.016,-.031,.023][i];
    box(anchor,m.guard,[0,.012,-.091],[.029,.031,.302],.005);
    cyl(anchor,m.champagne,[0,.034,.045],.013,.063,10);
    const a=i===2?.717:1.09;
    for(const sign of both){
      peg(anchor,m.oil,[sign*.084,-.021,.023],[sign*.012,-.209,.023],.014,10);
    }
    peg(anchor,m.oak,[-.088,.021,.023],[.088,.021,.023],.021,24);
    peg(anchor,m.fumed,[0,-.186,.023],[0,-a,.023],.018,24,.0151);
    for(const d of [-.222,-a+.052])cyl(anchor,m.guard,[0,d,.023],.024,.101,14);
    if(i===0){
      box(anchor,m.oil,[0,-a,.026],[.236,.046,.048],.006);
      for(const k of [-.107,-.034,.041,.104])
        wire(anchor,m.rail,[[k,-a+.016,.03],[k,-a-.108,.04],[k,-a-.223,.068]],.011,8,8);
    }else if(i===1){
      panel(anchor,m.steel,[0,-a-.084,.026],[.217,.235,.008],.058,.002,[.178,0,0]);
      peg(anchor,m.guard,[0,-a,.038],[0,-a-.109,.024],.021,12,.009);
    }else{
      peg(anchor,m.guard,[0,-a+.063,.02],[0,-a-.084,.115],.0086,11);
      panel(anchor,m.steel,[0,-a-.099,.124],[.192,.093,.009],.009,.001,[.9,0,0]);
    }
  }
}

export function potting(ctx,f,details){
  const {K,m,letters,app}=ctx;
  const bench=.898,left=-.491,right=4.31,w=right-left,x=(right+left)/2,z=-2.748;
  const rand=rng(7321614);
  K.set(f);
  K.block(x,.441,z,w,.906,.818);
  K.box(m.dark,x,.827,z,w-.03,.074,.756,{level:1,swap:true});
  for(const v of [left+.094,.976,2.012,2.98,right-.099]){
    for(const s of both){
      K.box(m.walnut,v,.409,z+.299*s,.089,.822,.091,{tone:.83,level:1});
      K.box(m.guard,v,.038,z+.299*s,.094,.073,.095,{level:2});
    }
    K.box(m.fumed,v,.713,z,.099,.224,.643,{level:2,tone:.813});
    K.box(m.guard,v,.134,z,.088,.042,.669,{level:2});
  }
  K.box(m.guard,x,.747,z+.287,w-.244,.118,.064,{level:2});
  for(let i=0;i<6;i++){
    const zi=z+(i-2.5)*.131;
    K.box(m.fumed,x,.169,zi,w-.062,.038,.127,{level:2,swap:true,tone:rand(.607,.819)});
    K.box(m.oak,x,bench-.023,zi,w,.046,.129,{level:1,swap:true,tone:rand(.696,.86)});
  }
  K.box(m.powder,x,.867,z+.392,w+.006,.067,.021,{level:2});
  K.box(m.oil,x,.871,z-.392,w+.01,.096,.022,{level:2});
  K.box(m.fumed,x,2.437,-3.121,w,.126,.091,{level:1,swap:true});
  for(const t of [-.363,1.166,2.19,4.157]){
    K.box(m.fumed,t,1.733,-3.164,.076,1.767,.084,{level:2});
    K.box(m.powder,t,1.046,-3.102,.104,.227,.126,{level:2});
    for(const y of [.989,1.112,2.442])K.peg(m.champagne,[t,y,-3.093],[t,y,-3.03],.0098,{level:3});
  }
  // The cabinet takes the fouled string and tools that cannot be washed.
  K.box(m.teal,2.745,.481,z+.011,2.823,.591,.685,{level:1,tone:.745});
  const colors=[0x365b50,0x385b58,0x335551,0x3c655d];
  for(let j=0;j<3;j++)for(let i=0;i<4;i++){
    const u=1.682+i*.699,v=.286+j*.19;
    K.box(m.ribbed,u,v,z+.36,.691,.183,.047,{level:2,color:colors[(i+j)%4]});
    K.box(m.champagne,u,v,z+.384,.144,.07,.012,{level:3});
    K.box(m.hessian,u,v,z+.394,.106,.049,.009,{level:3});
    K.peg(m.guard,[u-.106,v+.041,z+.441],[u+.106,v+.041,z+.441],.009,{level:3,seg:10});
    for(const s of both)K.peg(m.guard,[u+.105*s,v+.041,z+.431],[u+.105*s,v+.041,z+.373],.01,{level:3,seg:10});
  }
  crate(ctx,f.offset(.513,.19,z+.078,.071),.652,.452,0);
  crate(ctx,f.offset(.484,.456,z+.029,-.038),.613,.428,0,.943);
  crate(ctx,f.offset(1.814,bench,z,-.053),.718,.493,136);
  crate(ctx,f.offset(2.702,bench,z+.033,.029),.724,.452,309,.927);
  const earthen=app.depot.surface('clay',{color:0xb7c7b3,normalScale:.88});
  const soil=app.depot.field('bank',{color:0x725c41,roughness:1});
  for(const [i,x] of [-.29,-.028,.203].entries()){
    const h=.145,r=.097;
    const q=[x,bench,-2.892+rand(-.024,.041)];
    q[2]+=i===2?.176:0;
    for(let j=0;j<=i;j++)earthenware(details,earthen,soil,[q[0],q[1]+j*.048,q[2]],r,h,false);
  }
  for(const [x,z,scale] of [[3.466,-2.839,.94],[3.847,-2.956,1.158],[4.056,-2.632,.77],[3.63,-2.527,.718]]){
    const h=.168*scale;
    earthenware(details,earthen,soil,[x,bench,z],.128*scale,h);
    plantAt(app,f,x,bench+h*.858,z,'shrub',.369*scale,rand(0,TAU),1,.796);
  }
  sprinkler(details,m,1.18,bench,-2.749);
  hanging(ctx,details);
  note(ctx,f,details,.726,bench,-2.506);
  const bell=landingBell(ctx,f,details);
  return {bell};
}

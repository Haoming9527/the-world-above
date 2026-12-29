import * as T from 'three';
import {Frame,works} from './works.js';
import {group,box,peg,cyl,material,quad,leaf,luminary,paper} from '../base/form.js';
import {rng,R,Y,TAU,HOME,toSHZ,groundQuat} from '../base/space.js';
import {rainRoof,shellAtDistance} from './roof.js';
import {COURT,FRONT,AXIS} from './address.js';
import {paint,plaque,arrow,line,disk,label,flower} from './wayfinding.js';
import {join,sides} from './finish.js';

const half=Math.PI/2;
const bay=8.81;
const floor=i=>54+(i-17)*3.36;
const heat=[0xffd4ac,0xffebb9,0xffbd82,0xffe0c9,0xe7e6c3];
const petals=[0xd39d66,0x954432,0xba552f,0x75858b,0x386456,0x9b7a49,0xb2946d,0xd2b98a];
function addHerbs(woods,frame,x,y,z,seed,size=1,shade=.9){
  const root=frame.point(x,y,z);
  woods.grove.add('shrub',root,frame.q.clone().multiply(new T.Quaternion().setFromAxisAngle(Y,seed*TAU)),size,Math.floor(seed*2),shade);
}
function creeper(woods,frame,x,y,z,sign,seed){
  woods.grove.add('ivy',frame.point(x,y,z),frame.q.clone().multiply(new T.Quaternion().setFromAxisAngle(Y,sign<0?Math.PI:0)),.42+.53*seed,Math.floor(seed*2),.811);
}
function terrace(kit,m,woods,rand,x,y,i,j){
  const end=i===18&&j===0;
  const ordinary=i<18||Math.abs(j)===3;
  const far=ordinary?-6.664:end?-5.657:-5.742;
  const depth=-3.93-far;
  const hue=rand(.68,.95);
  const edge=far+.104;
  const frame=kit.frame;
  kit.box(m.concrete,x,y-.203,far+depth*.5,bay,.346,depth,{tone:.91});
  kit.box(m.cream,x,y-.129,far-.007,bay,.166,.043,{tone:.86});
  kit.box(m.oil,x,y-.294,far-.011,bay-.034,.022,.038,{level:2});
  const windowZ=-3.807;
  const hasScreen=rand()<.34;
  const offset=windowZ-.027;
  kit.pane(m.window,x,y+1.451,windowZ,bay-.39,2.848,Math.PI,{tone:rand(.57,.94)});
  // An upper flight of louvres conceals the fresh air duct.
  kit.box(m.cinder,x,y+2.92,-3.881,bay-.086,.233,.198,{tone:.66});
  kit.box(m.plaster,x,y+2.791,-3.922,bay-.327,.055,.126,{tone:.66,level:2});
  for(let k=-3;k<=3;k++){
    kit.box(m.powder,x+k*1.36,y+1.395,offset,.043,2.797,.057,{level:2});
  }
  const pick=rand(0,1);
  if(pick<.54){
    const run=rand(.883,2.17),shift=rand(-2.769,2.639);
    const mat=rand()<.6?m.cream:m.ash;
    kit.box(mat,x+shift,y+2.746-run*.5,windowZ-.098,rand(1.1,2.1),run,.029,{tone:rand(.43,.76),level:1});
    kit.box(m.champagne,x+shift,y+2.745-run,windowZ-.106,1.425,.031,.051,{level:2});
  }
  for(const side of sides){
    kit.box(m.limestone,x+side*(bay/2-.121),y+1.437,-4.351,.238,3.017,1.21,{tone:hue});
    if(side===1||j===-3)kit.box(m.walnut,x+side*(bay/2-.066),y+.785,-5.191,.103,1.734,1.023,{level:1,tone:.74});
  }
  // Two distinct infill systems share a sill datum and drain spout.
  const full=rand()<.44||i===18||i===11;
  const side=rand()<.5?-1:1;
  if(full){
    const d=.382;
    kit.box(m.concrete,x,y+.345,edge+d*.44,bay-.072,.724,d,{tone:hue});
    kit.box(m.ash,x,y+.684,edge-.053,bay-.038,.066,.031,{level:1,tone:.713,swap:true});
    kit.box(m.resin,x,y+.705,edge+.155,bay-.26,.066,.248,{level:2});
    for(let j=0;j<8;j++){
      const r=rand();
      if(r<.086)continue;
      addHerbs(woods,frame,x+(j-3.5)*1.059,y+.665,edge+.197,r,rand(.424,.69),rand(.56,.91));
      if(r>.633)creeper(woods,frame,x+(j-3.5)*1.054,y+.748,edge-.054,-1,rand());
    }
  }else{
    kit.box(m.limestone,x,y+.055,edge,bay-.045,.129,.198);
    kit.pane(m.railGlass,x,y+.571,edge-.033,bay-.072,.866,Math.PI,{level:1});
    const px=x+side*rand(2.31,3.039);
    kit.box(m.limestone,px,y+.256,edge+.403,1.636,.567,.521,{tone:hue});
    kit.box(m.cinder,px,y+.543,edge+.402,1.729,.063,.585,{level:2});
    for(let j=0;j<2;j++)addHerbs(woods,frame,px+(j-.5)*.747,y+.398,edge+.471,rand(),rand(.512,.966),.694);
    if(rand()<.193){
      const ox=x-side*2.3,h=.663;
      kit.post(m.ochre,ox,y+h/2,edge+.721,.277,h,{taper:1.28});
      addHerbs(woods,frame,ox,y+.487,edge+.721,rand(),1.03,.692);
    }
  }
  kit.box(m.fumed,x,y+1.055,edge-.014,bay-.026,.073,.087,{swap:true});
  for(let k=-3;k<=3;k++){
    kit.box(m.powder,x+k*1.452,y+.567,edge,.034,1.026,.044,{level:1});
  }
  if(hasScreen){
    const x0=x-side*3.096;
    for(let i=0;i<17;i++)kit.box(m.walnut,x0+.121*(i-8),y+1.481,far+.324,.057,2.919,.115,{yaw:-.37,level:1});
    kit.box(m.powder,x0,y+2.682,far+.369,2.062,.054,.083,{level:2});
  }else if(rand()<.237&&ordinary){
    // A line for drying, stopped just inside the common balustrade.
    const x0=x-side*1.466;
    kit.peg(m.rail,[x0-1.011,y+1.817,-5.611],[x0+1.012,y+1.817,-5.611],.012,{level:2,seg:8});
    for(const s of sides)kit.peg(m.powder,[x0+s*1.01,y+.011,-5.611],[x0+s*1.01,y+1.84,-5.611],.016,{level:2,seg:8});
    for(let n=0;n<3;n++){
      const size=rand(.39,.864),t=rand(-.087,.087);
      kit.box(m.cream,x0+(n-1)*.587,y+1.808-size*.5,-5.614,.51,size,.023,
        {level:2,rot:[t,0,t*.15],color:rand()<.7?0xffffff:petals[Math.floor(rand(0,8))]});
    }
  }
}

function superstructure(kit,m,woods){
  const rand=rng(4637);
  const frame=kit.frame;
  // The legacy plant room still sets the bay spacing. A 190 mm wall
  // behind each aperture houses the blind cavity and intercom wiring.
  for(let i=3;i<=19;i++){
    const y=floor(i);
    for(let j=-3;j<=3;j++){
      const x=j*bay;
      if(i===17&&j===0)continue;
      const garden=(i===8||i===14)&&(Math.abs(j)===2||j===0);
      const ledge=i>=18&&Math.abs(j)<2;
      const tone=rand(.806,1.124);
      const corner=Math.abs(j)===3;
      kit.box(m.limestone,x,y-.171,.221,bay,.32,8.592,{tone});
      if(!garden){
        kit.box(m.plaster,x,y+1.441,.282,bay-.05,3.029,7.88,{tone:.766*tone});
        if(corner){
          kit.box(m.concrete,x+Math.sign(j)*4.348,y+1.429,.312,.15,3.09,8.529,{tone:.77});
          kit.box(m.ribbed,x+Math.sign(j)*4.448,y+1.409,-1.348,.064,2.201,3.622,{level:1});
        }
        terrace(kit,m,woods,rand,x,y,i,j);
      }else{
        kit.box(m.cinder,x,y-.182,-5.052,bay,.312,3.326);
        for(const side of sides){
          kit.box(m.concrete,x+side*3.814,y+1.462,-4.7,.397,3.117,.581);
          kit.box(m.concrete,x+side*3.814,y+1.462,3.285,.397,3.117,.551);
        }
        kit.box(m.cream,x,y+.269,-6.385,bay-.037,.603,.696);
        kit.box(m.powder,x,y+1.055,-6.579,bay,.086,.078);
        for(let j=0;j<=9;j++){
          kit.box(m.powder,x+(j-4.5)*.934,y+.781,-6.571,.028,.5,.035,{level:2});
          addHerbs(woods,frame,x+(j-4.5)*.84,y+.417,-6.252,rand(),rand(.536,.931));
          if(rand()<.39)creeper(woods,frame,x+(j-4.5)*.912,y+.531,-6.816,-1,rand());
        }
        // A screen across the shared potting room behind the trees.
        for(let k=-16;k<=16;k++)kit.box(m.walnut,x+.239*k,y+1.464,-.08,.137,3.074,.22,{yaw:.39,level:1});
      }
      // A slit of light above each apartment entrance looks into a continuous
      // gallery. The sheltered corners widen beside each bank of stairs.
      const min=i===17&&j===1?5.56:x-bay*.5,max=i===17&&j===-1?-5.56:x+bay*.5;
      const center=(min+max)*.5,w=max-min;
      kit.box(m.concrete,center,y-.156,6.312,w,.338,4.038,{tone:.895});
      kit.box(m.cinder,center,y+2.884,5.841,w,.165,3.353);
      kit.box(m.limestone,center,y+.258,8.119,w-.011,.528,.397);
      kit.box(m.fumed,center,y+1.043,8.153,w,.072,.105,{level:1});
      for(let i=0;i<8;i++)kit.box(m.powder,min+.136+i*(w-.269)/7,y+.756,8.154,.036,.579,.06,{level:2});
      kit.box(m.powder,x-2.212,y+1.047,4.222,1.126,2.167,.269,{level:1});
      if(rand()>.312)kit.box(m.cornerGlow,x+1.8,y+2.732,5.522,2.56,.078,.112,{level:1});
      for(const side of sides)kit.box(m.concrete,min+.152,y+1.366,side>0?7.786:4.618,.321,3.193,.323);
      if(rand()<.49){
        const l=rand(1.78,3.114);
        const x1=center+(rand()<.54?1:-1)*.286*w;
        kit.box(m.limestone,x1,y+.317,7.791,l,.777,.706,{tone:rand(.76,1.12)});
        for(let j=-1;j<=1;j++)addHerbs(woods,frame,x1+j*.618,y+.641,7.788,rand(),rand(.491,.822));
        creeper(woods,frame,x1,y+.703,8.337,1,rand());
      }
    }
  }
  for(const s of sides){
    for(const n of [1.5,3.5]){
      const x=s*bay*n;
      kit.box(m.concrete,x,34.006,-4.177,.488,60.489,.871);
      kit.box(m.cream,x,34.72,-4.651,.384,59.75,.149);
      kit.box(m.powder,x,34.66,-4.772,.085,59.21,.122);
    }
    // Exterior fire stairs. Closed stair cores continue through the roof.
    const x=s*28.614;
    kit.box(m.concrete,x,32.493,9.202,4.919,65.119,4.413);
    kit.box(m.ribbed,x,34.362,11.487,3.296,57.931,.201);
    for(let i=3;i<=19;i++){
      kit.box(m.walnut,x, floor(i)+1.31,11.607,3.485,1.046,.143,{level:1});
      kit.box(m.powder,x, floor(i)+1.889,11.729,3.673,.095,.371,{level:1});
      for(let ix=-5;ix<=5;ix++)kit.box(m.rail,x+.277*ix,floor(i)+1.347,11.697,.061,1.108,.086,{level:2});
    }
    kit.block(x,31,9.19,4.918,64,4.424);
  }
  const y=floor(20);
  kit.box(m.concrete,0,y-.191,1.01,62.072,.378,14.71);
  for(const side of sides)kit.box(m.limestone,0,y+.368,1.012+side*7.268,62.068,.753,.176);
  for(const side of sides)kit.box(m.limestone,side*30.941,y+.362,1.02,.183,.75,14.423);
  for(let i=0;i<2;i++){
    const x=i===0?-15.762:20.161;
    kit.box(m.stucco,x,y+1.683,2.199,9.088,3.51,8.315);
    kit.box(m.cream,x,y+3.461,2.201,9.653,.206,8.941);
    kit.box(m.powder,x,y+1.539,-2.011,6.22,2.124,.187);
    for(let k=-6;k<7;k++)kit.box(m.rail,x,y+1.558+.147*k,-2.147,5.938,.038,.144,{rot:[.466,0,0],level:1});
  }
  for(let k=0;k<12;k++){
    const x=-28.666+5.2*k;
    kit.box(m.cinder,x,y+.317,-4.776,4.917,.702,1.525);
    for(let j=-2;j<=2;j++)addHerbs(woods,frame,x+j*.94,y+.603,-4.862,rand(),rand(.423,1.15));
    if(k===0||k===11||k===3||k===8)woods.grove.add('pear',frame.point(x,y+.612,-4.763),frame.q,.766);
  }
  // Rain barrels and exposed balancing manifold.
  for(const z of [.06,4.51]){
    kit.post(m.rail,-24.42,y+1.949,z,1.939,3.856,{seg:48});
    kit.post(m.cinder,-24.42,y+.193,z,2.083,.39,{seg:36});
    kit.post(m.cream,-24.42,y+3.899,z,2.027,.179,{seg:44});
    kit.post(m.walnut,-24.42,y+3.527,z,1.97,.249,{seg:44});
  }
  kit.peg(m.powder,[-24.42,y+4.19,-1.161],[-24.42,y+4.19,5.922],.107);
  for(const z of [-1.161,5.922])kit.post(m.powder,-24.42,y+3.947,z,.107,.474);
}

function lowerFloor(kit,m,app){
  const ceiling=floor(3)-.382,high=ceiling-COURT;
  const x0=.5*bay;
  for(let j=-3.5;j<=3.5;j++)for(const z of [-5.925,.97,7.691]){
    const x=j*bay;
    if(z>7.6&&Math.abs(j)===3.5)continue;
    kit.post(m.limestone,x,ceiling*.5,z,.563,ceiling+.077,{seg:36,taper:.865});
    kit.post(m.cinder,x,.189,z,.627,.628,{seg:36});
    kit.post(m.champagne,x,.523,z,.583,.052,{seg:36});
    kit.post(m.steelBlue,x,ceiling-.061,z,.682,.312,{seg:32});
    kit.post(m.champagne,x,ceiling-.225,z,.663,.048,{seg:32});
    kit.solidPost(x,ceiling*.5,z,.605,ceiling+.1);
  }
  kit.box(m.soffit,0,ceiling+.036,.848,61.857,.078,15.035,{tone:.736});
  for(const x of [-26.43,-17.62,-8.81,0,8.81,17.62,26.43]){
    for(const z of [-5.925,.97,7.691])kit.box(m.concrete,x,ceiling-.211,z,bay-.085,.484,.546);
    kit.box(m.powder,x,ceiling-.031,.822,bay-.672,.145,14.932);
    for(let i=-13;i<=13;i++){
      const pos=x+.291*i;
      kit.box(m.fumed,pos,ceiling-.134,.815,.106,.141,14.882,{swap:'z',level:2,tone:.91+.082*(i%2)});
    }
    for(const dx of [-2.43,2.43]){
      for(const z of [-2.477,4.29]){
        kit.box(m.powder,x+dx,ceiling-.233,z,.185,.136,5.422);
        kit.box(m.cornerGlow,x+dx,ceiling-.297,z,.135,.017,5.342,{level:2});
      }
    }
  }
  for(const side of sides){
    const x=side*19.822;
    // Deep public arcade on both sides of the family entrance. New units
    // retain the red fired brick of the former water pressure works.
    kit.box(m.brick,x,3.261,.264,20.002,6.734,8.726);
    kit.block(x,3.261,.264,20.003,6.732,8.726);
    kit.box(m.cinder,x,.291,.264,20.172,1.083,8.839);
    kit.box(m.limestone,x,5.237,.264,20.282,.369,8.946);
    kit.box(m.copper,x,5.391,.264,20.361,.122,9.234);
    for(let i=0;i<5;i++){
      const x1=x+(i-2)*3.76;
      for(const sign of sides){
        const z=.263+sign*4.382;
        kit.pane(m.window,x1,2.588,z,3.058,3.31,sign<0?Math.PI:0);
        kit.box(m.ash,x1,4.268,z,3.272,.136,.212,{swap:true});
        kit.box(m.cinder,x1,.906,z,3.332,.182,.344);
        for(const k of sides)kit.box(m.powder,x1+k*1.537,2.564,z,.09,3.406,.234);
        for(let ix=-1;ix<=1;ix++)kit.box(m.powder,x1+ix*.753,2.563,z+.061*sign,.049,3.328,.071);
        kit.box(m.powder,x1,3.657,z+.061*sign,3.035,.052,.083);
      }
    }
    kit.box(m.limestone,side*5.64,1.602,8.104,8.135,3.278,.352);
    kit.box(m.cinder,side*5.64,.199,8.043,8.187,.379,.433);
    kit.box(m.limestone,side*5.647,5.516,8.061,8.097,2.366,.28);
    for(let i=0;i<32;i++){
      kit.box(m.fumed,side*(1.669+.249*i),3.817,8.002,.093,1.256,.191,{yaw:-.076});
    }
    kit.block(side*5.661,2.25,8.161,8.287,5.097,.475);
  }
  kit.box(m.limestone,-1.474,1.62,8.121,.277,3.257,.321);
  kit.box(m.walnut,AXIS,3.412,8.104,3.217,.895,.386);
  kit.box(m.powder,AXIS,5.124,8.104,3.201,2.617,.277);
  kit.box(m.copper,0,3.277,7.863,19.638,.125,.371);
  for(const x of [-4.405,4.405]){
    kit.box(m.steelBlue,x,3.156,-5.925,.188,.373,.837);
    kit.peg(m.steelBlue,[x,3.996,-5.925],[x*.35,5.948,-5.925],.068,{seg:20});
    kit.peg(m.steelBlue,[x,3.996,-5.925],[x*1.68,5.948,-5.925],.068,{seg:20});
  }
  // Slim porcelain sign suspended above the exit under the braced bay.
  const key=group(app.quay.root,'The lower gallery');
  for(const x of [-1.499,1.499])cyl(key,m.sable,[x,4.871,-5.925],.021,1.993,16);
  plaque(key,m,[0,3.732,-5.925],[3.737,.537],(g,w,h)=>{
    g.fillStyle=paint.enamel;g.fillRect(0,0,w,h);
    const a=74;arrow(g,a,129,72,-half,paint.brass);
    label(g,'Rim Line',162,151,83,paint.chalk,'left',550);
    line(g,paint.brass,2,644,51,644,199);
    label(g,'Waterfront',711,151,82,paint.chalk,'left',550);
    arrow(g,1537,129,72,Math.PI*.25,paint.brass);
    label(g,'Ferry',1610,151,82,paint.chalk,'left',550);
  },0,{resolution:2048,plate:m.steelBlue,thick:.11,radius:.016,emissive:.32});
  plaque(key,m,[0,3.732,-5.987],[3.705,.515],(g,w,h)=>{
    g.fillStyle=paint.enamel;g.fillRect(0,0,w,h);arrow(g,96,142,86,-half,paint.brass);
    label(g,'Tamarind Court',203,168,116,paint.chalk,'left',514,'Newsreader');
    label(g,'Gallery   17     /     D',w-146,155,63,paint.brass,'right',510);
  },Math.PI,{resolution:2048,plate:m.steelBlue,thick:.014,radius:.005,emissive:.327});
  join(key);app.quay.light.decorate(key);
  return key;
}

export function gardenHouse(app,access){
  const m=app.quay.m;
  m.brick=app.depot.field('brick',{color:0xe5d9d0});
  m.copper=app.depot.field('corten');
  m.stucco=app.depot.field('stucco');
  m.window=material(0x374744,.215,.526);
  m.window.userData.privateGlass=true;
  m.cornerGlow=luminary(0xffc78e,1.932,0xe4cfae);m.cornerGlow.userData.lantern=.064;
  m.railGlass=m.glass.clone();m.railGlass.userData.civicGlass=true;
  const kit=works(app,{name:'The old condenser house'});
  const key=lowerFloor(kit,m,app);
  superstructure(kit,m,app.woods);
  const weather=rainRoof(kit,m,app,access);
  kit.commit();
  const across=shellAtDistance(app,m);
  return {kit,key,update(camera){
    kit.update(camera);weather(camera);across();
    key.visible=camera.position.lengthSq()<180**2;
  },setQuality:kit.setQuality};
}

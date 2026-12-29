import {S,swatch,cut,tone,sides,shift,PI,TAU,X,Y,Z} from './shop.js';
import {slat,strip} from './timber.js';
import {civicSeats} from './sites.js';

const chestnut=swatch('timber',0xd8bb9d);
const warm=swatch('timber',0xe4c99f);
const old=swatch('timber',0xc5b2aa);
const caps=swatch('coat',0xede3d5);
const heel=swatch('coat',0x363a36);
const backZ=y=>-.258-.163*(y-.39);
const tilt=-Math.atan(.163);

export function bench(g){
  const spacing=.744;
  for(const sign of sides){
    g.section('benchmark '+sign);
    const x=spacing*sign;
    g.box(S.cast,[x,.0095,.005],[.144,.019,.486],.003);
    g.box(S.paint,[x,.194,-.021],[.093,.362,.132],.005);
    g.box(tone(S.paint,.87),[x,.38,.008],[.082,.048,.534],.0045);
    g.rail(S.paint,[x,.346,backZ(.346)],[x,.898,backZ(.898)],.076,.027,.0038);
    if(!g.far){
      g.box(S.paint,[x,.029,-.021],[.106,.024,.149],.004);
      g.box(S.lock,[x,.355,-.021],[.102,.009,.137],.0019);
      for(const side of sides){
        const p=[x,.022,.182*side];
        g.barrel(S.iron,p,Y,.018,.006,g.near?22:8);
        g.barrel(S.steel,shift(p,0,.007),Y,.012,.012,6);
        g.screw([x+.046*side,.062,.013],[side,0,0],.006,S.gun);
      }
    }
    g.section('armrest '+sign);
    const arm=g.far?[[.49,-.272],[.627,-.16],[.627,-.11],[.627,.18],[.627,.244],[.39,.28]]:
      [[.48,-.268],[.489,-.225],[.495,-.198],[.503,-.18],[.522,-.168],[.548,-.164],
       [.588,-.164],[.608,-.157],[.621,-.14],[.626,-.123],[.626,.213],[.622,.242],
       [.61,.26],[.595,.272],[.57,.276],[.429,.276],[.403,.272],[.385,.258],[.38,.229]];
    strip(g,S.paint,x,arm,.043,.013);
    g.board(chestnut,[x,.645,.038],[.397,.026,.056],sign===1?17:23,.005,[0,PI*.5,0]);
    if(g.near){
      for(const dz of [-.118,.204])g.screw([x,.62,dz],[0,-1,0],.006,S.iron);
      g.screw([x,.493,backZ(.493)-.0134],[0,Math.sin(tilt),-Math.cos(tilt)],.009,S.brassDark);
    }
  }
  g.section('seat timbers');
  for(let i=-2;i<=2;i++){
    const z=i*.104;
    g.pose([0,.427,z],[0,0,0],()=>slat(g,i===2?warm:i===-2?old:chestnut,i+3,[1.869,.046,.093],.0054));
    if(g.near)for(const sign of sides)g.screw([spacing*sign,.4497,z],Y,.0059,S.brassDark);
  }
  g.section('back timbers');
  for(let i=0;i<4;i++){
    const y=.589+i*.091,z=backZ(y)+.0355;
    g.pose([0,y,z],[tilt,0,0],()=>{
      slat(g,i===3?warm:chestnut,7+i,[1.869,.078,.044],.0049);
      for(const sign of sides)g.screw([spacing*sign,0,.0217],Z,.0059,S.brassDark);
    });
  }
  if(!g.far){
    g.section('makers stamp');
    const p=[spacing,.216,.046];
    g.box(S.brassDark,p,[.079,.027,.004],.0018);
    g.tag(S.works,shift(p,0,0,.00224),[.075,0,0],[0,.02,0]);
  }
}

export function bollard(g){
  const origin=[0,0,0],n=g.steps(36,18,10);
  g.section('foot plate');
  g.barrel(S.cast,[0,.0075,0],Y,.106,.015,n);
  if(g.near)for(let i=0;i<4;i++){
    const angle=(i+.5)*TAU*.25;
    const p=[Math.cos(angle)*.09,.016,Math.sin(angle)*.09];
    g.barrel(S.gun,p,Y,.0105,.003,14);
    g.barrel(S.steel,shift(p,0,.0046),Y,.0078,.007,6);
  }
  g.section('post');
  const post=g.far?[[.014,.071],[.713,.071]]:
    [[.011,.083,.54],[.021,.082,.79],[.024,.078],[.03,.074],[.039,.071],[.08,.071],[.25,.071],[.69,.071],[.707,.071],[.709,.069]];
  g.turn(S.paint,origin,Y,post,n);
  g.section('reflective band');
  g.turn(caps,origin,Y,[[g.far?.712:.708,.0706],[.792,.0706]],n);
  if(!g.far)for(const y of [.707,.793]){
    g.turn(S.steel,origin,Y,[[y-.0027,.0707],[y-.0012,.0714],[y+.0012,.0714],[y+.0027,.0707]],n);
  }
  g.section('vented head');
  if(g.near){
    const profile=[[.792,.071],[.815,.071]];
    for(let i=0;i<7;i++){
      const a=.816+i*.0068;
      profile.push([a,.071],[a+.0012,.068,.51],[a+.0032,.068,.46],[a+.0048,.071]);
    }
    profile.push([.864,.071],[.868,.069],[.871,.064],[.876,.029],[.876,.024],[.873,.021,.68]);
    g.turn(S.paint,origin,Y,profile,n);
    g.disc(S.gun,[0,.874,0],Y,.022,24);
    g.screw([0,.874,0],Y,.012,S.iron);
    const pad=[0,.093,.0706];
    g.box(S.brassDark,pad,[.032,.032,.004],.0015);
    g.tag(S.flower,shift(pad,0,0,.0021),[.031,0,0],[0,.031,0]);
  }else{
    g.turn(S.paint,origin,Y,[[.791,.071],[.86,.071],[.874,.061]],n);
    g.disc(S.paint,[0,.874,0],Y,.061,n);
  }
}

function chair(g,index){
  const w=.434,a=.169,b=.148;
  const railY=.442+.014*(2*a/w)**2-.008;
  const s=warm;
  g.section('folding frame '+index);
  for(const side of sides){
    const leg=g.far?[[.017,.212],[.435,-.183],[.858,-.234]]:
      [[.017,.212],[.243,.001],[.411,-.156],[.433,-.181],[.453,-.191],[.499,-.191],
        [.539,-.193],[.715,-.207],[.85,-.231],[.863,-.233]];
    strip(g,S.paint,side*a,leg,.013,.022);
    strip(g,S.paint,side*b,[[.017,-.209],[.417,.137],[.432,.153]],.013,.022);
    g.box(S.paint,[side*a,railY-.007,-.011],[.024,.015,.353],.002);
    g.barrel(S.paint,[side*.158,.249,-.003],X,.0086,.044,g.steps(12,7,4));
    if(!g.far){
      const pin=[side*.158,.426,.142];
      g.barrel(S.gun,pin,X,.0084,.045,8);
      g.screw([side*.18,.249,-.003],[side,0,0],.0081,S.nickel);
      g.screw([side*.18,.426,.142],[side,0,0],.0074,S.steel);
      g.barrel(S.iron,[side*.158,.249,-.003],X,.011,.0075,12);
    }
    for(const [x,z] of [[side*a,.211],[side*b,-.209]]){
      g.box(S.rubber,[x,.011,z],[.025,.022,.043],.0044);
      if(g.near)g.box(S.seal,[x,.004,z],[.026,.008,.047],.0031);
    }
  }
  if(!g.far){
    for(const [x,y,z] of [[a,.081,.152],[b,.093,-.143],[b,.342,.072]])
      g.pipe(S.paint,[-x,y,z],[x,y,z],.0056,g.near?8:5);
  }
  g.section('chair seat '+index);
  for(let i=-2;i<=2;i++){
    g.pose([0,.442,.071*i],[0,0,0],()=>{
      slat(g,s,3+i+index*7,[w,.016,.058],.0038,.014,0);
      for(const side of sides)g.screw([side*a,railY+.016-.442-.0005,0],Y,.0041,S.brassDark);
    });
  }
  g.section('chair back '+index);
  for(let i=0;i<2;i++){
    const y=.719+i*.103,z=-.2078-.0179*i+.0058;
    g.pose([0,y,z],[-.173,0,0],()=>{
      slat(g,chestnut,8+i+index*7,[w,.062,.016],.0044,0,.021);
      for(const side of sides)g.screw([side*a,0,.0202],Z,.0044,S.brassDark);
    });
  }
}

export function cafe(g){
  const o=[0,0,0];
  g.section('table feet');
  for(let i=0;i<4;i++){
    const yaw=PI*.25+i*PI*.5;
    g.pose([0,0,0],[0,yaw,0],()=>{
      const p=[0,.012,.312];
      g.barrel(S.rubber,p,Y,.023,.024,g.steps(16,8,5));
      g.rail(S.paint,[0,.119,.016],[0,.029,.308],.041,.029,.0042);
      if(!g.far){
        g.barrel(S.paint,shift(p,0,.013),Y,.024,.02,g.near?18:8);
        g.screw(shift(p,0,.024),Y,.0064,S.gun);
      }
    });
  }
  g.section('pedestal');
  const n=g.steps(36,20,10);
  if(g.far)g.pipe(S.paint,[0,.071,0],[0,.708,0],.041,7);
  else{
    g.turn(S.paint,o,Y,[[.071,.051,.64],[.086,.059],[.14,.059],[.155,.043],[.167,.039],[.59,.039],
      [.65,.041],[.68,.061],[.687,.113],[.692,.169],[.697,.172],[.704,.172]],n);
    g.disc(S.paint,[0,.071,0],[0,-1,0],.051,n);
    g.barrel(S.brassDark,[0,.157,0],Y,.043,.006,n);
    g.barrel(S.cast,[0,.704,0],Y,.173,.009,n);
  }
  g.section('cafe top');
  const ring=g.steps(56,28,14);
  if(g.far){
    g.barrel(caps,[0,.72,0],Y,.323,.029,ring);
  }else{
    g.disc(S.cast,[0,.706,0],[0,-1,0],.319,ring);
    g.turn(S.paint,o,Y,[[.706,.318],[.712,.323],[.729,.323],[.733,.321],[.734,.315],[.729,.308]],ring);
    g.turn(S.brassDark,o,Y,[[.729,.308],[.734,.316],[.735,.311],[.734,.306]],ring);
    g.disc(cut(S.stone,.195,.119,.719,.719),[0,.7341,0],Y,.308,ring);
    if(g.near){
      for(let i=0;i<6;i++){
        const angle=i*TAU/6;
        g.screw([.138*Math.cos(angle),.6894,.138*Math.sin(angle)],[0,-1,0],.008,S.gun);
      }
    }
  }
  for(const [i,[x,,z,yaw]] of civicSeats.cafe.entries())
    g.pose([x,0,z],[0,yaw,0],()=>chair(g,i));
}


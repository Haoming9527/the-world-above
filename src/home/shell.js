import * as T from 'three';
import {add,group,box,quad,cyl,panel,material,wire,ring,peg,ball,visualOnly,luminary} from '../base/form.js';
import {castJamb,pierDepth} from './jamb.js';
import {seams,roundover} from './staves.js';
import {rng} from '../base/space.js';
import {entranceX,bathZ} from '../controls/physics.js';
const turn=Math.PI/2;

export function finishes(surface){
  const m={
    oak:surface('oak'),
    light:surface('ash'),
    fumed:surface('oak',{color:0xa49585}),
    dark:surface('oak',{color:0x594b43}),
    plaster:surface('plaster'),
    soffit:surface('plaster',{color:0xe1e2dc}),
    plasterWarm:surface('plaster',{color:0xddc6ac}),
    concrete:surface('concrete'),
    clay:surface('clay'),
    tile:surface('terrazzo'),
    ground:surface('floor'),
    steel:surface('steel'),
    champagne:surface('steel',{color:0xc6a07a,roughness:.74}),
    brass:material(0xc6a15d,.345,.85),
    oil:material(0x5b4d40,.36,.67),
    metal:material(0x36322f,.335,.73),
    satin:material(0xc7c4b8,.37,.42),
    enamel:material(0xe6e4d9,.39,.12),
    teal:material(0x19514e,.374,.18),
    seal:material(0x262320,.85),
    rubber:material(0x48433b,.69),
    velvet:material(0x754c39,.85),
    white:material(0xece4cd,.46),
    night:luminary(0xffb574,2.85,0xe7dfbd),
    lightbar:luminary(0xffca88,3.35,0xcbbfa3)
  };
  for(const [k,v] of Object.entries(m))v.name=k;
  return m;
}

export function shell(room,m){
  const rand=rng(713);
  const apartment=group(room,'Split-level deck 17 • D');
  const b=(mat,x,y,z,w,h,d,r=0,opts)=>box(apartment,mat,[x,y,z],[w,h,d],r,opts);
  b(m.concrete,0,-.204,.18,8.81,.3,8.59,.004);
  b(m.dark,0,-.036,.17,8.41,.039,8.09);
  const board=1.7/9;
  // Separate tongue and groove staves with a 0.6 mm expansion joint.
  for(let i=0;i<45;i++){
    const left=Math.max(-4.203,(i-22.5)*board),right=Math.min(4.203,(i-21.5)*board);
    const x=(left+right)*.5,w=right-left;
    if(w<=0)continue;
    let z=-3.707+rand(.55,1.63);
    let start=-3.708;
    while(start<4.2){
      let end=z>4.205?4.205:z;
      if(end>3.97&&end<4.205)end-=.27;
      const k=Math.floor(rand(0,9)),grain=k*board;
      const joint=[.147,.501,1.071,.142,.522,1.066,1.469,.060,1.029][k];
      const plank=b(m.ground,x,-.009,(start+end)/2,w-seams[0],.018,end-start-seams[1],roundover,{u:grain,v:joint+.009+rand(0,Math.max(.001,1.68-end+start))});
      plank.geometry.userData.jointBounds=[left,right,start,end];
      start=end;z=end+rand(1.1,1.65);
    }
  }
  b(m.soffit,0,3.115,.28,8.82,.23,8.27,0,{u:.6,v:.52});
  for(const sign of [-1,1]){
    const x=sign*4.32;
    b(m.plaster,x,1.5,.2,.24,3.04,8.04,.003,{u:sign*.55,v:.31});
    b(m.dark,sign*4.19,.047,.2,.02,.093,8.02,.002);
    b(m.fumed,sign*4.184,.039,.2,.024,.078,8.02,.0018,{swap:'z',u:1.36});
    b(m.oil,sign*4.185,2.989,.26,.034,.021,7.96);
    b(m.light,sign*4.178,2.95,.27,.044,.061,7.91,.003,{swap:'z'});
    // The structural reveal carries the head, the track recess and jamb.
    castJamb(apartment,m.concrete,sign);
    b(m.oak,sign*3.976,1.488,-3.551,.25,2.977,.077,.004);
    b(m.dark,sign*4.138,1.468,-3.553,.048,2.939,.067,.002);
    b(m.oak,sign*3.88,1.375,-3.746,.061,2.75,.375,.004);
  }

  pierDepth(apartment);
  // Rear wall and shallow inset bathroom. Wall partitions finish to doors on both sides.
  for(const [xmin,xmax] of [[-4.21,entranceX-.54],[entranceX+.54,4.21]]){
    const x=(xmin+xmax)/2,w=xmax-xmin;
    // Continuous skim coat on a double leaf. The door parks in the
    // intermediate 102 mm cavity, its 78 mm handle fully behind the face.
    for(const z of [4.218,4.356])b(m.plaster,x,1.5,z,w,3.004,.036,0,{u:4.21-xmax,v:-.002});
    const v=x>0?entranceX+1.66:xmin;
    b(m.concrete,(v+xmax)/2,1.5,4.287,xmax-v,3,.105);
    if(x>0)b(m.concrete,(v+xmin)/2,2.68,4.287,v-xmin,.64,.105);
    b(m.dark,x,.037,4.187,w,.074,.026,.002,{swap:'x'});
  }
  b(m.plaster,entranceX,2.666,4.287,1.08,.672,.174,0,{u:4.21-entranceX-.54,v:2.33});
  b(m.oak,0,2.958,4.182,8.39,.082,.027,.002,{swap:'x'});
  b(m.dark,0,2.987,4.188,8.39,.034,.025);
  b(m.oil,0,2.969,4.163,8.39,.005,.013,.001);
  // Concealed edge tape compresses against the two stops.
  b(m.seal,entranceX-.528,1.151,4.282,.026,2.31,.073,.002);
  b(m.seal,entranceX+.529,1.154,4.239,.032,2.31,.014,.002);
  const doorEdge=(x,z,yaw,w)=>{
    const g=group(apartment,'Gasket and lining',[x,0,z],yaw);
    for(const s of [-1,1]){
      if(yaw===0&&s<0)box(g,m.fumed,[s*(w+.035),1.171,0],[.092,2.342,.225],.004);
      else for(const q of [-1,1])box(g,m.fumed,[s*(w+.035),1.171,.079*q],[.092,2.342,.067],.004);
      box(g,m.seal,[s*(w-.009),1.16,.043],[.015,2.322,.009],.002);
      box(g,m.champagne,[s*(w-.01),1.157,.085],[.013,2.315,.044],.0014);
    }
    box(g,m.fumed,[0,2.341,0],[2*w+.166,.082,.225],.004,{swap:'x'});
    box(g,m.seal,[0,2.29,.023],[w*2,.025,.022],.002);
    box(g,m.steel,[0,.003,0],[2*w,.005,.2],.001);
  };
  doorEdge(entranceX,4.279,0,.54);
  b(m.fumed,-2.61,1.5,2.75,3.194,3,.146,.005,{u:.36});
  for(let i=0;i<5;i++){
    const x=-3.883+i*.636;
    b(m.oak,x,1.473,2.66,.633,2.945,.036,.0018,{u:rand(),v:rand()});
    if(i>0)b(m.dark,x-.3182,1.473,2.657,.0026,2.945,.03);
  }
  b(m.plaster,-1.076,2.686,3.512,.142,.642,1.384);
  for(const z of [2.916,4.098])for(const x of [-1.136,-1.016])b(m.plaster,x,1.18,z,.022,2.39,.229,.002);
  doorEdge(-1.077,bathZ,turn,.473);
  // Louvered transom conceals the air exchanger rather than an exposed fluorescent strip.
  const vent=(x,y,z,w)=>{
    const g=group(apartment,'Return-air grille',[x,y,z]);
    box(g,m.satin,[0,0,0],[w,.032,.158],.005);
    box(g,m.seal,[0,-.016,0],[w-.048,.006,.128]);
    for(let i=-3;i<=3;i++)box(g,m.satin,[0,-.02,i*.0174],[w-.05,.012,.008],.0011,{rot:[-.26,0,0]});
    for(const k of [-1,1])box(g,m.satin,[(w*.475-.015)*k,-.0184,0],[.005,.014,.131],.001);
  };
  vent(.75,2.988,3.66,2.45);
  // Recessed joints subdivide a veil of acoustic plaster.
  for(const z of [-3.226,2.6]){
    b(m.dark,0,2.995,z,8.4,.015,.027,.001);
    b(m.champagne,0,2.993,z+.014,8.4,.014,.006);
  }
  b(m.oak,0,2.884,-3.313,8.4,.217,.112,.005,{swap:'x'});
  b(m.dark,0,2.798,-3.326,8.2,.019,.115,.002);
  b(m.concrete,0,2.982,-3.945,8.81,.422,.426,.003);
  b(m.oak,0,2.767,-3.795,7.77,.051,.288,.003,{swap:'x'});
  for(const z of [-3.507,-3.614]){
    b(m.steel,0,2.963,z,7.813,.073,.035,.003);
    b(m.seal,0,2.928,z,7.807,.009,.019);
  }
  // Timber-covered service batten and downlights admit reflected spill above their trim.
  for(const [x1,x2] of [[-4.2,-1.12],[1.27,4.2]]){
    const x=(x1+x2)/2,w=x2-x1;
    b(m.dark,x,2.987,.028,w,.026,.043,.001);
    b(m.fumed,x,2.965,.028,w,.027,.031,.002,{swap:'x'});
    for(let i=0;i<2;i++){
      const dx=x+w*(i===0?-.26:.26);
      cyl(apartment,m.oil,[dx,2.894,.027],.054,.123,40);
      cyl(apartment,m.seal,[dx,2.8325,.027],.049,.003,40);
      cyl(apartment,m.lightbar,[dx,2.829,.027],.038,.005,40);
      ring(apartment,m.brass,[dx,2.832,.027],.046,.0013);
    }
  }
  for(const x of [-.75,1.19]){
    box(apartment,m.enamel,[x,1.06,4.184],[.095,.149,.032],.012);
    box(apartment,m.teal,[x,1.06,4.165],[.073,.118,.012],.007);
    box(apartment,m.brass,[x,1.039,4.157],[.026,.002,.005],.0005);
  }
  return apartment;
}

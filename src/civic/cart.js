import {S,tone,swatch,TAU,PI,sides,X,Y,Z,shift} from './shop.js';
import {strip} from './timber.js';

const fabric=swatch('sack',0xf8f5ed,.96);
const pocket=swatch('sack',0xded6bf,.84);
const webbing=swatch('sack',0x504333,.16);
const braid=swatch('sack',0xae8860);
const tire=swatch('sole',0x383837);
const xRail=.106,back=-.148;
const hub=[0,.103,-.094];

function wheel(g,side){
  const p=shift(hub,.224*side);
  g.section('rubber '+side);
  const n=g.steps(48,24,12);
  if(g.far){
    g.barrel(tire,p,X,.103,.039,n);
    g.barrel(S.gun,p,X,.074,.041,8);
    return;
  }
  const start=g.count;
  const tread=g.near?[
    [-.014,.079],[-.02,.082],[-.021,.091],[-.02,.097],[-.017,.102],
    [-.014,.104],[-.011,.104],[-.010,.102],[-.008,.102],[-.007,.104],
    [-.001,.104],[0,.103],[.001,.104],[.007,.104],[.008,.102],[.01,.102],[.011,.104],[.014,.104],
    [.017,.102],[.02,.097],[.021,.091],[.02,.082],[.014,.079],[-.014,.079]
  ]:[[-.014,.079],[-.021,.09],[-.013,.104],[.013,.104],[.021,.09],[.014,.079],[-.014,.079]];
  g.turn(tire,p,X,tread,n);
  for(let k=start*3+1;k<g.count*3;k+=3)if(g.pos[k]<0){g.pos[k]=0;g.nor[k-1]=0;g.nor[k]=-32767;g.nor[k+1]=0;}
  g.section('rim '+side);
  const rim=g.near?[[-.013,.074],[-.014,.0795],[.014,.0795],[.013,.074],[.01,.071],[-.01,.071],[-.013,.074]]:
    [[-.014,.071],[-.014,.08],[.014,.08],[.014,.071],[-.014,.071]];
  g.turn(S.gun,p,X,rim,n);
  for(let i=0;i<5;i++){
    const a=i*TAU/5+side*.437;
    g.pose(p,[a,0,0],()=>{
      g.box(S.cast,[0,.046,0],[.021,.061,.013],.0033);
      if(g.near)g.box(S.steel,[side*.0104,.046,0],[.002,.048,.006],.0008);
    });
  }
  g.barrel(S.cast,p,X,.025,.048,g.near?24:10);
  const cap=shift(p,.0235*side);
  g.barrel(S.gun,cap,X,.021,.012,g.near?22:10);
  g.barrel(S.steel,shift(cap,.0056*side),X,.016,.003,g.near?20:8);
  g.screw(shift(cap,.007*side),[side,0,0],.0078,S.iron);
}

function frame(g){
  g.section('tray');
  g.barrel(S.gun,hub,X,.009,.492,g.steps(16,8,5));
  g.box(S.cast,[0,.142,.001],[.365,.008,.278],.003);
  for(const sign of sides){
    const x=sign*xRail;
    g.pipe(S.steel,[x,.13,-.151],[x,.13,.137],.0094,g.steps(12,7,4),.0094,true);
    g.box(S.lock,[x,.118,-.094],[.031,.043,.032],.0053);
    g.pipe(S.nickel,[x,.125,back],[x,.979,back],.0085,g.steps(14,7,4));
    if(!g.far){
      g.barrel(S.cast,[x,.145,back],X,.018,.038,g.near?18:8);
      g.screw([x+.019*sign,.145,back],[sign,0,0],.009);
      g.barrel(S.steel,[x,.798,back],Y,.011,.016,10);
      g.barrel(S.lock,[x,.807,back],Y,.011,.006,10);
      g.barrel(S.gun,shift(hub,.188*sign),X,.012,.018,10);
    }
    g.section('tray foot '+sign);
    g.pipe(S.steel,[x,.13,.118],[x,.017,.18],.009,g.steps(12,7,4));
    if(!g.far){
      g.barrel(S.cast,[x,.127,.119],X,.016,.031,g.near?16:8);
      g.screw([x+.016*sign,.127,.119],[sign,0,0],.0068);
    }
    g.box(S.seal,[x,.013,.18],[.033,.026,.036],.006);
  }
  g.barrel(S.rubber,[0,.016,.179],X,.011,.225,g.steps(14,7,4));
  g.section('grip');
  if(g.far){
    for(const side of sides)g.pipe(S.lock,[side*xRail,.962,back],[side*.081,1.078,-.164],.016,4,.016,true);
    g.barrel(S.lock,[0,1.078,-.164],X,.019,.186,5);
  }else{
    const left=[[-xRail,.951,back],[-xRail,.983,back],[-.105,1.028,-.151],[-.097,1.052,-.156],
      [-.077,1.071,-.162],[-.057,1.076,-.164]];
    g.wire(S.seal,[...left,...left.slice().reverse().map(([x,y,z])=>[-x,y,z])],
      .0173,g.near?39:14,g.near?15:7);
    for(const sign of sides){
      g.barrel(S.lock,[xRail*sign,.969,back],Y,.018,.045,g.near?22:8,.017);
      g.barrel(S.iron,[xRail*sign,.948,back],Y,.013,.008,g.near?18:8);
    }
    if(g.near){
      for(let i=-2;i<=2;i++){
        g.barrel(S.rubber,[i*.023,1.077,-.164],X,.0186,.004,20);
      }
      g.barrel(S.seal,[0,1.077,-.164],X,.0177,.116,20);
    }
  }
}

const wave=(x,c,k)=>Math.exp(-((x-c)**2)*k);
const face=(u,h,front=1,offset=0)=>{
  const v=front*Math.pow(Math.max(0,1-u**8),1/8);
  return shell(u,v,h,offset);
};
function shell(u,v,h,offset=0){
  const belly=Math.sin(PI*h);
  const tuck=wave(h,.774,170);
  const w=.169+.006*belly-.011*h**7;
  const d=.119+.010*belly-.065*h**5-.019*tuck;
  const fold=wave(v,0,15)*(.008+.023*h**4);
  const x=u*(w-Math.abs(u)**4*fold+.002*Math.cos(v*8-22*h)*belly);
  const pinch=wave(Math.abs(u),.58,83)*.006*h;
  const tension=.0023*Math.sin(16*h+u*6)*belly+.0028*Math.cos(27*h+u*2)*tuck;
  const z=.003-.021*h**5+v*(d-pinch+tension)+offset;
  const y=.146+.59*h+belly*(.004*u+.0025*Math.sin(5*u-4*h));
  return [x,y,z];
}
function perimeter(t,h){
  const c=Math.cos(TAU*t+PI),s=Math.sin(TAU*t+PI);
  const m=(c**8+s**8)**(-1/8);
  return shell(m*s,m*c,h);
}
function sack(g){
  g.section('folded bag');
  const count=g.steps(48,24,10),rows=g.steps(19,9,3);
  g.patch(fabric,count,rows,(u,v)=>perimeter(u,v),{wrapU:true});
  for(const top of [0,1]){
    const start=g.count;
    g.point(webbing,0,.146+.59*top,top?-.018:0,0,top*2-1,0,.5,.5);
    for(let i=0;i<count;i++){
      const p=perimeter(i/count,top);
      g.point(webbing,...p,0,top*2-1,0,.5+p[0]*2,.5+p[2]*2);
      g.triangle(start,start+i+1,start+(i+1)%count+1,!top);
    }
  }
  g.section('reinforced cuff');
  g.patch(webbing,count,1,(u,v)=>{
    const [x,y,z]=perimeter(u,.078*v);
    return [x*1.013,y,z*1.019];
  },{wrapU:true});
  g.section('roll');
  g.barrel(fabric,[0,.739,-.016],X,.038,.33,g.steps(22,12,6));
  for(const sign of sides)if(g.near){
    g.barrel(webbing,[sign*.164,.739,-.016],X,.034,.006,20);
    g.barrel(S.hem,[sign*.167,.739,-.016],X,.021,.003,20);
    g.barrel(fabric,[sign*.168,.739,-.016],X,.014,.002,16);
  }
  const flap=(u,h)=>face(.95*(2*u-1),.709+.272*h,1,.004);
  g.patch(tone(fabric,.827),g.steps(28,14,5),g.steps(9,4,2),(u,h)=>{
    const p=flap(u,h);
    p[1]-=.005*Math.sin(u*PI)*(1-h);return p;
  });
  if(g.near){
    const hem=Array.from({length:28},(_,i)=>{
      const u=i/27,p=flap(u,0);p[1]-=.005*Math.sin(u*PI);return p;
    });
    g.wire(webbing,hem,.0028,30,6);
  }
}

function pouch(g){
  g.section('outside pocket');
  if(g.far){
    g.box(pocket,[0,.342,.117],[.268,.237,.073]);return;
  }
  const faceAt=(u,v,flap=false)=>{
    const x=(u*2-1)*.797;
    const h=.122+.423*v;
    const fullness=(.036-.004*x)*Math.pow(Math.max(0,Math.sin(PI*v)*(1-(2*u-1)**2)),.38);
    const loose=.0021*Math.cos(u*13+v*3)*Math.sin(PI*v);
    return face(x,h,1,fullness+loose+(flap?.0041:0));
  };
  g.patch(pocket,g.near?28:10,g.near?13:5,(u,v)=>faceAt(u,v));
  g.patch(tone(fabric,.855),g.near?28:10,g.near?8:4,(u,v)=>faceAt(u,.643+.357*v,true));
  if(g.near){
    for(const f of [(t=>faceAt(t,0)),(t=>faceAt(0,t)),(t=>faceAt(1,t)),(t=>faceAt(t,.643,true))]){
      const path=Array.from({length:22},(_,i)=>f(i/21));
      g.wire(webbing,path,.0023,21,5);
    }
    for(let i=1;i<22;i++){
      const a=faceAt(i/23,.676,true),b=faceAt((i+.56)/23,.676,true);
      g.pipe(braid,shift(a,0,0,.0003),shift(b,0,0,.0003),.00057,4);
    }
    const p=faceAt(.5,.801,true);
    g.barrel(S.hem,shift(p,0,0,.001),Z,.021,.009,24);
    g.barrel(S.brassDark,shift(p,0,0,.0054),Z,.016,.0024,24);
    g.screw(shift(p,0,0,.0066),Z,.0076,S.brass);
  }
}

function handles(g){
  g.section('harness');
  for(const sign of sides){
    const x=.093*sign;
    if(g.far){
      strip(g,webbing,x,[[.453,.122],[.538,.122],[.628,.094],[.685,.069],[.746,.03],
        [.778,-.001],[.782,-.036],[.733,-.091],[.68,-.15]],.03,.004);
      continue;
    }
    // Taut harness bridges the creases rather than following every fold.
    const lead=[[.45,.125],[.485,.128],[.522,.125],[.546,.119],[.590,.104],[.641,.087],
      [.659,.083],[.678,.077],[.693,.07],[.711,.058],[.729,.041],[.74,.031],[.757,.02],
      [.772,.008],[.78,-.009],[.778,-.03],[.762,-.05],[.737,-.074],[.693,-.091],
      [.651,-.108],[.611,-.123],[.592,-.131]];
    strip(g,webbing,x,lead,.026,.0032);
    for(const h of [.221,.599]){
      g.box(S.strap,[xRail*sign,h,-.131],[.034,.034,.063],.006);
      g.screw([xRail*sign,h,-.1622],[0,0,-1],.0059,S.iron);
    }
    g.box(S.hem,[x,.535,.121],[.035,.033,.012],.004,[-.244,0,0]);
    g.barrel(S.brassDark,[x,.535,.128],Z,.007,.004,10);
  }
  if(!g.far){
    g.wire(webbing,[[-.094,.774,-.014],[-.082,.793,-.012],[-.053,.801,-.009],
      [.06,.799,-.009],[.083,.79,-.011],[.093,.772,-.014]],.009,g.near?20:8,g.near?8:5);
    g.barrel(S.hem,[0,.801,-.009],X,.012,.127,g.near?16:8);
  }
}

export function cart(g){
  frame(g);
  for(const sign of sides)wheel(g,sign);
  sack(g);pouch(g);handles(g);
}

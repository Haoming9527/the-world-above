import * as T from 'three';
import {group,add,mobile,ball} from '../base/form.js';
import {BB} from '../cycles/drive.js';
import {disassemble,contact,movement} from './wheel.js';
import {B,C,R,P,W,bar,art,color,lathe,H,PI,AX,AZ,right,move,signs,V} from './supply.js';
import {rects} from './press.js';

// A real spindle and a separate translating, spring-loaded feeler. The
// dial is on the customer side of the yoke, with its face normal along +X.
function gauge(g,p){
  const at=[.174,contact[1],contact[2]+.026];
  const probe=group(g,'Runout indicator');
  const plunger=mobile(group(probe,'Feeler'));
  const tip=move(contact,.0022);
  color(ball(plunger,p.nickel.mat,tip,.0022,12),p.nickel);
  P(plunger,p.steel,tip,move(contact,.008),.0014,10,.0024);
  P(plunger,p.steel,move(contact,.008),move(contact,.072),.0024,10);
  C(probe,p.dark,move(contact,.080),.0065,.052,14,AX);
  C(probe,p.nickel,move(contact,.103),.009,.015,14,AX);
  C(probe,p.bronze,move(contact,.122),.010,.028,14,AX);
  B(probe,p.ink,move(at,-.032,0,-.012),[.026,.032,.047],.004);
  C(probe,p.dark,at,.051,.04,42,AX);
  C(probe,p.steel,move(at,.020),.050,.006,42,AX);
  R(probe,p.bronze,move(at,.024),.048,.0027,right,48,6);
  // The retainer occludes the outer edge, and the centre is under the
  // pivot. Sample several exposed bands of the dial for vertex transport.
  const radii=[.0041,.0057,.011,.019,.026,.034,.040,.044,.04581];
  const dial=new T.RingGeometry(.0041,.04581,48,radii.length-1);
  const pos=dial.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const r=radii[Math.floor(i/49)],a=(i%49)*PI/24;
    const u=Math.cos(a)*r,v=Math.sin(a)*r;
    pos.setXY(i,u,v);
    dial.attributes.uv.setXY(i,.5+u/.095,.5+v/.095);
  }
  const [x,y,w,h]=rects.metric,t=dial.attributes.uv;
  for(let i=0;i<t.count;i++)t.setXY(i,(x+w*t.getX(i))/2048,1-(y+h*(1-t.getY(i)))/2048);
  add(probe,dial,p.paper,move(at,.02324),right,'Mechanical dial · 0.01 mm');
  C(probe,p.bronze,move(at,.026),.0048,.006,16,AX);
  C(probe,p.dark,move(at,.030),.0026,.003,12,AX);
  const needle=mobile(group(probe,'Indicator hand',move(at,.025)));
  const path=new T.Shape();
  path.moveTo(-.0036,-.011);path.lineTo(.0036,-.011);
  path.lineTo(.0018,.011);path.lineTo(.00052,.0427);
  path.lineTo(-.00052,.0427);path.lineTo(-.0018,.011);path.closePath();
  color(add(needle,new T.ShapeGeometry(path),p.red.mat,null,right),p.red);
  bar(probe,p.dark,[.102,-.402,.11],[.112,-.221,.263],.027,.033,.003);
  P(probe,p.steel,[.112,-.223,.265],move(at,-.051,-.008,-.024),.008);
  C(probe,p.gold,[.124,-.227,.257],.011,.032,14,AX);
  return {plunger,needle,probe};
}

function truer(g,p){
  const base=group(g,'Bench truing stand');
  B(base,p.indigo,[0,-.431,-.018],[.454,.040,.488],.006);
  B(base,p.ink,[0,-.408,-.026],[.426,.009,.427],.004);
  for(const side of signs){
    const x=side<0?-.103:.124;
    const foot=[x,-.382,-.138];
    const top=[x,-.009,0];
    B(base,p.blue,foot,[.064,.049,.109],.006);
    C(base,p.iron,foot,.034,.045,18,AX);
    C(base,p.gold,move(foot,side*.026),.012,.017,6,AX);
    bar(base,p.indigo,foot,top,.024,.049,.004);
    bar(base,p.steel,move(foot,side*.012,.035,.012),move(top,side*.012),.004,.023,.0012);
    bar(base,p.dark,move(foot,side*.014,.091,.032),move(top,side*.014,-.063,-.023),.004,.006,.001);
    for(const t of [.31,.58,.77]){
      const v=V(foot).lerp(V(top),t);
      C(base,p.nickel,[v.x+side*.015,v.y,v.z],.005,.003,6,AX);
    }
    C(base,p.dark,top,.029,.03,20,AX);
    C(base,p.nickel,[x,0,0],.020,.045,22,AX);
    const end=side<0?-.071:.093;
    P(base,p.bronze,[end,0,0],[x,0,0],.0165,16);
    C(base,p.dark,[x+side*.031,0,0],.011,.036,14,AX);
    C(base,p.ink,[x+side*.052,0,0],.023,.023,18,AX);
    C(base,p.gold,[x+side*.064,0,0],.010,.003,14,AX);
    for(const z of [-.229,.195]){
      C(base,p.dark,[side*.197,-.411,z],.012,.004,12);
      C(base,p.nickel,[side*.197,-.407,z],.008,.006,6);
    }
    B(base,p.dark,[side*.168,-.396,.072],[.072,.015,.185],.005);
    for(const dz of [-.057,.005,.062]){
      C(base,p.shadow,[side*.168,-.387,.072+dz],.021,.004,16);
      R(base,p.rubber,[side*.168,-.384,.072+dz],.021,.003,[H,0,0],14,4);
    }
  }
  C(base,p.iron,[0,-.382,-.138],.010,.52,16,AX);
  for(let i=0;i<16;i++)C(base,p.nickel,[(i-8)*.009,-.382,-.138],.011,.003,8,AX);
  C(base,p.dark,[.245,-.382,-.138],.035,.022,24,AX);
  R(base,p.steel,[.257,-.382,-.138],.026,.002,right,20,5);
  C(base,p.iron,[.269,-.382,-.138],.013,.034,8,AX);
  C(base,p.dark,[.277,-.404,-.138],.006,.069,10);
  C(base,p.oxide,[.277,-.428,-.138],.008,.023,10);
  B(base,p.cream,[.228,-.429,.049],[.003,.036,.146]);
  art(base,p,'tolerance',[.2298,-.429,.049],.142,.034,right);
  return gauge(g,p);
}

const liftOrigin=[.393,.620,-3.060];
function clampStand(frame,p) {
  // Offset the column behind the bike, leaving access to the belt side.
  const x=-.428,y=.8,z=BB[2]+.301*(y-BB[1]);
  const g=group(frame,'Telescopic lift');
  B(g,p.ink,[x,-.606,z],[.69,.028,.755],.008);
  for(const dx of signs)for(const dz of signs){
    const pos=[x+dx*.304,-.591,z+dz*.335];
    C(g,p.iron,pos,.018,.004,12);
    C(g,p.nickel,move(pos,0,.006),.010,.008,6);
  }
  C(g,p.indigo,[x,-.573,z],.106,.040,24);
  C(g,p.steel,[x,-.552,z],.075,.012,24);
  C(g,p.indigo,[x,-.099,z],.050,.918,24);
  C(g,p.iron,[x,.339,z],.059,.048,24);
  C(g,p.oxide,[x,.357,z],.060,.008,24);
  C(g,p.nickel,[x,.57,z],.037,.448,24);
  C(g,p.ink,[x,.786,z],.056,.092,22);
  C(g,p.iron,[x,.340,z+.066],.013,.061,12,AZ);
  C(g,p.dark,[x,.340,z+.099],.029,.013,12,AZ);
  for(const side of signs)bar(g,p.indigo,[x,-.575,z+side*.238],[x,-.315,z],.032,.034,.004);
  const joint=[x,y,z];
  C(g,p.ink,joint,.057,.197,24,AX);
  C(g,p.steel,move(joint,.097),.050,.012,22,AX);
  C(g,p.indigo,move(joint,.188),.034,.183,18,AX);
  C(g,p.dark,move(joint,.275),.038,.045,18,AX);
  C(g,p.gold,move(joint,-.104),.019,.018,8,AX);
  C(g,p.iron,move(joint,.331),.022,.107,14,AX);
  const clamp=group(g,'Rubber lined jaws',[0,y,z]);
  clamp.rotation.x=Math.atan(.301);
  lathe(clamp,p.rubber,[0,0,0],[[.014,-.016],[.019,-.016],[.019,.016],[.014,.016],[.014,-.016]],18);
  lathe(clamp,p.indigo,[0,0,0],[[.018,-.015],[.028,-.015],[.032,-.011],
    [.032,.011],[.028,.015],[.018,.015]],20);
  B(clamp,p.indigo,[-.044,0,0],[.061,.029,.046],.004);
  B(clamp,p.dark,[.027,0,0],[.012,.023,.043],.003);
  C(clamp,p.nickel,[.032,0,.004],.008,.012,8,AX);
  P(clamp,p.ink,[.032,0,.004],[.060,-.035,.058],.006,9);
  P(clamp,p.oxide,[.054,-.027,.046],[.076,-.062,.088],.008,10,.009);
  // Small parts tray, screwed through its bent steel bracket.
  const tray=group(g,'Lift tray',[x,.357,z+.207]);
  B(tray,p.ink,[0,0,0],[.212,.016,.30],.005);
  for(const s of signs){
    B(tray,p.indigo,[s*.101,.018,0],[.010,.030,.30],.003);
    B(tray,p.indigo,[0,.018,s*.145],[.2,.030,.010],.003);
  }
  B(tray,p.indigo,[0,.014,.016],[.20,.02,.007]);
  B(tray,p.dark,[0,-.02,-.134],[.049,.025,.144]);
  for(let i=0;i<6;i++){
    const pos=[(i%3-1)*.041,.013,.044+.069*(i%2)];
    C(tray,p.nickel,pos,.011,.010,6);
    C(tray,p.shadow,move(pos,0,.005),.005,.0013,10);
  }
  P(tray,p.dark,[.062,.013,-.101],[-.07,.013,-.063],.0055);
  P(tray,p.honey,[-.028,.013,-.076],[-.077,.013,-.062],.0074);
}

function service(frame,p) {
  const g=group(frame,'Service tag and brake spacer');
  // Service collars cover the bearing cups. Two brazed steel shoulders
  // close each joint where the fork blades meet the crown.
  const neck=y=>[0,y,.168+(y-.742)*.364];
  P(g,p.ink,neck(.928),neck(.951),.0297,24,.023);
  P(g,p.nickel,neck(.928),neck(.932),.0305,24);
  P(g,p.ink,neck(.738),neck(.750),.0347,24);
  for(const s of signs){
    const a=[s*.041,.726,.162544];
    const shoulder=p.coat(0x9c452b);
    const lug=color(ball(g,shoulder.mat,a,[.0178,.0171,.0176],14),shoulder);
    lug.rotation.x=Math.atan(.364);
  }
  const theta=.79;
  const jaw=[-.041,.350+.072*Math.cos(theta),.072*Math.sin(theta)];
  B(g,p.honey,jaw,[.0025,.019,.054],0,{rot:[theta,0,0]});
  const pull=move(jaw,0,-.036*Math.sin(theta),.036*Math.cos(theta));
  B(g,p.honey,pull,[.008,.029,.024],.003,{rot:[theta,0,0]});
  R(g,p.oxide,move(pull,0,-.012,.012),.009,.002,right,16,5);
  const tag=group(g,'Job 0263',[.215,.893,.202]);
  tag.rotation.x=-.087;
  B(tag,p.card,[0,0,0],[.002,.134,.091],.0007);
  art(tag,p,'job',[.00117,0,0],.090,.132,right);
  R(tag,p.bronze,[.0018,.057,0],.004,.00095,right,12,4);
  W(g,p.cork,[[.215,.950,.197],[.208,1.063,.218],[.202,1.092,.215],
    [.221,1.104,.236],[.23,1.078,.231],[.215,.950,.197]],.0011,5,14).name='Waxed tie';
}

export function repairs(room,p,cycles){
  const frame=group(room,'Lifted courier',liftOrigin,-H);
  const hook=group(room,'Luggage rail',[2.886,.857,-4.482]);
  const rig=disassemble(cycles,room,frame,hook);
  clampStand(frame,p);service(frame,p);
  const dial=truer(rig.support,p);
  for(const z of [1.05,1.38]){
    C(hook,p.dark,[-.035,.749,z],.019,.018,12,AX);
    P(hook,p.iron,[-.034,.749,z],[-.082,.749,z],.008,10);
  }
  C(hook,p.iron,[-.082,.749,1.215],.008,.356,12,AZ);
  return movement(rig,dial);
}

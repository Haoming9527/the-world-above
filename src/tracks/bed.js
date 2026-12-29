import { railcar } from '../transit/form.js';
import { coat as m, section, stationFrame } from './mesh.js';
import { depthAt, eachStation, halfStop, fixtureClear } from './course.js';
import { pointwork } from './points.js';

const side=[-1,1];
const railOffset=railcar.gauge/2+.035;
const head=[
  [-.076,-.171,m.foot,.55],[-.076,-.156,m.foot,.78],[-.012,-.139,m.web,.61],
  [-.008,-.062,m.web,.52],[-.034,-.046,m.web,.66],[-.035,-.012,m.polished,.88],
  [-.026,-.0014,m.polished,.98,-.078,.99695],[0,0,m.polished,1,0,1],
  [.026,-.0014,m.polished,.98,.078,.99695],[.035,-.012,m.web,.87],[.034,-.046,m.web,.65],
  [.008,-.062,m.web,.51],[.012,-.139,m.foot,.61],[.076,-.156,m.foot,.76],[.076,-.171,m.foot,.55],[-.076,-.171]
];
const railMid=[[-.065,-.181,m.web,.57],[-.035,0,m.polished],[.035,0,m.web],[.065,-.181]];
const core=[[-.273,-.305,m.shoe,.68],[-.265,-.109,m.track,.91],[-.248,-.09,m.track],
  [.248,-.09,m.track],[.265,-.109,m.shoe,.88],[.273,-.305]];
const plinth=[[-1.378,-.44,m.soffit,.74],[-1.315,-.313,m.cradle,.82],[-1.266,-.302,m.cradle,.9],
  [1.266,-.302,m.cradle,.9],[1.315,-.313,m.soffit,.82],[1.378,-.44]];
const walk=[ [3.88,-.44,m.fascia,.53],[3.88,.385,m.fascia,.94],[3.915,.42,m.tread],
  [5.138,.42,m.fascia,.90],[5.161,.398,m.fascia,.94],[5.161,-.44] ];
const walkFar=[[3.88,-.44,m.fascia,.66],[3.88,.42,m.tread],[5.16,.42,m.fascia],[5.16,-.44]];
const parapet=section(5.015,.676,.130,.258,m.fascia,.96,false);
const insideBand=section(3.996,.427,.079,.009,m.stripe,.97,false);
const tube=(x,y,r,n,mat)=>{
  const points=[];
  for(let j=0;j<=n;j++){
    const t=2*Math.PI*j/n,dx=-Math.cos(t),dy=Math.sin(t);
    points.push([x+r*dx,y+r*dy,mat,.95,dx,dy]);
  }
  return points;
};
const railings=[tube(5.086,1.55,.036,8,m.zinc),tube(5.086,1.154,.022,6,m.green),
  tube(5.086,.87,.016,6,m.green)];
const conduit=tube(3.825,-.114,.056,8,m.iron);
const drain=tube(5.22,-.86,.088,10,m.iron);
const bundle=tube(3.89,-1.198,.081,10,m.zinc);
const pan=section(4.184,-1.028,.398,.143,m.iron,.78);
const cover=section(4.168,-1.017,.432,.031,m.zinc,.89);
const seam=section(4.227,-1.157,.106,.032,m.weather,.83);

export function foundation(g,course,frames,tier){
  const profile=frames.map(f=>{
    const h=-depthAt(course,f.d);
    if(!tier)return [[-5.25,-.44,m.top,.82],[5.25,-.44,m.fascia],[5.25,-.835,m.soffit,.83],
      [3.02,h,m.soffit,.84],[-3.02,h,m.soffit,.84],[-5.25,-.835,m.fascia,.84],[-5.25,-.44]];
    return [[-5.25,-.44,m.top,.82],[-3.558,-.44,m.top,.68],[-.681,-.44,m.top,.83],
      [-.132,-.453,m.iron,.76],[-.112,-.455,m.shoe,.62],[-.107,-.478,m.grate,.56],
      [.107,-.478,m.shoe,.61],[.112,-.455,m.iron,.72],[.132,-.453,m.top,.75],
      [.681,-.44,m.top,.86],[3.558,-.44,m.top,.72],[5.25,-.44,m.chalk],[5.25,-.609,m.fascia,.98],
      [5.19,-.646,m.fascia,.79],[5.19,-.84,m.soffit,.88],[4.29,-.928,m.soffit,.84],
      [3.54,-1.132,m.soffit,.68],[3.02,h+.062,m.soffit,.82],[2.95,h,m.soffit,.86],
      [-2.95,h,m.soffit,.86],[-3.02,h+.062,m.soffit,.82],[-3.54,-1.132,m.soffit,.68],
      [-4.29,-.928,m.soffit,.84],[-5.19,-.84,m.fascia,.87],[-5.19,-.646,m.fascia,.79],
      [-5.25,-.609,m.chalk,.99],[-5.25,-.44]];
  });
  g.taper(frames,profile);
}

function stairs(g,course,entry){
  for(const sign of side) {
    const gap=halfStop-entry.half,inside=sign*4.485;
    const apron=stationFrame(course,entry.d-entry.sign*(gap*.5));
    g.box(apron,m.fascia,inside,.3275,0,1.19,1.529,gap,.95,2);
    g.box(apron,m.tread,inside,1.096,0,1.19,.008,gap,.94,2);
    const start=stationFrame(course,entry.d+entry.sign*.012);
    g.box(start,m.fascia,sign*4.521,-.008,0,1.279,.841,.023,.81,3);
    g.box(start,m.fascia,sign*5.081,.546,0,.131,.257,.023,.84,3);
    const r=entry.sign;
    for(const s of side){
      const x=inside+.534*s;
      g.rod(start,m.green,[x,2.122,.116*r],[x,1.548,1.329*r],.035,10);
      for(const [y,z,h] of [[2.122,.116,1.1],[1.548,1.329,.42]]){
        g.box(start,m.iron,x,h+.021,z*r,.108,.047,.112,.92);
        g.rod(start,m.green,[x,h,z*r],[x,y,z*r],.032,8);
      }
    }
    for(let i=0;i<4;i++) {
      const f=stationFrame(course,entry.d+entry.sign*(.16+.32*i));
      g.box(f,m.fascia,sign*4.485,.76-i*.085,0,1.19,.68-i*.17,.321,.98,2);
      g.box(f,m.stripe,sign*4.485,1.102-i*.17,.119*entry.sign,1.166,.005,.071,.99,2);
    }
  }
}

export function trackBed(g,page,seg,fs,tier) {
  const {course}=page;
  foundation(g,course,fs,tier);
  for(const sign of side) {
    if(tier===2&&!seg.cut&&!seg.bore){
      for(const prof of [bundle,pan,cover,seam])g.sweep(fs,prof,null,sign);
      eachStation(seg.a,seg.b,2.86,.8,d=>{
        const f=stationFrame(course,d);
        g.box(f,m.iron,sign*4.203,-1.186,0,.858,.053,.051,.74,3);
        for(const x of [3.793,4.611])
          g.box(f,m.iron,x*sign,-1.04,0,.036,.411,.048,.88,3);
        g.box(f,m.zinc,sign*4.581,-1.103,0,.046,.053,.051,.91,3);
      });
    }
    if(!seg.station) {
      g.sweep(fs,tier?walk:walkFar,null,sign);
      if(tier) {
        g.sweep(fs,insideBand,null,sign);
        g.sweep(fs,conduit,null,sign);
      }
      if(!seg.cut&&!seg.bore) {
        if(tier===2) {
          g.sweep(fs,parapet,null,sign);
          for(const section of railings)g.sweep(fs,section,null,sign);
          g.sweep(fs,drain,null,sign);
        }else if(tier) {
          g.sweep(fs,parapet,null,sign);
          g.sweep(fs,[[5.09,1.48,m.weather],[5.09,1.56]],null,sign);
        }
      }
    }
    const track=sign*2.15;
    if(seg.turn&&tier)continue;
    if(tier) {
      g.sweep(fs,plinth,null,1,track);
      for(const edge of side)g.sweep(fs,tier===2?head:railMid,null,1,track+edge*railOffset);
      g.sweep(fs,core,null,1,track);
    }else {
      g.sweep(fs,[[-1.32,-.304,m.cradle,.88],[1.32,-.304]],null,1,track);
    }
  }
  if(!seg.turn&&tier){
    // Grey water enters a covered central drain. Flush inspection grids
    // interrupt the wear strip and turn it down to a transverse collector.
    eachStation(seg.a,seg.b,14.3,.976,(d,i)=>{
      const f=stationFrame(course,d);
      g.box(f,m.shoe,0,-.446,0,.638,.039,.894,.77,2);
      g.box(f,m.grate,0,-.419,0,.568,.022,.823,.85,2);
      if(tier===2){
        for(const s of side){
          g.box(f,m.iron,s*.307,-.418,0,.036,.024,.851,.91,3);
          g.box(f,m.iron,0,-.418,s*.43,.61,.023,.031,.88,3);
          for(const t of side)g.box(f,m.zinc,s*.302,-.404,.36*t,.022,.014,.024,.92,2);
          g.box(f,m.shoe,3.712*s,-.436,0,.301,.025,.46,.72,2);
          g.box(f,m.grate,3.712*s,-.419,0,.253,.019,.398,.79,2);
        }
        if(i%4===0)for(const s of side){
          g.box(f,m.iron,s*.499,-.431,-.11,.223,.037,.415,.87,2);
          g.box(f,m.stripe,s*.499,-.403,-.11,.172,.029,.372,.92,2);
        }
      }
    });
    if(tier===2)eachStation(seg.a,seg.b,3.9,.651,d=>{
      const f=stationFrame(course,d);
      if(!seg.station)for(const sign of side){
        g.box(f,m.iron,sign*3.851,-.127,0,.139,.097,.074,.71);
        g.rod(f,m.zinc,[3.825*sign,-.114,-.039],[3.825*sign,-.114,.039],.064,10);
      }
    });
  }
  if(seg.turn&&tier){
    g.sweep(fs,[[-3.528,-.44,m.soffit,.74],[-3.463,-.302,m.cradle,.88],
      [3.463,-.302,m.soffit,.88],[3.528,-.44]]);
    pointwork(g,course,seg,tier,tier===2?head:railMid);
  }
}

export function railingPosts(g,page,tier) {
  if(!tier)return;
  const {course}=page;
  for(const entry of page.starts)stairs(g,course,entry);
  for(const seg of page.segments) {
    if(seg.station||seg.bore||seg.cut)continue;
    eachStation(seg.a,seg.b,tier===2?2.16:4.32,.26,d=>{
      if(!fixtureClear(course,d,.138))return;
      const f=stationFrame(course,d);
      for(const sign of side){
        g.box(f,m.green,sign*5.084,1.107,0,.071,.879,.071,1,3);
        if(tier===2){
          g.box(f,m.shoe,sign*5.084,.694,0,.119,.04,.142,.85,2);
          g.box(f,m.zinc,sign*5.084,1.509,0,.083,.053,.088,1,3);
          g.box(f,m.shoe,sign*5.198,-.828,0,.124,.074,.046,.84);
        }
      }
    });
  }
}

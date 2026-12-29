import * as T from 'three';
import {add,group} from '../base/form.js';
import {metric,at,roll,disc,block,rod,screw,flutes,band} from './machine.js';
import {lens} from './optics.js';

// In the optical assembly +Y runs from the eye to the target and +Z is the
// upper meridian. All station values are measured from the trunnion axis.
function zoom(t,m){
  const g=group(t,'Eyecup · variable ocular');
  roll(g,m.grip,[
    [17.6,-288],[17.6,-302],[18,-310],[20,-315],[21.3,-316],
    [23.7,-316],[24.7,-315],[24.8,-313.4],[23.6,-307],[23.5,-288],
    [24.9,-287],[24.9,-284],[23.6,-283]
  ],48,'Rubber eye guard');
  roll(g,m.metal,[
    [14.2,-295],[14.2,-301],[15.4,-302.5],[17.65,-302.5],[17.65,-284],
    [23.4,-283],[26.4,-283],[27,-282],[27,-280],[25.6,-279.5]
  ],40);
  lens(g,m.lens,'Eye lens',-300.5,14.48,45,-1,36,5);
  roll(g,m.gold,[[24,-280],[26.4,-280],[27.2,-279],[27.2,-276],[24,-275]],44);
  roll(g,m.metal,[[25,-276],[28.4,-276],[29.5,-274],[29.5,-252],[30,-251],[30,-249]],48);
  flutes(g,m.grip,31.2,-273.1,-252,55,1.7);
  band(g,m,'power',30,-243,12,48);
  roll(g,m.gold,[[30,-237],[30,-236.3],[28.8,-235.8],[26,-235.8]],48);
  roll(g,m.blue,[[26,-235.8],[29,-235.8],[29.6,-235.1],[29.6,-228],[28.4,-227],[26,-227]],48);
  block(g,m.point,[0,-232.6,29.619],[1.26,6,.27]);
  roll(g,m.gold,[[25,-228],[26.6,-228],[26.7,-199],[27.7,-198.5],[27.7,-191]],48);
  block(g,m.gold,[0,-210,-27.7],[9.5,36,4.7],.58);
  block(g,m.oil,[0,-211,-30],[6.5,27,1.5]);
  for(let j=0;j<13;j++)block(g,m.gold,[0,-223+j*2,-30.7],[6.4,.96,.88]);
}

function focus(t,m){
  const g=group(t,'Two-speed rack and pinion');
  roll(g,m.grip,[[26.5,-197.5],[29.5,-197.5],[30.2,-196],[30.2,-193]],44);
  roll(g,m.blue,[
    [27,-194.7],[32,-194.7],[33.5,-193.4],[33.5,-187],
    [34,-186],[39.7,-175],[40,-173],[40,-142],[40.6,-140],[47.6,-124],
    [49,-122],[49,-118],[48,-116.8],[46,-116.8]
  ],52);
  roll(g,m.gold,[[46,-117.1],[48.8,-117.1],[49.1,-116.6],[49.1,-113.5],[48.5,-113.1]],56);
  block(g,m.blue,[0,-160,-37.6],[78,31,20],4);
  rod(g,m.metal,[-54,-160,-37],[54,-160,-37],5.4,18);
  for(const side of [-1,1]){
    const hub=at(g,'Focusing wheel',[side*38,-160,-37],[side,0,0]);
    roll(hub,m.gold,[[5,0],[9,0],[9,3],[7.2,4],[7.2,10],[19,10],[20,11],[20,23],[19,24],[9,24]],32);
    flutes(hub,m.grip,21,11,23,41,1.05);
    if(side===-1){
      disc(hub,m.blue,[0,23.9,0],11,1.8,28);
      screw(hub,m,[0,24.8,0],[0,1,0],5.1,-.13);
    }else{
      roll(hub,m.blue,[[4,24],[9,24],[9,28],[13,28],[13,37],[12,38],[3,38]],26);
      flutes(hub,m.gold,13.8,28.1,37,34,.88);
      screw(hub,m,[0,38,0],[0,1,0],3.9,.53,m.metal);
    }
    screw(g,m,[side*29,-160,-47.6],[0,0,-1],3.2,side*.23,m.oil);
  }
  // A tension lock is reachable above the right-hand wheel.
  const lock=at(g,'Drag',[17,-181,29],[.54,0,.84]);
  disc(lock,m.metal,[0,3,0],3.8,11);
  flutes(lock,m.gold,7.2,5.8,12,19,.8);
  disc(lock,m.gold,[0,8.96,0],6.4,6.3,22);
}

function nameplate(g,m){
  const r=49.9,a=106/r,h=34,mid=95,phi=-.43;
  const plate=group(g,'Egret · 6287–511',metric([0,mid,0]),phi);
  // The backing reaches under the two cut edges. The brass itself, with
  // two rolled returns, is just under a millimetre and a half thick.
  const n=34;
  const points=[[48.24,-17.5],[49.48,-17.5],[49.9,-17],[49.9,17],[49.48,17.5],[48.24,17.5]];
  const geo=new T.LatheGeometry(points.map(p=>new T.Vector2(...metric(p))),n,0,a);
  // Remove the middle strip as the etched surface occupies it.
  const idx=[];const source=geo.index;
  for(let i=0;i<source.count;i++)if(Math.floor(i/6)%5!==2)idx.push(source.getX(i));

  geo.setIndex(idx);
  const uv=geo.attributes.uv;
  for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*.106,uv.getY(j)*.035);
  add(plate,geo,m.gold,[0,0,0],[0,-a*.5,0]);
  band(plate,m,'maker',r,0,h,n,0,a);
  for(const side of [-1,1]){
    // Each edge has a separate tangent frame. Sharing a vertex across a
    // right-angle cut would interpolate the vertical normal into the face.
    const radians=side*a*.5,s=Math.sin(radians),c=Math.cos(radians);
    const end=new T.BufferGeometry();
    end.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(([R,Y])=>metric([R*s,Y,R*c])),3));
    end.setAttribute('uv',new T.Float32BufferAttribute(points.flatMap(metric),2));
    end.setIndex(side<0?[0,1,2,0,2,3,0,3,4,0,4,5]:[0,2,1,0,3,2,0,4,3,0,5,4]);
    end.computeVertexNormals();add(plate,end,m.gold);
    const ang=side*a*(.5-97/1280),axis=[Math.sin(ang),0,Math.cos(ang)];
    screw(plate,m,axis.map(v=>v*r),axis,2.98,-.44+side*.21);
  }
}

function tube(t,m){
  const g=group(t,'84 mm body · enamel and clamshell');
  roll(g,m.ivory,[-114.7,-103,-69,-38,39,69,122,178,192].map(s=>[48.5,s]),60);
  nameplate(g,m);
  // Recessed packing is visible only at the two edges of the clamp.
  roll(g,m.grip,[[48.4,-34],[49.8,-34],[49.8,34],[48.4,34]],56);
  roll(g,m.blue,[
    [49.4,-32.7],[53,-32.7],[54.1,-31.4],[54.1,-28],[52.8,-26],
    [52.8,26],[54.1,28],[54.1,31.4],[53,32.7],[49.4,32.7]
  ],56);
  // Trunnions end outside the light path.
  for(const side of [-1,1]){
    rod(g,m.blue,[side*48,0,0],[side*57,0,0],26,36,24.8);
    rod(g,m.gold,[side*57,0,0],[side*63,0,0],19,32);
  }
  const grip=at(g,'Binding screw',[0,0,0],[0,0,1]);
  block(grip,m.blue,[0,53,0],[21,8,31],1.8);
  disc(grip,m.oil,[0,58.4,0],6,4.6);
  flutes(grip,m.gold,10.25,59.4,66.5,28,1.02);
  disc(grip,m.gold,[0,62.9,0],9.25,7.3);
  disc(grip,m.oil,[0,66.71,0],3.25,.42,6);
}
function objective(t,m){
  const g=group(t,'Dew shield · recessed objective');
  roll(g,m.gold,[[48,186],[50.5,186],[51.2,187],[51.2,191.5],[49,192]],56);
  roll(g,m.blue,[
    [48.3,190],[53.2,190],[54.5,191.4],[54.5,195],[58.4,198.7],[59,200],
    [59,205],[57.8,206.2],[56,206.2]
  ],60);
  roll(g,m.ivory,[[58.25,205.2],[58.25,224],[58.25,263],[58.25,286],[58.25,298]],60);
  roll(g,m.gold,[[56.4,292.5],[58.3,292.5],[59,293.2],[59,296.8],[58.3,297.5],[56,297.5]],60);
  roll(g,m.blue,[
    [57,297.5],[59.1,297.5],[60,298.4],[60,306.7],
    [58.8,308],[54.5,308],[53.75,307.2],[53.75,305]
  ],60,'Shield lip');
  roll(g,m.flock,[
    [54.1,305.3],[53.8,304],[54.2,303],[54.2,254],[53,252],
    [52.5,252],[52.5,249],[51,248],[51,239]
  ],56);
  roll(g,m.grip,[
    [51.5,248],[48,248],[46,246],[46,243],[43.25,243],[42.72,241.5],[42.32,235.1],[42.32,234]
  ],60,'Retaining ring');
  lens(g,m.lens,'Objective crown',235,42.5,191,1,60,7);
  // Ventilated retaining ring has two opposed spanner holes.
  for(const sign of [-1,1])disc(g,m.flock,[sign*49.35,248,0],1.04,.22,10);
}
function trap(t,m){
  // Flocking stays dark at oblique angles. Knife edges eliminate direct
  // views of the bright inner wall outside the 5° field.
  const g=group(t,'Stepped light trap');
  roll(g,m.flock,[
    [45,239],[45,184],[42,181],[42,97],[39,94],[39,14],
    [35,10],[35,-95],[29,-99],[29,-179],[24,-183],[24,-246],
    [22,-248],[17.4,-262],[3.5,-273],[3.5,-275],[14.4,-290],[14.4,-301]
  ],32);
  roll(g,m.flock,[[44.9,235],[42.2,235],[42.2,232]],56);
}
export function barrel(t,m){
  tube(t,m);objective(t,m);zoom(t,m);focus(t,m);trap(t,m);
}

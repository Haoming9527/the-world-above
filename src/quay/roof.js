import * as T from 'three';
import {HOME,R,Y} from '../base/space.js';
import {box,group,peg,cyl,axisLabel,ring,leaf,material,paper,wire} from '../base/form.js';
import {Frame,works} from './works.js';
import {join,sides} from './finish.js';
import {paint,disk,line,label,flower,plaque} from './wayfinding.js';

const H=HOME+3.36*3;
const half=Math.PI*.5;
function weatherStation(app,K,frame,m){
  const x=4.526,z=-3.407;
  const pole=frame.offset(x,0,z);
  K.set(pole);
  K.post(m.cinder,0,.091,0,.223,.237,{seg:24,level:1});
  K.post(m.rail,0,2.172,0,.048,4.34,{seg:18,level:1});
  for(const h of [.227,.769,1.153,2.928,4.268]){
    K.post(m.champagne,0,h,0,.068,.054,{seg:16,level:2});
  }
  for(const d of [-1,1]){
    K.peg(m.satin,[d*.68,.027,0],[0,.926,0],.0184,{level:2});
    K.box(m.guard,d*.676,.028,0,.136,.06,.131,{level:2});
  }
  K.block(0,.75,0,1.421,1.51,.206);
  const meter=group(app.scene,'Rooftop weather post');
  pole.align(meter);
  // A side-mounted graduated jar keeps the rain gauge opening clear
  // of the mast. The ring above it is the actual collection rim.
  box(meter,m.powder,[-.267,1.939,0],[.536,.047,.049],.004);
  cyl(meter,m.guard,[-.461,1.921,0],.104,.166,32);
  cyl(meter,m.glass,[-.461,2.214,0],.085,.493,32);
  cyl(meter,m.rail,[-.461,2.486,0],.121,.111,32,.077);
  cyl(meter,m.sable,[-.461,2.543,0],.113,.004,32);
  for(let j=0;j<15;j++){
    box(meter,m.cinder,[-.461,2.02+j*.026,.086],[j%5===0?.047:.019,.0021,.002]);
  }
  cyl(meter,m.powder,[0,4.328,0],.058,.258,24);
  for(let k=0;k<8;k++)cyl(meter,m.white,[.189,2.693+.025*k,0],.109,.022,32,.093);
  box(meter,m.satin,[.091,2.694,0],[.229,.016,.085]);
  const id=group(meter,'Figures',[0,1.391,.217]);
  id.rotation.x=-.279;
  box(id,m.powder,[0,0,-.055],[.601,.43,.118],.017);
  peg(meter,m.oil,[0,1.413,0],[0,1.437,.211],.041,18);
  const g=9.80665*(1-H/R);
  plaque(id,m,[0,0,.008],[.553,.387],(c,w,h)=>{
    c.fillStyle='#e1ddc0';c.fillRect(0,0,w,h);
    c.fillStyle=paint.enamel;c.fillRect(0,0,w,117);
    label(c,'Q6    /    WEATHER LOG',42,78,46,paint.chalk,'left',630);
    label(c,'22 APR 6341',w-43,78,42,paint.ivory,'right',490);
    label(c,'Tamarind Court',42,239,104,paint.enamel,'left',470,'Newsreader',w-80);
    line(c,paint.enamel,3,45,287,w-45,287);
    const rows=[['Deck elevation',H.toFixed(2)+' m'],['Apparent gravity',g.toFixed(3)+' m/s²'],['Last irrigation','20 April    •    7.2 mm'],['Community record','Quay Archive    ↗']];
    rows.forEach(([a,b],i)=>{
      label(c,a,44,368+92*i,46,paint.ink);
      label(c,b,w-44,368+92*i,46,paint.enamel,'right',550);
    });
  },0,{plate:m.champagne,resolution:1024,radius:.006});
  join(meter);app.quay.light.decorate(meter);
  const rotor=group(meter,'Wind cups',[0,4.442,0]);
  cyl(rotor,m.brass,[0,0,0],.036,.054,18);
  for(let i=0;i<3;i++){
    const arm=group(rotor,'Rotor arm',[0,0,0],i*2*Math.PI/3);
    peg(arm,m.rail,[0,0,0],[.216,0,0],.005,12);
    const cup=new T.Mesh(new T.SphereGeometry(.061,24,16,0,Math.PI),m.oil.clone());
    cup.material.side=T.DoubleSide;cup.position.x=.216;
    cup.castShadow=cup.receiveShadow=true;arm.add(cup);
    ring(arm,m.rail,[.216,0,0],.061,.002,[0,0,0]);
  }
  app.quay.light.decorate(rotor);
  const t=pole.point(.0,1.391,.227);
  app.actions.add({id:'weather',point:t,label:'Check the weather log',radius:.38,reach:2.123,sound:'glass',volume:.35,
    inspect:{eye:pole.point(0,1.621,1.073),target:t,vertical:31,horizontal:39,back:'Step away'}});
  return camera=>{
    meter.visible=camera.position.distanceToSquared(pole.p)<165**2;
    const t=app.time.elapsed;
    rotor.rotation.y=t*4.67+Math.sin(t*1.089+.71)*.904+.26*Math.sin(t*2.241);
  };
}

export function rainRoof(kit,m,app,access){
  const frame=new Frame(0,H,0);
  kit.set(frame);
  access.slab(frame,0,0,1.012,61.892,14.57,'The rain garden','tile',3);
  const deck=app.depot.field('limestone',{color:0xb1aa9b});
  // A slight ledge and coping cover the top joints on the solid parapet.
  kit.box(deck,0,-.012,1.014,61.891,.024,14.45,{level:1});
  for(const s of sides){
    const z=1.012+s*7.268;
    kit.box(m.ribbed,0,.747,z,62.061,.053,.215,{tone:.639});
    for(let dx=-15;dx<=15;dx++)kit.post(m.guard,dx*2,.912,z,.024,.35,{level:1});
    kit.peg(m.powder,[-30.947,1.088,z],[30.947,1.088,z],.04,{level:1});
    kit.block(0,.55,z,64.18,1.18,.226);
    kit.block(s*30.935,.55,1.01,.206,1.18,14.66);
    kit.box(m.ribbed,s*30.941,.745,1.01,.211,.056,14.476,{tone:.652});
    for(let j=-3;j<=3;j++)kit.post(m.guard,s*30.941,.912,1.01+j*2.27,.024,.35,{level:1});
    kit.peg(m.powder,[s*30.941,1.088,-6.278],[s*30.941,1.088,8.326],.04,{level:1});
    // Chute and sediment separator backed against each service shed.
    const x=s<0?-15.762:20.161;
    kit.block(x,1.718,2.137,9.379,3.562,8.731);
    for(const q of sides){
      kit.post(m.copper,x+4.012*q,1.548,-2.036,.085,3.085,{level:2});
      kit.post(m.guard,x+4.012*q,.478,-2.036,.104,.927,{level:2});
    }
    const face=x-s*4.612;
    kit.box(m.steelBlue,face,1.229,.571,.17,2.39,1.423,{level:1});
    kit.box(m.ribbed,face-s*.111,1.153,.572,.121,2.232,1.241,{level:1});
    kit.box(m.rail,face-s*.211,1.113,.898,.077,.411,.052,{level:2});
  }
  kit.block(-.024,.369,-4.776,64.02,.793,1.546);
  for(const z of [.06,4.51])kit.solidPost(-24.42,1.93,z,2.164,4.127);
  const weather=weatherStation(app,kit,frame,m);
  kit.set(new Frame());
  return weather;
}

// The apartment and the enclosed gallery are removed separately. Fill
// their openings beyond the close working distance. No duplicate surface
// is drawn over the actual unit in a direct or reflected view.
export function shellAtDistance(app,m){
  const small=works(app,{name:'17D • across the valley',depth:false});
  const stair=works(app,{name:'Public lift • across the valley',depth:false});
  const y=HOME;
  small.box(m.plaster,0,y+1.436,.225,8.81,3.061,7.893);
  small.box(m.concrete,0,y-.141,-1.146,8.809,.316,10.91);
  small.pane(m.window,0,y+1.444,-3.765,8.354,2.901,Math.PI);
  small.box(m.powder,0,y+1.019,-6.477,8.62,.071,.08);
  small.box(m.guard,0,y-.207,-6.577,8.62,.081,.08);
  for(const sign of sides)small.box(m.ash,sign*2.906,y+1.44,-3.922,2.271,2.846,.085);
  stair.box(m.concrete,0,y-.135,6.34,11.26,.341,4.083);
  stair.box(m.limestone,0,y+.234,8.12,11.26,.531,.334);
  stair.box(m.powder,0,y+1.038,8.154,11.26,.072,.078);
  stair.box(m.ribbed,.23,30.63,9.634,2.741,61.58,2.486);
  for(const side of sides)stair.box(m.guard,.23+side*1.414,30.63,9.634,.122,61.58,2.597);
  small.commit();stair.commit();
  return ()=>{
    small.group.visible=!app.home.room.visible;
    stair.group.visible=!app.quay.shaft.group.visible&&app.camera.position.distanceToSquared(app.home.room.position)>165**2;
  };
}


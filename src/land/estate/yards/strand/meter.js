import {Group,Vector3} from 'three';
import {upAt} from '../../../../base/space.js';
import {cyl,material,ring} from '../../../../base/form.js';
import {disk,flower,label,line,plaque} from '../../../../quay/wayfinding.js';
import {sight} from './pool.js';

const middle=1.59;
const ox=-.096,reach=.351;
const signs=[-1,1],turn=Math.PI*.5;
function graduation(g,w,h){
  g.save();
  // One design unit per millimetre. Tube centre at x=156.
  g.scale(w/504,h/927);
  const ivory='#e4d9bc',green='#1e403a',red='#a2391e',brass='#cba561';
  g.fillStyle=green;g.fillRect(0,0,504,927);
  g.lineWidth=2.4;g.strokeStyle=brass;g.strokeRect(8,8,488,911);
  g.fillStyle=ivory;g.fillRect(43,33,222,861);
  g.fillStyle='#faf2df';g.fillRect(134,33,44,861);
  for(let i=0;i<=80;i++){
    const y=463.5+middle*1000-(1190+i*10);
    const d=i%10,major=d===1,special=d===6,L=major?32:special?20:12;
    const pigment=major?red:green;
    line(g,pigment,major?2.7:1.45,107-L,y,107,y);
    line(g,pigment,major?2.7:1.45,205,y,205+L,y);
    if(major){
      label(g,((119+i)/100).toFixed(1),99,y-6,19,pigment,'right',761,'Manrope');
    }
  }
  label(g,'m',71,882,18,red,'center',678);
  for(const [v,ink] of [[1.892,green],[1.253,red]]){
    const y=(middle-v)*1000+463.5;
    g.fillStyle=ink;g.beginPath();g.moveTo(204,y);g.lineTo(249,y-7);g.lineTo(249,y+7);g.fill();
  }
  flower(g,379,91,71);
  const entry=(text,y,size,color=ivory,font='Manrope',weight=594)=>
    label(g,text,379,y,size,color,'center',weight,font,182);
  entry('NORTH STRAND',171,17,brass);
  entry('Night store',222,36,ivory,'Newsreader',513);
  line(g,brass,1.6,309,247,450,247);
  entry('Nº  4',318,51,ivory,'Newsreader',512);
  entry('PEAR  TERRACES',358,16);
  line(g,brass,1.6,309,389,450,389);
  entry('DELIVERY',452,15,brass);
  entry('05:30 – 10:15',491,23);
  entry('REFILL',547,15,brass);
  entry('19:00 – 05:30',586,23);
  line(g,brass,1.6,309,631,450,631);
  entry('Keep the red',698,24,ivory,'Newsreader',461);
  entry('mark covered',731,24,ivory,'Newsreader',461);
  entry('FIRST LIFT',824,14,brass);
  entry('6088',864,28);
  for(const x of [24,480])for(const y of [25,902]){
    disk(g,x,y,7,'#382d26');disk(g,x-.65,y-1.14,5.99,'#9e8355');
    line(g,green,1.6,x-4,y+2,x+4,y-3);
  }
  g.restore();
}

// The enamel scale, housing and both isolation valves stay attached to
// the middle brick pier. A horizontal tangent
// at this pier defines the marked datum. Across the plate, the
// radial level correction stays below the width of an engraved line.
export function meter(app,b,p){
  const m=app.quay.m,datum=p.frame.offset(-.5*p.bay,middle,0);
  b.set(datum);
  const z=reach;
  b.box(m.powder,0,0,.212,.578,.997,.084);
  b.box(m.rail,0,0,.264,.539,.948,.058,{tone:.73,level:2});
  b.block(0,0,.23,.584,1.187,.559);
  b.box(m.steelBlue,0,.694,.325,.671,.091,.38,{rot:[.097,0,0]});
  b.box(m.champagne,0,.685,.516,.697,.057,.029,{level:2});
  b.box(m.lamp,0,.638,.4,.32,.023,.116);
  const face=datum.align(new Group());
  face.name='North Strand · bed 4';
  face.userData.peninsulaIgnore=true;
  b.group.add(face);
  plaque(face,m,[0,0,.296],[.504,.927],graduation,0,
    {plate:null,radius:0,resolution:768,thick:.007,emissive:.202});
  for(const sign of signs){
    const y=sign*.505;
    b.post(m.powder,ox,y,.225,.062,.119,{rot:[turn,0,0],level:2});
    b.post(m.rail,ox,y,.278,.076,.026,{rot:[turn,0,0],level:2});
    b.post(m.brass,ox,y,z,.043,.178,{rot:[turn,0,0],level:2});
    b.post(m.guard,ox,y,.436,.019,.077,{rot:[turn,0,0],level:3});
    b.post(m.bloodstone,ox,y,.477,.051,.023,{rot:[turn,0,0],level:2});
    b.post(m.brass,ox,y,.49,.012,.011,{seg:6,rot:[turn,0,0],level:3});
    b.post(m.guard,ox,sign*.457,z,.037,.068,{level:2});
    b.post(m.champagne,ox,sign*.432,z,.041,.038,{level:2,seg:8});
    b.post(m.satin,ox,sign*.411,z,.037,.013,{level:3});
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8;
      b.post(m.bloodstone,ox+.051*Math.sin(a),y+.051*Math.cos(a),.477,
        .0046,.021,{seg:6,rot:[turn,0,0],level:3,tone:.792});
    }
    b.post(m.oil,ox+sign*.032,0,z+.011,.0047,.861,{seg:12,level:2});
    b.post(m.satin,ox+sign*.032,0,z-.011,.0042,.861,{seg:12,level:2});
    for(const s of signs){
      b.post(m.guard,sign*.267,s*.453,.271,.013,.039,{rot:[turn,0,0],seg:6,level:3});
    }
    b.box(m.brass,ox,sign*.43,z,.082,.015,.059,{level:3,tone:.728});
    b.box(m.oil,sign*.209,.611,.223,.048,.166,.146,{level:2});
  }
  // Clear tube in front of the protected enamel strip. A hollow
  // red float carries a fine brass rim at its immersion line.
  const glass=m.glass.clone();glass.opacity=.197;glass.roughness=.097;
  const tube=cyl(face,glass,[ox,0,z],.026,.833,40);
  tube.renderOrder=4;
  const water=material(0x79a9a0,.141,.068,{transparent:true,opacity:.471,depthWrite:false});
  const liquid=cyl(face,water,[ox,0,z],.0228,1,36);
  liquid.renderOrder=3;
  liquid.castShadow=false;
  const bob=cyl(face,material(0xca4520,.301,.101),[ox,0,z],.0198,.041,32,.0186);
  const line=ring(face,m.brass,[ox,0,z],.0197,.0022);
  const point=datum.point(0,0,z+.016);
  const eye=datum.point(-.024,.008,1.594);
  const up=upAt(p.s);
  const local=new Vector3(),inverse=datum.mat.clone().invert();
  const control={id:'night-store',fixed:true,label:'Read the water level',point,
    radius:.347,reach:2.173,
    enabled:()=>local.copy(app.camera.position).applyMatrix4(inverse).z>.489,
    inspect:{eye,target:datum.point(0,0,z),vertical:51,horizontal:31,up,back:'Step back'}};
  app.actions.add(control);
  b.set(p.frame);
  function update(camera){
    face.visible=point.distanceToSquared(camera.position)<45**2;
    if(!face.visible)return;
    const h=sight(app.time.hour).level-middle;
    liquid.position.y=.5*(h-.416);
    liquid.scale.y=h+.416;
    line.position.y=bob.position.y=h;
  }
  return {control,datum,line,bob,liquid,update};
}

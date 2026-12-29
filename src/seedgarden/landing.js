import * as T from 'three';
import {Y,rng,TAU,smooth} from '../base/space.js';
import {add,group,box,material,ring,peg,paper,leaf,cyl,ball,wire,panel,turn as spin} from '../base/form.js';
import {join} from '../quay/finish.js';
import {line,disk,label,flower,plaque} from '../quay/wayfinding.js';
import {pencil} from '../atelier/hand.js';
import {both,half} from './site.js';
import {chime,shell,pivot,shaft,hammer} from './hammer.js';

const brass='#cdae74',ink='#33443b',pulp='#e7dbb9';

export function landingBell(ctx,f,details){
  const {app,m,K}=ctx;
  const x=.739,z=-2.612,y=1.736;
  const body=group(details,'Landing Nº 7 · 6116',[x,y,z]);
  const face=f.offset(x,y,z);
  // The old bell is through-bolted to an iron bracket on the new oak rack.
  K.set(face);
  K.box(m.fumed,0,-.012,-.559,.148,.671,.088,{level:2});
  K.box(m.guard,0,.255,-.278,.078,.066,.728,{level:2});
  K.box(m.champagne,0,.262,-.247,.085,.009,.661,{level:3});
  K.peg(m.powder,[0,-.262,-.507],[0,.221,-.106],.018,{level:2});
  K.post(m.powder,0,.225,0,.022,.13,{level:3});
  K.post(m.guard,0,.296,0,.037,.014,{level:3,seg:6});
  K.post(m.brass,0,.315,0,.022,.029,{level:3,seg:6});
  K.post(m.satin,0,.329,0,.009,.009,{level:4});
  for(const y of [-.272,-.17,.208,.27])K.peg(m.champagne,[0,y,-.517],[0,y,-.499],.016,{level:3,seg:6});
  const metal=app.depot.surface('steel',{color:0xc39761,roughness:.408,normalScale:.47,metalness:.705});
  const casing=spin(body,metal,[0,0,0],shell,108);
  casing.name='Cast brass · ferry bell';
  for(const [r,h] of [[.092,.009],[.08,.025],[.069,.044],[.059,.075],[.054,.112],[.052,.131],[.05,.141],[.043,.16]]){
    ring(body,h>.115?m.brass:m.guard,[0,h,0],r,.001618,[half,0,0],96);
  }
  const marks=paper(768,144,(g,w,h)=>{
    g.clearRect(0,0,w,h);
    label(g,'G A N N E T',w*.5,108,101,'#58452f','center',630,'Newsreader');
  },{alphaTest:.428,roughness:.476,metalness:.489});
  const stamp=add(body,new T.CylinderGeometry(.05281,.05617,.0198,36,1,true,-1.046,2.092),marks,[0,.104,0]);
  stamp.geometry.clearGroups();
  const labelPlate=group(body,'The original landing',[-.377,-.072,-.454]);
  K.box(m.dark,-.377,-.071,-.501,.479,.159,.085,{level:2,swap:true});
  K.box(m.fumed,-.377,-.074,-.595,.061,.576,.087,{level:2});
  plaque(labelPlate,m,[0,0,.018],[.433,.119],(g,w,h)=>{
    g.fillStyle=ink;g.fillRect(0,0,w,h);
    label(g,'Gannet',w*.5,h*.543,h*.44,pulp,'center',491,'Newsreader');
    label(g,'Nº 7     ·     E A S T   B A N K     ·     6 1 1 6',w*.5,h*.839,h*.142,brass,'center',606);
  },0,{plate:m.oil,resolution:609});
  const pendulum=face.align(group(app.scene,'School bell · pull'));
  const arm=group(pendulum,'Iron and flax',[0,pivot,0]);
  peg(arm,m.oil,[0,.003,0],[0,-shaft-.026,0],.0057,14);
  ball(arm,m.guard,[0,-shaft,0],hammer,24);
  ring(arm,m.champagne,[0,-shaft-.029,0],.009,.0027,[0,0,0],16);
  const lanyard=group(arm,'Eye splice',[0,-shaft-.031,0]);
  const fibres=app.depot.surface('clay',{color:0x967654,normalScale:.59});
  wire(lanyard,fibres,[[0,-.016,.004],[0,0,.008],[0,.002,0],[0,0,-.009],[0,-.021,-.003]],.0032,7,19);
  const l=.337;
  for(let i=0;i<3;i++){
    const points=[];
    for(let j=0;j<=87;j++){
      const a=TAU*(i/3+j/6.31);
      points.push([.00261*Math.cos(a),-.018-l*j/87,.00261*Math.sin(a)]);
    }
    wire(lanyard,i?fibres:m.hessian,points,.00286,6,143);
  }
  for(const [y,len] of [[-.028,.029],[-.351,.044]]){
    cyl(lanyard,m.velvet,[0,y,0],.00786,len,18);
    for(const side of both)ring(lanyard,m.hessian,[0,y+.422*len*side,0],.0077,.00069,[half,0,0],17);
  }
  for(let i=0;i<3;i++){
    ring(lanyard,i===1?m.hessian:fibres,[0,-.417+i*.005,0],.049,.0047,[.037,.058,i*.024],44);
  }
  join(lanyard);
  app.quay.light.decorate(pendulum);
  const at=face.point(0,.026,0),point=face.point(0,-.266,0);
  let count=0,stroke=0;
  const sim=chime(f.intrinsic(x,y,z).y,v=>{
    count++;stroke=v;
    app.sound.play('brass-bell',at,Math.min(1.19,v/.519));
  });
  app.actions.add({id:'landing-bell',label:'Ring the old ferry bell',point,radius:.282,reach:2.002,
    enabled:user=>user.p.z> -110.231&&sim.ready,use:()=>sim.tug()});
  app.world.mechanisms.push(dt=>{
    sim.advance(dt);
    arm.rotation.x=-sim.theta;
    // The free end trails the swinging bronze eye.
    lanyard.rotation.x=sim.theta*.49+sim.rate*.0161;
  });
  return {arm,at,sim,get count(){return count},get stroke(){return stroke},
    update(camera){pendulum.visible=at.distanceToSquared(camera.position)<30**2}};
}

function memo(g,w,h){
  const rand=rng(513977);
  g.save();g.scale(w/1100,h/792);g.fillStyle='#e7d9b9';g.fillRect(0,0,1100,792);
  for(let j=0;j<7700;j++){
    const x=rand(0,1100),y=rand(0,790);
    g.fillStyle=rand()>.37?'#8b694532':'#faedd842';
    g.fillRect(x,y,rand(.56,4.39),rand(.57,2.4));
  }
  line(g,'#8c7152',1.6,60,127,1032,127);
  for(let i=0;i<3;i++){
    g.beginPath();g.arc(1011,122,98+i*1.434,0,TAU);
    g.strokeStyle='#a16a4211';g.lineWidth=rand(1.32,4.08);g.stroke();
  }
  label(g,'H A R B O U R    S C H O O L',64,91,32,'#5c604f','left',590);
  label(g,'22   /   04   /   6341',984,91,27,'#744a3a','right',593);
  for(let i=0;i<7;i++)line(g,'#b3aa92',1,64,231+82*i,1028,231+82*i);
  const note=(s,x,y,a=4.208,tilt=0)=>pencil(g,rand,s,x,y,a,tilt,'#43352c');
  note('lian,',77,158,4.24,-.044);
  note('i found the old bell.',122,256,4.26,-.009);
  note('if it opens before i get',88,338,4.07,-.007);
  note('there, ring twice for dad.',87,423,4.12,-.019);
  note('i can hear it from the gate.',86,504,4.008,-.01);
  note('mei',802,599,5.07,-.07);
  line(g,'#533d30',3.068,801,677,983,667);
  flower(g,97,678,54,'#8b4a34');
  g.restore();
}

export function note(ctx,f,details,x,y,z){
  const {m,app}=ctx;
  const text=group(details,'A note left for Lian',[x,y,z],.183);
  box(text,m.bloodstone,[0,.008,0],[.249,.016,.211],.0058);
  box(text,m.cream,[0,.017,0],[.236,.0062,.197],.0012);
  box(text,m.bloodstone,[0,.0215,0],[.249,.0036,.211],.00095);
  // The page lies across a clothbound notebook. Its far edge rolls up
  // at the old fold. Change its shape in millimetres, not texture space.
  const g=new T.PlaneGeometry(.232,.167,64,31);
  const uv=g.attributes.uv,v=g.attributes.position;
  for(let i=0;i<v.count;i++){
    const u=uv.getX(i),w=uv.getY(i);
    const crease=.00175*Math.exp(-Math.abs(u-.554)*27.33);
    const curl=.0054*Math.pow(1-u,5)*Math.pow(w,4.16)+.0026*Math.pow(u,5.5);
    v.setZ(i,crease+curl+.00035*Math.sin(16*u+6*w));
  }
  g.computeVertexNormals();
  add(text,g,paper(1100,792,memo,{side:T.DoubleSide,roughness:.893}),[0,.02398,0],[-half,0,0]);
  const pencil=group(text,'Chinagraph',[.144,.00448,.024],-.019);
  cyl(pencil,m.ochre,[0,0,0],.0045,.157,6,.0045,[half,0,0]);
  cyl(pencil,m.oak,[0,0,-.084],.0045,.012,9,.00085,[-half,0,0]);
  cyl(pencil,m.oil,[0,0,-.091],.0011,.0037,11,.0002,[-half,0,0]);
  cyl(pencil,m.guard,[0,0,.079],.0047,.005,12,.0047,[half,0,0]);
  const point=f.point(x,y+.02396,z);
  const eye=f.point(x+.021,y+.343,z+.203);
  app.actions.add({id:'from-mei',point,label:'Read the note from Mei',radius:.236,reach:1.862,
    enabled:user=>user.p.z>-110.2,
    inspect:{eye,target:point,up:Y.clone().applyQuaternion(f.q),vertical:30,horizontal:44,
      back:'Look up',optics:{fStop:11,distance:point.distanceTo(eye)}}});
}

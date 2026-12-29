// The Moon Room. Open on its south side. Roof and paving rest on a short
// tangent at the centre of the pad. Angles and heights below are local.
import * as T from 'three';
import {TAU,Y,rng} from '../base/space.js';
import {add,box,group,peg,ring,roundShape,turn as spin,wire,material} from '../base/form.js';
import {join} from '../quay/finish.js';
import {arrow,disk,flower,line,label,plaque} from '../quay/wayfinding.js';
import {frame,half,turn,both} from './site.js';
import {potting} from './potting.js';
import {repose,glow} from './recline.js';
import {plantAt} from '../quay/street.js';

const drift=52.64,windward=-107.8,datum=.114;
export const moonHouse=frame(drift,windward,0,datum);
const W=10.404,D=7.91,L=-4.629,G=-.85,R=4.629,B=3.336;
const S=(L+G)/2,roof=3.341,tilt=.041;
const poles=[L,G,2.276,R];
const tone='#253e35',leaf='#96a474',paper='#ece1bd',ink='#803c28';
function diskCut(g,mat,width,height,deep,radius,cx,cy){
  const shape=roundShape(width,height,.003);
  const hole=new T.Path();
  hole.absarc(cx,cy,radius,0,TAU,true);shape.holes.push(hole);
  const geom=new T.ExtrudeGeometry(shape,{
    depth:deep-.004,bevelThickness:.002,bevelSize:.002,bevelSegments:2,curveSegments:52
  });
  geom.translate(0,0,.002-deep/2);geom.clearGroups();
  const {position,uv}=geom.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)+.33,position.getY(i)+.137);
  return add(g,geom,mat);
}

function timbers(ctx,details){
  const {K,m,app}=ctx,rand=rng(632194);
  const f=moonHouse;
  K.set(f);
  // The central clerestory is cut out of a thick, self-supporting panel.
  // Flat-rolled copper lining covers the exposed end grain under the cap.
  K.box(m.cinder,0,-.129,0,W-.11,.239,D-.11,{tone:.772});
  K.box(m.oil,0,-.038,0,W-.019,.017,D-.019,{level:2});
  K.box(m.paving,0,-.026,0,W,.032,D,{tone:.93});
  for(let x=0;x<15;x++)for(let z=0;z<12;z++){
    const a=W/15,b=D/12;
    const rim=!x||!z||x===14||z===11;
    K.box(rim?m.concrete:m.tread,(x-7)*a,-.012,(z-5.5)*b,a-.0039,.024,b-.0039,
      {level:2,tone:rand(.695,1.051)*(rim?.74:.78)});
  }
  app.ward.access.slab(f,0,0,0,W,D,'Moon Room','tile',4);
  for(const x of poles)for(const s of both){
    const z=s*B;
    const h=roof-.372-z*Math.tan(tilt);
    const tint=rand(.657,1.023);
    K.post(m.concrete,x,.098,z,.196,.356,{seg:20,tone:.77});
    K.post(m.cinder,x,.282,z,.184,.024,{seg:20,level:2});
    K.post(m.steelBlue,x,.329,z,.145,.119,{seg:20,level:1});
    K.post(m.fumed,x,(h+.36)*.5,z,.127,h-.332,{seg:20,tone:tint});
    K.post(m.guard,x,h-.022,z,.133,.135,{seg:20,level:1});
    K.box(m.powder,x,h+.043,z,.302,.023,.289,{level:1});
    for(const y of [.331,h-.055]){
      K.post(m.champagne,x,y,z,.149,.023,{seg:20,level:2});
      K.peg(m.satin,[x,y,z-.156],[x,y,z+.156],.018,{level:3,seg:8});
    }
    K.solidPost(x,1.296,z,.166,2.604);
  }
  // Front and back primary beams run over each post.
  for(const s of both){
    const z=s*B,y=roof-z*Math.tan(tilt);
    K.box(m.walnut,0,y-.219,z,W+.074,.208,.214,{swap:true,tone:.853});
    K.box(m.oil,0,y-.099,z,W+.12,.056,.221,{level:1});
    K.box(m.fumed,0,y-.333,z-.123*s,W+.05,.071,.036,{level:2,swap:true});
    for(const x of poles)for(const side of both){
      if(x<-4&&side<0||x>4&&side>0)continue;
      const span=x===G||x===L?.853:.674;
      K.peg(m.dark,[x,y-.88,z],[x+side*span,y-.273,z],.058,{level:1,seg:8});
      K.peg(m.champagne,[x+side*.094,y-.8,z-.069],[x+side*.094,y-.8,z+.069],.011,{level:3});
    }
  }
  const ridge=group(details,'Copper-lined oculus',[0,roof,0]);
  ridge.rotation.x=tilt;
  const sheet=group(ridge,'Roof light',[S,0,0]);
  sheet.rotation.x=-half;
  const radius=1.316;
  diskCut(sheet,m.walnut,G-L,D+.9,.158,radius,0,-.244);
  diskCut(sheet,m.copper,G-L,D+.9,.024,radius-.004,0,-.244).position.z=.092;
  const theCap=spin(sheet,m.guard,[0,-.244,0],[
    [radius-.027,-.098],[radius+.027,-.098],[radius+.027,-.078],[radius+.003,-.077],[radius+.006,.102],
    [radius+.057,.102],[radius+.057,.11],[radius+.009,.121],[radius+.009,.202],[radius+.019,.209],
    [radius+.019,.225],[radius-.026,.225],[radius-.026,-.098]],164);
  theCap.rotation.x=half;
  for(const z of [-.084,.214])ring(sheet,m.champagne,[0,-.244,z],radius-.029,.009,[0,0,0],160);
  const cf=f.p.clone().add(new T.Vector3(0,roof,0).applyQuaternion(f.q));
  const capMat=f.mat.clone().multiply(new T.Matrix4().makeRotationX(tilt));
  capMat.setPosition(cf);
  K.set(f.constructor.matrix(capMat,f.a));
  for(const [a,b] of [[-W/2-.298,L],[G,W/2+.298]]){
    const x=(a+b)/2;
    K.box(m.fumed,x,0,0,b-a,.159,D+.895,{tone:.697});
    K.box(m.copper,x,.092,0,b-a,.024,D+.895,{tone:.888});
    const n=Math.max(1,Math.ceil((b-a)/.519));
    for(let j=0;j<=n;j++){
      const x=a+(b-a)*j/n;
      K.box(m.guard,x,.118,0,.022,.031,D+.896,{level:1,tone:1.117});
      if(j&&j<n)K.box(m.fumed,x,-.088,0,.029,.025,D+.83,{level:2,tone:.94});
    }
  }
  for(const s of both){
    K.box(m.guard,0,.009,s*(D*.5+.454),W+.622,.216,.035,{level:1});
    K.box(m.rail,0,.043,s*(D*.5+.472),W+.61,.024,.006,{level:2,tone:.693});
    K.box(m.guard,s*(W*.5+.302),.017,0,.029,.206,D+.89,{level:1});
    K.box(m.steelBlue,s*(W*.5+.299),-.079,0,.049,.035,D+.91,{level:2});
    K.box(m.fumed,S+s*1.524,-.129,0,.105,.106,D+.896,{level:1,tone:.65});
    K.box(m.copper,S+s*1.546,.119,0,.024,.044,D+.896,{level:2});
  }
  K.set(f);
  // Soldered fall to the eastern scupper. The tank is outside the path.
  const y=roof-.126-(D/2+.44)*tilt,z=D/2+.514,len=W+.504;
  K.box(m.guard,0,y,z,len,.018,.192,{level:1,rot:[.0,.0,-.0062]});
  for(const side of both){
    K.box(m.copper,0,y+.065,z+side*.087,len,.143,.017,{level:1,rot:[.0,.0,-.0062]});
    K.box(m.copper,side*len*.5,y+.064-.034*side,z,.03,.154,.182,{level:2});
  }
  for(let i=-6;i<=6;i++){
    K.box(m.powder,i*.874,y-.031-.0054*i,z-.166,.041,.054,.546,{level:2});
    K.box(m.steelBlue,i*.874,y+.058-.0054*i,z+.095,.041,.156,.025,{level:2});
  }
  // Ratchet straps and a pressure feed from the roof to the header drum.
  const cx=4.892,cz=4.981;
  K.post(m.cinder,cx,.018-datum,cz,.581,.186,{seg:32});
  K.post(m.steelBlue,cx,.74,cz,.509,1.512,{seg:40,tone:1.142});
  K.post(m.copper,cx,1.563,cz,.548,.143,{seg:36,taper:.418});
  K.post(m.powder,cx,1.651,cz,.252,.056,{seg:26,level:2});
  for(const yy of [.067,.487,1.341,1.502]){
    K.post(m.rail,cx,yy,cz,.517,.047,{seg:36,level:2,tone:.713});
    K.box(m.powder,cx,yy,cz+.519,.088,.062,.073,{level:3});
  }
  K.solidPost(cx,.714,cz,.554,1.832);
  wire(details,m.copper,[[cx,1.648,cz],[cx,2.337,cz],[cx,2.479,cz-.05],[cx,2.694,z+.064],
    [cx,2.829,z],[cx,y-.035,z]],.051,18,28);
  K.post(m.guard,cx,y-.094,z,.092,.128,{level:2});
  wire(details,m.oil,[[cx+.289,.259,cz+.384],[cx+.397,.26,cz+.554],
    [cx+.409,.233,cz+.596],[cx+.426,.11,cz+.614],[cx+.429,-.141,cz+.615]],.026,14,19);
  K.post(m.brass,cx+.386,.314,cz+.537,.027,.152,{level:3});
  ring(details,m.ochre,[cx+.386,.391,cz+.537],.069,.008);
  for(const x of [-.054,.054])K.box(m.ochre,cx+.386+x*.5,.391,cz+.537,.079,.011,.014,{level:3});
  return {cx,cz};
}

function opening(ctx,details,offset,yaw,len,height,radius,lift,finish){
  const {K,m}=ctx;
  const f=moonHouse.offset(...offset,yaw);
  K.set(f);
  const carrier=group(details,'Moon opening',offset,yaw);
  const deep=.129;
  diskCut(carrier,finish,len,height,deep,radius,0,lift);
  const rebate=spin(carrier,m.powder,[0,lift,0],[
    [radius-.04,-.123],[radius+.036,-.123],[radius+.036,-.109],[radius+.008,-.109],
    [radius+.008,.108],[radius+.044,.109],[radius+.044,.126],[radius-.049,.126],
    [radius-.049,-.123],[radius-.04,-.123]],125);
  rebate.rotation.x=half;
  for(const side of both){
    ring(carrier,m.champagne,[0,lift,side*.113],radius-.038,.012,[0,0,0],120);
    K.box(m.oil,side*(len*.5-.024),0,0,.053,height+.004,.183,{level:1});
    K.box(m.steelBlue,0,side*height*.5,0,len+.033,.041,.156,{level:1});
    for(let j=0;j<6;j++)K.peg(m.champagne,
      [side*(len*.5-.023),(j/5-.5)*height*.929,-.097],[side*(len*.5-.023),(j/5-.5)*height*.929,.097],
      .012,{level:3,seg:8});
  }
  K.block(0,0,0,len,height,.141);
}

function sides(ctx,details){
  const {app,K,m}=ctx;
  opening(ctx,details,[L,1.315,0],half,6.481,2.54,1.124,-.039,m.copper);
  opening(ctx,details,[S,1.383,-B],0,G-L-.216,2.652,1.112,.066,m.dark);
  const f=moonHouse;
  K.set(f);
  // Wet work gets a brick dado and high, continuously vented rain screen.
  K.box(m.brick,(G+R)*.5,.519,-B,R-G,.974,.194,{tone:.812});
  K.box(m.cinder,(G+R)*.5,.089,-B,R-G,.166,.249,{level:2,tone:.76});
  K.box(m.limestone,(G+R)*.5,1.018,-B,R-G,.056,.24,{level:2});
  K.block((G+R)*.5,.522,-B,R-G,1.042,.222);
  for(const [x0,x1] of [[G,2.276],[2.276,R]]){
    const len=x1-x0-.134,x=(x0+x1)*.5;
    for(const h of [1.105,2.703])K.box(m.fumed,x,h,-B,len,.113,.159,{level:1,swap:true});
    for(let i=0;i<9;i++)K.box(m.dark,x,1.227+i*.165,-B,len,.152,.039,
      {rot:[-.71,0,0],tone:.92,level:1,swap:true});
  }
  K.box(m.brick,R,.371,0,.176,.74,B*2,{tone:.773});
  K.box(m.limestone,R,.784,0,.252,.086,B*2+.027,{level:2,tone:.83});
  K.box(m.cinder,R,.082,0,.25,.159,B*2,{level:2,tone:.723});
  K.block(R,.418,0,.218,.812,B*2);
  for(let i=0;i<=37;i++){
    const z=(i-18.5)*.168;
    const h=2.71-.044*z;
    K.box(m.fumed,R,(.782+h)*.5,z,.146,h-.782,.051,{level:1,tone:.84,yaw:-.459});
  }
  K.box(m.fumed,R,2.685,0,.157,.112,B*2+.436,{level:1,rot:[.044,0,0]});
}

export function moonRoom(ctx,planting){
  const {K,app,m,letters}=ctx;
  const f=moonHouse;
  const details=f.align(group(app.scene,'Moon Room · copperwork'));
  const {cx,cz}=timbers(ctx,details);
  sides(ctx,details);
  repose(ctx,f,details);
  glow(ctx,f,details);
  const {bell}=potting(ctx,f,details);
  planting.exclude.push([drift-W/2,windward-D/2,drift+W/2,windward+D/2],
    {s:drift+cx,z:windward+cz,r:.54});
  planting.verge.push({s:drift-5.31,z:windward,width:.714,depth:D+.119},
    {s:drift+5.31,z:windward,width:.714,depth:D+.119});
  const rigid=join(details);
  app.quay.light.decorate(details);
  const mid=f.point(0,1.581,0);
  return {f,details,rigid,bell,update(camera){
    bell.update(camera);
    details.visible=mid.distanceToSquared(camera.position)<723**2;
  }};
}

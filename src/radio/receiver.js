import {dialMaterial,baffleMaterial} from './contact.js';
import * as T from 'three';
import {group,add,box,cyl,panel,turn,mobile} from '../base/form.js';
import {TAU} from '../base/space.js';
import {bezel,region,board,printAreas as atlas,X90} from './materials.js';
import {TOP} from './stand.js';

export function lens(g,mat,p,r,sag,n=48){
  // Convex section of a sphere. The edge sits exactly in the mounting plane.
  const radius=(r*r+sag*sag)/(2*sag);
  const a=Math.asin(r/radius);
  const geo=new T.SphereGeometry(radius,n,4,0,TAU,0,a);
  geo.rotateX(Math.PI/2);
  geo.translate(0,0,sag-radius);
  const glass=add(g,geo,mat,p);
  glass.castShadow=glass.receiveShadow=false;
  return glass;
}
function clock(shell,m){
  const g=group(shell,'East Bank • local time',[.065,0,.057]);
  bezel(g,m.oil,[0,0,0],[
    [.0415,0],[.0504,0],[.0504,.0029],[.0469,.0074],[.044,.0074],[.044,.001],[.0415,.001]
  ],64);
  bezel(g,m.champagne,[0,0,0],[
    [.0422,.001],[.0468,.004],[.0476,.0066],[.0466,.0095],
    [.0456,.0107],[.045,.0108],[.045,.0113],[.0443,.0121],[.04245,.0125],
    [.0418,.0119],[.0418,.004],[.0422,.001]
  ],88);
  const angles=new T.Vector3();
  dialMaterial(m.clock,angles);
  const faceGeometry=new T.CircleGeometry(.04255,64);
  region(faceGeometry,atlas.dial);
  add(g,faceGeometry,m.clock,[0,0,.0034],null,'Clock face');
  const hand=(part,mat,z,length,width,tail,depth)=>{
    const needle=mobile(group(g,part,[0,0,z]));
    const pointer=box(needle,mat,[0,.5*(length-tail),0],[width,length+tail,depth],.00015);
    const p=pointer.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i)+.5*(length-tail);
      p.setX(i,p.getX(i)*(1-(y>0?.44:.07)*Math.abs(y)/(y>0?length:tail)));
    }
    return needle;
  };
  const hour=hand('Hours',m.metal,.0048,.0228,.0046,.0058,.00074);
  const minute=hand('Minutes',m.metal,.00635,.0347,.0034,.0062,.00065);
  const second=hand('Seconds',m.second,.0079,.0368,.00128,.011,.00055);
  cyl(g,m.oil,[0,0,.0061],.0023,.0054,20,undefined,X90);
  cyl(g,m.brass,[0,0,.009],.0032,.0012,30,.00285,X90);
  cyl(g,m.second,[0,0,.00973],.0012,.00032,18,undefined,X90);
  lens(g,m.lens,[0,0,.0111],.0423,.0025,56);
  return {hour,minute,second,angles};
}
function control(parent,m,x,size,push=false){
  const s=group(parent,push?'Press to listen':'Select',[x,.063,.01]);
  cyl(s,m.seal,[0,.001,0],size+.0018,.002,32);
  cyl(s,m.brass,[0,.0024,0],size+.0006,.001,32);
  const barrel=turn(s,m.champagne,[0,0,0],[
    [size*.92,.0028],[size,.0036],[size,.0141],[size*.91,.0154],[0,.0154]
  ],144);
  // The grip's tooth depth is 0.55 mm at the root. Preserve a smooth cap.
  const p=barrel.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    if(Math.floor(i/5)%4===0&&(i%5===1||i%5===2)){
      const scale=1-.00055/size;
      p.setXYZ(i,scale*p.getX(i),p.getY(i),scale*p.getZ(i));
    }
  }
  barrel.geometry.computeVertexNormals();
  cyl(s,m.lacquer,[0,.01557,0],size*.8,.00054,32);
  if(push){
    // A touch pad marked by a raised brass point.
    cyl(s,m.brass,[0,.01591,0],.0028,.00018,20);
  }else {
    box(s,m.enamel,[0,.01594,-size*.52],[.0014,.0002,size*.47],.000082);
    s.rotation.y=.485;
  }
}

export function receiver(room,m){
  const g=group(room,'Aster Field 3 • community receiver',[-.127,TOP,.181],.213);
  const pitch=.308,h=.093;
  const pads=[];
  // Replaceable anti-slip pads and wedge cheeks set a permanent tilt toward
  // the listener. The top of each cheek follows the cabinet underside.
  for(const sx of [-1,1])for(const sz of [-1,1]){
    pads.push(cyl(g,m.rubber,[sx*.095,.0015,.018+sz*.038],.011,.003,18));
  }
  box(g,m.lacquer,[0,.0085,.018],[.239,.011,.116],.0035);
  for(const x of [-.091,.091]){
    const side=box(g,m.oil,[x,.014,.016],[.020,.02,.070],.0026);
    const {position:p,normal:n}=side.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i)+side.position.z;
      const y=h-.063/Math.cos(pitch)+Math.tan(pitch)*z;
      const t=p.getY(i)/.020+.5;
      p.setY(i,(y-.014)*t);
      const normal=new T.Vector3().fromBufferAttribute(n,i);
      normal.y*=.02/(y-.014);
      normal.z-=Math.tan(pitch)*t*normal.y;
      normal.normalize();
      n.setXYZ(i,normal.x,normal.y,normal.z);
    }
    cyl(g,m.brass,[x,.027,.0513],.0054,.0013,24,.0048,X90);
    box(g,m.metal,[x,.027,.05196],[.006,.00081,.00014],0,{rot:[0,0,x>0?.77:1.89]});
  }
  const shell=group(g,'Receiver housing',[0,h,0]);
  shell.rotation.x=-pitch;
  box(shell,m.dark,[0,0,0],[.263,.126,.106],.012,{swap:'x',u:.71,v:1.013,detail:2});
  // The curved faceplate seats against the rounded perimeter of the solid
  // case. Cloth wraps around the narrow frame underneath the metal fittings.
  panel(shell,m.oil,[0,0,.0536],[.248,.111,.002],.0077,.00042);
  baffleMaterial(m.grille);
  panel(shell,m.grille,[0,0,.0558],[.245,.108,.0024],.0071,.00032);
  const hands=clock(shell,m);
  box(shell,m.brass,[-.081,-.031,.0574],[.0648,.0148,.0008],.00031);
  board(shell,m.ink,[-.081,-.031,.05795],[.063,.0135,.0003],atlas.badge);
  for(const s of [-1,1])cyl(shell,m.oil,[-.081+.0294*s,-.031,.0582],.00084,.00038,14,.0007,X90);
  const pilot=[-.0285,-.031,.057];
  cyl(shell,m.oil,[pilot[0],pilot[1],.05787],.0054,.0018,22,undefined,X90);
  const lamp=mobile(bezel(shell,m.ember,[pilot[0],pilot[1],.0587],[
    [.0039,0],[.0037,.00083],[.003,.00133],[.002,.00164],[.001,.00179],[0,.00184]
  ],28));
  board(shell,m.ink,[-.063,.06325,-.022],[.081,.0005,.019],atlas.tuning,2);
  control(shell,m,-.089,.0157);
  control(shell,m,-.043,.0132,true);
  // Access plate on the back and a paper repair seal on the right flank.
  panel(shell,m.metal,[0,0,-.0534],[.219,.083,.0015],.004,.00022);
  for(const x of [-.098,.098])for(const y of [-.03,.03]){
    cyl(shell,m.oil,[x,y,-.0544],.0031,.0011,12,undefined,X90);
  }
  board(shell,m.ink,[.13175,-.009,-.001],[.055,.027,.0005],atlas.repair,4,[0,Math.PI/2,0]);
  const radio=shell.localToWorld(new T.Vector3(-.035,.01,.057));
  const update=(hour,playing)=>{
    hands.hour.rotation.z=-TAU*(hour/12%1);
    hands.minute.rotation.z=-TAU*(hour%1);
    hands.second.rotation.z=-TAU*(hour*60%1);
    hands.angles.set(hands.hour.rotation.z,hands.minute.rotation.z,hands.second.rotation.z);
    lamp.material.emissiveIntensity=playing?2.45:0;
  };
  return {g,hands,pads,shell,radio,lamp,update};
}

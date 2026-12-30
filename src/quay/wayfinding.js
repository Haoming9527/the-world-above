import * as T from 'three';
import {add,box,painted,paper,mobile,leaf,group,cyl,ring,panel,material} from '../base/form.js';
import {clamp} from '../base/space.js';

// All lift buttons share a bezel profile. Build these three shapes
// once, keeping the moving parts, finish and light state independent.
let surround,inset,halo;
const turn=Math.PI/2;
export const paint={
  enamel:'#193d3a',ivory:'#efe6cd',chalk:'#fbf5e4',brass:'#d1a567',ligne:'#eb7547',
  local:'#009086',express:'#d25b35',boat:'#3974a7',garden:'#797735',ink:'#182426'
};
export function label(g,t,x,y,size,fill=paint.ivory,align='left',weight=600,font='Manrope',max){
  g.font=weight+' '+size+'px '+font+', sans-serif';g.textBaseline='alphabetic';g.textAlign=align;
  g.fillStyle=fill;
  if(max)g.fillText(t,x,y,max);else g.fillText(t,x,y);
}
export function line(g,color,stroke,...p){
  g.lineWidth=stroke;g.beginPath();g.strokeStyle=color;
  for(let i=0;i<p.length;i+=2)i===0?g.moveTo(p[i],p[i+1]):g.lineTo(p[i],p[i+1]);
  g.stroke();
}
export function disk(g,x,y,r,color){
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=color;g.fill();
}
export function arrow(g,x,y,width,angle=0,color=paint.ivory){
  g.save();g.translate(x,y);g.rotate(angle);g.lineCap='square';g.lineJoin='miter';
  line(g,color,.14*width,-width*.51,0,width*.396,0);
  line(g,color,.14*width,.109*width,-.332*width,.431*width,0,.109*width,.332*width);g.restore();
}
export function flower(g,x,y,size,fill=paint.brass){
  // A split seed. These two arcs follow the patent mark on the waterworks.
  g.save();g.translate(x,y);g.fillStyle=fill;g.scale(size,size);
  for(const sign of [-1,1]){
    g.save();g.scale(sign,1);
    g.beginPath();g.moveTo(.04,.42);g.quadraticCurveTo(.53,.33,.395,-.31);
    g.quadraticCurveTo(.025,-.189,.04,.42);g.fill();g.restore();
  }
  g.beginPath();g.moveTo(0,-.062);g.lineTo(-.112,-.228);
  g.quadraticCurveTo(-.082,-.411,0,-.533);
  g.quadraticCurveTo(.082,-.411,.112,-.228);g.fill();g.restore();
}

export function plaque(root,m,pos,size,draw,rot=0,{thick=.018,radius=.003,emissive=0,plate=m.oil,resolution=768,fullResolution=false,retainCanvas=false}={}){
  const holder=group(root,'Inset lettering',pos,rot);
  const [w,h]=size;
  if(plate)box(holder,plate,[0,0,0],[w,h,thick],radius);
  const width=Math.min(2048,resolution),height=Math.round(width*h/w);
  const face=paper(width,height,draw,{fullResolution,retainCanvas});
  face.roughness=.46;
  if(emissive){face.emissive.set(0xffffff);face.emissiveMap=face.map;face.emissiveIntensity=emissive;face.userData.lantern=.13}
  leaf(holder,face,[0,0,thick*.5+.00041],[w-2*radius,h-2*radius],null,'Enamel lettering');
  return holder;
}

export function gardenAddress(root,m,pos,num='17',extra='Gallery',rot=0,place='TAMARIND'){
  return plaque(root,m,pos,[.344,.475],(g,w,h)=>{
    g.fillStyle=paint.enamel;g.fillRect(0,0,w,h);
    flower(g,w*.5,109,100);
    label(g,num,w*.495,617,486,paint.ivory,'center',460,'Newsreader');
    line(g,paint.brass,4,118,687,w-118,687);
    label(g,extra,w*.5,844,89,paint.ivory,'center',494);
    label(g,place,w*.5,955,36,paint.brass,'center',677,'Manrope',w*.85);
  },rot,{thick:.023,emissive:.23,plate:m.champagne});
}

export function statusBand(root,m,position,motor,{rot=0,target=-1,titles=['Quay','Gallery 17'],levels=['G','17']}={}){
  const w=640,h=104;
  const map=painted(w,h,()=>{});
  const g=map.image.getContext('2d');
  const face=material(0x26312c,.281,.28,{map,emissiveMap:map,emissive:0xfff6e6,emissiveIntensity:1.74});
  face.userData.bakePower=.3;
  const e=group(root,'Car indicator',position,rot);
  box(e,m.dark,[0,0,0],[.692,.156,.026],.005);
  box(e,m.champagne,[0,0,.011],[.657,.12,.009],.003);
  leaf(e,face,[0,0,.0164],[.638,.104]);
  let status='';
  function update(){
    const fraction=clamp((motor.h-motor.stops[0])/(motor.stops[1]-motor.stops[0]),0,1);
    const n=Math.round(fraction*120);
    const value=target<0?motor.target:target;
    const travel=motor.phase==='moving'||motor.phase==='locking';
    const now=[n,value,motor.phase].join('/');
    if(status===now)return;
    status=now;
    g.fillStyle='#0c1414';g.fillRect(0,0,w,h);
    const first=levels[0]==='G'?0:parseInt(levels[0]);
    const last=parseInt(levels[1]);
    const intermediate=Math.round((last-first)*fraction+first);
    const number=!travel?levels[motor.from]:isFinite(intermediate)&&last>first&&intermediate!==0?String(intermediate):'G';
    const arrowAngle=(motor.target===1?-turn:turn);
    if(travel)arrow(g,48,55,31,arrowAngle,'#d19a57');
    else flower(g,48,55,42,'#b7d479');
    label(g,number,138,80,72,'#ffc983','center',542);
    line(g,'#586c64',1.7,205,18,205,88);
    label(g,travel?titles[motor.target]:titles[motor.from],230,67,41,'#faefd3','left',460,'Manrope',343);
    for(let i=0;i<19;i++)disk(g,604,90-4*i,1.71,i<=fraction*18?'#d3924f':'#304442');
    map.needsUpdate=true;
  }
  update();return update;
}

export function callSwitch(root,m,pos,rot=0,dir=1){
  const q=group(root,'Call station',pos,rot);
  surround??=panel(null,m.champagne,null,[.126,.369,.018],.034,.0025).geometry;
  inset??=panel(null,m.oil,null,[.108,.35,.007],.029,.0015).geometry;
  add(q,surround,m.champagne,[0,0,0]);
  add(q,inset,m.oil,[0,0,.008]);
  const lit=material(0xffd397,.34,.09,{emissive:0xffb35b,emissiveIntensity:.42});
  halo??=ring(null,lit,null,.038,.00385).geometry;
  add(q,halo,lit,[0,0,.019]);
  const switchPlate=cyl(q,m.brass,[0,0,.018],.0336,.012,48,.0336,[turn,0,0]);
  const glyph=paper(192,192,(g,w,h)=>{
    g.fillStyle='#bb894c';g.fillRect(0,0,w,h);
    arrow(g,w/2,h/2,108,dir>0?-turn:turn,'#352b24');
  });
  const press=leaf(q,glyph,[0,0,.02423],[.046,.046]);
  mobile(press);mobile(switchPlate);
  for(const side of [-1,1]){
    cyl(q,m.satin,[0,side*.154,.012],.0043,.003,12,.0043,[turn,0,0]);
    for(let j=0;j<3;j++)for(let i=0;i<2;i++){
      if(i===1&&j===0&&dir===1||i===0&&j===2&&dir===-1)continue;
      cyl(q,m.brass,[(i-.5)*.0071,side*(.093+j*.0067),.0131],.00187,.0023,10,undefined,[turn,0,0]);
    }
  }
  return (v,arrowDir=dir)=>{
    press.rotation.z=arrowDir===dir?0:Math.PI;
    lit.emissiveIntensity=v?3.43:.37;
    switchPlate.position.z=v?.015:.018;press.position.z=switchPlate.position.z+.00623;
  };
}

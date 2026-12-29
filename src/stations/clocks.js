import * as T from 'three';
import {group,leaf,material,painted,box,paper} from '../base/form.js';
import {paint,label,line,disk,arrow,flower} from '../quay/wayfinding.js';
import {stations,services} from '../railtime/names.js';
import {sides,platformId,squareTurn} from './axis.js';
import {join} from '../quay/finish.js';
import {Y} from '../base/space.js';

const chalk='#ffefd8',shell='#e4dbbf',quiet='#a2b5ac',jade='#0a3334',sepia='#492f22';
const bronze='#efbc79',jadeLight='#82dac5';
const faceBody=0x152d2e;

function badge(g,x,y,r,bg,fg){
  disk(g,x,y,r,bg);
  disk(g,x,y-r*.305,r*.175,fg);
  for(let i=0;i<3;i++){
    g.beginPath();g.lineWidth=.081*r;g.strokeStyle=fg;
    g.arc(x,y+r*(1.014+.216*i),r*.96,-Math.PI*.746,-Math.PI*.254);g.stroke();
  }
}
function print(width,height,draw,illum=.355){
  const face=paper(width,height,draw,{roughness:.392});
  face.emissive.set(0xfbf2dc);face.emissiveIntensity=illum;
  face.emissiveMap=face.map;face.userData.lantern=.23;
  return face;
}
function apply(root,f,surface,w,h){
  const holder=f.align(group(root,'Imprint'));
  leaf(holder,surface,[0,0,0],[w,h]);
  return holder;
}
function serviceBoard(st,side){
  const track=side<0?'1':'2';
  const color=st.rim?paint.local:paint.express;
  const name=st.brand;
  const label1=st.terminating(side)?'Arrivals':stations[st.destination(side)];
  const nextStop=st.terminating(side)?'Trains end here':st.rim?'Rim Line   /   Next stop':'Meridian   /   via '+stations[st.next(side)];
  const w=992,h=248;
  const tex=painted(w,h,()=>{});
  const ctx=tex.image.getContext('2d');
  tex.anisotropy=2;
  // Backlit passenger information. Both viewing directions share the same
  // texture and an upload occurs only when a printed second changes.
  const materialFace=material(0x354747,.419,.04,{map:tex,emissive:0xfff4de,emissiveMap:tex,emissiveIntensity:1.916});
  materialFace.userData.lantern=.646;
  let prev='';
  function update(call,elapsed){
    if(!call)return;
    const holding=call.dwelling&&call.boardable;
    const remaining=Math.ceil(holding?call.closeAt-elapsed:call.seconds);
    const main=holding?'Boarding':call.dwelling?'At platform':remaining<7?'Arriving':remaining+' s';
    const after=call.following;
    const later=holding?'Doors close in '+remaining+' s':call.terminal?'Use Platform '+(side<0?2:1):
      'Following '+after.trainId+'    '+Math.max(0,Math.ceil(after.arrival-elapsed))+' s';
    const key=[main,later,call.trainId].join();
    if(key===prev)return;prev=key;
    const g=ctx;
    g.fillStyle='#101b1b';g.fillRect(0,0,w,h);
    g.fillStyle=color;g.fillRect(0,0,11,h);
    g.fillStyle=chalk;g.fillRect(33,28,112,126);
    label(g,track,90,131,103,jade,'center',700);
    label(g,call.trainId,90,215,36,bronze,'center',640);
    label(g,nextStop,184,58,39,quiet,'left',550,'Manrope',491);
    label(g,label1,181,148,88,chalk,'left',623,'Manrope',474);
    label(g,main,956,125,holding?53:69,holding?jadeLight:bronze,'right',624,'Manrope',254);
    line(g,'#405650',2,181,173,957,173);
    label(g,name,184,222,38,quiet,'left',600);
    label(g,later,956,222,39,holding?jadeLight:shell,'right',560,'Manrope',540);
    tex.needsUpdate=true;
  }
  return {update,material:materialFace};
}

function guidePanel(st,s){
  const color=st.rim?paint.local:paint.express;
  const width=832,height=1344;
  const onlyOff=st.terminating(s);
  return print(width,height,(g,w,h)=>{
    g.fillStyle='#f2e9d5';g.fillRect(0,0,w,h);
    g.fillStyle=jade;g.fillRect(0,0,w,224);
    g.fillStyle=color;g.fillRect(0,224,w,12);
    badge(g,80,73,45,jade,chalk);
    label(g,st.brand,154,94,56,quiet,'left',571);
    label(g,st.name,51,186,93,chalk,'left',496,'Newsreader',718);
    label(g,onlyOff?'Arrivals only':'Platform '+(s<0?'1':'2'),52,321,53,jade,'left',680);
    label(g,onlyOff?'To depart, use the other platform.':st.rim?'Next stop   /   '+stations[st.next(s)]:'To '+stations[st.destination(s)],53,380,38,jade,'left',500);
    const stops=st.line.stations;
    const pos=stops.indexOf(st.stop),n=stops.length;
    const route=stops.map((_,j)=>stops[(pos-s*j+n)%n]);
    if(!st.rim)route.splice(s<0?n-pos:pos+1);
    let y=460;
    const dy=Math.min(109,670/Math.max(1,route.length-1));
    line(g,color,17,91,y,91,y+dy*(route.length-1));
    for(let i=0;i<route.length;i++){
      const stop=route[i];
      disk(g,91,y,23,i?color:jade);
      disk(g,91,y,11,i?'#f2e9d5':bronze);
      label(g,stations[stop.id],151,y+15,i===0?49:44,jade,'left',i?515:737,'Manrope',411);
      if(stop.id==='east'||stop.id==='tamarind'){
        const transfer=stop.id==='tamarind'?'Ferry':st.rim?'Meridian':'Rim Line';
        label(g,transfer,786,y+11,34,stop.id==='tamarind'?paint.boat:st.rim?paint.express:paint.local,'right',684);
        disk(g,603,y,9,stop.id==='tamarind'?paint.boat:st.rim?paint.express:paint.local);
      }
      y+=dy;
    }
    line(g,'#899089',2,42,h-142,w-42,h-142);
    label(g,'Service   /   '+(onlyOff?'Arrivals':st.rim?'Circular':'Express'),46,h-82,38,jade,'left',650);
    label(g,onlyOff?'Lift to the street behind you':'Wait behind the brass strip',46,h-37,32,'#45605a','left',516);
    flower(g,w-74,h-72,62,jade);
  },.277);
}
function stationName(st){
  return print(1024,256,(g,w,h)=>{
    g.fillStyle=jade;g.fillRect(0,0,w,h);
    g.fillStyle=st.rim?paint.local:paint.express;g.fillRect(0,h-19,w,19);
    badge(g,98,120,69,jade,bronze);
    label(g,st.name,182,139,119,chalk,'left',441,'Newsreader',778);
    label(g,st.brand+'    /    Aster Rail',188,207,41,'#b8ccbc','left',501);
    for(const x of [21,w-21])for(const y of [23,h-44])disk(g,x,y,5,'#78918c');
  },.664);
}
function timeBoards(app,st,p,K,letters,large){
  const {m}=app.quay;
  const s=p.side;
  const labelMap=guidePanel(st,s);
  const plate=serviceBoard(st,s);
  const n=s<0?'1':'2';
  const ground=st.sockets.get(s);
  const stopSign=print(832,208,(g,w,h)=>{
    g.fillStyle=jade;g.fillRect(0,0,w,h);
    g.fillStyle=st.rim?paint.local:paint.express;g.fillRect(0,0,19,h);
    g.fillStyle=chalk;g.fillRect(43,39,119,130);
    label(g,n,102,145,108,jade,'center',718);
    label(g,st.brand,193,74,48,'#a2bdb8','left',582);
    label(g,st.terminating(s)?'Arrivals':stations[st.destination(s)],192,162,83,chalk,'left',615,'Manrope',591);
  },.89);
  K.set(ground.frame);
  const base=ground.floor;
  K.box(m.powder,0,base+3.49,-.161,2.948,.803,.163,{level:1});
  apply(letters,ground.frame.offset(0,base+3.49,-.245,Math.PI),stopSign,2.818,.701);
  for(const sign of sides){
    const z=sign*(st.rim?12.41:23.67);
    const x=s*5.788;
    K.set(st.at(z));
    // Drop rods run to the stringer above. Two-sided backlit glass is
    // recessed in the bronze pressure beading of a powder-coated case.
    for(const j of sides){
      const u=x+.823*j;
      const top=6.431-.166*Math.abs(u)-.137;
      K.box(m.rail,u,(top+3.371)*.5,0,.036,top-3.371,.046,{level:2});
      K.box(m.powder,u,top-.042,0,.143,.119,.172,{level:3});
    }
    K.box(m.powder,x,3.016,0,2.672,.756,.175,{level:1});
    K.box(m.champagne,x,3.016,0,2.638,.704,.194,{level:2});
    K.box(m.sable,x,3.016,0,2.612,.681,.2,{level:2});
    for(const a of sides)apply(letters,st.at(z+a*.101,x,3.016,a<0?Math.PI:0),plate.material,2.56,.641);
    const t=sign*26.28;
    K.set(st.at(t));
    K.box(m.rail,s*8.364,2.025,0,.123,.733,2.805,{level:1});
    for(const a of sides)K.box(m.powder,s*8.386,1.406,1.232*a,.089,1.926,.084,{level:2});
    for(const a of sides)apply(letters,st.at(t,s*8.364+a*.064,2.025,a*squareTurn),large,2.745,.686);
  }
  const marker=st.shaft-2.765;
  const panel=st.at(marker,s*8.181,0,-s*squareTurn);
  K.set(panel);
  for(const i of sides)K.box(m.powder,i*.384,1.046,0,.071,2.089,.076,{level:1});
  K.box(m.steelBlue,0,1.412,.016,1.019,1.621,.106,{level:1});
  K.box(m.champagne,0,1.412,.054,.989,1.587,.041,{level:2});
  K.block(0,1.087,0,1.028,2.089,.118);
  const mapFrame=panel.offset(0,1.412,.076);
  apply(letters,mapFrame,labelMap,.951,1.536);
  const normal=new T.Vector3(0,0,1).applyQuaternion(panel.q),v=new T.Vector3();
  const target=mapFrame.p;
  app.actions.add({id:p.id+'-map',point:target,label:'Read the route map',radius:.669,reach:2.66,
    enabled:()=>v.subVectors(app.camera.position,target).dot(normal)>.16&&!app.world.aboard,
    inspect:{eye:panel.point(0,1.463,1.858),target,up:Y.clone().applyQuaternion(panel.q),
      vertical:51,horizontal:32,back:'Step away',turn:.376}});
  // Operational access at the end of the platform remains locked.
  const staff=print(448,144,(g,w,h)=>{
    g.fillStyle='#792f25';g.fillRect(0,0,w,h);
    label(g,'Staff only',w*.5,95,64,chalk,'center',628);
  },.277);
  for(const a of sides){
    K.set(st.at(a*(st.half-.191)));
    K.box(m.sable,4.537*s,.901,0,.694,.243,.066,{level:2});
    apply(letters,st.at(a*(st.half-.227),s*4.537,.901,a>0?Math.PI:0),staff,.664,.214);
  }
  return (elapsed)=>{
    const call=app.railtime.next(st.route,st.key,-s,elapsed);
    plate.update(call,elapsed);p.service=call;
  };
}

export function signage(app,root,K,st,platforms){
  const {m}=app.quay;
  const letters=group(root,'Station displays • '+st.name);
  const large=stationName(st),boards=[];
  for(const p of platforms)boards.push(timeBoards(app,st,p,K,letters,large));
  if(st.primary){
    for(const x of sides){
      const t=-4.03;
      K.set(st.at(t));
      K.box(m.powder,x*8.612,-.793,0,.233,1.703,6.894,{level:1});
      K.box(m.champagne,x*8.616,-.793,0,.244,1.682,6.722,{level:2});
      apply(letters,st.at(t,x*8.744,-.793,x*squareTurn),large,6.651,1.663);
      // A line of sight through the arcade keeps the river in view from
      // Market Avenue. The low sign also points to the second pier.
      const sign=print(1200,164,(g,w,h)=>{
        g.fillStyle=jade;g.fillRect(0,0,w,h);
        const forward=x<0;
        arrow(g,67,h*.5,61,0-1.572,chalk);
        label(g,forward?'Pier 2   ·   Reed Line':'Market Avenue',137,106,64,chalk,'left',564);
        line(g,'#a9aa8e',3,704,24,704,141);
        label(g,'Platforms',780,106,61,chalk,'left',594);
        arrow(g,1118,83,61,forward?0:Math.PI,bronze);
      },1.21);
      // A single, two-sided wayboard keeps the reverse face legible
      // to travellers crossing between the lift entrances.
      const frame=st.at(t,x*.082,3.777-st.H,x*squareTurn);
      K.set(frame);
      if(x<0){
        const hanger=st.at(t,0,3.777-st.H,x*squareTurn);
        K.set(hanger);
        K.box(m.powder,0,0,0,4.27,.657,.164,{level:1});
        for(const j of sides){
          K.box(m.rail,j*1.74,1.853,0,.046,3.126,.067,{level:2});
          K.box(m.sable,j*1.74,.355,0,.091,.123,.084,{level:2});
          K.box(m.oil,j*1.74,3.329,0,.19,.231,.326,{level:2});
        }
      }
      apply(letters,frame.offset(0,0,.001),sign,4.196,.574);
    }
  }
  join(letters);app.quay.light.decorate(letters);
  function update(camera){
    const sq=st.center.distanceToSquared(camera.position);
    const open=letters.visible=sq<125**2;
    if(open)for(const draw of boards)draw(app.time.elapsed);
  }
  return {letters,update};
}


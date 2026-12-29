import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {upAt} from '../base/space.js';
import {paint,flower,label,line,disk,arrow} from '../quay/wayfinding.js';

const detail={level:3};
const close={level:4};
const posts=20;

function artwork(g,title,subtitle,number,row){
  g.save();
  g.fillStyle=paint.enamel;g.fillRect(0,0,512,256);
  g.lineWidth=3;g.strokeStyle=paint.brass;g.strokeRect(10,10,492,236);
  flower(g,48,49,43);
  label(g,'PUBLIC   WAYS',86,56,21,paint.brass,'left',680);
  label(g,number,469,56,23,paint.brass,'right',663);
  line(g,'#ab8d61',1.5,32,78,480,78);
  label(g,title,34,151,64,paint.chalk,'left',490,'Newsreader',439);
  let start=37;
  if(row===0){
    disk(g,52,202,14,paint.local);disk(g,84,202,14,paint.express);start=112;
  }
  label(g,subtitle,start,212,28,paint.ivory,'left',506,'Manrope',384-start);
  arrow(g,451,201,40,row===2?Math.PI:-Math.PI*.5);
  g.restore();
}

// One atlas for all the enamel faces. Avoid a private material and duplicate
// lettering canvases for every occurrence of the same address.
export function waymarks(app,routes){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=640;
  const ctx=canvas.getContext('2d');
  const rects={};
  function block(id,x,y,width,title,subtitle,number,tone=3){
    ctx.save();ctx.translate(x,y);ctx.scale(width/512,width/512);
    artwork(ctx,title,subtitle,number,tone);
    rects[id]=[(x+2)/1024,1-(y+width*.5-2)/640,(x+width-2)/1024,1-(y+2)/640];
    ctx.restore();
  }
  block('toEast',0,0,512,'East Station','Local  •  Express','07   /   360 m',0);
  block('toQuay',512,0,512,'Tamarind Quay','Market  •  Waterbus','07   /   360 m',1);
  block('branch',0,256,512,'North ramp','Access to the bank','07   /   East',2);
  const slots=[2,3,6,7,8,9,10,11];
  for(const [i,r] of routes.filter(r=>!r.ramp).entries()){
    if(r.east)continue;
    const n=slots.shift(),x=n%4*256,y=256+Math.floor(n/4)*128;
    block(r.id,x,y,256,r.name,r.width<6?'Footbridge':'Footpath  •  Cycleway',
      String(i+1).padStart(2,'0')+'   /   '+Math.round(r.length)+' m');
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=app.settings.compact?4:8;
  const material=new T.MeshStandardMaterial({name:'Public ways • enamel',map,
    roughness:.431,emissiveMap:map,emissive:0xffefce,emissiveIntensity:.362});
  material.userData.lantern=.088;
  return {material,rects};
}

function enamel(out,signs,id,frame){
  const [u,v,a,b]=signs.rects[id];
  const [x,y]=[.447,.2235];
  const k=out.p.length/3;
  for(const [i,j] of [[-x,-y],[x,-y],[-x,y],[x,y]]){
    const q=frame.point(i,j,.0346);
    out.p.push(q.x,q.y,q.z);
  }
  out.uv.push(u,v,a,v,u,b,a,b);
  out.index.push(k,k+1,k+2,k+1,k+3,k+2);
}

function marker(k,r,f,faces,signs,u,side,id){
  const q=side*(r.radius-.104);
  const origin=r.frame(u,q);
  k.set(origin).detail(2);
  k.box(f.char,0,1.161,0,.101,1.971,.11);
  k.box(f.paint,0,1.231,0,.16,.145,.16);
  k.box(f.copper,0,2.102,0,.122,.134,.13,detail);
  k.box(f.gold,0,2.17,0,.162,.045,.17,detail);
  const yaw=(side<0 ? .5 : -.5)*Math.PI-.268;
  const face=origin.offset(-side*.083,1.791,side*.135,yaw);
  k.set(face);
  k.box(f.char,0,0,-.017,.974,.534,.075);
  k.box(f.gold,0,0,.021,.933,.48,.025);
  for(const height of [-.153,.153]){
    k.box(f.paint,0,height,-.078,.908,.042,.055,detail);
    for(const x of [-.382,.382])
      k.post(f.copper,x,height,-.11,.012,.019,{seg:6,level:4,rot:[Math.PI/2,0,0]});
  }
  for(const x of [-.414,.414])for(const y of [-.186,.186])
    k.post(f.gold,x,y,.036,.006,.009,{seg:6,level:4,rot:[Math.PI/2,0,0]});
  enamel(faces,signs,id,face);
}

// Splayed hood and dark upper baffle keep direct glare out of the rider's
// eyes. Stagger the light pools along the two sides of the shared path.
function lamp(k,r,f,u,side){
  const q=side*(r.radius-.138);
  const face=-side;
  k.set(r.frame(u,q)).detail(2);
  k.box(f.paint,0,1.38,0,.076,2.44,.092);
  k.box(f.char,0,.491,0,.133,.681,.142);
  k.box(f.gold,0,1.267,0,.105,.079,.122,detail);
  k.box(f.paint,0,2.438,face*.185,.053,.492,.044,{rot:[face*.775,0,0]});
  k.box(f.paint,0,2.615,face*.362,.157,.083,.858);
  k.box(f.gold,0,2.569,face*.509,.159,.022,.585,detail);
  k.box(f.char,0,2.545,face*.509,.182,.034,.607);
  k.box(f.lamp,0,2.519,face*.509,.142,.028,.558);
  k.box(f.char,0,2.669,face*.357,.175,.032,.893,detail);
}

function newel(k,r,f,u,q,elbow=false){
  const a=elbow?.222:.161;
  k.set(r.frame(u,q)).detail(2);
  k.post(f.paint,0,.482,0,a,1.493,{seg:posts});
  k.post(f.char,0,.159,0,a+.014,.124,{seg:posts});
  k.post(f.char,0,1.179,0,a+.013,.126,{seg:posts});
  k.post(f.gold,0,1.249,0,a+.023,.045,{seg:posts});
  k.post(f.paint,0,1.281,0,a-.02,.026,{seg:posts});
  k.post(f.gold,0,1.299,0,a*.38,.012,{seg:posts,level:3});
  k.post(f.copper,0,.278,0,a+.003,.026,{seg:posts,level:3});
  if(elbow){
    const sign=u<353?-1:1;
    k.peg(f.copper,[0,.945,.136],[0,.945,.277],.051,{seg:16,level:3});
    k.peg(f.copper,[-sign*.136,.945,0],[-sign*.277,.945,0],.051,{seg:16,level:3});
  }
}

export function seats(r){
  if(r.east)return [[66,1],[160,-1],[231,1],[301,-1]];
  if(r.width<6.4)return [];
  return [[r.length*.196,1],[r.length*.771,-1]];
}

export function seatPosition(r,u,side){
  return r.frame(u,side*(r.radius-.669));
}

function bench(k,r,f,u,side){
  const base=seatPosition(r,u,side);
  const face=-side;
  const wood=f.oak;
  k.set(base).detail(3);
  // The seat remains level. Each pad is cut to the local grade beneath it.
  for(const sign of [-1,1]){
    const x=sign*.618;
    const p=base.intrinsic(x,0,0);
    const [t,q]=r.from(p.x,p.z);
    const floor=r.h(t,q)-p.y;
    k.box(f.char,x,floor+.008,0,.206,.038,.442);
    k.box(f.paint,x,floor+.035,0,.106,.029,.401);
    k.box(f.char,x,.392,0,.094,.057,.492);
    for(const z of [-1,1]){
      const dz=z*.126;
      k.box(f.paint,x,(floor+.43)*.5,dz,.071,Math.hypot(.36-floor,.083)+.014,.066,
        {rot:[Math.atan2(z*.083,.36-floor),0,0]});
      k.box(f.copper,x,.355,dz*1.285,.085,.046,.082);
    }
    k.peg(f.paint,[x,.374,-face*.213],[x,.853,-face*.269],.033,{seg:12});
    k.post(f.copper,x,.467,face*.139,.038,.027,{seg:12});
    for(const dz of [-.18,.18])for(const dx of [-.07,.07]){
      k.post(f.gold,x+dx,floor+.031,dz,.012,.014,{seg:6,level:4});
    }
  }
  for(let i=0;i<5;i++){
    const z=(i-2)*.099;
    const y=.441+.006*(i-2)*(i-2)*.36;
    k.box(wood,0,y,z,1.813,.05,.089,
      {rot:[-.043*(i-2),0,0],tone:.96+.037*i,u:.33*i,v:.316*i,swap:true});
    for(const sign of [-1,1])k.post(f.copper,sign*.618,y+.025,z,.006,.002,{seg:8,level:4});
  }
  for(let i=0;i<3;i++){
    const y=.617+.102*i,z=-face*(.172+.021*i);
    k.box(wood,0,y,z,1.813,.05,.089,
      {rot:[face*1.38,0,0],tone:1.04-.061*i,u:.3*i,v:.321*i,swap:true});
    for(const sign of [-1,1])k.post(f.copper,sign*.62,y,z+face*.0248,.006,.004,
      {rot:[1.38*face,0,0],seg:8,level:4});
  }
}

const slat=new RoundedBoxGeometry(1.813,.05,.089,2,.0085);
slat.scale(1/1.813,1/.05,1/.089);
slat.clearGroups();

// The slats have a softened edge and run with the direction of the oak
// fibres. A single bent section forms each arm and returns into the seat.
export function seatDetails(k,r,f){
  const set=seats(r);
  if(!set.length)return;
  for(const mesh of k.stock){
    if(mesh.material.map!==f.oak.map)continue;
    for(const name of ['position','normal','uv'])
      mesh.geometry.setAttribute(name,slat.attributes[name]);
    mesh.geometry.setIndex(slat.index);
  }
  const path=new T.CatmullRomCurve3([
    [0,.425,.137],[0,.568,.144],[0,.666,.103],
    [0,.685,-.047],[0,.674,-.148],[0,.635,-.223]
  ].map(p=>new T.Vector3(...p)));
  const steel=new T.TubeGeometry(path,21,.024,12,false);
  const arms=new T.InstancedMesh(steel,f.arm,set.length*2);
  arms.name=r.name+' • arm rests';arms.receiveShadow=true;
  let j=0;
  for(const [u,side] of set)for(const x of [-.618,.618]){
    const place=seatPosition(r,u,side).offset(x,0,0,side>0?Math.PI:0);
    arms.setMatrixAt(j++,place.mat);
  }
  arms.computeBoundingBox();arms.computeBoundingSphere();
  arms.matrixAutoUpdate=false;k.group.add(arms);
  k.parts.push({mesh:arms,level:3,limit:115});
  return arms;
}

export function seating(app,r){
  for(const [u,side] of seats(r)){
    const base=seatPosition(r,u,side),face=-side;
    const p=base.intrinsic(0,0,0);
    app.barriers.box(p.x,p.z,1.82,.586,p.y-.054,p.y+.934,base.a);
    if(!r.east||u!==160||!app.actions)continue;
    const s=r.S(u,side*(r.radius-.669));
    app.actions.add({
      id:'east-river-seat',label:'Rest on the bridge',point:base.point(0,.646,face*.056),
      radius:.554,reach:2.276,
      inspect:{eye:base.point(.025,1.173,face*.064),target:r.point(u-4,-side*26,4.82),up:upAt(s),
        vertical:57,horizontal:55,turn:1.46,lean:.72,back:'Stand up'}
    });
  }
}

export function fittings(app,k,r,f,signs){
  for(const side of [-1,1]){
    if(!r.ramp)newel(k,r,f,.157,side*(r.radius-.142));
    newel(k,r,f,r.length-.157,side*(r.radius-.142));
  }
  if(r.ramp)return null;
  if(r.east)for(const u of [351.5,354.5])newel(k,r,f,u,-r.radius,true);
  for(let i=0,u=12;u<r.length-6;i++,u+=24)lamp(k,r,f,u,(i%2)?-1:1);
  for(const [u,side] of seats(r))bench(k,r,f,u,side);
  const faces={p:[],uv:[],index:[]};
  marker(k,r,f,faces,signs,3.52,1,r.east?'toEast':r.id);
  marker(k,r,f,faces,signs,r.length-3.52,-1,r.east?'toQuay':r.id);
  if(r.east)marker(k,r,f,faces,signs,345.76,1,'branch');
  const name=new T.BufferGeometry();
  name.setAttribute('position',new T.Float32BufferAttribute(faces.p,3));
  name.setAttribute('uv',new T.Float32BufferAttribute(faces.uv,2));
  name.setIndex(faces.index);name.computeVertexNormals();name.computeBoundingSphere();
  const face=new T.Mesh(name,signs.material);
  face.name=r.name+' • enamel';face.matrixAutoUpdate=false;face.receiveShadow=true;
  k.group.add(face);
  return face;
}

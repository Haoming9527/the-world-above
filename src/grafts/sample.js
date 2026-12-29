import * as T from 'three';
import {add,group,cyl,ball,wire,ring,peg} from '../base/form.js';
import {rng,TAU} from '../base/space.js';
import {box,turn,H,both,dye,grid,paint,print,flat,registerUV} from './common.js';

// The cut through each ring is a single plane. Mapping across the original
// circular section stretches the growth rings in the direction of the cut.
function cutting(g,p){
  const b=group(g,'Snyder • No. 47',[-.061,0,.007],.103);
  const nodes=[[.068,-1.07],[.222,1.03],[.361,-.53],[.55,1.27],[.705,-.93],[.873,.225]];
  const rad=t=>.00663-.00136*t+.00018*Math.sin(9*t);
  const bearing=t=>rad(t)*(1.021-.038*Math.sin(5*t)+.013*Math.cos(5*t));
  function sample(t,a){
    const r=rad(t)*(1+.038*Math.sin(3*a+t*5)+.021*Math.cos(6*a)+.013*Math.cos(14*a+5*t));
    const offset=t<.5?.34*Math.max(1-t*6,0):2.68*Math.max(1-(1-t)*6,0);
    const y=r*Math.cos(a),z=r*Math.sin(a);
    return [(t-.5)*.287-y*offset,bearing(t)+.00125*Math.sin(Math.PI*t)+y,
            z+.00154*Math.sin(8*t)];
  }
  const skin=grid(b,p.bark,28,40,(u,t)=>[
    ...sample(t,u*TAU),.174+u*TAU*rad(.45),t*.287
  ],'Young wood');
  dye(skin,(x,y,z)=>new T.Color(0xe7c4ac).multiplyScalar(.82+.14*Math.sin(x*66)+.079*Math.sin(x*186)));
  for(const k of both){
    const at=(k+1)/2,coords=[],tex=[],idx=[];
    const pos=sample(at,Math.PI/2);
    pos[0]=(at-.5)*.287;pos[1]=bearing(at);pos[2]=.00154*Math.sin(8*at);
    coords.push(...pos);tex.push(...registerUV('pith',.5,.5));
    for(let i=0;i<28;i++){
      const a=k*i*TAU/28;
      coords.push(...sample(at,a));tex.push(...registerUV('pith',.5+.498*Math.cos(a),.5+.498*Math.sin(a)));
      idx.push(0,i+1,(i+1)%28+1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
    geo.setIndex(idx);geo.computeVertexNormals();
    add(b,geo,p.paper,null,null,k>0?'Cut face':'Heel');
  }
  for(const [t,a] of nodes){
    const bud=group(b,'Swollen bud',sample(t,a));bud.rotation.x=a;
    dye(ball(bud,p.bark,[0,-.00066,0],[.00497,.00219,.0031],10),0xe3b47f);
    const scale=dye(ball(bud,p.bark,[.00303,.00231,0],[.00575,.00221,.00237],10),0x987051);
    scale.rotation.z=.441;
    paintBud(bud,p);
  }
  const cord=group(b,'Waxed cord',sample(.423,Math.PI/2));
  cord.position.z-=rad(.423);
  const r=.00656;
  for(const x of [-.00045,.00043]){
    const t=ring(cord,p.paint,[x,0,0],r,.00048,[0,H,0],21);
    dye(t,0xe9ce8e);
  }
  const check=group(b,'Check 47',[-.018,0,.055],-.22);
  checkPlate(check,p);
  dye(wire(b,p.paint,[[-.023,.0087,.0071],[-.041,.0047,.023],[-.04,.0011,.035],
    [-.0356,.0011,.051],[-.0356,.00062,.0518],[-.041,.0019,.052],[-.045,.00071,.028],[-.022,.004,.007]],
    .00054,5,22),0xd9b775);
}
function paintBud(g,p){
  for(const s of both){
    const o=dye(ball(g,p.paint,[.00455,.00327,.00092*s],[.00385,.00152,.00135],8),s>0?0xab703b:0x87502c);
    o.rotation.z=.432;
  }
  dye(peg(g,p.paint,[.0065,.00413,0],[.01035,.00609,.00021],.00114,7,.00018),0x929645);
}

function drawnPlate(g,m,outline,lo,hi,bevel=.00032){
  const geo=new T.ExtrudeGeometry(outline,{depth:hi-lo-2*bevel,bevelEnabled:bevel>0,
    bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,curveSegments:9});
  geo.rotateX(-H);geo.translate(0,lo+bevel,0);geo.clearGroups();
  return add(g,geo,m);
}

function checkPlate(g,p){
  const u=.0255,s=.0133,h=.0026;
  const outline=new T.Shape();
  outline.moveTo(-u,-s+h);outline.quadraticCurveTo(-u,-s,-u+h,-s);
  outline.lineTo(u-h,-s);outline.quadraticCurveTo(u,-s,u,-s+h);
  outline.lineTo(u,s-h);outline.quadraticCurveTo(u,s,u-h,s);
  outline.lineTo(-u+h,s);outline.quadraticCurveTo(-u,s,-u,s-h);outline.closePath();
  const punch=new T.Path();
  punch.absarc(-.018,0,.00252,0,TAU,true);
  outline.holes.push(punch);
  const tag=drawnPlate(g,p.inscribed,outline,0,.00109,.00014);
  const {position:pos,uv}=tag.geometry.attributes;
  for(let i=0;i<pos.count;i++)uv.setXY(i,...registerUV('tag0',
    .5+pos.getX(i)/.0513,.5-pos.getZ(i)/.0269));
  tag.name='Brass check • 47';
  ring(g,p.bronze,[-.018,.00121,0],.00261,.00039,undefined,21);
}

function shears(g,p){
  const o=group(g,'Bypass pruners',[.146,0,-.041],.238);
  // A forged hook and ground blade pass each other at the shoulder of
  // the pivot. Coordinates are in the drawing plane, +Y towards the tips.
  const hook=new T.Shape();
  hook.moveTo(.005,.074);
  hook.bezierCurveTo(.023,.064,.031,.034,.018,.016);
  hook.quadraticCurveTo(.010,.004,.019,-.013);
  hook.lineTo(.023,-.038);hook.lineTo(.012,-.042);hook.lineTo(-.011,.003);
  hook.quadraticCurveTo(-.006,.017,.003,.018);
  hook.bezierCurveTo(.021,.028,.016,.058,.005,.074);
  drawnPlate(o,p.oil,hook,.0031,.00836);
  const tang=new T.Shape();
  tang.moveTo(-.005,.067);
  tang.bezierCurveTo(-.021,.057,-.028,.031,-.016,.012);
  tang.quadraticCurveTo(-.012,.007,-.016,-.005);
  tang.lineTo(-.024,-.031);tang.lineTo(-.01,-.039);tang.lineTo(.011,-.004);
  tang.quadraticCurveTo(.016,.012,.005,.014);
  tang.bezierCurveTo(.012,.036,.004,.054,-.005,.067);
  drawnPlate(o,p.metal,tang,.00837,.0124);
  const blade=new T.Shape();
  blade.moveTo(-.005,.067);
  blade.bezierCurveTo(-.018,.053,-.019,.029,-.011,.018);
  blade.quadraticCurveTo(-.002,.018,.005,.014);
  blade.bezierCurveTo(.012,.036,.004,.054,-.005,.067);
  drawnPlate(o,p.steel,blade,.01242,.0128,.00011);
  const edge=new T.Shape();
  edge.moveTo(-.005,.067);
  edge.bezierCurveTo(.001,.051,.006,.036,.002,.016);
  edge.lineTo(.005,.014);edge.bezierCurveTo(.012,.036,.004,.054,-.005,.067);
  drawnPlate(o,p.satin,edge,.01281,.01294,0);

  for(const s of both){
    const centre=t=>s<0?-(.013+.0206*t+.0101*Math.sin(t*2.851)):
       .015+.0262*t+.0051*Math.sin(5.23*t-.611);
    const handle=grid(o,p.enamelware,16,36,(u,t)=>{
      const a=u*TAU,d=Math.min(1,t/.060,(1-t)/.061);
      const bell=.105+.895*Math.sqrt(1-(1-d)**2);
      const x=centre(t),y=Math.sin(a),r=Math.cos(a);
      const scallop=s<0&&r>0&&t>.29&&t<.9?.00119*Math.sin(38.75*t)*r:0;
      const w=.00859+.00405*Math.exp(-((t-.156)**2)/.023)+.00089*Math.cos(t*6.463)+scallop;
      const th=.00734+.00126*Math.exp(-((t-.132)**2)/.021);
      return [x+bell*r*w,.008598+th*bell*y,.00991+.126*t+.00274*(1+s)*t,.064*u,.119*t];
    },'Dipped grips');
    dye(handle,(x,y,z)=>new T.Color(s===1?0xb92d19:0xa92716).multiplyScalar(.883+.132*Math.sin(z*63)));
    for(const t of [.092,.198]){
      const x=centre(t),z=.00991+.126*t+.00274*(1+s)*t;
      cyl(o,p.metal,[x,.009,z],.00357,.0174,15);
      cyl(o,p.satin,[x,.01811,z],.00263,.0011,11);
      cyl(o,p.oil,[x,.01874,z],.00121,.00019,6);
    }
    const z=.048;
    const seat=centre(.296);
    peg(o,p.oil,[seat,.0081,z],[s*.0126,.0081,z],.00432,11);
  }
  cyl(o,p.oil,[0,.00518,0],.0085,.01036,22);
  cyl(o,p.steel,[0,.01322,0],.00983,.0021,23);
  cyl(o,p.oil,[0,.01628,0],.00672,.00406,6);
  cyl(o,p.bronze,[0,.01839,0],.00435,.00091,21);
  box(o,p.seal,[0,.01887,0],[.0067,.00011,.00089],0,{rot:[0,.32,0]});
  const spring=[];
  for(let i=0;i<=50;i++){
    const u=i/50,r=.00241+Math.sin(u*Math.PI)*.00271;
    spring.push([.0131*(2*u-1),.0081+r*Math.sin(u*TAU*5),.048+r*Math.cos(u*TAU*5)]);
  }
  wire(o,p.steel,spring,.00071,6,51);
  box(o,p.oil,[-.0078,.01172,.018],[.007,.0092,.0078],.0011);
  box(o,p.rubber,[.0038,.0077,.021],[.0051,.0071,.0086],.00103);
}

function fragments(g,p){
  const rand=rng(22104);
  for(let i=0;i<19;i++){
    const x=rand(.009,.105),z=rand(.023,.075);
    const l=rand(.001,.009),r=rand(.00019,.00073);
    const a=rand(-.831,.921);
    dye(peg(g,p.paint,[x,r,z],[x+Math.cos(a)*l,.00011,z+Math.sin(a)*l],r,4,.00012),
      [0x693c25,0xc58952,0xd1ab75,0xbb9551][i%4]);
  }
  for(let i=0;i<3;i++){
    const chip=group(g,'Bud scale',[[.037,0,.033],[.044,0,.037],[.089,0,.069]][i],i-2);
    dye(ball(chip,p.bark,[0,.00084,0],[.0047,.00084,.00211],8),0xba894d);
  }
}

export function tape(g,p,pos,shade){
  const roll=group(g,'Gummed paper tape',pos,-.141);
  const inner=.021,outer=.0318,h=.022;
  dye(turn(roll,p.paint,[0,0,0],[[inner,0],[outer,0],[outer,h],[inner,h],[inner,0]],28),shade);
  dye(turn(roll,p.paint,[0,0,0],[[.0193,0],[inner,0],[inner,h],[.0193,h],[.0193,0]],24),0xa47647);
  for(const r of [.023,.026,.029])dye(turn(roll,p.paint,[0,h+.00002,0],
    [[r+.00016,0],[r,0]],25),0xc1b08f);
}
export function pencil(g,p,pos,yaw,c=0xad5d32){
  const o=group(g,'Wax pencil',pos,yaw);o.rotation.z=.00529;
  dye(peg(o,p.paint,[-.068,.003793,0],[.069,.003793,0],.00395,6),c);
  peg(o,p.light,[-.068,.003793,0],[-.079,.003793,0],.00395,6,.00094);
  peg(o,p.seal,[-.079,.003793,0],[-.081,.003793,0],.001,8,.0003);
  peg(o,p.bronze,[.062,.003793,0],[.067,.003793,0],.00412,8);
}
export function specimen(g,p){
  const under=group(g,'Inspection • work in progress',[.211,0,.205],.027);
  paint(under,p,0x2c5145,[0,.0029,0],[.512,.0058,.288],.00089);
  const o=group(under,'Cutting surface',[0,.00591,0]);
  const mat=new T.PlaneGeometry(.511,.287);
  mat.userData.lmPlane=[.511,.287];mat.userData.lmScale=12;
  add(o,mat,p.mat,[0,0,0],flat,'Bench rubber');
  const note=group(o,'Morning slip',[-.145,0,-.081],-.066);
  paint(note,p,0xccbd99,[0,.00027,0],[.152,.00054,.08]);
  grid(note,p.paper,8,5,(u,t)=>[(u-.5)*.152,.00064+.00053*u**6*t**3+
    .00132*(1-u)**6*(1-t)**5,(.5-t)*.08,...registerUV('receipt',u,t)],'Morning receipt');
  pencil(o,p,[.013,0,-.093],-.183,0x295c65);
  tape(o,p,[-.188,0,.071],0xe1d4b1);
  shears(o,p);cutting(o,p);fragments(o,p);
}

// A bundle lies on two lower stems. The paper sleeve follows the long
// direction of the bundle. A paper tag extends over the cord.
export function bundle(g,p,pos,yaw,key,seed){
  const o=group(g,'Bundle '+key,pos,yaw);
  const rand=rng(seed),r=.00416;
  for(let j=0;j<7;j++){
    const a=j*TAU/6+Math.PI/6;
    const y=r*(1+Math.sqrt(3)+(j===6?0:2*Math.sin(a+Math.PI/6)));
    const z=j===6?0:2*r*Math.cos(a+Math.PI/6);
    const x0=rand(-.17,-.126),x1=rand(.118,.168);
    const stem=dye(peg(o,p.bark,[x0,y,z],[x1,y,z],r,7,.00346),rand()<.5?0xefbb93:0xcaa78c);
    stem.geometry.attributes.uv.array.forEach((v,k,a)=>{if(k%2)a[k]=v+.13*j});
    if(j===2||j===3||j===6){
      for(const x of [x0+.021,x1-.043])dye(peg(o,p.paint,[x,y,z],[x+.009,y+.008,z],.0031,5,.00054),0x674324);
    }
  }
  grid(o,p.paper,1,8,(u,t)=>{
    const a=(t-.5)*1.85;
    return [(u-.5)*.069,.01139+.0131*Math.cos(a),-.0131*Math.sin(a),
      ...registerUV('slip'+key,u,t)];
  },'Bundle ticket');
  for(const x of [-.031,.031]){
    const sleeve=new T.CylinderGeometry(.01235,.01235,.007,12,1,true);
    dye(add(o,sleeve,p.paint,[x,.01235,0],[0,0,H]),0xd7b36c);
  }
  return o;
}

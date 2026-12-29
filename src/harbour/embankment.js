import * as T from 'three';
import {Y,rng,mix} from '../base/space.js';
import {group,box,ring,wire,cyl} from '../base/form.js';
import {COURT} from '../quay/address.js';
import {stair,ramp,deck,metric,segments,half,both,BANK} from './plan.js';

const low=-190,high=110.001;
const mast=[79.02,86.314];
const shoulder=COURT-.502;

export function retainingWall(K,m){
  const rand=rng(707899);
  for(const [a,b] of [[low,-164],[-89,high]]){
    segments(a,b,3.655,(u,l,j,n)=>{
      const width=l*metric(COURT);
      K.set(deck(u,BANK,0,COURT));
      K.box(m.concrete,0,-1.964,-.071,width+.007,3.548,.889,{tone:rand(.814,1.013)});
      K.box(m.limestone,0,-.195,-.248,width-.009,.382,.536,{tone:rand(.786,1.021)});
      K.box(m.cinder,0,-.393,-.285,width,.046,.515,{tone:.581,level:2});
      K.box(m.concrete,0,-2.946,-.099,width+.013,1.124,.852,{color:0x879687,level:1});
      for(const k of both){
        const x=k*width*.384;
        K.box(m.steelBlue,x,-.739,-.521,.103,.706,.035,{level:2});
        K.box(m.cinder,x,-1.079,-.54,.145,.073,.046,{level:3});
        for(const y of [-.544,-.818])K.peg(m.rubber,[x,y,-.526],[x,y,-.565],.028,{level:3,seg:6});
        K.box(m.limestone,k*width*.242,-.001,-.252,.49*width,.018,.511,{level:2,tone:rand(.716,.905)});
      }
      if(j%4===1){
        const x=width*.106;
        K.box(m.cinder,x,-1.047,-.54,.712,.493,.084,{level:2});
        K.box(m.seal,x,-1.038,-.583,.637,.342,.038,{level:2});
        for(let i=-5;i<=5;i++)K.box(m.sable,x+.055*i,-1.041,-.609,.024,.358,.041,{level:3});
        K.box(m.rail,x,-.841,-.598,.671,.045,.107,{level:3});
      }
    });
  }
  for(const x of [low,high]){
    K.set(deck(x,-125,0,COURT));
    K.box(m.cinder,0,-.115,.004,.177,.212,14.041);
    K.box(m.limestone,0,-.006,.011,.184,.023,14.022,{level:2});
  }
}
export function parapet(K,m){
  const sections=[[low,-164],[-89,stair.a+.12],[stair.b-.12,ramp.b+.071],[ramp.e-.08,mast[0]],[mast[1],high]];
  const repeat=1.813;
  for(const [a,b] of sections){
    segments(a,b,repeat,(x,l,j,n)=>{
      K.set(deck(x,BANK+.201,0,COURT));
      const span=l*metric(COURT);
      K.box(m.steelBlue,0,1.068,0,span+.004,.074,.072);
      // A palm cannot grip a square corner. The crown of the brass
      // extrusion rises out of a saddle, with movement joints over the
      // occasional oversize post. Leave the cylinder normals continuous.
      const r=.046,reach=(span-.001)*.5;
      K.peg(m.grip,[-reach,1.124,.002],[reach,1.124,.002],r,{level:1,seg:20});
      if(j>0&&j%5===0){
        const u=-span/2;
        K.peg(m.seal,[u-.038,1.124,.002],[u+.038,1.124,.002],r+.003,{level:2,seg:20});
        for(const q of both)K.peg(m.champagne,[u+q*.006,1.124,.002],[u+q*.036,1.124,.002],r+.005,
          {level:2,seg:20,tone:.827});
      }
      K.box(m.powder,0,.134,0,span+.004,.062,.066,{level:1});
      if(j%4===1)K.box(m.lamp,0,1.028,.016,.773,.012,.033,{level:2});
      // Fill the frame with stainless tension cables. A shadow line
      // near the deck keeps the eye on the edge at a low viewing angle.
      for(let k=0;k<8;k++)
        K.box(m.rail,0,.243+k*.099,0,span-.035,.009,.014,{level:3,tone:.812});
      for(const x of (j===n-1?[-span*.5,span*.5]:[-span*.5])){
        K.box(m.steelBlue,x,.557,0,.078,1.113,.091,{level:1});
        K.box(m.rail,x,.108,0,.131,.194,.137,{tone:.684,level:2});
        K.box(m.powder,x,.026,0,.171,.047,.211,{level:2});
        for(const s of both)K.post(m.champagne,x,.053,s*.087,.011,.017,{level:4,seg:6});
      }
    });
    K.set(deck((a+b)/2,BANK+.201,0,COURT));
    K.block(0,.568,0,b-a,1.159,.127);
  }
}

export function lifePreserver(g,m){
  const r=group(g,'Throw ring',[0,1.334,.074]);
  const orange=m.ochre.clone();orange.color.setHex(0xe4571b);
  orange.roughness=.533;orange.metalness=.036;
  const reflective=m.cream.clone();reflective.color.setHex(0xede8dc);
  const rad=.286;
  ring(r,orange,[0,0,0],rad,.071,[0,0,0],64);
  for(let i=0;i<4;i++){
    const a=i*half+.645;
    const mesh=new T.Mesh(new T.TorusGeometry(rad,.073,14,8,.312),reflective);
    mesh.rotation.z=a;r.add(mesh);
    const from=a+.156,to=from+Math.PI*.5;
    const path=[];
    for(let j=0;j<=10;j++){
      const t=j*.1,angle=mix(from,to,t);
      const b=.341+.061*Math.sin(t*Math.PI);
      path.push([b*Math.cos(angle),b*Math.sin(angle),.006]);
    }
    wire(r,m.hessian,path,.011,6,14);
  }
  for(const s of both){
    box(g,m.rail,[s*.233,.838,0],[.053,.243,.045],.004);
    box(g,m.steelBlue,[s*.234,1.041,.056],[.054,.055,.174],.006);
  }
  box(g,m.steelBlue,[0,1.093,0],[.071,2.016,.082],.004);
  box(g,m.oil,[0,.043,0],[.274,.086,.19],.007);
}

export function seaMarks(app,K,words){
  const {m}=app.quay;
  for(const x of [-153,-71,-28,4.72,55.922,93.303]){
    if(x< -89)continue;
    const base=deck(x,-131.481,0,COURT);
    K.set(base);
    K.block(0,.946,0,.739,2.094,.298);
    lifePreserver(base.align(group(words,'Rescue post')),m);
    K.box(m.powder,0,1.963,.031,.617,.302,.084,{level:2});
    K.box(m.ochre,0,1.948,.079,.561,.217,.019,{level:2});
    K.box(m.cream,0,1.948,.091,.149,.044,.011,{level:3});
    K.box(m.cream,0,1.948,.091,.048,.143,.011,{level:3});
  }
}


import * as T from 'three';
import {bend,rng} from '../base/space.js';
import {stock} from './streets/batch.js';
import {market} from './streets/market.js';

const dark=0x474743,ivory=0xeee4d2;
const sides=[-1,1];
function residences(app,{add,shade,base},r){
  const bay=8.81;
  for(let i=3;i<=19;i++){
    const y=54+(i-17)*3.36;
    for(let j=-3;j<=3;j++){
      if(i===17&&!j)continue;
      const x=j*bay,front=i===18&&Math.abs(j)<2?-5.66:-6.65;
      const half=i===17&&Math.abs(j)===1;
      const rearWidth=half?bay-1.17:bay;
      const rearX=half?x+.585*j:x;
      add('stone',ivory,x,y-.18,-.28,bay,.34,9.18);
      add('stone',0xc0b7a7,x,y+1.46,.29,bay-.015,3.08,7.93);
      add('glass',r()<.54?0x465358:0x576669,x,y+1.46,-3.748,bay-.25,2.97,.167);
      for(let k=-2;k<=2;k++)
        add('metal',dark,x+k*1.46,y+1.46,-3.845,.058,2.96,.08);
      if(r()<.68){
        const h=r(.48,2.77);
        add('wood',r()<.5?0xd6ccae:0xa7afac,x+r(-2.4,2.4),y+2.92-h/2,-3.869,r(1.48,3.66),h,.04);
      }
      add('stone',ivory,x,y-.16,(front-4.8)/2,bay,.31,-4.8-front);
      add('stone',ivory,x-4.29,y+1.48,-4.75,.23,3.12,2.14);
      add('metal',dark,x,y+1.043,front+.127,bay-.016,.079,.094);
      add('glass',r()<.43?0x768a89:0x8c9c98,x,y+.527,front+.13,bay-.069,.99,.065);
      if(r()<.41){
        add('stone',0xd8d1c0,x,y+.32,front+.23,bay-.073,.69,.45);
        add('wood',0x879570,x,y+.706,front+.26,bay-.48,.113,.334);
      }
      if(r()<.31)for(let k=0;k<7;k++)
        add('wood',0xa08266,x+2.46+k*.235,y+1.474,front+.32,.12,3.02,.15);
      add('stone',0xc9c7bc,rearX,y-.17,6.312,rearWidth,.329,4.034);
      add('stone',0xaca696,rearX,y+.416,8.13,rearWidth,.84,.3);
      add('metal',0x665951,rearX,y+1.03,8.13,rearWidth,.096,.14);
      add('wood',0x9b8274,x+1.82,y+1.12,4.247,1.21,2.27,.18);
      if(r()<.45)add('lamp',ivory,rearX,y+2.917,5.81,1.7,.074,.122);
    }
  }
  for(const j of [-3.5,-2.5,-1.5,-.5,.5,1.5,2.5,3.5]){
    const x=j*bay;
    for(const z of [-5.76,1,7.36]){
      add('stone',0xdad8d0,x,3.079,z,.631,6.18,.718);
      add('metal',0x635951,x,.426+(x*x/5120),z,.651,.64,.739);
      add('stone',ivory,x,5.643,z,.89,.68,1.05);
      app.barriers.box(x,z,.657,.74);
      shade(x,z,1.74,1.71);
    }
    add('stone',0xdad8d0,x,5.823,.87,.63,.53,14.66);
  }
  for(const z of [-5.76,1,7.36])add('stone',0xbeb4a8,0,5.75,z,61.66,.52,.62);
  add('stone',ivory,0,63.92,.81,61.91,.376,15.12);
  for(const s of sides){
    add('stone',ivory,s*30.86,34.86,.653,.36,58.25,14.35);
    add('stone',ivory,0,64.48,.81+s*7.42,61.91,.83,.187);
    for(let i=0;i<4;i++){
      const x=s*(8.93+i*5.92);
      add('metal',0x948b79,x,64.87,.09,4,1.56,3.77);
      for(let k=-3;k<=3;k++)
        add('metal',dark,x,64.85+.19*k,-1.837,3.47,.105,.163);
    }
  }
}

function district(app,{add,base,shade},r){
  // Heights stagger across the retained service spine. Deep outriggers
  // terminate each curtain wall at an opaque stair and rain-water core.
  for(const z of [0,54,113]){
    for(let n=-3;n<=3;n++){
      if(!z&&!n)continue;
      const x=n*61+(z===54?17:0)+r(-5,5),w=3.4*Math.floor(r(6,13)),d=z===0?13.6:20.4;
      const levels=Math.floor(r(6,23)),h=levels*3.36;
      const tint=[0xf0e6d0,0xd3b59e,0xd4d6cc,0xb1b6b3][Math.floor(r(0,4))];
      base(x,'district'+z);
      add('sash',tint,x,h/2+3.37,z,w,h,d);
      add('glass',0x455354,x,1.6,z,w-.66,3.57,d-.73);
      add('stone',0xbcb3a3,x,3.25,z,w+2.18,.48,d+3.29);
      add('stone',tint,x,h+3.51,z,w+.85,.72,d+.9);
      add('metal',0x94897b,x-2,h+4.87,z,w*.56,2.18,d*.57);
      add('stone',tint,x+w*.38,h*.5+2.24,z,4.21,h+4.66,d+.87);
      for(let i=0;i<levels;i++){
        const y=3.423+i*3.36;
        if(i%4===2||!n)add('stone',tint,x,y,z,w+.74,.41,d+1.95);
        if(r()<.52){
          const a=x+r(-.38,.23)*w;
          add('lamp',0x877358,a,y+1.44,z-d/2-.053,r(1.4,3.56),1.82,.125);
        }
      }
      for(let i=-2;i<=2;i++){
        const a=x+w*.224*i;
        add('stone',tint,a,1.566,z,.47,3.34,d+.13);
        if(n%2)add('stone',tint,a,3.34+h/2,z-d/2,.34,h,.79);
      }
      app.barriers.box(x,z,w-.57,d+.14,-1,h+4.4);
      for(let i=-1;i<=1;i++)shade(x+i*w*.333,z,.52*w,d+6,.144);
    }
  }
}

function promenade({root,slate}){
  // The apron and the crossing paths follow the same radius as pedestrian
  // support. Thin joints in the pavers expose the deeper bedding course.
  const points=[],normals=[],uv=[],colors=[],idx=[];
  const c=new T.Color(),r=rng(994);
  function slab(x1,x2,z1,z2,y,tint){
    const i=points.length/3;
    c.set(tint);
    for(const [x,z] of [[x1,z1],[x1,z2],[x2,z2],[x2,z1]]){
      points.push(x,y,z);normals.push(0,1,0);uv.push(x,z);
      colors.push(c.r,c.g,c.b);
    }
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  for(let i=-72;i<72;i++){
    const x=i*3;
    for(const [a,b] of [[-11,14],[38,69],[95,132],[-33,-29],[-115,-109]]){
      slab(x,x+3,a,b,.127,0xb6afa1);
    }
    if(i>=-9&&i<9)slab(x,x+3,-29,-11,.127,0xa49b8c);
    if(i>=-1&&i<1){
      slab(x,x+3,-109,-33,.128,0xe1d5bf);
      slab(x,x+3,14,38,.128,0xd1c6b4);
      slab(x,x+3,69,95,.128,0xd1c6b4);
    }
  }
  for(let i=-21;i<21;i++)for(let j=-31;j<12;j++){
    const x=i*1.2,z=j*.91;
    const tint=Math.abs(x+.6)>3.5&&Math.abs(x+.6)<4.5?0x8c7868:
      [0xe1d7c5,0xe6dbca,0xded6c7,0xd3cebf][Math.floor(r(0,4))];
    slab(x+.006,x+1.194,z+.006,z+.904,.137,tint);
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(idx);
  for(const [k,data,len] of [['position',points,3],['normal',normals,3],['uv',uv,2],['color',colors,3]])
    geo.setAttribute(k,new T.Float32BufferAttribute(data,len));
  const floor=new T.Mesh(bend(geo),slate);
  floor.name='Cut paving • Tamarind';floor.receiveShadow=true;root.add(floor);
}

export function buildStreets(app){
  const kit=stock(app),r=rng(929773);
  residences(app,kit,r);
  district(app,kit,r);
  promenade(kit);
  market(app,kit,r);
  return kit.finish();
}

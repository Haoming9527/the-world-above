import * as T from 'three';
import {furniture} from './garden.js';
import {mix,clamp,smooth} from '../base/space.js';
import {S,Z,sides,station,absolute} from './route.js';
import {section,coat} from './form.js';

export const shoreName='North landing';
const face=coat(0xe6dfce,.773),stain=coat(0x585842,.836);
export const apronWidth=t=>8.258-6.258*clamp((t-211.5)/4.5,0,1);
const xs=(a,b)=>Array.from({length:19},(_,i)=>mix(a,b,i/18));
const rest=.119;

export function landingHeight(height,t,x){
  // The surveyed path includes a nominal pavement allowance. Blend
  // towards its actual final profile and avoid following the isolated
  // hollow under the toe of the last flagstone.
  if(t<=211.5)return rest;
  const toe=height(S+clamp(x,-2,2),Z(218))+.0035;
  return mix(rest,toe,smooth(211.5,218,t));
}

function paving({app,stone,court}){
  const height=app.land.height;
  const H=(t,x)=>landingHeight(height,t,x);
  const width=apronWidth(200),v=new T.Vector3();
  const perimeter=new Set();
  const surface=(a,b,n,tint)=>{
    const rows=Array.from({length:n+1},(_,i)=>mix(a,b,i/n));
    const columns=b<=211.5?16:36;
    for(let j=0;j<rows.length;j++){
      const t=rows[j],w=apronWidth(t);
      perimeter.add(t);
      for(let i=0;i<=columns;i++){
        const x=mix(-w,w,i/columns);
        const c=court.positions.length/3;
        const shade=1-.08*Math.max(0,1-(t-200)/.69);
        court.vertex(absolute(t,x,H(t,x),v),S+x,Z(t),tint,shade);
        court.finish[c*4]=x;court.finish[c*4+1]=t;
        if(i>0&&j>0){
          const prev=c-columns-1;
          court.indices.push(prev-1,prev,c-1,c-1,prev,c);
        }
      }
    }
  };
  surface(200,200.53,1,coat(0xdcd5c1));
  surface(200.53,205.3,5,coat(0xf8f4e7));
  surface(205.3,205.53,1,coat(0xe8decd));
  surface(205.53,211.5,6,coat(0xfaf5ec));
  surface(211.5,215.5,13,coat(0xf2efe2));
  surface(215.5,216,2,coat(0xf2efe2));
  surface(216,218,6,coat(0xe8e4da));
  const rows=[...perimeter];
  for(const side of sides){
    stone.sweep(rows,t=>{
      const x=side*apronWidth(t);
      return [[x,H(t,x),0],[x,-.124,.251]];
    },face,{reverse:side<0});
  }
  const north=xs(-2,2);
  for(let i=1;i<north.length;i++){
    const x0=north[i-1],x1=north[i];
    const k=stone.positions.length/3;
    for(const y of [0,1])for(const x of [x0,x1]){
      const h=y?-.13:H(218,x);
      stone.vertex(absolute(218,x,h,v),x,h,face);
    }
    stone.indices.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  for(const side of sides){
    const lower=199.37,upper=200;
    const line=(from,to,at,toH,tone)=>{
      stone.sweep([from,to],t=>section([[side*3.974,at],[side*3.974,toH],
        [side*width,toH],[side*width,at],[side*3.974,at]]),tone,{reverse:side<0,caps:true});
    };
    line(lower,upper,-5.56,-2.047,stain);
    line(lower,upper,-2.047,-.035,face);
    line(199.295,upper,-.074,.113,face);
    stone.sweep([200,200.131],()=>section([[side*2.834,-.58],[side*2.834,rest-.008],
      [side*width,rest-.008],[side*width,-.58],[side*2.834,-.58]]),face,
      {reverse:side<0,caps:true});
  }
  app.ward.access.register(S-width,S+width,Z(218),Z(200),(s,z)=>{
    const t=station(z),x=s-S;
    if(Math.abs(x)>apronWidth(t)+.001)return -Infinity;
    return H(t,x);
  },shoreName,'concrete',2);
}

function edgeFence({app,k,f}){
  for(const side of sides){
    const a=3.604,b=8.189,length=b-a,x=(a+b)*.5;
    k.origin(S+side*x,rest,Z(200.086));
    k.box(f.zinc,0,1.16,0,length+.099,.074,.115,{level:1});
    k.box(f.bronze,0,1.195,0,length+.103,.023,.117,{level:2});
    k.box(f.graphite,0,.132,0,length+.029,.043,.066,{level:2});
    for(let i=0;i<=44;i++){
      const post=i%11===0;
      k.box(post?f.zinc:f.flange,length*(i/44-.5),.593,0,
        post?.076:.011,post?1.161:1.072,post?.082:.034,{level:post?1:2});
      if(post)k.box(f.graphite,length*(i/44-.5),.031,0,.158,.066,.136,{level:2});
    }
    app.barriers.box(S+side*x,Z(200.086),length+.145,.133,-.2,1.34);
  }
}

export function landing(ctx){
  paving(ctx);
  edgeFence(ctx);
  return furniture(ctx);
}

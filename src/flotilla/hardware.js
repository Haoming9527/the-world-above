import { m, sides, tau, halfPi } from './yard.js';
import { mix } from '../base/space.js';

// Double bitt with rounded horns, welded footplate and four anchor studs.
export function cleat(yard,x,y,z,scale=1){
  const S=scale;
  yard.box(m.iron,[x,y+.018*S,z],[.39*S,.036*S,.19*S],.009*S);
  for(const d of sides){
    const a=x+d*.105*S;
    yard.rod(m.alloy,[a,y+.028*S,z],[a,y+.17*S,z],.052*S,12,.044*S);
    if(yard.fine)for(const e of sides){
      const b=z+e*.064*S,c=x+d*.163*S;
      yard.rod(m.bright,[c,y+.033*S,b],[c,y+.054*S,b],.015*S,6);
    }
  }
  yard.rod(m.alloy,[x-.27*S,y+.17*S,z],[x+.27*S,y+.17*S,z],.049*S,12);
}

export function lifebuoy(yard,x,y,z,side){
  const c=[x,y,z];
  const radius=.295,thickness=.075;
  if(!yard.fine){
    yard.ring(m.ring,c,radius,thickness,[0,0,0],0,tau,18,5);
    return;
  }
  yard.ring(m.ring,c,radius,thickness,[0,0,0],0,tau,48,11);
  const loop=[];
  for(let i=0;i<4;i++){
    const a=(i+.5)*halfPi;
    yard.ring(m.tape,c,radius,thickness+.002,[0,0,0],a-.123,.246,4,11);
    for(const offset of [0,.25,.5,.75]){
      const t=a+offset*halfPi,r=.366+.052*Math.sin(offset*Math.PI);
      loop.push([x+r*Math.cos(t),y+r*Math.sin(t),z+side*.019]);
    }
  }
  yard.wire(m.rope,loop,.009,48,6,true);
  for(const d of sides){
    yard.box(m.alloy,[x+d*.235,y-.125,z-side*.081],[.052,.45,.022],.006);
    yard.box(m.alloy,[x+d*.235,y-.259,z],[.052,.03,.20],.009);
  }
}

export function rail(yard,points,{height=1.04,levels=[.33,.66],tube=m.bright,cap=m.wood,r=.027,gauge=.034}={}){
  if(!yard.close)return;
  const list=[];
  for(let i=1;i<points.length;i++){
    const [ax,ay,az]=points[i-1],[bx,by,bz]=points[i];
    const count=yard.fine?Math.ceil(Math.hypot(bx-ax,bz-az)/1.25):1;
    for(let j=0;j<count;j++){
      const f=j/count;
      list.push([mix(ax,bx,f),mix(ay,by,f),mix(az,bz,f)]);
    }
  }
  list.push(points.at(-1));
  for(let i=0;i<list.length;i++){
    const [x,y,z]=list[i];
    yard.rod(tube,[x,y,z],[x,y+height,z],r,0,r*.81,false);
    if(yard.fine){
      yard.rod(m.iron,[x,y,z],[x,y+.027,z],r*2.28,10);
      yard.rod(m.alloy,[x,y+.021,z],[x,y+.116,z],r*1.35,9,r*1.2);
    }
    if(i===0)continue;
    const [a,b,c]=list[i-1];
    yard.rod(cap,[a,b+height,c],[x,y+height,z],gauge,yard.fine?16:6,gauge,true);
    if(yard.fine){
      for(const f of levels){
        const h=f*height;
        yard.rod(tube,[a,b+h,c],[x,y+h,z],.012,7,.012,false);
      }
      yard.rod(m.alloy,[x,y+height-.057,z],[x,y+height-.029,z],gauge*1.19,10);
      const dx=x-a,dz=z-c;
      const len=Math.hypot(dx,dz);
      for(const k of [0,1]){
        const t=k===0?0:1;
        const step=(k===0?1:-1)*.056/len;
        if((i===1&&k===0)||(k===1&&i===list.length-1)){
          yard.rod(m.bright,[a+dx*t,b+height,c+dz*t],[a+dx*(t+step),b+height,c+dz*(t+step)],gauge*1.013,16);
        }
      }
    }
  }
}

export function vent(yard,x,y,z,w,h,side,count=7,alongX=false){
  const plate=(mat,level,offset,width,height,depth,radius,slant=0)=>{
    if(alongX)yard.box(mat,[x+side*offset,level,z],[depth,height,width],radius,[0,0,side*slant]);
    else yard.box(mat,[x,level,z+side*offset],[width,height,depth],radius,[-side*slant,0,0]);
  };
  plate(m.vent,y,0,w,h,.036,.017);
  if(!yard.fine)return;
  for(let i=1;i<=count;i++){
    plate(m.iron,y+h*(i/(count+1)-.5),.022,w*.95,h/(count+1)*.52,.028,0,.44);
  }
}

export function mast(yard,x,y,z,height){
  const top=y+height;
  yard.rod(m.alloy,[x,y,z],[x,top-.105,z],.047,10,.031);
  yard.rod(m.gasket,[x,top-.147,z],[x,top-.091,z],.081,12);
  yard.rod(m.headlight,[x,top-.094,z],[x,top-.024,z],.064,12);
  yard.rod(m.alloy,[x,top-.03,z],[x,top,z],.072,12);
  if(!yard.fine)return;
  yard.rod(m.iron,[x,y,z],[x,y+.081,z],.14,14,.103);
  for(const d of sides){
    yard.rod(m.bright,[x-.21,y,z+d*.205],[x,y+height*.48,z],.014,7);
  }
}

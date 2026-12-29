import {handrail,tie,stairRail} from './grip.js';
import {mix,clamp} from '../../../base/space.js';

// Left and right share the same springing, opposite the numbered pier.
// Lower flight is from the market lane. The uphill flights are separated
// by a flat rest at the older retaining berm.
export const crossing=104.62,half=.982;

export function crossingPlan(r,sign){
  const base=r.shz(crossing).h;
  const rows=[],rail=[];
  let d=1.197,h=0;
  function to(next,end=h){
    if(next<=d+.0001)return;
    const n=Math.ceil((next-d)/1.26);
    for(let i=0;i<n;i++)rows.push({a:mix(d,next,i/n),b:mix(d,next,(i+1)/n),
      low:mix(h,end,i/n),high:mix(h,end,(i+1)/n)});
    d=next;h=end;
    rail.push([d,h]);
  }
  function flight(start,count,tread,finish){
    const step=(finish-base-h)/count;
    to(start);
    for(let i=0;i<count;i++){
      h+=step;
      rows.push({a:d,b:d+tread,low:h,high:h});
      d+=tread;
    }
    rail.push([d,h]);
  }
  rail.push([d,h]);
  if(sign>0){
    flight(3.089,24,.299,.566);
    to(10.431);
  }else{
    flight(5.94,13,.362,5.854);
    to(22.849,5.841-base);
    flight(23.63,15,.373,7.976);
    to(42.32,8.001-base);
    to(49.18,7.948-base);
    to(56.15,8.027-base);
  }
  return {rows,rail,length:d,sign};
}

export function camber(q,x){
  return .068*x*clamp((-q-49.18)/6.97,0,1);
}
export function crossSupport({barriers,ward:{access}},r,exclude){
  const line=r.spans.find(s=>s.u<crossing&&s.u+s.L>crossing);
  const angle=-Math.atan2(-line.x,line.y);
  const x=crossing;
  for(const sign of [-1,1]){
    const {rows,rail,length}=crossingPlan(r,sign);
    const middle=r.shz(x,sign*(length+1.197)*.5);
    exclude.push({s:middle.s,z:middle.z,width:length-1.197,depth:half*2,angle,pad:.059});
    for(const row of rows){
      const {a,b,low,high}=row;
      const distance=.5*(a+b);
      const extent=half+.5*(b-a);
      const mid=r.shz(x,sign*distance);
      const rad=extent+.014;
      access.register(mid.s-rad,mid.s+rad,mid.z-rad,mid.z+rad,
        (s,z)=>{
          const ds=s-line.s,dz=z-line.z;
          const q=dz*line.x-ds*line.y;
          const d=sign*q;
          if(d<a-.0001||d>b+.0001)return -Infinity;
          const f=(ds*line.x+dz*line.y-q*line.a)/(line.L+q*(line.b-line.a));
          const u=line.u+f*line.L;
          if(Math.abs(u-x)>half+.0001)return -Infinity;
          return line.h+f*line.delta+mix(low,high,(d-a)/(b-a))+camber(q,u-x);
        },'Viaduct steps','concrete',2);
    }
    for(let i=1;i<rail.length;i++){
      const [a,h]=rail[i-1],[b,y]=rail[i];
      for(const side of [-1,1]){
        const p=r.shz(x+(half-.085)*side,sign*a,h);
        const v=r.shz(x+(half-.085)*side,sign*b,y);
        const ds=v.s-p.s,dz=v.z-p.z;
        barriers.box((v.s+p.s)*.5,(v.z+p.z)*.5,Math.hypot(ds,dz)+.009,.167,
          Math.min(p.h,v.h)-1.31,Math.max(p.h,v.h)+1.073,-Math.atan2(dz,ds));
      }
    }
  }
}

// All heights relative to common access datum. Each nosing faces the
// lower run. Its pale anti-slip insert is held inside the concrete lip.
export function stairwork(b,r,m,cap){
  for(const sign of [-1,1]){
    const {rows,rail}=crossingPlan(r,sign);
    const axis={point(d,x,h,p){r.point(crossing-sign*x,sign*d,h+camber(sign*d,-sign*x),p)}};
    b.r=axis;
    let last=0;
    const starting=rows[0].a;
    for(const {a,b:end,low,high} of rows){
      if(Math.abs(last-low)>.0001)cap(b,axis,m.stone,a,-half,half,last<low,Math.min(last,low),Math.max(last,low),0xb0a598);
      const tread=(end-a)<.4&&Math.abs(low-high)<.0001;
      const list=[a,end];
      const top=d=>mix(low,high,(d-a)/(end-a));
      if(tread&&end-a>.28){
        const first=sign>0?end-.049:a;
        const last=first+.049;
        const stone=sign>0?[a,first]:[last,end];
        b.strip(m.stone,stone,[-half,low,0],[half,low,1.964],0xd0c6b5);
        b.strip(m.stone,[first,last],[-half,low,-half],[half,low,half],0xfaf6e3);
      }else b.strip(m.stone,list,[-half,top,0],[half,top,1.964],0xd2c5b6);
      last=high;
    }
    const end=rows[rows.length-1].b;
    cap(b,axis,m.stone,end,-half,half,false,last-.643,last,0xbeb6ab);
    // The coping follows the line of the pitches. The open steel
    // guard above it is built in the same local normal section.
    const tube=stairRail(rail);
    for(const side of [-1,1]){
      const opt={reverse:side<0};
      const edge=side*half,inside=side*(half-.166),centre=side*(half-.076);
      const low=centre-.036*side,high=centre+.036*side;
      const capHeight=d=>tube.grade(d)+tie;
      b.section(m.iron,tube.rows,[
        [low,d=>capHeight(d)-.054,.09,.637],[low,d=>capHeight(d)-.009,.135],
        [low+side*.009,capHeight,.144],[high-side*.009,capHeight,.198],
        [high,d=>capHeight(d)-.009,.207],[high,d=>capHeight(d)-.054,.252,.842],
        [low,d=>capHeight(d)-.054,.324,.622]
      ],0x395f52,opt);
      handrail(b,m.iron,centre,tube.rows,tube.grade,true);
      for(const at of [starting,end]){
        const s=at===starting?1:-1;
        cap(b,axis,m.iron,at,centre-.036,centre+.036,s>0,capHeight(at)-.054,capHeight(at)-.002,0x315142);
        const post=[at+s*.09,at+s*.154].sort((a,b)=>a-b);
        const lo=centre-.031,hi=centre+.031;
        const foot=d=>tube.grade(d)+.378;
        const head=d=>capHeight(d)-.011;
        b.section(m.iron,post,[
          [lo,foot,.392],[lo,head,.895],[hi,head,.972],[hi,foot,.434],[lo,foot,.392]
        ],0x3c655a);
        for(const d of post)cap(b,axis,m.iron,d,lo,hi,d===post[0],foot(d),head(d),0x365e56);
      }
      for(let i=1;i<rail.length;i++){
        const [a,h]=rail[i-1],[end,y]=rail[i];
        const grade=d=>mix(h,y,(d-a)/(end-a));
        const c=(p,y,uv=y,t=1)=>[p,q=>grade(q)+y,uv,t];
        const count=Math.ceil((end-a)/1.054);
        const strip=Array.from({length:count+1},(_,j)=>mix(a,end,j/count));
        b.section(m.stone,strip,[
          c(inside,-.196,3.804,.492),c(inside,.382,4.382,.941),
          c(edge,.382),c(edge,-1.629,-1.629,.566)
        ],0xdcd3c7,opt);
        b.section(m.iron,strip,[
          c(inside,.382),c(inside,.419),c(edge,.419),c(edge,.382)
        ],0x41665b,opt);
        const n=Math.ceil((end-a)/.109);
        for(let j=0;j<n;j++){
          const d=mix(a,end,(j+.5)/n);
          if(Math.abs(d-starting-.122)<.061||Math.abs(d-rows.at(-1).b+.122)<.061)continue;
          const t=j%13===0?.026:.011;
          const lo=centre-.021,hi=centre+.021;
          const two=[d-t,d+t];
          b.strip(m.iron,two,[lo,u=>grade(u)+.414,.414],[lo,u=>capHeight(u)-.044,.887],0x3e6358);
          b.strip(m.iron,two,[hi,u=>capHeight(u)-.044,.887],[hi,u=>grade(u)+.414,.414],0x497164);
          for(const p of two)cap(b,axis,m.iron,p,lo,hi,p===two[0],grade(p)+.414,capHeight(p)-.044,0x2e4d44);
        }
        for(const at of [a,end]){
          const y=grade(at);
          if(at===starting||at===rows[rows.length-1].b){
            cap(b,axis,m.stone,at,Math.min(inside,edge),Math.max(inside,edge),at===a,y-.235,y+.419,0xcfc6b5);

          }
        }
      }
    }
  }
  b.r=r;
}


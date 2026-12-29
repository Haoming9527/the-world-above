import {bearings} from './alignment.js';

const sides=[-1,1];
const trim={level:3},close={level:4};
const caps={level:3,seg:12},bolt={seg:6,level:4};

// The river centre is kept clear. All the service pipes sit within the
// girder depth. Each transverse rib frames the next inspection panel.
function drains(r,f,k,seats){
  const start=9.92,end=r.length-9.92,w=r.radius;
  const rows=r.cuts(start,end,4.35);
  for(const side of sides){
    const q=side*w*.748;
    for(let i=1;i<rows.length;i++){
      const t=rows[i-1],v=rows[i],rise=r.h(v,q)-r.h(t,q);
      k.set(r.frame(t,q)).peg(f.grit,[-.014,-1.303,0],[v-t+.014,-1.303+rise,0],.092,caps);
    }
    for(let j=4;j*3+.325<end;j++){
      const t=j*3+.325;
      k.set(r.frame(t,q));
      k.peg(f.char,[-.045,-1.303,0],[.045,-1.303,0],.117,caps);
      k.box(f.paint,0,-1.187,0,.085,.199,.11,trim);
      if(j%2===0){
        k.box(f.char,0,-1.34,-side*.135,.111,.131,.149,trim);
        k.post(f.gold,0,-1.403,-side*.176,.021,.021,bolt);
      }
    }
  }
  for(let j=3;j*6+.325<end;j++){
    const t=j*6+.325;
    if(seats.some(s=>Math.abs(s-t)<1.06))continue;
    k.set(r.frame(t)).detail(2);
    k.box(f.char,0,-1.507,0,.212,.119,1.25*w);
    k.box(f.paint,0,-1.574,0,.257,.038,1.243*w,trim);
    // The lower return spreads load into the inclined main web.
    for(const side of sides){
      const depth=w*.372;
      const pitch=-side*Math.atan2(.945,depth);
      k.box(f.paint,0,-1.039,side*w*.81,.196,.116,Math.hypot(.945,depth),
        {rot:[pitch,0,0],level:3});
      for(const z of [w*.492,w*.569])
        k.post(f.grit,0,-1.605,side*z,.026,.044,bolt);
    }
  }
}

function shoe(r,t,f,k){
  const w=r.radius;
  const height=r.grade(t),depth=height-r.surveyed(t)+.7;
  if(depth<3.55)return;
  k.set(r.frame(t));
  const os=w*.49,cap=-1.947,top=-Math.min(depth-.29,4.28);
  const d=w*.69+.66,dx=2.045;
  k.box(f.char,0,top-.17,0,dx+.108,.068,d+.112,trim);
  k.box(f.copper,0,top+.094,0,dx+.148,.041,d+.178,trim);
  k.box(f.paint,0,cap+.167,0,1.611,.081,w*1.377,trim);
  for(const side of sides){
    const dz=side*(os-w*.219),dy=cap-top;
    const armLength=Math.hypot(dy,dz),c=dy/armLength,s=dz/armLength;
    const y=(top+cap)/2,z=side*os-dz*.5;
    const rot=[Math.atan2(dz,dy),0,0];
    for(const face of sides){
      const sideplate=face*.193;
      k.box(f.char,0,y-s*sideplate,z+c*sideplate,1.333,armLength-.169,.052,{rot,level:2});
      k.box(f.paint,face*.619,y,z,.033,armLength*.551,.362,{rot,level:3});
      for(const v of [-.212,-.109,.109,.212]){
        for(const a of [-.121,.121]){
          const yu=c*v*armLength-s*a+y,zu=s*v*armLength+c*a+z;
          k.post(f.grit,face*.648,yu,zu,.026,.042,{...bolt,rot:[0,0,Math.PI*.5]});
        }
      }
    }
    // Compressible bearing, retainer clips and exposed locking nuts.
    k.box(f.char,0,-1.551,side*os,1.27,.129,.941,trim);
    for(const x of sides){
      k.box(f.grit,x*.622,-1.633,side*os,.069,.208,.884,trim);
      for(const off of [-.309,.309])
        k.post(f.gold,x*.656,-1.633,side*os+off,.032,.061,{...bolt,rot:[0,0,Math.PI*.5]});
    }
  }
  if(r.surveyed(t)>=-2.53)return;
  const tide=-2.5-height;
  // Sacrificial rubber fenders sit on a dark splash-water plinth. Short
  // enamelled staffs at the opening show the water level in decimetres.
  const main=Math.min(...r.clear.map(x=>Math.abs(t-x)))<2;
  k.box(f.grit,0,tide+.435,0,dx+.014,.113,d+.018,{level:3,tone:.568});
  for(const sign of sides){
    const z=sign*(d*.5+.367);
    for(const x of [-.686,.686]){
      k.box(f.pad,x,tide+.742,z+sign*.134,.226,.943,.071,trim);
      k.box(f.marker,x,tide+.839,z+sign*.169,.231,.189,.024,trim);
      k.box(f.chalk,x,tide+.982,z+sign*.168,.231,.066,.018,trim);
      k.box(f.copper,x,tide+1.206,z,.276,.055,.298,trim);
      for(const y of [.404,1.117])
        k.post(f.grit,x,tide+y,z+sign*.183,.039,.051,{...bolt,rot:[Math.PI*.5,0,0]});
    }
    k.box(f.char,0,tide+1.057,z-sign*.198,1.763,.131,.189,trim);
    if(!main)continue;
    const plane=sign*(d*.5+.034);
    k.box(f.char,0,tide+1.61,plane,.253,2.179,.094,trim);
    k.box(f.chalk,0,tide+1.61,plane+sign*.052,.214,2.115,.029,trim);
    for(let i=6;i<=26;i++){
      const size=i%5===0?.194:.108,x=i%5===0?0:-.044;
      k.box(i%10===0?f.marker:f.char,x,tide+i*.1,plane+sign*.069,size,.041,.011,close);
    }
    // A shielded navigation light faces each approach to the open span.
    const face=sign*w*.669;
    k.box(f.char,0,cap-.162,face,.416,.379,.409,trim);
    k.box(f.lamp,0,cap-.167,face+sign*.201,.309,.171,.067,trim);
    k.box(f.paint,0,cap-.058,face+sign*.156,.48,.053,.393,trim);
  }
  if(!main)return;
  // One service ladder per side of the channel. It is mounted on the back
  // of the pier where a maintenance launch sits outside the ferry opening.
  const sign=t<r.clear[0]?-1:1;
  const x=sign*(dx*.5+.243),z=-d*.16;
  const first=tide+.13;
  for(const j of sides){
    const a=z+j*.253;
    k.peg(f.grit,[x,first-.414,a],[x,top+.65,a],.035,caps);
    for(const y of [first+.58,top-1.43,top-.35])k.peg(f.char,[x,y,a],[x-sign*.376,y,a],.034,caps);
    k.peg(f.grit,[x,top+.65,a],[x-sign*.461,top+.65,a],.035,caps);
    k.peg(f.grit,[x-sign*.461,top+.65,a],[x-sign*.461,top,a],.035,caps);
  }
  for(let y=first;y<top;y+=.3048)
    k.peg(f.grit,[x,y,z-.256],[x,y,z+.256],.022,caps);
}

export function services(r,f,k){
  if(r.ramp)return;
  const seats=bearings(r);
  drains(r,f,k,seats);
  for(const t of seats)shoe(r,t,f,k);
}

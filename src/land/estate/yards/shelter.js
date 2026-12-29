import {Course,side,stone,cap,rail,timber,oxidised,foliage} from './course.js';
import {finish as f} from './finishes.js';
import {rng} from '../../../base/space.js';

function seat(q,e,w,z,y=.458){
  const i=e.colour;
  const wood=timber[i],iron=rail[i];
  const back=z-.236;
  const n=Math.max(2,Math.round((w-.294)/1.511)+1);
  for(let j=0;j<n;j++){
    const x=(w-.304)*(j/(n-1)-.5),foot=q.terrain(x,z);
    const h=foot-.094;
    q.box(f.iron,iron,x,(y+h-.065)*.5,z,.081,y-h-.065,.232);
    q.box(f.iron,iron,x,y-.083,z,.076,.075,.476);
    q.box(f.iron,iron,x,y+.119,back,.044,.426,.054,0,0,-.094);
    if(q.lod===2){
      q.box(f.bronze,oxidised[i],x,foot+.019,z,.145,.043,.314);
      for(const a of side)q.rod(f.iron,iron,x,foot+.041,z+a*.137,.021,.023);
    }
  }
  if(q.lod>0){
    for(let j=0;j<5;j++){
      const x=z-.148+j*.095;
      q.box(f.oak,wood,0,y-.022,x,w,.044,.085);
      if(q.lod===2){
        for(let m=0;m<n;m++){
          const u=(w-.304)*(m/(n-1)-.5);
          q.rod(f.bronze,oxidised[i],u,y,x,.011,.003);
        }
      }
    }
    for(let j=0;j<3;j++){
      const u=y+.102+j*.102;
      q.box(f.oak,wood,0,u,back+.035-.0094*j,w,.09,.029,0,0,-.094);
    }
  }else{
    q.box(f.oak,wood,0,y-.038,z,w,.076,.504);
    q.box(f.oak,wood,0,y+.208,back+.027,w,.29,.055);
  }
}

// A low-inertia copper roof inclined about six degrees. The rafters land
// on the two full-width ties. A scupper at the rear post feeds the drain.
function shelter(q,e){
  const {width:w,depth:d,colour:i,seed}=e;
  const x=w*.5-.221,z=d*.5-.217;
  const a=e.kind===8;
  const wood=timber[i],iron=rail[i],skin=oxidised[i];
  const pitch=.084+seed%7*.008;
  const roll=-Math.atan(pitch),length=Math.hypot(d,pitch*d);
  const low=a?2.66:2.59;
  const peak=low+d*pitch;
  const h=.5*(low+peak);
  const top=t=>h+t*pitch;
  const strut=.157;
  for(const v of side){
    const z0=v*z;
    const rafter=top(z0)-.236;
    q.box(f.oak,wood,0,rafter,z0,w-.08,.183,.163);
    for(const u of side){
      const x0=u*x;
      const grade=q.terrain(x0,z0);
      const start=grade-.196,stop=rafter-.084;
      q.box(f.oak,wood,x0,(stop+start)*.5,z0,strut,stop-start,strut,.196);
      if(q.lod===0)continue;
      q.box(f.iron,iron,x0,grade+.074,z0,.174,.198,.174);
      q.box(f.bronze,skin,x0,grade+.016,z0,.217,.044,.217);
      q.box(f.iron,iron,x0,stop-.049,z0,.174,.106,.174);
      const hand=.473;
      const step=stop-hand,reach=stop+.039-step;
      q.box(f.oak,wood,x0-u*(hand*.5+.021),step+reach*.5,z0,
        .087,Math.hypot(hand,reach),.094,0,2,u*Math.atan2(hand,reach));
      const t=z0-v*(hand+.023),rise=top(t)-.13-step;
      q.box(f.oak,wood,x0,step+rise*.5,z0-v*(hand*.5+.023),
        .092,Math.hypot(hand,rise),.081,0,0,-v*Math.atan2(hand,rise));
      if(q.lod===2){
        for(const b of side){
          q.rod(f.bronze,skin,x0,stop-.046,z0+b*.089,.025,.014,0,Math.PI*.5);
          q.rod(f.bronze,skin,x0+b*.09,grade+.103,z0,.024,.016,2,Math.PI*.5);
          q.box(f.iron,iron,x0-u*.028,stop+.03,z0+b*.09,.191,.066,.018);
        }
      }
    }
  }
  const bays=Math.ceil(2*x/(a?.586:.674));
  if(!q.lod){
    for(const sign of side)q.box(f.oak,wood,sign*x,h-.092,0,.086,.183,length-.064,0,0,roll);
  }else{
    for(let j=0;j<=bays;j++){
      const u=x*(2*j/bays-1);
      q.box(f.oak,wood,u,h-.096,0,.073,.134,length-.049,0,0,roll);
    }
    // Tongue and groove underdeck let into the joists.
    const slats=q.lod===2?Math.round(d/.153):5;
    for(let j=0;j<slats;j++){
      const v=d*((j+.5)/slats-.5);
      q.box(f.oak,wood,0,top(v)-.019,v,w-.043,.032,length/slats-.0019,0,0,roll,.94);
    }
  }
  q.box(f.bronze,skin,0,h+.036,0,w-.025,.079,length-.023,0,0,roll);
  for(const u of side){
    q.box(f.bronze,skin,u*(w*.5-.016),h-.028,0,.044,.224,length+.008,0,0,roll);
    q.box(f.bronze,skin,0,top(u*d*.5)-.026,u*(d*.5-.018),w-.039,.217,.048);
  }
  if(q.lod>0){
    const flats=bays*2;
    for(let j=0;j<flats;j++){
      const u=w*((j+.5)/flats-.5);
      q.box(f.bronze,skin,u,h+.083,0,.018,.047,length-.109,0,0,roll);
    }
    const drain=-z-.137;
    q.box(f.bronze,skin,0,low-.136,drain,w-.106,.033,.141);
    for(const v of side)q.box(f.bronze,skin,0,low-.091,drain+v*.063,w-.124,.097,.015);
    const grade=q.terrain(x,drain)-.129;
    q.rod(f.bronze,skin,x,(low-.126+grade)*.5,drain,.071,low-.126-grade);
    if(q.lod===2){
      for(const t of [.178,1.349,2.274]){
        q.rod(f.iron,iron,x,t,drain,.083,.039);
        q.box(f.iron,iron,x,t,drain+.037,.036,.022,.084);
      }
      q.rod(f.iron,iron,x,low-.154,drain,.091,.047);
    }
    // The luminaire has a heat-spreading plate, folded shade and a
    // suspended opal diffuser, with a clear walking height above 2.24 m.
    const lamp=2.347;
    q.box(f.iron,iron,0,h-.177,0,.316,.048,.193);
    q.rod(f.iron,iron,0,(lamp+h-.148)*.5,0,.036,h-.181-lamp+.03);
    q.rod(f.bronze,skin,0,lamp+.039,0,.375,.081);
    q.rod(f.glass,0xffcc87,0,lamp-.029,0,.324,.061);
    if(q.lod===2){
      q.rod(f.bronze,skin,0,lamp+.084,0,.227,.025);
      q.rod(f.glass,0xffdda6,0,lamp-.071,0,.279,.026);
    }
  }
  if(a)seat(q,e,w-.968,-d*.5+.437);
  else if(e.code===0)store(q,e);
}

// An unoccupied service alcove receives the garden tool lockers. The
// bicycle court variant reserves the same centreline for the public rack.
function store(q,e){
  const {width:w,depth:d,colour:i}=e;
  const z=-d*.5+.294;
  const width=w-1.033;
  const foot=Math.min(q.terrain(-width*.5,z),q.terrain(width*.5,z))-.084;
  q.box(f.iron,rail[i],0,.5*(1.229+foot),z,width,1.229-foot,.396);
  q.box(f.cap,cap[i],0,1.267,z,width+.036,.084,.433);
  if(q.lod===0)return;
  const n=6;
  for(let j=0;j<n;j++){
    const x=width*((j+.5)/n-.5);
    q.box(f.oak,timber[i],x,.668,z+.211,width/n-.012,1.057,.028);
    q.box(f.bronze,oxidised[i],x+.161,.727,z+.238,.054,.121,.027);
    if(q.lod===2){
      q.box(f.iron,rail[i],x+.161,.727,z+.262,.021,.104,.028);
      q.box(f.iron,rail[i],x,1.075,z+.227,.281,.026,.009);
      for(const sign of side)q.rod(f.iron,rail[i],x-.235,.64+sign*.376,z+.232,.024,.088);
    }
  }
}

function plots(q,e){
  const {width:w,depth:d,colour:i,seed}=e;
  const W=w*.318,D=d-.42;
  const random=rng(seed*15711+11);
  for(const sideX of side){
    const x=sideX*w*.283;
    let floor=-.191;
    for(const a of side)for(const b of side){
      floor=Math.min(floor,q.terrain(x+a*W*.5,b*D*.5)-.153);
    }
    const rim=.413;
    q.box(f.render,stone[i],x,(rim+floor)*.5,0,W-.054,rim-floor,D-.054,-floor);
    if(q.lod>0){
      for(const a of side){
        q.box(f.oak,timber[i],x+a*(W*.5-.046),rim+.036,0,.093,.073,D);
        q.box(f.oak,timber[i],x,rim+.036,a*(D*.5-.046),W-.185,.073,.093);
        for(const b of side){
          q.box(f.iron,rail[i],x+a*(W*.5-.039),.189,b*(D*.5-.039),.085,.451,.085);
          if(q.lod===2)q.rod(f.bronze,oxidised[i],x+a*(W*.5-.039),rim+.071,b*(D*.5-.039),.023,.011);
        }
      }
    }
    q.box(f.loam,0x462b18,x,rim+.005,0,W-.129,.026,D-.129);
    if(q.lod===0){
      q.box(f.crown,foliage[i],x,rim+.133,0,W-.18,.295,D-.186);
      continue;
    }
    for(let j=0;j<3;j++){
      const tint=foliage[Math.floor(random(0,8))];
      for(let k=0;k<5;k++){
        const u=(j-1)*.529+random(-.052,.052),v=(k-2)*.464+random(-.052,.052);
        const h=random(.172,.414);
        if(random()<.132)continue;
        q.crown(tint,x+u,rim+.429*h,v,random(.291,.453),h,random(.279,.421),random(.79,1.127));
      }
    }
  }
}

export function shelterWork(e,survey,lod){
  const q=new Course(survey,lod,e.seed);
  q.pose(e.s,e.h,e.z,e.yaw);
  if(e.kind===8||e.kind===9)shelter(q,e);
  if(e.kind===11)plots(q,e);
  if((e.kind===10||e.kind===12)&&e.code===0){
    seat(q,e,e.kind===10?3.617:2.367,-e.depth*.5+.393);
  }
  return q.finish();
}


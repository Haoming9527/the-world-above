import { F, PI, TAU, X, Y, Z, sides, shift, between } from './workshop.js';

export const HUB = .350, RADIUS = .353, WHEELBASE = 1.140;
export const CONTACT = .094;
export const POLAR = (z, r, angle, x=0) => [x,HUB+r*Math.cos(angle),z+r*Math.sin(angle)];

// A loaded 42–622 casing. A 3 mm vertical deflection leaves a small flat patch.
function casing(g,z,skin) {
  const count = g.steps(112,48,24);
  const squash = g.count;
  for (const sign of sides) {
    const section = g.near ?
      [[.013,.31],[.0156,.314],[.0189,.318],[.0208,.324],[.0211,.329],[.0206,.335],[.0188,.341],[.0155,.3458]] :
      [[.013,.31],[.021,.327],[.0155,.3458]];
    if (sign===1) section.reverse();
    g.turn(skin,[0,HUB,z],X,section.map(([x,r])=>[sign*x,r]),count);
    if (!g.far) {
      const strip = [[sign*.02096,.325],[sign*.02145,.3253],[sign*.02152,.3291],[sign*.02098,.32935]];
      if (sign===1) strip.reverse();
      g.turn(F.tape,[0,HUB,z],X,g.near?strip:strip.slice(1,3),count);
    }
  }
  const outer = g.near ?
    [[-.0155,.3458],[-.012,.3492],[-.007,.352],[-.003,.3528],[0,RADIUS],[.003,.3528],[.007,.352],[.012,.3492],[.0155,.3458]] :
    [[-.0155,.3458],[0,RADIUS],[.0155,.3458]];
  const pieces = g.near ? 8 : 1;
  for (let k=0;k<pieces;++k) {
    g.turn(g.near ? F.tread : F.rubber,[0,HUB,z],X,outer,count/pieces,k*TAU/pieces,(k+1)*TAU/pieces);
  }
  for (let i=3*squash+1;i<g.count*3;i+=3) {
    if (g.pos[i]<0) {
      g.pos[i]=0;
      g.nor[i-1]=0;g.nor[i]=-32767;g.nor[i+1]=0;
    }
  }
}

function sidewall(g,z,rear) {
  for(const sign of sides) {
    const profile=[[.02122,.3295],[.02082,.335],[.01934,.34]];
    const center=rear?-.71:.23;
    g.patch(F.stamp,14,2,(u,_v,_i,j)=>{
      const [x,r]=profile[j];
      return POLAR(z,r,center-sign*(u-.5)*.334,sign*x);
    },{tex:(u,v)=>[u,.103+.151*v]});
  }
}

function rim(g,z,rear,skin) {
  g.section(rear?'rear tyre':'front tyre');
  casing(g,z,skin);
  if(g.near)sidewall(g,z,rear);
  g.section(rear?'rear rim':'front rim');
  const section = g.near ?
    [[-.014,.313],[-.0148,.311],[-.0143,.304],[-.01,.298],[-.006,.294],[0,.293],[.006,.294],[.01,.298],[.0143,.304],[.0148,.311],[.014,.313]] :
    [[-.014,.313],[-.011,.297],[0,.293],[.011,.297],[.014,.313]];
  g.turn(F.black,[0,HUB,z],X,section.reverse(),g.steps(96,48,24));
  if (!g.far) for (const sign of sides) {
    const lip=g.near ?
      [[sign*.0144,.307],[sign*.015,.3095],[sign*.015,.3115],[sign*.0145,.312]] :
      [[sign*.0131,.307],[sign*.0148,.3115]];
    if (sign===1) lip.reverse();
    g.turn(F.steel,[0,HUB,z],X,lip,g.steps(96,48));
  }
  const count = g.far?12:32;
  for (let i=0;i<count;++i) {
    const side = i%2?1:-1;
    const theta = TAU*(i+.5)/count+(rear ? .012 : 0);
    const offset = (i%4<2?1:-1)*TAU*4/32;
    const inner = POLAR(z,rear?.045:.057,theta+offset,side*(rear?.0335:.0315));
    const outer = POLAR(z,.294,theta,side*.002);
    const rad = g.steps(.00103,.00121,.0024);
    g.pipe(g.far?F.black:F.steel,inner,outer,rad,g.steps(5,4,3));
    if (g.near) {
      g.pipe(F.nickel,between(inner,outer,.946),outer,.00216,6,.00255);
      g.pipe(F.black,between(inner,outer,.987),outer,.00265,6,.0033);
    }
  }
  if (g.near) {
    const valve = rear ? 3.93 : 2.36;
    g.pipe(F.steel,POLAR(z,.266,valve),POLAR(z,.294,valve),.003,10);
    g.pipe(F.matte,POLAR(z,.263,valve),POLAR(z,.278,valve),.0039,10,.004,true);
  }
}

function brake(g,z,rear) {
  const x = rear ? -.055:-.041, offset = rear ? -.94:.79;
  const p = [x,HUB,z];
  g.pipe(F.black,p,[rear?-.040:-.035,HUB,z],.019,g.steps(18,9));
  g.section(rear?'rear rotor':'front rotor');
  const ring = [[-.0009,.064],[-.001,.078],[-.0008,.08],[.0008,.08],[.001,.078],[.0009,.064],[-.0009,.064]];
  g.turn(F.steel,p,X,g.near ? ring : [ring[0],ring[1],ring[4],ring[5]],g.steps(48,24));
  g.barrel(F.black,p,X,.028,.004,g.steps(24,12));
  for (let k=0;k<6;k++) {
    const t=k*TAU/6;
    const a=POLAR(z,.022,t,x), b=POLAR(z,.066,t+.40,x);
    const dy=b[1]-a[1],dz=b[2]-a[2];
    g.box(F.black,between(a,b,.5),[.0026,Math.hypot(dy,dz),.009],0,[Math.atan2(dz,dy),0,0]);
    if(g.near)g.barrel(F.nickel,POLAR(z,.021,t,x-.0025),X,.0029,.003,6);
  }
  if (g.near) {
    for (let i=0;i<30;i++) {
      const v = TAU*i/30;
      // Dark recesses stamped into the outer braking surface.
      g.disc(F.black,POLAR(z,.072+(i%2?.002:-.002),v,x-.0011),[-1,0,0],.0015,7);
    }
  }
  g.section(rear?'rear caliper':'front caliper');
  // Two jaws and their bridge surround a 2 mm rotor. The pads sit clear
  // of the disc at rest. Inboard sweep must leave the crossed spokes free.
  const grip = POLAR(z,.076,offset,x), rot=[offset,0,0];
  g.box(F.matte,shift(grip,-.009),[.014,.032,.057],.005,rot);
  g.box(F.matte,shift(grip,.0042),[.0048,.028,.054],0,rot);
  g.box(F.enamel,POLAR(z,.088,offset,x-.005),[.0224,.013,.049],0,rot);
  const mount = POLAR(z,.058,offset,x-.013);
  const bracket = POLAR(z,.056,offset*.41,rear?-.068:-.054);
  g.pipe(F.black,mount,bracket,.009,g.steps(10,5),.011,true);
  if (g.near) {
    for (const sign of sides) {
      g.box(F.black,shift(grip,sign*.00215),[.0014,.013,.025],0,rot);
      g.barrel(F.steel,POLAR(z,.075,offset+sign*.23,x-.016),X,.0034,.004,6);
    }
  }
}

function hub(g,z,rear) {
  g.section(rear?'rear hub':'front hub');
  const p=[0,HUB,z], r=rear?.039:.052, d=rear?.067:.058;
  g.barrel(F.black,p,X,r,d*1.08,g.steps(36,16,8));
  g.barrel(F.steel,p,X,.014,rear?.156:.145,g.steps(16,10,6));
  for (const sign of sides) {
    const c=shift(p,sign*d*.5);
    g.barrel(F.steel,c,X,r+.008,.006,g.steps(36,16,8));
    if (!g.far) {
      g.barrel(F.black,shift(c,sign*.003),X,r-.001,.006,g.steps(36,16));
      g.barrel(F.nickel,shift(c,sign*.006),X,r*.55,.005,g.steps(24,12));
    }
    if (g.near) {
      g.barrel(F.steel,shift(p,sign*(rear?.08:.066)),X,.009,.009,6);
      g.barrel(F.black,shift(p,sign*(rear?.084:.07)),X,.004,.004,8);
    }
  }
  if (!g.far) brake(g,z,rear);
  if (!rear) {
    g.section('charge socket');
    // A free, stationary axle end carries contacts clear of the rotating drum.
    g.barrel(F.matte,shift(p,.079),X,.020,.026, g.steps(24,12,6));
    if (g.near) {
      const face=shift(p,CONTACT);
      g.turn(F.brass,face,X,[[-.003,.015],[-.002,.016],[-.0003,.016],[0,.0157],
        [0,.0116],[-.0004,.011],[-.002,.011]],24);
      g.barrel(F.black,shift(face,-.0012),X,.0113,.0018,24);
      g.barrel(F.brass,shift(face,-.0008),X,.006,.0016,24);
    } else g.barrel(F.brass,shift(p,CONTACT-.0015),X,.016,.003,g.steps(24,12,6));
  }
}

function guard(g,z,rear,paint) {
  g.section(rear?'rear fender':'front fender');
  const first=rear?-1.627:-.88, last=rear?1.945:2.11;
  const arc=g.steps(60,27,13);
  const section=[[-.031,.354],[-.030,.36],[-.027,.365],[-.02,.369],[-.012,.371],[0,.372],
                 [.012,.371],[.02,.369],[.027,.365],[.03,.36],[.031,.354]];
  g.turn(paint,[0,HUB,z],X,g.near?section:[section[0],section[3],section[5],section[7],section[10]],arc,first,last);
  if (!g.far) {
    const inner=section.map(([x,y])=>[x*.965,y-.0015]).reverse();
    g.turn(F.felt,[0,HUB,z],X,inner.filter((_,i)=>i%2===0),arc,first,last);
    for (const sign of sides) {
      if (g.near) {
        const roll=[[sign*.0301,.354],[sign*.031,.353],[sign*.0317,.354],[sign*.0315,.3553],[sign*.0305,.3559]];
        if (sign<0) roll.reverse();
        g.turn(F.nickel,[0,HUB,z],X,roll,arc,first,last);
      }
      for(const a of (rear?[1.05,1.73]:[1.67])) {
        const nut = POLAR(z,.358,a,sign*.031);
        g.pipe(F.steel,shift([0,HUB,z],sign*(rear?.073:.062),-.009,.005),nut,.0027,g.near?7:4);
        if (g.near) g.barrel(F.nickel,nut,X,.0049,.005,8);
      }
    }
    // A flexible rubber tongue extends the pressed guard behind the wheel.
    const p = POLAR(z,.369,last+.105);
    g.box(F.rubber,p,[.052,.004,.086],.0018,[last+.105,0,0]);
    if (g.near) for (const sign of sides) {
      g.barrel(F.nickel,POLAR(z,.371,last-.018,sign*.019),[0,Math.cos(last),Math.sin(last)],.003,.004,8);
    }
    if (rear) {
      for(const s of sides)g.pipe(F.black,[s*.029,.302,.777],[s*.020,.337,.774],.0048,g.near?9:5);
      const t=1.43;
      g.box(F.matte,POLAR(z,.374,t),[.043,.014,.063],.005,[t,0,0]);
      g.box(F.reflector,POLAR(z,.382,t),[.036,.007,.051],.003,[t,0,0]);
    }
  }
}

export function wheel(g,utility,rear) {
  const z=rear?WHEELBASE:0;
  rim(g,z,rear,utility?F.rubber:F.buff);
  hub(g,z,rear);
  guard(g,z,rear,utility?F.enamel:F.body);
}

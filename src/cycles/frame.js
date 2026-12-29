import * as T from 'three';
import {F, PI, TAU, X, Y, Z, sides, shift, between, v3} from './workshop.js';
import {HUB,WHEELBASE,POLAR} from './wheels.js';
import {BB} from './drive.js';

const SEAT = y => [0,y,BB[2]+.301*(y-BB[1])];
const HEAD = y => [0,y,.168+(y-.742)*.364];
const seatAxis = v3([0,1,.301]).normalize().toArray();
const headAxis = v3([0,1,.364]).normalize().toArray();

function stays(g) {
  for (const side of sides) {
    const hinge = [side*.073,HUB,WHEELBASE];
    const low = [side*.028,.295,BB[2]];
    const high = shift(SEAT(.715),side*.013);
    g.barrel(F.body,hinge,X,.022,.011,g.steps(18,10,6));
    if(g.far) {
      g.pipe(F.body,hinge,low,.011,4);
      g.pipe(F.body,hinge,high,.009,4);
    } else {
      g.wire(F.body,[hinge,[side*.073,.337,1.057],[side*.043,.322,.957],
        [side*.035,.304,.814],low],.0095,g.near?19:7,g.near?11:6);
      g.wire(F.body,[hinge,[side*.071,.431,1.075],[side*.044,.589,.944],
                     [side*.034,.658,.885],high],.0086,g.near?15:6,g.near?10:5);
      // Split dropout carries a belt around the closed rear triangle.
      g.box(F.black,shift(hinge,side*.005,.019,-.018),[.011,.047,.028],.005,[-.66,0,0]);
      if(g.near) {
        for(const h of [0,.022])
          g.barrel(F.nickel,shift(hinge,side*.012,.014+h,-.014-h*.72),X,.0042,.005,6);
      }
    }
  }
}

function frameTubes(g,utility) {
  g.section('step and head');
  g.pipe(F.body,BB,SEAT(.765),.022,g.steps(24,12,6),.019);
  g.pipe(F.body,HEAD(.742),HEAD(.936),.033,g.steps(28,14,7),.028,true);
  const down = [
    shift(BB,0,.005,.017),[0,.301,.586],[0,.355,.521],[0,.579,.36],HEAD(.83),
  ];
  const radius = utility ? .036:.041;
  const path = new T.CatmullRomCurve3(down.map(v3));
  const tubeRadius=t=>radius-.013*T.MathUtils.smoothstep(t,.86,1);
  g.tubing(F.body,path,tubeRadius,g.steps(36,14,7),g.steps(24,12,7));
  if(!g.far){
    // Forged transition into the head set. The battery cover follows the
    // rider-facing side of the downtube, with a gasket under its folded edge.
    g.turn(F.body,HEAD(.825),headAxis,[[-.073,.032],[-.064,.033],[-.036,.037],
      [.004,.038],[.032,.036],[.059,.032],[.074,.029]],g.steps(28,14));
    const cover=(u,v,offset=0)=>{
      const edge=.022*Math.pow(Math.abs(u*2-1),3);
      const t=.562+edge+(.348-2*edge)*v;
      const q=path.getPoint(t),dir=path.getTangent(t);
      const theta=(2*u-1)*.569;
      const r=tubeRadius(t)+offset;
      return [r*Math.sin(theta),q.y-r*Math.cos(theta)*dir.z,q.z+r*Math.cos(theta)*dir.y];
    };
    g.patch(F.matte,12,14,(u,v)=>cover(u,v,.00237));
    g.patch(F.enamel,12,14,(u,v)=>cover(.042+.916*u,.009+.982*v,.00255));
    for(const edge of [0,1]){
      const depth=h=>.00297*h-.0006;
      g.patch(F.matte,14,1,(v,h)=>cover(edge,v,depth(h)),{flip:!edge});
      g.patch(F.matte,12,1,(u,h)=>cover(u,edge,depth(h)),{flip:!!edge});
    }
    if(g.near){
      for(const v of [.084,.942]){
        const t=path.getTangent(.562+.348*v);
        g.bolt(cover(.5,v,.0027),[0,-t.z,t.y],.004);
      }
    }
  }
  if (utility) {
    for (const side of sides) {
      const brace=[shift(HEAD(.883),side*.015),[side*.016,.802,.346],
        [side*.022,.651,.528], [side*.021,.611,.673],shift(SEAT(.588),side*.015)];
      g.wire(F.body,brace,.010,g.steps(19,9,5),g.steps(12,7,4));
    }
    if(!g.far) {
      g.pipe(F.body,[0,.614,.659],[0,.316,.625],.009,10);
      g.pipe(F.body,[-.024,.614,.659],[.024,.614,.659],.0088,10);
    }
  }
  if(!g.far) {
    g.barrel(F.detail,SEAT(.485),seatAxis,.022,.043,g.steps(22,12));
    g.barrel(F.brass,SEAT(.514),seatAxis,.0215,.006,g.steps(22,12));
    // Match the head tube's polygon stations. The enamel sleeve clears
    // the small fillet at its lower edge, and the tapered headset overlaps
    // the pressed tube until the tube ends beneath its cap.
    const n=g.steps(28,14);
    g.barrel(F.detail,HEAD(.903),headAxis,.03186,.034,n,.03064);
    g.barrel(F.black,HEAD(.941),headAxis,.0305,.022,n,.0268);
    g.barrel(F.steel,HEAD(.953),headAxis,.022,.006,g.steps(24,14));
    g.barrel(F.black,HEAD(.742),headAxis,.034,.012,g.steps(24,14));
    g.barrel(F.steel,HEAD(.751),headAxis,.034,.006,g.steps(24,14));
  }
  if(g.near) {
    const p=path.getPoint(.783).toArray(),dir=path.getTangent(.783).toArray();
    const theta=Math.atan2(dir[2],dir[1]);
    for(const s of sides) {
      const plaque=shift(p,s*(radius-.001));
      g.box(F.brass,plaque,[.006,.108,.042],.0028,[theta,0,0]);
      const label=shift(plaque,s*.00325);
      g.tag(F.tag,label,[0,s*dir[1]*.101,s*dir[2]*.101],
        [0,-dir[2]*.038,dir[1]*.038],[0,0,1,.49]);
    }
    // Quarter-round weld beads along the two seatstay joints.
    for(const [y,r] of [[.341,.023],[.694,.021]])g.barrel(F.body,SEAT(y),seatAxis,r,.006,20);
    const heel=SEAT(.398);
    g.barrel(F.oxide,heel,seatAxis,.0224,.004,24);
    for(const y of [.384,.443]) g.barrel(F.nickel,shift(SEAT(y),0,0,-.019),
      [0,.287,-.958],.0044,.011,6);
  }
  g.section('rear triangle');
  stays(g);
}

function fork(g) {
  g.section('front fork');
  const crown=HEAD(.738);
  for(const side of sides){
    const axle = [side*.0585,HUB,0];
    const bend = [side*.0585,.438,.038];
    const head = shift(crown,side*.041,-.012,-.004);
    if(g.far)g.pipe(F.body,axle,head,.012,5,.018);
    else{
      const join=[side*.054,.546,.079];
      g.wire(F.body,[axle,shift(axle,0,.026,.018),bend,join,head],.0128,g.steps(16,7),g.steps(14,7));
      g.pipe(F.body,join,head,.0137,g.steps(16,7),.016);
      g.barrel(F.black,axle,X,.018,.014,g.steps(16,8));
      g.barrel(F.nickel,shift(axle,side*.008),X,.012,.0035,g.steps(14,6));
      if(g.near){
        g.barrel(F.brass,shift(axle,side*.011),X,.0071,.005,6);
        const a=between(join,head,.57), b=between(join,head,.75);
        g.pipe(F.detail,a,b,.0164,16,.0166);
        g.pipe(F.nickel,between(a,b,.17),between(a,b,.25),.0167,16);
      }
    }
    g.pipe(F.body,head,crown,.018,g.steps(14,7,4),.021);
    // Closed forged shoulders cover both unmitred tube ends through
    // the turn. The small central boss seats the lower headset bearing.
    g.ball(F.body,head,.01985,g.steps(12,8,5));
  }
  if(!g.far){
    g.barrel(F.body,shift(crown,0,-.002),headAxis,.0225,.022,g.steps(16,8));
    // A slotted fork-crown tab restrains the upper mudguard.
    g.box(F.black,[0,.709,.159],[.027,.046,.009],.002,[-.22,0,0]);
    g.barrel(F.nickel,[0,.722,.157],Z,.005,.014,6);
    // Lines from dynamo and caliper are clipped to the back of the blades.
    g.wire(F.matte,[[.072,.369,.006],[.071,.403,.041],[.066,.449,.056],[.052,.588,.115],
      [.043,.707,.163],shift(crown,.026)],.0028,g.steps(22,9),g.steps(7,4));
    const q=POLAR(0,.079,.79,-.055);
    g.wire(F.matte,[q,[-.055,.428,.069],[-.062,.486,.077],[-.058,.607,.128],[-.048,.711,.162],
      shift(crown,-.031)],.0028,g.steps(20,8),g.steps(7,4));
  }
}

function lock(g){
  if(g.far) return;
  g.section('wheel lock');
  const angle=-.665;
  const p=(x,r,t=angle)=>POLAR(WHEELBASE,r,t,x);
  const loop=[p(-.045,.262),p(-.045,.362),p(-.034,.387),p(0,.395),p(.034,.387),p(.045,.362),p(.045,.262)];
  g.wire(F.matte,loop,.012,g.steps(24,10),g.steps(12,6));
  const boltAngle=angle+.055;
  // A closed pin through the wheel stops it turning even away from the station.
  g.pipe(F.steel,p(-.046,.263,boltAngle),p(.046,.263,boltAngle),.005,g.steps(10,5));
  for(const s of sides) {
    const c=p(s*.045,.309);
    g.box(F.enamel,c,[.028,.107,.043],.007,[angle,0,0]);
    g.box(F.black,p(s*.045,.278),[.032,.036,.044],.006,[angle,0,0]);
    g.pipe(F.black,p(s*.045,.307),[s*.037,.598,.935],.008,g.steps(8,5));
  }
  if(g.near){
    g.barrel(F.nickel,p(-.059,.335),X,.010,.004,16);
    g.box(F.black,p(-.062,.335),[.002,.003,.012],.001,[angle,0,0]);
    g.barrel(F.brass,p(.061,.278),X,.009,.014,16);
    g.barrel(F.matte,p(.070,.278),X,.012,.010,16,.010);
  }
}

function steering(g,utility) {
  g.section('handlebars');
  const root=HEAD(1.024), bar=[0,1.056,.164];
  g.pipe(F.black,HEAD(.931),root,.016,g.steps(22,12,6),.018,true);
  g.pipe(F.enamel,shift(root,0,.004,-.008),bar,.0188,g.steps(18,8,5),.016,true);
  g.barrel(F.black,root,X,.026,.043,g.steps(28,12,6));
  if(!g.far){
    for(const s of sides){
      g.barrel(F.steel,shift(root,s*.022),X,.016,.003,g.steps(20,8));
      if(g.near)g.bolt(shift(root,s*.024),[s,0,0],.008,F.nickel);
    }
    g.barrel(F.steel,HEAD(.974),headAxis,.0178,.005,g.steps(18,10));
  }
  g.barrel(F.black,bar,X,.020,.046,g.steps(20,10,6));
  const ends=[];
  for(const side of sides) {
    const a=[side*.218,1.083,.223], b=[side*.307,1.103,.322];
    const grip=between(a,b,.11);
    const path=[bar,[side*.092,1.057,.162],[side*.158,1.067,.175],a,grip];
    g.wire(F.steel,path,.0117,g.steps(18,9,5),g.steps(13,7,4));
    g.pipe(utility?F.hem:F.hide,a,b,.0155,g.steps(20,10,5),.0175,true);
    if(g.far) continue;
    g.pipe(F.black,between(a,b,-.14),between(a,b,.08),.018,g.near?16:7,.017,true);
    const axis=v3(b).sub(v3(a)).normalize().toArray();
    if(g.near){
      g.turn(F.nickel,b,axis,[[-.006,.018],[-.005,.0187],[.001,.0188],[.003,.0175],[.0035,.0145],[.003,.012]],24);
      g.barrel(F.hem,between(a,b,1.011),axis,.013,.004,20);
      g.bolt(between(a,b,1.029),axis,.0047,F.brass);
    }else g.pipe(F.nickel,between(a,b,.952),between(a,b,1.015),.019,9,.018,true);
    const clamp=between(a,b,-.055);
    const pivot=shift(clamp,side*.014,-.014,-.041);
    const lever=shift(pivot,side*.081,.006,.045);
    g.pipe(F.black,clamp,pivot,.012,g.near?12:5,.010,true);
    g.wire(F.nickel,[pivot,shift(pivot,side*.016,0,-.004),lever,shift(lever,side*.013,.001,.016)],.0045,
      g.near?13:5,g.near?9:5);
    if(g.near) {
      g.barrel(F.black,pivot,Y,.008,.023,12);
      g.bolt(shift(pivot,0,.012),Y,.004,F.nickel);
      g.ball(F.nickel,shift(lever,side*.014,.001,.017),.0059,8);
      for(let i=0;i<10;++i) {
        const u=.102+i*.085;
        const r=.01595+.002*u;
        g.pipe(utility?F.felt:F.hem,between(a,b,u),between(a,b,u+.009),r,20);
      }
    }
    // Cable loops allow steering travel without stretching a hydraulic line.
    ends.push([pivot,shift(pivot,-side*.029,-.024,-.043),[side*.137,.964,.112],
      [side*.083,.893,.119],[side*.044,.837,.180],shift(HEAD(.849),side*.026)]);
  }
  if(g.far) return;
  for(const path of ends)g.wire(F.matte,path,.0028,g.near?24:10,g.near?7:4);
  g.section('bell and reader');
  const bell=[-.133,1.085,.167];
  g.barrel(F.black,bell,Y,.018,.025,g.steps(18,8));
  g.turn(F.brass,bell,Y,[[.006,.014],[.006,.026],[.008,.027],[.016,.025],[.025,.017],[.028,.006],[.028,.001]],g.steps(26,10));
  if(g.near){
    g.bolt(shift(bell,0,.028),Y,.004,F.steel);
    g.pipe(F.black,bell,shift(bell,-.034,.007,.023),.0027,7);
    g.ball(F.matte,shift(bell,-.034,.007,.023),[.007,.006,.012],10);
    for(const side of sides) {
      g.barrel(F.steel,shift(bar,side*.015,0,-.019),Z,.003,.007,6);
    }
  }
  if(utility) {
    g.box(F.black,shift(bar,0,.011,.017),[.049,.032,.024],.006);
    for(let j=0;j<4;j++)g.box(j<2?F.charge:F.felt,shift(bar,.0085*j-.013,.028,.016),[.005,.003,.013],.001);
  } else {
    const meter=[0,1.083,.195];
    g.box(F.enamel,meter,[.077,.023,.073],.005,[.63,0,0]);
    g.box(F.black,shift(meter,0,.009,.0066),[.070,.006,.067],.002,[.63,0,0]);
    g.tag(F.gauge,shift(meter,0,.01155,.0084),[.063,0,0],[0,.0362,-.0497]);
  }
}

export const frameParts=[frameTubes,fork,lock,steering];

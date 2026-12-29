import { F, X, Y, Z, sides, shift } from './workshop.js';
import { HUB, CONTACT, RADIUS, POLAR } from './wheels.js';

export const PITCH = .82;
export const SLOT = (i,count)=>[(i-(count-1)*.5)*PITCH,0,0];

// One interchangeable charging bay. The shared rail ends 0.5 mm short of
// each module edge to leave a construction joint between adjacent parts.
export function dock(g) {
  g.section('bolted feet');
  const feet=[[-.27,.012,-.401],[.27,.012,-.401],[.142,.012,-.063]];
  for (const [i,p] of feet.entries()) {
    const d=i===2?.292:.114;
    g.box(F.plinth,p,[.135,.024,d],.003);
    if(!g.far) for(const a of sides) for(const b of sides){
      const q=shift(p,a*.052,.014,b*(d*.5-.014));
      g.barrel(F.black,q,Y,.009,.004,g.near?12:6);
      if(g.near) g.bolt(shift(q,0,.003),Y,.006,F.steel);
    }
  }
  g.section('conduit and tray');
  g.box(F.dock,[0,.066,-.4],[PITCH-.001,.084,.084],.006);
  g.box(F.black,[.143,.058,-.248],[.066,.048,.264],.003);
  if(!g.far) {
    g.box(F.enamel,[0,.106,-.4],[PITCH-.003,.009,.071],.003);
    g.box(F.brass,[0,.091,-.358],[PITCH-.009,.006,.002]);
    g.box(F.oxide,[.143,.058,-.338],[.071,.052,.028],.003);
  }
  for(const side of sides) {
    const x=side*.043;
    g.box(F.plinth,[x,.024,-.109],[.024,.048,.55],.005);
    if(!g.far) {
      g.box(F.rubber,[side*.030,.032,-.057],[.008,.026,.388],.003);
      g.box(F.steel,[x,.048,-.04],[.020,.007,.4],.002);
      const slope=[[x,.056,-.356],[x,.074,-.257],[x,.057,-.183],[x,.041,-.12]];
      g.wire(F.steel,slope,.009,g.near?12:5,g.near?10:5);
    }
  }
  g.section('roller');
  const roller=POLAR(0,RADIUS+.0217,-2.48);
  g.barrel(F.rubber,roller,X,.022,.076,g.steps(24,12,6));
  g.barrel(F.black,roller,X,.008,.111,g.steps(10,6,4));
  if(g.near)for(const side of sides)g.barrel(F.steel,shift(roller,.055*side),X,.006,.008,6);

  g.section('axle coupler');
  // The contact face meets the fixed front axle, outside the rotating fork hub.
  const tip=[CONTACT+.007,HUB,0];
  g.barrel(F.brass,tip,X,.016,.014,g.steps(24,12,6));
  g.barrel(F.matte,shift(tip,.022),X,.026,.035,g.steps(24,12,6));
  g.barrel(F.steel,shift(tip,.048),X,.031,.046,g.steps(28,14,7));
  g.section('pedestal');
  const post=[.146,.291,-.076];
  g.box(F.dock,post,[.082,.535,.121],.012);
  g.box(F.black,[.149,HUB,-.021],[.053,.082,.107],.009);
  g.box(F.black,[.146,.045,-.076],[.089,.044,.126],.004);
  g.box(F.plinth,[.146,.538,-.076],[.087,.034,.127],.006);
  const reader=[.146,.572,-.072];
  g.box(F.enamel,reader,[.095,.056,.138],.01,[.36,0,0]);
  g.box(F.charge,shift(reader,0,.005,.070),[.061,.011,.006],.002,[.36,0,0]);
  if(g.far) return;
  g.box(F.black,[.146,.282,-.137],[.057,.344,.006],.002);
  g.box(F.plinth,[.146,.282,-.141],[.044,.267,.004],.0018);
  for(const sign of sides) {
    if(g.near) {
      const plate=[.146+sign*.042,.443,-.073];
      g.box(F.brass,plate,[.004,.048,.097],.002);
      g.tag(F.tag,shift(plate,sign*.0023),[0,0,-sign*.088],[0,.041,0],[0,.51,1,.49]);
    }
    for(const y of [.126,.433])g.barrel(F.steel,[.146+sign*.018,y,-.141],Z,.003,.004,6);
  }
  if(g.near) {
    g.box(F.oxide,[.146,.064,-.076],[.085,.010,.123],.003);
    g.barrel(F.black,[.146,.6001,-.0614],[0,.936,.352],.035,.007,28);
    g.barrel(F.plinth,[.146,.6048,-.0596],[0,.936,.352],.029,.005,28);
    for(const x of [-.018,-.006,.006,.018]) {
      g.box(F.dock,[.146+x,.6086,-.0583],[.006,.003,.024],.001,[.36,0,0]);
    }
    g.box(F.enamel,[.146,.2,-.014],[.051,.122,.004],.0018);
    g.box(F.brass,[.146,.187,-.011],[.018,.019,.006],.002);
    g.box(F.matte,[.146,.187,-.007],[.003,.012,.003]);
    for(const y of [.203,.22,.237])g.box(F.black,[.146,y,-.012],[.028,.003,.003]);
  }
}

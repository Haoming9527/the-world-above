import {F,Y,Z,between,shift,sides,v3} from '../cycles/workshop.js';
import {joints} from '../civic/articulation.js';

// Small details shared by the two utility frames. Axes and centres follow
// the original grip, lever and rack construction in cycles/frame and cargo.
export function trim(g){
  g.section(joints.steer);
  for(const side of sides){
    const a=[side*.218,1.083,.223],b=[side*.307,1.103,.322];
    const axis=v3(b).sub(v3(a)).normalize().toArray();
    const pin=shift(between(a,b,-.055),side*.014,-.014,-.041);
    // A thin ferrule protects the edge of the leather from the lever
    // clamp. Leave the inner face of the bearing dark with grease.
    g.turn(F.steel,a,axis,[[-.0196,.012,.43],[-.0196,.0166],[-.0189,.0182],[-.0169,.0181],[-.0163,.0176]],24);
    g.turn(F.black,a,axis,[[.006,.0171],[.00655,.0178],[.01055,.0177],[.0114,.0168],[.0114,.01536]],24);
    g.turn(F.nickel,a,axis,[[.00625,.01755],[.0066,.01794],[.00763,.01792],[.008,.01755]],24);
    g.turn(F.black,pin,Y,[[.008,.00775],[.009,.0085],[.01145,.0085],[.0119,.0077],[.0119,.004]],20);
    g.turn(F.steel,pin,Y,[[.0117,.00534],[.0121,.00515],[.0121,.00392]],16);
    // Ferrule at the hydraulic line exit. The line itself was formed with
    // the rotating bar, so both boots stay on the steered assembly.
    const hose=[-side*.029,-.024,-.043],direction=v3(hose).normalize().toArray();
    g.turn(F.black,pin,direction,[[.007,.0064],[.013,.0064],[.014,.0045]],10);
    g.turn(F.steel,pin,direction,[[.013,.0052],[.014,.0058],[.018,.0058],[.019,.0041]],8);
    g.turn(F.rubber,pin,direction,[[.018,.00425],[.021,.0043],[.026,.0035],[.027,.00266]],10);
    // Dished thrust washers around the adjustable stem.
    const pivot=[0,1.024,.168+.282*.364];
    g.turn(F.steel,pivot,[side,0,0],[[.021,.021],[.022,.0208],[.0225,.0162],[.023,.0159]],24);
  }

  g.section(joints.frame);
  for(const side of sides){
    // Black rubber lip where the cable enters the painted head tube.
    const grommet=[side*.0316,.8438,.1984];
    const normal=v3([side*.64,-.34,-.91]).normalize().toArray();
    g.turn(F.rubber,grommet,normal,[[-.009,.003],[-.005,.007],[.003,.007],[.006,.0053],[.008,.0027]],14);
    // Six recessed fasteners seat the oak planks on the two cross rails.
    for(const x of [-.045,0,.045]){
      const plug=[x,.762,1.203+side*.174];
      g.turn(F.black,plug,Y,[[-.0005,.0046],[.00015,.0039],[.00014,.003]],12);
      g.bolt(plug,Y,.0031,F.brass);
    }
  }
}

// Only the market bicycle has a front basket. The drawing range on the
// courier stops before these parts while sharing all vertex buffers.
export function basketTrim(g){
  g.section(joints.fork);
  // Both skins of the plaque follow the rake of the basket wall.
  // Sandwich the three central rods with spacers between the plates.
  const slope=.028/.209,tilt=-Math.atan(slope),height=.909;
  const face=-.233+(.974-height)*slope,inside=face+.0049,outside=face-.006;
  for(const side of sides){
    // Bail pivots and snap rings. A ferrule on each end of the leather
    // handle holds the winding away from the exposed steel.
    const axis=[side,0,0],pin=[side*.194,.94,-.092];
    g.turn(F.black,pin,axis,[[-.006,.0092],[-.004,.0102],[.0005,.0099],[.001,.0085]],16);
    g.turn(F.steel,pin,axis,[[.0062,.0085],[.0072,.0077],[.0072,.0037]],16);
    g.bolt(shift(pin,side*.0072),axis,.0036,F.black);
    const handle=[0,.991,-.237];
    g.turn(F.steel,handle,axis,[[.068,.0098],[.0686,.01054],[.072,.0105],[.073,.0093],[.073,.004,.4]],20);
    for(const h of [-.015,.015]){
      const pin=[side*.042,height+h,inside+.0006-slope*h];
      g.pipe(F.black,shift(pin,0,0,outside-inside),pin,.00265,8);
      g.turn(F.black,pin,Z,[[-.002,.0033],[.001,.0032],[.0015,.0025]],10);
      g.bolt(shift(pin,0,0,.0015),Z,.00235,F.steel);
    }
    // A loose bail rattles on the rim. A pair of rubber sleeves take
    // the impact where the handle bears against the top hoop.
    g.turn(F.rubber,[0,.974,-.233],axis,[[.081,.0053],[.082,.006],[.083,.0066],
      [.097,.0066],[.098,.006],[.099,.0053]],14);
  }
  // Pressed double-sided identification plate. The front carries the
  // overhaul number. The rider sees the workshop emblem between the wires.
  g.box(F.enamel,[0,height,inside],[.093,.041,.0028],.0013,[tilt,0,0]);
  g.tag(F.tag,[0,height,inside+.00163],[.076,0,0],[0,.035,-.035*slope],[0,.51,1,.49]);
  g.box(F.brass,[0,height,outside],[.094,.047,.0044],.002,[tilt,0,0]);
  g.tag(F.tag,[0,height,outside-.00255],[-.088,0,0],[0,.041,-.041*slope],[0,.51,1,.49]);
}

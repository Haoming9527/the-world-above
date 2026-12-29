import {C,R,Z,upAt,tangentAt,toXYZ} from '../base/space.js';
import {supportRings} from './anchors.js';

// Each ten-degree discontinuity in the ceramic run has a replaceable
// expansion joint under a matching pair of lifting covers. The original
// castings are also the long-distance geometry in transferRing.
// The outer collectors approach these six splices at a more oblique
// angle. Reserve a wider central receiver and turn the lifting gear by
// a quarter-turn to keep it clear of the sleeves.
export function terminalReceiver(k,j){
  return k===0&&(j===30||j===9||j===18)||k===3&&(j===6||j===27||j===18);
}
export function ringSplices(){
  return supportRings.flatMap(([z,radius],k)=>Array.from({length:36},(_,j)=>{
    const s=j*C/36;
    return {k,j,z,s,index:36*k+j,wide:terminalReceiver(k,j),up:upAt(s),across:tangentAt(s),
      axis:toXYZ(s,R-radius,z),center:toXYZ(s,R-radius+11,z)};
  }));
}

export function spliceLevel(site,eye,prior){
  if(Math.abs(site.z-eye.z)>245)return 0;
  const sq=site.center.distanceToSquared(eye);
  if(sq<(prior===2?136:116)**2)return 2;
  if(sq<(prior?244:220)**2)return 1;
  return 0;
}

const seal=0x262c2e,galv=0xb2b7b6,web=0x50595c,band=0x889294;
const enamel=0x9a5239,lip=0x784436,shutter=0xa95839;
const safety=0xd49643,pale=0xcac6ad,view=0x374b53;

export function splice({box,rod},site,level){
  if(!level)return;
  const {axis,up,across,k,j}=site,fine=level===2;
  const xyz=[across,up,Z];
  const point=(x,y,z)=>axis.clone().addScaledVector(across,x).addScaledVector(up,y).addScaledVector(Z,z);
  const panel=(x,y,z,w,h,d,c,type=0,ao=1)=>box(point(x,y,z),xyz,w,h,d,c,type,ao);
  const pipe=(a,b,r,c,type=3,ill=1)=>rod(point(...a),point(...b),r,c,type,ill);
  const hex=(x,y,z,r=.044,c=galv)=>pipe([x,y-.012,z],[x,y+.045,z],r,c);

  // A treadplate surface over the 21 × 32 m cast head and a folded,
  // painted rainscreen over the oxide enclosure. The trough at each
  // edge returns water outside the curb.
  panel(0,9.532,0,21.04,.096,32.04,band,6);
  panel(0,11.469,0,18.09,4.158,19.09,enamel,5);
  panel(0,13.50,0,18.34,.117,19.31,lip,5,.8);
  panel(0,13.602,0,18.22,.101,19.19,shutter,site.wide?8:7);
  for(const t of [-1,1]){
    panel(t*8.79,13.68,0,.27,.105,19.04,seal,0,.65);
    panel(t*8.934,13.745,0,.056,.23,19.09,band);
    panel(0,13.681,t*9.34,17.515,.087,.202,lip,5);
    panel(t*8.898,11.591,t*9.532,.278,3.805,.169,lip,5);
    panel(t*8.898,11.591,-t*9.532,.278,3.805,.169,lip,5);
    // Compression flanges at the entrances to the through-duct, which
    // passes through the side wall and is bedded in the cast head.
    pipe([t*8.91,10.11,1.9],[t*9.39,10.11,1.9],1.904,web,0);
    pipe([t*9.34,10.11,1.9],[t*9.57,10.11,1.9],1.697,band,0);
    pipe([t*9.55,10.11,1.9],[t*9.72,10.11,1.9],1.637,seal,0);
    // Round expansion sleeves follow the curvature of the through run.
    // The inner end is captured in the gland. The exposed length terminates
    // in a turned retaining ring past the edge of the gallery.
    const h=x=>10.08+(x*x*.5)/(supportRings[k][1]-10);
    const neck=x=>[t*x,h(x),1.9];
    pipe(neck(9.59),neck(21.09),1.588,pale,0);
    for(const q of [9.78,20.47]){
      pipe(neck(q),neck(q+.36),1.663,web,0);
      pipe(neck(q+.14),neck(q+.29),1.709,band,0);
    }
    if(fine)for(let i=-7;i<=7;i++){
      const a=i*.214;
      const d=1.795*Math.sin(a),u=1.795*Math.cos(a);
      pipe([t*9.32,10.11+u,1.9+d],[t*9.49,10.11+u,1.9+d],.068,galv);
    }
  }

  // Common tie receiver. Utility stays may pass through its middle.
  // Keep this zone clear of covers, walkways and every protruding bolt.
  const wide=site.wide,dx=wide?4:0,dz=wide?-.279:0;
  panel(0,13.702,0,9.08+2*dx,.146,10.7+2*dz,seal,0,.82);
  panel(0,13.826,0,8.88+2*dx,.167,10.55+2*dz,band,0);
  panel(0,13.925,0,7.91+2*dx,.082,9.43+2*dz,web,5);
  for(const t of [-1,1]){
    panel(t*(4.214+dx),13.96,0,.274,.156,10.295+2*dz,web);
    if(fine)for(let i=-4;i<=4;i++)hex(t*(4.21+dx),14.04,i*1.128,.081);
    panel(0,13.951,t*(5.041+dz),8.27+2*dx,.143,.251,web);
    if(fine)for(let i=wide?-6:-3;i<=(wide?6:3);i++)hex(i*1.19,14.016,t*(5.044+dz),.073);
  }

  // Twin equipment hatches. Spring hinges along each long edge, two
  // latches at the center, and a raised overlap above the meeting seal.
  const sheet=wide?(x,y,z,w,h,d,...opts)=>panel(z,y,-x,d,h,w,...opts):panel;
  const spin=([x,y,z])=>[z,y,-x];
  const spindle=wide?(a,b,...opts)=>pipe(spin(a),spin(b),...opts):pipe;
  const head=wide?(x,y,z,r)=>hex(z,y,-x,r):hex;
  for(const t of [-1,1])for(const v of [-1,1]){
    const x=(wide?6.823:6.566)*t,z=2.29*v;
    sheet(x,13.676,z,3.34,.154,4.468,band);
    sheet(x,13.808,z,3.217,.187,4.346,web);
    sheet(x,13.89,z,3.25,.087,4.36,seal,0,.76);
    const weather=(k*37+j*17+t+v+16)%7;
    for(const q of [-1,1]){
      const line=x+q*.82;
      sheet(line,13.974,z,1.62,.146,4.372,weather===3&&q===1?0xbf7350:shutter,5);
      for(const n of [-1,1]){
        sheet(line+n*.351,14.055,z,.098,.063,4.205,lip,5);
        if(!fine)continue;
        const hinge=x+q*1.65,y=14.016,at=z+n*1.482;
        sheet(x+q*1.488,y,at,.346,.085,.195,band);
        sheet(x+q*1.586,y-.092,at,.169,.147,.26,web);
        spindle([hinge,y,at-.161],[hinge,y,at+.161],.071,galv);
        head(x+q*1.442,14.06,at,.032);
      }
      if(fine){
        const centre=x+q*.197;
        sheet(centre,14.079,z,.208,.078,.294,web);
        spindle([centre,14.08,z],[centre,14.217,z],.031,galv);
        spindle([centre,14.205,z-.129],[centre,14.205,z+.129],.022,pale);
      }
    }
    sheet(x,14.062,z,.072,.103,4.351,band);
  }
  for(const t of [-1,1]){
    // Removable grilles over filtered, downward-facing ducts.
    const x=t*5.327;
    panel(x,11.44,9.627,5.353,2.193,.257,web,0,.82);
    panel(x,11.44,9.777,5.142,1.981,.151,seal,0,.49);
    for(let i=0;i<(fine?11:4);i++){
      const y=10.56+i*(fine?.174:.491);
      panel(x,y,9.869,5.11,fine?.075:.22,.251,band,3,.89);
      if(fine)panel(x,y-.048,9.977,5.11,.088,.058,web,3,.81);
    }
    for(let i=-1;i<=1;i++)panel(x+i*1.26,11.44,9.994,.075,2.01,.111,galv);
    panel(x,12.607,9.733,5.521,.153,.483,lip,5);
    // External cable chases end in sealed penetrations at both decks.
    for(const sx of [-1,1]){
      const z=t*6.71;
      panel(sx*9.105,11.535,z,.226,4.062,.337,lip,5);
      if(fine)for(const y of [9.81,11.08,12.98]){
        panel(sx*9.144,y,z,.318,.131,.402,band,3);
      }
    }
  }
  // Motor cabinet, personnel hatch, perimeter gutter and protected access.
  panel(4.01,10.938,-9.601,1.916,2.723,.233,web);
  panel(4.01,10.95,-9.737,1.73,2.512,.15,seal);
  panel(4.01,10.943,-9.847,1.58,2.405,.172,band);
  panel(4.01,12.403,-9.837,2.342,.117,.782,band,3);
  panel(4.01,11.258,-9.943,.493,.59,.078,web);
  panel(4.01,11.258,-9.993,.379,.456,.036,view);
  panel(6.629,10.973,-9.831,1.271,1.691,.714,seal);
  panel(6.629,10.973,-10.188,1.19,1.612,.108,band);
  if(!fine)return;
  for(const y of [10.095,10.82,11.862])panel(3.184,y,-9.873,.169,.263,.186,web);
  pipe([4.574,10.81,-9.904],[4.574,10.81,-10.056],.037,galv);
  pipe([4.43,10.81,-10.034],[4.629,10.81,-10.034],.028,galv);
  for(let i=0;i<5;i++)panel(6.627,10.409+.073*i,-10.253,.941,.038,.066,web);
  panel(6.627,11.386,-10.25,.512,.282,.046,web);
  for(let i=-1;i<=1;i++)panel(6.627+i*.129,11.386,-10.285,.067,.103,.039,i===k%3-1?safety:seal);


  const along=(x,z,X,Z)=>{
    const span=Math.hypot(x-X,z-Z),bays=Math.ceil(span/1.91);
    const at=(t,y)=>[x+(X-x)*t,y,z+(Z-z)*t];
    for(const y of [9.69,10.15,10.704])pipe(at(0,y),at(1,y),y<10?.046:.033,galv);
    for(let i=0;i<bays;i++){
      const t=i/bays;
      const [a,,b]=at(t,0);
      panel(a,9.61,b,.158,.104,.158,web);
      pipe(at(t,9.604),at(t,10.726),.039,galv);
    }
  };
  for(const sign of [-1,1]){
    // Turn the handrail back to the wall just before each gland.
    along(-sign*10.25,sign*15.738,sign*10.25,sign*15.738);
    along(sign*10.25,sign*15.738,sign*10.25,1.9+sign*2.08);
    along(sign*10.25,1.9+sign*2.08,sign*8.99,1.9+sign*2.08);
    along(-sign*10.25,1.9+sign*2.08,-sign*10.25,sign*15.738);
    along(-sign*10.25,1.9+sign*2.08,-sign*8.99,1.9+sign*2.08);
  }
  // Weatherproof ladder and tactile bars up to the roof. The handrails
  // return into the walking surface on either side of the opening.
  const lane=-5.76;
  for(const t of [-1,1]){
    const x=lane+t*.346;
    panel(x,12.184,-9.951,.068,5.211,.09,web);
    for(const h of [9.73,11.43,13.292]){
      panel(x,h,-9.727,.084,.102,.468,band,3);
      panel(x,h,-9.555,.174,.191,.071,web);
    }
    pipe([x,14.753,-9.95],[x,14.753,-8.633],.052,safety);
    pipe([x,14.753,-8.633],[x,13.624,-8.633],.052,safety);
    panel(x,13.697,-8.633,.196,.137,.195,web);
    for(const side of [-1,1]){
      const z=side*8.992;
      const a=side===1?0:lane+t*.344;
      const b=t*8.503,d=Math.abs(b-a),bays=Math.ceil(d/1.984);
      for(const h of [14.14,14.749])pipe([a,h,z],[b,h,z],.033,galv);
      for(let i=0;i<=bays;i++){
        if(side===1&&t<0&&!i)continue;
        const u=a+(b-a)*i/bays;
        panel(u,13.691,z,.119,.1,.129,web);
        pipe([u,13.688,z],[u,14.772,z],.037,galv);
      }
    }
    for(const h of [14.14,14.749])pipe([t*8.503,h,-8.992],[t*8.503,h,8.992],.033,galv);
    for(let i=-4;i<=4;i++){
      panel(t*8.503,13.692,1.799*i,.119,.12,.129,web);
      pipe([t*8.503,13.691,1.799*i],[t*8.503,14.77,1.799*i],.037,galv);
    }
  }
  for(let i=0;i<14;i++){
    const y=9.812+i*.288;
    panel(lane,y,-9.952,.698,.041,.109,i>11?safety:band,3);
    for(const z of [-9.986,-9.941])panel(lane,y+.02,z,.638,.014,.019,galv,3);
  }
}

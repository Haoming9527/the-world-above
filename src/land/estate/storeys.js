import {rng} from '../../base/space.js';
import {cladding as F,moduleHeight,pick,darks,metals,plasters,leaves} from './plans.js';
import {tileType,retreat} from './tiles.js';
import {access} from './service.js';

const zinc=0x989284,lead=0x646662,oxide=0x567268,lime=0xc5b7a8;
const profile=(x,y)=>Math.min(x,y);
export function frontage(a){
  if(a.rise){
    tileType(a);
    const roof=a.order?.roof;
    if(roof?.rise){a.hip=roof.hip?retreat(a.sw,a.sd):0;a.tile=roof.tile}
    return;
  }
  if(a.order?.roof==='studio')return;
  const {floors:n,sw:w,sd:d}=a;
  if(a.higher||a.kind>=2||n<3||w<9.35||d<6.55)return;
  const r=rng(a.id*7931+33748);
  if(a.id!==23574&&r()>(n>4?.681:.459))return;
  const setback=n>=7&&r()<.544?2:1;
  const y=a.h-setback*moduleHeight(a.use);
  const W=w*r(.587,.805),D=d*r(.495,.725);
  const dir=a.id===23574?1:r()<.5?1:-1;
  const x=(w-W)*r(.113,.357)*(r()<.5?1:-1),z=-dir*(d-D)*r(.134,.259);
  const awning=(d-D)*.5-z*dir;
  a.deck={n:setback,x,z,w:W,d:D,dir,awning};
  a.eaves=y;
  a.baseFloors=n-setback;
}

export function roofLights(b,a){
  const {sw:w,sd:d,hip,h,rise}=a;
  const r=rng(21198+a.id*4043);
  const row=a.id===5968||a.id===4462;
  const clear=w-2*hip-.919;
  if(!row&&(rise<1.721||r()>.59||a.use===F.shed))return;
  const fall=2*rise/d,z=d*r(.337,.396);
  const height=Math.min(1.893,(z-.063*d)*fall);
  if(height<1.058||clear<3.52)return;
  const leadIn=height/fall+.092;
  const bottom=h+rise-z*fall+.022;
  const lanterns=a.id===5968||clear>6.72&&r()<.332;
  const W=lanterns?Math.min(clear*.786,11.981):r(1.668,2.519);
  const count=lanterns?1:Math.min(4,Math.max(1,Math.floor(clear/4.274)));
  const spacing=clear/count;
  const face=pick(a.tile>=3?plasters:metals,r);
  const rim=r()>.6?oxide:lead;
  a.dormers=true;
  for(let i=0;i<count;i++){
    const x=(i+.5-count*.5)*spacing;
    const centre=z-.5*leadIn;
    b.part(F.loft,face,W,height,leadIn,x,bottom,centre,0,0,0,1,{style:0,floors:1});
    b.part(F.cap,rim,W+.467,.163,leadIn+.326,x,bottom+height-.038,centre+.046,0,0,0,1,{tile:11});
  }
}

function protectedDeck(b,a,r){
  const {sw:w,sd:d,h,eaves:y,deck:t}=a;
  const {x,z,w:W,d:D,n,dir}=t;
  const alloy=pick(metals,r);
  const stone=pick(plasters,r);
  let tone=r()<.381?a.mass:stone;
  let wall=a.use===F.brick&&r()<.429?F.brick:F.terrace;
  if(a.order?.roof==='slate'){tone=0x353f42;wall=F.ceramic}
  if(a.order?.roof==='brick'){tone=0x844936;wall=F.brick}
  b.part(wall,tone,W,h-y-.13,D,x,y+.13,z,0,0,0,0,{floors:n,style:a.style});
  let troughs=0;
  if(t.awning>2.499&&(a.id===23574||r()>.483)){
    // A galley roof extending from the upper floor. The back edge is
    // fixed to the wall and the front beam lands on slender metal posts.
    const cover=Math.min(t.awning-.64,3.011);
    const span=Math.min(W*.767,8.62);
    const dx=x+W*(r()>.5?.131:-.131);
    const dz=z+dir*(.5*D+.5*cover-.061);
    const high=h-.419;
    t.trellis={x:dx,z:dz,width:span,depth:cover,high};
    b.part(F.seam,alloy,span,.141,cover,dx,high,dz,0,0,0,1);
    for(const side of [-1,1]){
      b.part(F.bronze,lead,.114,high-y,.114,dx+side*(.5*span-.129),
        y+.119,dz+dir*(.5*cover-.141),0,0,0,1);
    }
  }
  if(t.awning>1.73){
    const front=dir*(.5*d-.43);
    const space=w-1.63;
    const n=Math.min(4,Math.max(1,Math.round(space/4.328)));
    const step=space/n;
    const gate=Math.floor(r(0,n));
    for(let i=0;i<n;i++){
      if(n>1&&i===gate)continue;
      const x=step*(i+.5-.5*n);
      // Six bits per panel suffice for the stock modules. The deck
      // uses the very same cuts to place stains and contact shadows.
      const panel=Math.floor(r(1,64));
      troughs+=panel*64**i;
      const W=step*(.661+panel*.00527);
      const height=r(.357,.695),colour=pick(leaves,r);
      b.part(F.parapet,alloy,W,.629,.647,x,y+.092,front,0,0,0,1);
      b.part(F.plants,colour,W-.247,height*.602,.451,x,y+.681,front,1,0,0,1,{height});
    }
  }
  // A smaller zinc hatch ventilates the stair without another heavy slab.
  if(r()>.622){
    const u=x+W*r(-.247,.238),v=z+D*r(-.173,.173);
    t.hatch=access(t,u,v);
    b.part(F.seam,lead,1.682,.538,1.632,u,h+.136,v,0,0,0,1);
    b.part(F.cap,zinc,1.764,.114,1.719,u,h+.616,v,0,0,0,1,{tile:15,style:t.hatch.side});
  }
  b.part(F.cap,lime,w+.521,.304,d+.546,0,y-.161,0,0,0,0,0,{tile:12,receiver:t,inlay:troughs});
  b.part(F.cap,stone,W+.711,.316,D+.805,x,h-.129,z,0,0,0,1,
    {tile:13,receiver:t.hatch?.box,inlay:t.hatch?.code});
}

function works(b,a,r){
  const {sw:w,sd:d,h}=a;
  if(w<12||d<7.4)return false;
  const strip=r();
  if(strip<.521&&w>18.1){
    const pitch=r(6.79,10.119);
    const n=Math.min(9,Math.max(1,Math.floor((d-2.6)/pitch)));
    const width=w*r(.637,.835),depth=Math.min(d/n*.597,3.483);
    const height=r(.796,1.681),rise=r(.272,.624);
    const mat=r()<.483?lead:oxide;
    for(let j=0;j<n;j++){
      const z=d*.842*((j+.5)/n-.5);
      b.part(F.monitor,mat,width,height,depth,-.033*w,h-.093,z,-1,rise,0,1,{tile:4});
    }
    // A service flue outside the run of the rooflights.
    const x=w*.424,z=d*r(-.323,.323),H=r(2.42,4.17);
    if(w*.38<width*.5-.033*w+.81)return true;
    b.part(F.seam,zinc,1.827,1.127,1.761,x,h-.034,z,0,0,0,1);
    b.part(F.flute,lead,.89,H,.89,x,h+.936,z,3,0,0,1);
    b.part(F.cap,zinc,1.143,.178,1.143,x,h+H+.859,z,3,0,0,1);
    return true;
  }
  return false;
}

// Local infrastructure varies with the roof service programme. Short
// skylight runs, stair enclosures, exhaust stacks and landing structures
// have different widths, positions and reflective finishes.
export function roofService(b,a,r){
  if(a.deck){protectedDeck(b,a,r);return true}
  if(a.order?.gallery)return true;
  if(a.kind===2&&works(b,a,r))return true;
  if(a.use===F.shed)return false;
  const {sw:w,sd:d,h,floors:n,kind}=a;
  const size=profile(w,d);
  const duty=r();
  if(duty<.193||kind===3&&duty<.784||size<4.44)return true;
  if(duty>.843&&n>3)return false;
  if(duty>.63){
    const W=Math.min(w*.408,6.473),D=Math.min(d*.417,3.694);
    const x=w*r(-.218,.164),z=d*r(-.186,.226);
    const rise=r(.674,1.436);
    b.part(F.clerestory,r()>.533?oxide:lead,W,rise,D,x,h-.048,z,0,0,0,1);
    b.part(F.cap,zinc,W+.186,.173,D+.257,x,h+rise-.083,z,0,0,0,1);
    return true;
  }
  if(duty<.405){
    const W=Math.max(1.48,Math.min(4.41,w*.191)),D=Math.max(1.4,Math.min(3.971,d*.238));
    const x=w*r(.168,.295)*(a.id&1?1:-1),z=d*r(-.251,.233);
    const y=r(.496,.957),mat=pick(metals,r);
    b.part(F.seam,mat,W,y,D,x,h-.022,z,0,0,0,1);
    const count=W>2.32?2:1;
    for(let j=0;j<count;j++){
      const f=x+W*((j+.5)/count-.5);
      const diameter=Math.min(.784,.496*D);
      b.part(F.vent,zinc,diameter,.623,diameter,f,h+y-.037,z,3,0,0,1);
      b.part(F.cap,lead,diameter+.182,.119,diameter+.174,f,h+y+.542,z,3,0,0,1);
    }
    return true;
  }
  const width=Math.min(w*r(.223,.457),8.9),depth=Math.min(d*r(.259,.572),5.22);
  const x=w*r(-.188,.211),z=d*r(.128,.188)*(a.id&1?1:-1);
  const high=r(1.268,2.428);
  b.part(F.louvre,pick(metals,r),width,high,depth,x,h-.019,z,0,0,0,1);
  b.part(F.cap,lime,width+.23,.172,depth+.217,x,h+high-.04,z,0,0,0,1);
  return true;
}

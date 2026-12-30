import {tau,mix,clamp,smooth,random,rgb,V,coat,horn,eye,lid,crownUV,bodyUV,beakUV} from './skin.js';
const {sin,cos,PI,abs,max,min}=Math;

// Horizontal sections through the skull and throat. The second pair of
// measurements follow the jaw and nape and move independently of the width.
const skull=[
  [-19,0,-4.8,-4.8],[-17.4,5.5,-7.76,3.24],[-15.6,9.4,-9.34,8.31],
  [-13.2,12.34,-10.8,10.4],[-10.8,13.89,-11.47,13.7],[-8.4,14.8,-12.42,14.5],
  [-5.8,15.2,-13.5,14.4],[-3.1,15.1,-14.8,14.2],[0,15.2,-15.4,13.8],
  [2.4,14.95,-16,13.35],[4.6,14.6,-16.2,12.85],[6.5,14,-16.2,12.3],
  [8.4,13.12,-15.8,11.3],[10.75,11.7,-14.2,8.9],[12.21,10.32,-12.91,7.41],
  [13.45,8.54,-11.6,5.55],[14.6,6.3,-9.45,3.44],[15.2,4.34,-7.22,1.28],
  [15.68,2.49,-5.66,-.82],[15.93,0,-3.35,-3.35]
];
// Transverse sections from the base of the tail to the throat. The axis
// points forward, the third and fourth entries give ventral and dorsal depth.
const keel=[
  [-46,0,7.9,7.9],[-42,5.4,3.99,11.53],[-38,7.5,.06,13.07],
  [-34,9.2,-3.94,14.5],[-28,12.9,-9.32,15.93],[-23,14.6,-13.03,17.1],
  [-18,15.84,-15.05,18.43],[-11,16.92,-16.2,19.55],[-5,17.75,-16.39,20.47],
  [1,18.36,-16.3,20.96],[7,18.71,-15.83,21.21],[13,18.32,-14.92,21.3],
  [18.1,17.74,-13.43,20.87],[22.74,16.61,-11.54,20.39],[26.71,15.2,-9.6,19.21],
  [30,13.55,-7.12,17.83],[33.1,11.67,-3.9,16.84],[35.2,9.79,-.66,15.6],
  [36.9,6.36,2.93,13.7],[37.76,3.98,5.34,11.4],[38,0,8.3,8.3]
];

function interp(rows,y) {
  const i=max(1,rows.findIndex(a=>a[0]>=y));
  const a=rows[i-1],b=rows[i],f=clamp((y-a[0])/(b[0]-a[0]));
  return [mix(a[1],b[1],f),mix(a[2],b[2],f),mix(a[3],b[3],f)];
}
// The filament clumps follow the underlying contour. A sampled surface
// normal avoids an artificial bright edge on each paper-thin tuft.
function contourNormal(rows,t,y,cranial){
  const lo=max(rows[0][0],y-1.65),hi=min(rows.at(-1)[0],y+1.65);
  const [a,b,c]=interp(rows,lo),[d,e,f]=interp(rows,hi);
  const k=cranial?-1:1;
  const radius=(d-a)*sin(t)**2+k*cos(t)*mix(e-b,f-c,.5+.5*k*cos(t));
  const n=-radius/(hi-lo);
  return cranial?V(sin(t),n,-cos(t)).normalize():V(sin(t),cos(t),-n).normalize();
}
function crown(phi,y,h=0,tint=1) {
  const [r,front,back]=interp(skull,y);
  const ripple=.108*sin(14*phi+.62*y)*sin(7*phi-.274*y)+.06*cos(21*phi-.71*y);
  const loft=r? h+ripple : 0;
  const x=(r+loft)*sin(phi);
  const z=mix(front,back,.5-.5*cos(phi))-loft*cos(phi);
  return [x,y,z,crownUV(phi/tau+.5,(y+19)/35.5),tint,smooth(-13,-2.3,y),
    contourNormal(skull,phi,y,true)];
}
function bodyPoint(t,q,h=0,tint=1) {
  const [w,base,top]=interp(keel,q);
  const down=2.17*Math.exp(-2.53*(abs(t)-2.62)**2-.0034*(q+10)**2);
  const loft=w?h+down+.19*sin(11*t+q*.25)*sin(4*t+.21*q)+.096*sin(21*t-.28*q):0;
  const indent=1.03*Math.exp(-((PI-abs(t))**2)*47)*smooth(-19,-8,q);
  const x=(w+loft)*sin(t);
  const y=mix(base,top,.5+.5*cos(t))+loft*cos(t)+indent;
  return [x,y,-q,bodyUV(t/tau+.5,(46+q)/84),tint,0,contourNormal(keel,t,q,false)];
}

// Continuous feather tract from the breast, around the throat to the nape.
// The trunk and skull use different polar axes. A Hermite patch rotates
// between them in the collar's rest frame. Both rings share exact positions
// and normals. A cervical joint distributes the turn over the throat.
const cap=t=>18-8*cos(t);
const origin=V(0,16.7,-32.2),axis=V(1,0,0);
const jawLine=-4.34;
function headPoint(phi,y,h=0,tint=1){
  if(y>=jawLine)return crown(phi,y,h,tint);
  const t=(phi>=0?PI:-PI)-phi;
  const q=cap(t);
  const u=clamp((y+19)/(jawLine+19));
  const from=bodyPoint(t,q),to=crown(phi,jawLine);
  const p=V(...from.slice(0,3)).sub(origin).applyAxisAngle(axis,.487);
  const r=V(...to.slice(0,3));
  const length=p.distanceTo(r);
  const a=V(...bodyPoint(t,q-1.56).slice(0,3)).sub(origin).applyAxisAngle(axis,.487);
  a.subVectors(p,a).normalize().multiplyScalar(length);
  const b=V(...crown(phi,jawLine+1.36).slice(0,3)).sub(r).normalize().multiplyScalar(length*(.86-.24*cos(t)));
  const v=smooth(0,1,u);
  const normal=from[6].applyAxisAngle(axis,.487).lerp(to[6],v).normalize();
  const loft=h+.18*sin(PI*u)*sin(phi*17+u*3)*sin(phi*7.12-u*4.28);
  p.lerp(r,v).addScaledVector(a,u*(1-u)**2).addScaledVector(b,u*u*(u-1)).addScaledVector(normal,loft);
  return [...p.toArray(),crownUV(phi/tau+.5,(y+19)/35.5),tint,smooth(-13,-2.3,y),normal];
}

// A lateral rake over the top of the skull has to cross the pole. Use a
// plan-view radius there, then recover height and normal from the loft.
// This keeps the short crown tips flowing back along the skull.
function poll(skin,head){
  const seed=random(2824);
  for(let i=0;i<224;i++){
    const a=seed()*tau,d=9.64*Math.sqrt(seed());
    const x=d*sin(a),z=d*cos(a);
    const fine=i>86;
    const width=(fine?.16:.68)*(.64+.67*seed());
    const length=(fine?1.68:2.46)*(.74+.58*seed());
    const lift=(fine?.96:.64)*(.42+.77*seed());
    const bend=.026*x+.32*(seed()-.5),tint=.89+.23*seed();
    skin.patch('Poll tips',head,coat,1,2,(u,v)=>{
      const px=x+length*bend*v+(u-.5)*width*2*(1-v*v);
      const pz=z+length*v;
      const r=Math.hypot(px,pz);
      let k=skull.length-1;
      while(k>1&&skull[k-1][1]<r)k--;
      const [y0,r0]=skull[k],[y1,r1]=skull[k-1];
      const y=mix(y0,y1,(r-r0)/(r1-r0));
      const q=crown(Math.atan2(px,-pz),y,0,mix(1,tint,v));
      const n=q[6],h=mix(-.35,lift,v);
      q[0]+=n.x*h;q[1]+=n.y*h;q[2]+=n.z*h;
      return q;
    },{flip:true,plume:(u,v)=>[v,fine?1:.6]});
  }
}

// Separate wisps on the silhouette and broader overlapping contour feathers.
// They borrow the local pigment from the underlying skin so the cheek and
// flank markings continue through the individually modelled tips.
function contour(skin,trunk,collar,neck,head){
  const seed=random(17042);
  const ribs=[-46,-43,-40,-37,-34,-30,-26,-22,-18,-14,-10,-6,-2,2,6,10,14,18];
  const sections=[-19,-16.74,-14.61,-12.87,-10.86,-8.66,-6.45,jawLine,...skull.filter(r=>r[0]>jawLine).map(r=>r[0])];
  skin.patch('Mantle and breast',trunk,coat,48,ribs.length-1,(u,v,i,j)=>{
    const t=(u-.5)*tau;
    return bodyPoint(t,ribs[j]+(cap(t)-18)*smooth(-14,18,ribs[j]));
  });
  skin.patch('Crown and bib',collar,coat,48,sections.length-1,
    (u,v,i,j)=>headPoint((u-.5)*tau,sections[j]),{flip:true,via:neck,to:head});
  for(let i=0;i<636;i++){
    const fine=i>=250,span=fine?1:2;
    const phi=(seed()*.962-.481)*tau;
    const q=seed()*(cap(phi)+28)-28;
    const w=(fine?.235:1.66)*(.76+.43*seed());
    const l=(fine?3.92:6.66)*(.61+.55*seed());
    const s=sin(phi)*.055+.084*(seed()-.5);
    const lift=(fine?1.36:.82)*(.32+.82*seed());
    const tint=.9+.21*seed();
    skin.patch(fine?'Belly filament':'Tract tip',trunk,coat,span,span,(u,v)=>{
      const k=(u-.5)*2;
      return bodyPoint(phi+v*s+w*(1-v*v)*k/18,q-l*v,
        -.48+v*(.48+lift)-.26*abs(k)*(1-v*v),mix(.98,tint,v));
    },{flip:true,plume:(u,v)=>[v,fine?1:.64]});
  }
  for(let i=0;i<816;i++){
    const fine=i>=249,span=fine?1:2;
    const side=seed()>.5?1:-1;
    const p=.038+seed()*2.867,y=-14.78+seed()*29.58;
    if(abs(p-1.24)<.39&&abs(y-6)<4.5)continue;
    if(p<.58&&y>1&&y<11)continue;
    const w=(fine?.177:1.09)*(.72+.61*seed());
    const l=(fine?2.6:4.4)*(.44+.62*seed());
    const lift=(fine?1.13:.81)*(.43+.76*seed());
    const tint=.918+.19*seed();
    const bend=.33+.53*smooth(.2,2.4,p)+.17*seed();
    skin.patch(fine?'Crown filament':'Auriculars',collar,coat,span,span,(u,v)=>{
      const k=(u-.5)*2;
      const a=p+v*l*.067*(1-.64*bend)+k*w*(1-v*v)*.054*bend;
      const b=clamp(y-v*l*bend+k*w*(1-v*v)*.5,-18.98,15.89);
      return headPoint(side*a,b,-.43+v*(.43+lift)-.18*abs(k)*(1-v*v),mix(.96,tint,v));
    },{flip:side<0,via:neck,to:head,plume:(u,v)=>[v,fine?1:.67]});
  }
  poll(skin,head);
}

const bare=(u,v)=>[u,v];
function eyes(skin,head,s){
  const center=1.282;
  const seed=random(s<0?41902:84678);
  const base=V(...headPoint(s*center,5.87).slice(0,3));
  const n=V(s*.914,.26,-.313).normalize();
  const horizontal=V().crossVectors(n,V(0,1,0)).normalize().multiplyScalar(s);
  const vertical=V().crossVectors(horizontal,n).multiplyScalar(s);
  // Parametrize the eye and its raised rim on the sloping face. The convex
  // cornea catches the moving aperture independently of the dark iris.
  function disk(label,mat,profile){
    skin.patch(label,head,mat,mat===eye?32:24,profile.length-1,(u,v,i,j)=>{
      const [r,h,k]=profile[j];
      const a0=u*tau;
      const edge=mat===horn?1+.021*sin(5*a0)+.022*cos(7*a0)+.009*sin(11*a0):1;
      const p=cos(a0)*r*1.037*edge,q=sin(a0)*r*.954*edge-.034*p;
      const a=center+p/14.87,b=5.87+q*.966;
      const [x,y,z]=headPoint(s*a,b);
      const uv=mat===horn?beakUV(u,.11+v*.14):bare(.5+p*.194,.5+q*.2);
      const pt=base.clone().addScaledVector(horizontal,p).addScaledVector(vertical,q).addScaledVector(n,h);
      if(mat===horn)pt.lerp(V(x,y,z).addScaledVector(n,h),smooth(2.49,3.13,r));
      const iris=.986+.128*sin(11*a0)+.19*cos(19*a0);
      const color=mat===eye&&r>1.62?k.map(c=>c*iris):k;
      return [...pt.toArray(),uv,color,0];
    },{flip:s>0});
  }
  disk('Orbital ring',horn,[
    [3.13,-.168,.52],[2.96,.011,1.61],[2.79,.143,2.82],
    [2.61,.197,3.27],[2.46,.136,1.47],[2.29,.042,.32],[2.15,-.142,.13]
  ]);
  disk('Corneal dome',eye,[
    [2.46,-.16,rgb(0x1c1410)],[2.31,.091,rgb(0x372720)],[2.13,.25,rgb(0x4b3525)],
    [1.79,.53,rgb(0x38261b)],[1.64,.624,rgb(0x241810)],[1.54,.691,rgb(0x080608)],
    [.88,.93,rgb(0x070607)],[0,1.033,rgb(0x060507)]
  ]);
  // The tiny, short filoplumes interrupt the outer eye margin. They are
  // rooted in the orbital tract and turn with the skull.
  for(let i=0;i<45;i++){
    const azimuth=tau*(i+seed()*.81)/45;
    const start=2.68+seed()*.58,end=2.39+seed()*.21;
    const width=.023+.043*seed();
    const tilt=seed()*.09-.13;
    const tint=.48+.55*seed();
    // Short warm-grey feathers break up the bare orbital ring. The
    // darker ones meet the lores towards the base of the bill.
    const uv=cos(azimuth)<-.35?crownUV(.574,.712):crownUV(.713,.799);
    skin.patch('Orbital filament',head,coat,1,2,(u,v)=>{
      const t=azimuth+v*tilt+(u-.5)*2*width*(1-v);
      const p=cos(t)*mix(start,end,v)*1.037;
      const q=sin(t)*mix(start,end,v)*.954;
      const pt=base.clone().addScaledVector(horizontal,p).addScaledVector(vertical,q).addScaledVector(n,-.31+.48*v+.29*sin(PI*v));
      return [...pt.toArray(),uv,tint,0,n];
    },{flip:s>0});
  }
  disk('Nictitating membrane',lid,[
    [2.45,.124,rgb(0x917a64)],[2.19,.31,rgb(0x918b80)],[1.56,.774,rgb(0x8b867e)],
    [.81,1.034,rgb(0x99978e)],[0,1.131,rgb(0x96978e)]
  ]);
}

function bill(skin,head){
  const jaw=skin.bone(head,'Mandible');
  // The upper ridge arcs toward a thin cutting edge. The lower mandible
  // hinges at the gape during the dry two-note contact call.
  function half(label,axis,rows,upper){
    const radial=[0,.246,.452,.589,.648,.701,.76,.83,.919,1.068,1.264,1.47,1.57,2.14,2.68,PI];
    if(upper)radial.push(...radial.slice(0,-1).reverse().map(x=>tau-x));
    skin.patch(label,axis,horn,upper?radial.length-1:18,rows.length-1,(u,v,i,j)=>{
      const [z,y,w,h]=rows[j],angle=upper?radial[i]:u*tau,a=sin(angle),b=cos(angle);
      // Nostrils are shallow depressions in the proximal keratin with a
      // paler, raised outer lip. Their long axis follows the culmen.
      const radius=((z+16.51)/.861)**2+((abs(angle>PI?angle-tau:angle)-.714-.044*(z+16.51))/.102)**2;
      const depth=upper?smooth(1.41,.55,radius):0;
      const lip=upper?smooth(2.18,1.27,radius)-depth:0;
      const sculpt=.058*lip-.284*depth;
      const rise=upper?max(0,b)*(h+sculpt)+min(0,b)*.093:min(0,b)*h+max(0,b)*.066;
      const shade=upper?(.56+.47*max(0,b))*(1-.96*depth+.27*lip):1.21+.57*v;
      const tint=(upper?b<-.02:b>.02)?.072:upper?[shade*.91,shade,shade*1.41]:[shade*1.19,shade,shade*.887];
      return [a*(w+sculpt),y+rise,z,beakUV(angle/tau,v),tint];
    });
  }
  half('Culmen',head,[
    [-11.1,3.58,4.39,4.22],[-13.4,3.94,4.28,4.54],[-15.4,4.08,3.87,4.27],
    [-15.75,4.095,3.764,4.136],[-16.13,4.11,3.63,3.971],[-16.51,4.126,3.514,3.788],
    [-16.86,4.14,3.379,3.644],[-17.3,4.16,3.22,3.45],[-17.59,4.16,3.121,3.322],[-19.72,4.14,2.64,2.77],[-22.09,4.01,1.87,2.04],
    [-24.23,3.77,1.03,1.16],[-25.41,3.65,.43,.49],[-26.01,3.61,0,0]
  ],true);
  half('Lower bill',jaw,[
    [0,-.39,4.24,3.45],[-2.76,.04,4.13,3.25],[-4.8,.28,3.69,2.88],
    [-6.6,.29,3.18,2.31],[-8.86,.25,2.52,1.94],[-11.45,.04,1.68,1.21],
    [-13.46,-.104,.79,.511],[-14.41,-.193,0,0]
  ],false);
  jaw.position.set(0,3.72,-11);
  const seed=random(12110);
  for(const side of [-1,1])for(let i=0;i<29;i++){
    const phi=.087+seed()*.246;
    const y=2.98+seed()*5.68;
    const width=.066+.087*seed();
    const length=.93+seed()*1.32;
    const tint=.47+.33*seed();
    const [x,,z,uv,,,normal]=headPoint(side*phi,y);
    skin.patch('Loral bristle',head,coat,1,2,(u,v)=>{
      const h=y-.17*v+(u-.5)*width*2*(1-v);
      return [x+side*(.11-.36*v),h,z+.39-length*v,uv,tint,0,normal];
    },{flip:side>0});
  }
  return jaw;
}

export function buildBird(skin){
  const trunk=skin.bone(skin.base,'Pectoral girdle');
  const collar=skin.bone(trunk,'Neck');
  const neck=skin.bone(trunk,'Cervical pivot');
  const head=skin.bone(trunk,'Skull');
  collar.position.copy(origin);
  neck.position.copy(origin);
  head.position.copy(collar.position);
  collar.rotation.x=-.487;
  contour(skin,trunk,collar,neck,head);
  eyes(skin,head,-1);eyes(skin,head,1);
  const jaw=bill(skin,head);
  return {trunk,collar,neck,head,jaw};
}

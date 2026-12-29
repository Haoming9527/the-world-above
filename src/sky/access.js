import {tube,taper} from './anchors.js';
import {approaches} from './approaches.js';
import {R,Z,TAU} from '../base/space.js';

// Extend the existing street register. Paths inherit its acoustic material,
// grass exclusion, slope-aware aggregate, wheel clearance and exact drape.
// Widths are in decimetres. Leave the heavy machinery on the through lane.
export function serviceTrails(plan=[]){
  const out=[];
  for(const {pair} of plan)for(const f of pair){
    const c=approaches[f.index];
    for(let i=3;i<c.length;i+=2){
      out.push([f.x+c[i-2],f.z+c[i-1],f.x+c[i],f.z+c[i+1],13,0]);
    }
    const distance=.977*f.r+.51;
    const n=28;
    const p=j=>[f.x+Math.sin(j*TAU/n)*distance/(1-f.h/R),f.z+Math.cos(j*TAU/n)*distance];
    for(let j=1;j<=n;j++)out.push([...p(j-1),...p(j),14,0]);
  }
  return out;
}

const metal=0xa4a9a7,dark=0x333c3e,bronze=0x776852,slate=0x565f60;
const safety=0xd19736,view=0x90aaa9,warm=0xf0d3a1;
const glyphs={
  0:'abcdef',1:'bc',2:'abdeg',3:'abcdg',4:'bcfg',
  5:'acdfg',6:'acdefg',7:'abc',8:'abcdefg',9:'abcdfg',
  A:'abcefg',B:'cdefg',C:'adef',D:'bcdeg',a:'abcefg',b:'cdefg'
};

// The access bay lies on the high side, facing a nearby lane where possible.
// Everything is built in the horizontal tangent plane of this particular pad.
export function access({box,rod,transverse,entry},f){
  const {r,across,up,bearing,slab}=f;
  const heading=a=>across.clone().multiplyScalar(Math.sin(a)).addScaledVector(Z,Math.cos(a));
  const face=a=>[heading(a+TAU*.25),up,heading(a)];
  const p=(a,d,y,x=0)=>slab.clone().addScaledVector(up,y).addScaledVector(heading(a),d)
    .addScaledVector(heading(a+TAU*.25),x);
  const a=bearing;
  const edge=.963*r;
  const hole=.5/edge;
  const count=Math.ceil((TAU*edge-1)/2.04);
  let prev;
  for(let j=0;j<=count;j++){
    const b=a+hole+(TAU-2*hole)*j/count;
    const point=y=>p(b,edge,y);
    const endpoint=j===0||j===count;
    const tone=endpoint?safety:metal;
    rod(point(-.018),point(1.145),.034,tone,3);
    box(point(.03),face(b),.149,.066,.14,slate);
    if(prev!==undefined){
      for(const h of [.58,1.126])rod(p(prev,edge,h),point(h),h>1?.032:.023,metal,3);
      transverse(p(prev,edge,.071),point(.071),up,.036,.142,dark);
    }
    prev=b;
  }
  // Bolts sit on the outer flange, outside the raised bearing ring.
  const bolts=Math.floor(.846*r*TAU/.86);
  for(let j=0;j<bolts;j++){
    const b=a+j*TAU/bolts;
    const base=y=>p(b,.846*r,y);
    rod(base(.4),base(.452),.126,dark);
    rod(base(.448),base(.589),.09,metal,3,.92);
    rod(base(.581),base(.626),.063,slate,3,.84);
  }
  // Ribbed anti-slip rungs, sides returned through the landing.
  const outside=r*.97+.165;
  const rung=(x,y,d=outside)=>p(a,d,y,x);
  const level=f.approach-f.level+.147;
  const steps=Math.max(5,Math.ceil(-level/.289));
  for(const sign of [-1,1]){
    const x=sign*.321;
    box(rung(x,.5*(level+.089)),face(a),.056,.089-level,.092,slate);
    box(rung(x,.081),face(a),.101,.087,.122,slate,3);
    for(let j=0;j<=2;j++){
      const y=level+(-.7-level)*(j+.14)/2.17;
      box(rung(x,y,outside-.103),face(a),.074,.083,.268,dark);
      box(rung(x,y,r*.97+.009),face(a),.17,.175,.045,slate,3);
      for(const t of [-1,1])box(rung(x+t*.062,y,r*.97+.035),face(a),.029,.028,.016,metal,3);
    }
    rod(rung(x,.07),rung(x,1.177),.049,safety);
    rod(rung(x,1.14),p(a+sign*hole,edge,1.126),.037,safety);
  }
  for(let j=0;j<steps;j++){
    const y=level*(1-(j+.57)/steps);
    box(rung(0,y),face(a),.647,.035,.104,metal,3);
    for(const d of [-.033,0,.033])box(rung(0,y+.019,outside+d),face(a),.576,.005,.009,slate,3);
  }
  // A narrow hinged gate and lower kick plate close the opening.
  for(const y of [1.1,.548])rod(p(a-hole,edge,y),p(a+hole,edge,y),.025,safety);
  for(const y of [.55,1.11]){
    box(p(a-hole,edge,y),face(a),.13,.13,.097,slate);
  }
  box(p(a+hole,edge,.98),face(a),.092,.244,.07,slate);
  box(p(a+hole,edge+.042,1.068),face(a),.082,.04,.049,metal,3);
  box(p(a+hole,edge+.046,.971),face(a),.05,.067,.025,bronze,3);
  // Drain control locker, facing away from an inclined shaft. The copper
  // risers vanish into the slab directly beneath the instrument cabinet.
  const lean=f.head.clone().sub(f.foot).normalize();
  let b=a+.78;
  if(lean.dot(heading(b))>.09)b=a-.94;
  if(lean.dot(heading(b))>.09)b=Math.atan2(-lean.dot(across),-lean.z);
  const rho=.888*r;
  const panel=(x,y,z,w,h,d,col,k=0,ao=1)=>box(p(b,rho+z,y,x),face(b),w,h,d,col,k,ao);
  for(const sign of [-1,1]){
    const x=sign*.57;
    panel(x,.114,0,.198,.234,.318,dark);
    panel(x,.372,0,.107,.581,.156,slate);
    const line=y=>p(b,rho,y,x*.65);
    rod(line(-.011),line(.69),.052,bronze,3);
    rod(line(.186),line(.331),.077,dark);
  }
  panel(0,1.277,0,1.745,1.51,.393,slate);
  panel(0,1.293,.206,1.674,1.411,.036,0x78827f);
  panel(0,2.043,.023,1.87,.097,.518,dark);
  panel(.397,1.174,.236,.071,.278,.04,dark);
  panel(.397,1.203,.268,.033,.144,.052,metal,3);
  for(const height of [.752,1.201,1.816]){
    panel(-.84,height,.204,.053,.088,.051,metal,3,.78);
    panel(.847,height,.204,.053,.088,.051,metal,3,.78);
  }
  for(let j=0;j<6;j++){
    panel(-.339,.758+j*.062,.231,.67,.028,.036,dark);
    panel(-.339,.783+j*.062,.246,.683,.019,.052,slate,3);
  }
  panel(.559,.822,.237,.154,.161,.035,view,3);
  panel(-.686,1.948,.239,.089,.055,.046,warm,4);
  panel(0,1.594,.231,1.252,.462,.033,dark);
  // Each plate carries the actual rail, station and side from the schedule.
  for(const [j,glyph] of [...f.code].entries()){
    const u=(j-1.5)*.252;
    for(const key of glyphs[glyph]){
      const [x,y]=({a:[0,1],b:[1,.5],c:[1,-.5],d:[0,-1],e:[-1,-.5],f:[-1,.5],g:[0,0]})[key];
      panel(u+x*.078,1.594+y*.149,.25,x?.026:.145,x?.129:.024,.007,0xe4e2d6);
    }
  }
  // A sealed inspection opening gives technicians access to the interior
  // duct. Choose the side closest to plumb and keep clear of both the gate
  // and the control cabinet. The sill and outer frame follow the real lean.
  const run=f.head.clone().sub(f.foot);
  const rise=run.dot(up),shrink=tube*r*(taper-1)/rise;
  let front,rank=Infinity;
  for(let i=0;i<24;i++){
    const c=i*TAU/24;
    if(Math.cos(c-b)>.923||Math.cos(c-a)>.966)continue;
    const slope=run.dot(heading(c))/rise+shrink;
    const cost=Math.abs(slope)+.031*(1-Math.cos(c-a));
    if(cost<rank){rank=cost;front=c}
  }
  const [u,,n]=face(front);
  const v=up.clone().addScaledVector(n,run.dot(n)/rise+shrink).normalize();
  const outward=u.clone().cross(v).normalize();
  const axes=[u,v,outward];
  const middle=f.foot.clone().addScaledVector(run,1.16/rise).addScaledVector(n,tube*r+1.16*shrink);
  const at=(x,y,z)=>middle.clone().addScaledVector(u,x).addScaledVector(v,y).addScaledVector(outward,z);
  entry?.(f.index%2,middle,u,v);
  const panelAt=(x,y,z,w,h,d,col,k)=>box(at(x,y,z),axes,w,h,d,col,k);
  panelAt(0,0,-.04,1.39,1.97,.27,slate);
  panelAt(0,0,.099,1.24,1.84,.035,dark);
  panelAt(0,0,.134,1.177,1.781,.055,0x717c7b);
  panelAt(0,1.032,.101,1.56,.073,.538,slate);
  panelAt(0,1.065,.35,1.568,.088,.039,metal,3);
  for(const side of [-1,1]){
    for(const y of [-.71,0,.71]){
      panelAt(side*.611,y,.151,.116,.156,.069,metal,3);
      rod(at(side*.611,y,.182),at(side*.611,y,.208),.029,dark);
    }
    panelAt(side*.5,.867,.169,.101,.032,.021,safety);
  }
  rod(at(0,.398,.144),at(0,.398,.227),.186,dark);
  rod(at(0,.398,.224),at(0,.398,.245),.162,metal,3);
  rod(at(0,.398,.243),at(0,.398,.251),.133,0x24404d,3);
  panelAt(.372,-.14,.23,.038,.28,.04,dark);
  for(const s of [-1,1])panelAt(.372,-.14+s*.132,.202,.07,.043,.091,slate);
}

// Find the exit of a horizontal line through a sheared conical shell. Used
// for the two ends of the inspection walk on the lowest transverse girder.
function lip(f,origin,tangent){
  const v=f.head.clone().sub(f.foot),q=origin.clone().sub(f.foot);
  const h=f.up.dot(v),t=f.up.dot(q)/h,dt=f.up.dot(tangent)/h;
  const a=q.addScaledVector(v,-t),b=tangent.clone().addScaledVector(v,-dt);
  const dr=f.r*tube*(taper-1),r=f.r*tube+t*dr,s=dt*dr;
  const A=b.lengthSq()-s*s,B=a.dot(b)-r*s,C=a.lengthSq()-r*r;
  return (Math.sqrt(Math.max(0.,B*B-A*C))-B)/A;
}

export function inspectionWalk({box,rod,transverse,entry,rail},site){
  if(!site.ties.length)return;
  const {a,b,width}=site.ties.at(-1);
  const {up,pair}=site;
  const axis=b.clone().sub(a).normalize();
  const normal=up.clone().cross(axis).normalize();
  const face=[normal,up,axis];
  const height=Math.max(1.86,Math.min(3.48,width*.245))*.48+.23;
  const gate=(end,j)=>end.clone().addScaledVector(up,height+j);
  const trim=width*.628;
  for(const side of [-1,1]){
    const left=gate(a,0).addScaledVector(normal,trim*side);
    const right=gate(b,0).addScaledVector(normal,trim*side);
    const reverse=axis.clone().negate();
    const A=left.clone().addScaledVector(axis,lip(pair[0],left,axis)-.47);
    const B=right.clone().addScaledVector(reverse,lip(pair[1],right,reverse)-.47);
    const span=A.distanceTo(B);
    const at=(t,y)=>A.clone().lerp(B,t).addScaledVector(up,y);
    transverse(at(0,.076),at(1,.076),up,.061,.156,dark);
    for(const h of [.592,1.152])rod(at(0,h),at(1,h),.039,metal,3);
    const count=Math.ceil(span/2.07);
    rail?.(side,A,B,count,trim);
    for(let i=0;i<count;i++){
      const t=(i+.5)/count;
      box(at(t,.052),face,.168,.105,.165,slate);
      rod(at(t,.056),at(t,1.164),.044,metal,3);
    }
  }
  // Hatches open inwards, keeping the walking width clear.
  for(const [j,end] of [a,b].entries()){
    const f=pair[j],dir=j?axis.clone().negate():axis;
    const meet=h=>{
      const q=gate(end,h);
      return q.addScaledVector(dir,lip(f,q,dir));
    };
    const v=meet(2.43).sub(meet(.03)).normalize();
    const u=v.clone().cross(dir).normalize(),n=u.clone().cross(v).normalize();
    const mid=meet(1.25);
    entry?.(2+j,mid,u,v);
    const part=(x,y,z,w,h,d,c)=>box(mid.clone().addScaledVector(u,x).addScaledVector(v,y).addScaledVector(n,z),[u,v,n],w,h,d,c);
    part(0,0,-.105,1.48,2.51,.41,dark);
    part(0,0,.117,1.306,2.325,.065,slate);
    part(0,1.31,.057,1.79,.104,.67,metal);
    part(0,1.095,.156,1.12,.059,.027,safety);
    part(.461,-.02,.177,.062,.294,.061,dark);
  }
}


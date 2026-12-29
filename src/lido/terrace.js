import {TAU,mix} from '../base/space.js';
import {X0,X1,Z0,Z1,S,Z,H,rx,rz,toe,water,deep,wet,rho,grade,bed,half,pi,signs} from './site.js';

// Chords meet at common vertices from the spring to all four outside
// corners. The last tessera at grade and the waterline have explicit rows.
export const chords=192;
const breaks=[0,Math.atan2(Z1/rz,X1/rx),half,Math.atan2(Z1/rz,X0/rx),pi,
  TAU+Math.atan2(Z0/rz,X0/rx),3*half,TAU+Math.atan2(Z0/rz,X1/rx),TAU];
export function angle(u){
  const a=u*8,i=Math.min(7,Math.floor(a));
  return mix(breaks[i],breaks[i+1],a-i);
}
function pool(k){
  const p=k.p;
  const rings=(m,a,b,h,j,rows=1,pitch=1)=>{
    k.grid(m,chords,rows,(u,v)=>{
      const theta=angle(u);
      const c=Math.cos(theta),s=Math.sin(theta);
      const r=mix(a,b,v),x=rx*r*c,z=rz*r*s,y=mix(h,j,v);
      const ramp=(j-h)/(b-a);
      const dx=-ramp*c/rx,dz=-ramp*s/rz,i=1/Math.hypot(dx,1,dz);
      return [[x,y,z],[dx*i,i,dz*i],[pitch*x,-pitch*z]];
    },{xs:4,ys:3});
  };
  rings(p.pool,0,toe,deep,deep,15,2);
  rings(p.pool,toe,wet,deep,water,8,2);
  rings(p.pool,wet,1,water,0,2,2);
  // Two runs of porous nosing and an exposed slot between them intercept
  // water dragged out of the basin, before it crosses the dry promenade.
  rings(p.cobalt,1,1.005,0,.0016,1,2);
  rings(p.pearl,1.005,1.03,.0016,.003);
  rings(p.coral,1.03,1.036,.003,.0006);
  rings(p.dark,1.036,1.0374,.0006,.0006);
  rings(p.coral,1.0374,1.043,.0006,.003);
  rings(p.pearl,1.043,1.076,.003,0);
  rings(p.jade,1.076,1.086,0,0);
  rings(p.lemon,1.086,1.09,0,0,1,2);
  rings(p.jade,1.09,1.094,0,0,1,2);
  // A single sweep to the walls keeps the finish continuous, including
  // the broad quarter circles between the circular basin and the block.
  k.grid(p.travertine,chords,28,(u,v)=>{
    const theta=angle(u),cx=rx*Math.cos(theta),cz=rz*Math.sin(theta);
    const end=Math.min(cx>=0?X1/cx:X0/cx,cz>=0?Z1/cz:Z0/cz);
    const r=mix(1.094,end,v);
    return [[cx*r,0,cz*r],[0,1,0],[cx*r,-cz*r]];
  },{xs:4,ys:5});
  const a=k.app.ward.access;
  k.floor(X0,X1,Z0,Z1,grade,'East Lido • sun court');
  a.register(S-rx,S+rx,Z-rz,Z+rz,(s,z)=>{
    const r=rho(s-S,z-Z);
    return r<wet?H+bed(r):-Infinity;
  },'East Lido • warm pool','wade',9);
}

function approach(k,x,z,w,d,az,low){
  const p=k.p,h=low-H;
  k.frame(x,0,z,az,()=>{
    const ramp=(m,a,b)=>k.quad(m,[a,h,d],[b,h,d],[b,0,0],[a,0,0],{step:.334,uv:(x,y,z)=>[x,-z]});
    ramp(p.travertine,-w/2+.307,w/2-.307);
    for(const side of signs){
      const x0=(w/2-.307)*side,x1=(w/2-.159)*side;
      ramp(p.jade,Math.min(x0,x1),Math.max(x0,x1));
      ramp(p.pearl,Math.min(x1,side*w/2),Math.max(x1,side*w/2));
      const xt=(w/2+.076)*side;
      // A true tapered kerb, dropped to match the path at the landing.
      const c=.098,c1=low<.05?.021:.084,base=-H-.024;
      // Two later side entrances from Bathers Walk cut through the
      // cheeks. The public paths meet the ramp at its surveyed height.
      const spans=x===X0&&side>0?[[0,2.748],[6.04,d]]:
        z===Z1&&side<0?[[0,2.54]]:[[0,d]];
      const top=t=>mix(c,h+c1,t/d);
      for(const [a,b] of spans){
        const l=xt-.075,r=xt+.075,ya=top(a),yb=top(b);
        k.quad(p.shell,[r,base,b],[r,base,a],[r,ya,a],[r,yb,b],{step:.436});
        k.quad(p.shell,[l,base,a],[l,base,b],[l,yb,b],[l,ya,a],{step:.436});
        k.quad(p.pearl,[l,yb,b],[r,yb,b],[r,ya,a],[l,ya,a],{step:.312});
        k.quad(p.shell,[l,base,b],[r,base,b],[r,yb,b],[l,yb,b]);
        if(a>0)k.quad(p.shell,[r,base,a],[l,base,a],[l,ya,a],[r,ya,a]);
        k.block(xt,(a+b)/2,.15,b-a,-.38,.239);
      }
    }
  });
  const ex=x+Math.round(Math.sin(az))*d,ez=z+Math.round(Math.cos(az))*d;
  if(z===ez)k.floor(Math.min(x,ex),Math.max(x,ex),z-w/2,z+w/2,x0=>h*(x0-x)/(ex-x),'East Lido • west walk');
  else k.floor(x-w/2,x+w/2,Math.min(z,ez),Math.max(z,ez),(_,z0)=>h*(z0-z)/(ez-z),'East Lido • garden walk');
}

function rim(k){
  const p=k.p;
  const wall=(a,b)=>{
    const w=b-a,x=(a+b)*.5;
    k.box(p.travertine,x,-.096,-.251,w,.419,.501,{faces:15,step:.476});
    k.box(p.slate,x,.109,-.251,w,.067,.524,{faces:3,step:.511});
    k.box(p.pearl,x,.178,-.264,w,.081,.524,{faces:31,step:.433});
    k.block(x,-.251,w,.526,-.4,.549);
  };
  // Four low masonry benches tie into the adjoining ramp cheeks.
  const run=(x,z,start,end,gap,az)=>k.frame(x,0,z,az,()=>{
    wall(start,-gap/2);wall(gap/2,end);
  });
  run(X0,0,Z0+.526,Z1-.526,5.8,-half);
  run(X1,0,-Z1+.526,-Z0-.526,3.12,half);
  run(0,Z0,-X1,-X0,4.032,pi);
  run(0,Z1,X0,X1,4,0);
  approach(k,X0,0,5.8,28+X0,-half,.08);
  approach(k,X1,0,3.12,26-X1,half,.012);
  approach(k,0,Z1,4,30-Z1,0,.08);
  approach(k,0,Z0,4.032,30+Z0,pi,.012);
}

export function terrace(k){
  pool(k);rim(k);
  k.shot('water',-9.02,grade(-9.02,3.5),3.5,4.12,1.79,-2.42);
  k.shot('west',-24.612,-.119,-.669,6.38,1.41,.929);
  k.shot('veranda',13.92,0,5.497,-.11,1.46,-1.74);
  k.shot('shallow',-3.291,grade(-3.291,8.713),8.713,4.67,-.71,-2.238);
  k.shot('refraction',3.752,grade(3.752,2.984),2.984,2.28,-1.47,-.349);
  k.shot('rays',.799,0,17.315,-.337,1.68,-11.083);
  k.shot('inlet',-1.583,deep,.035,-.218,.547,-.045);
  k.shot('jet',-2.824,deep,-1.428,.19,.583,.673);
  k.shot('bird',-39.2,30.8,-15.97,4.23,-.913,-1.17);
  k.shot('stars',5.54,deep,-1.029,1.88,4.03,-16.02);
  k.shot('gate',.22,-.147,28.107,-.93,1.17,-8.26);
}

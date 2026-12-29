// Cotton warps continue through an overcast finish. Knots collect several
// ends that rest on the floor or bridge a neighbouring tow.
import {Skin} from './rug-shell.js';
import {mix,clamp,rng,TAU} from '../base/space.js';

const {sin,cos,hypot,abs,min,max,sqrt}=Math;

// Rounded binding on the front and back of the cloth. The first ring
// uses the top triangulation verbatim, including the compressed corners.
export function castEdge(shape,config,colour){
  const {w,h,seed}=config;
  const {xs,zs,sample}=shape;
  const mesh=new Skin();
  for(const x of [-1,1])for(const side of [false,true]){
    const values=side?zs:xs;
    const field=side?shape.side(x):shape.end(x);
    const forward=side?x>0:x<0;
    const extent=(side?h:w)*.5;
    const offset=seed+x*.317+(side?.83:0);
    const stations=[];
    for(let j=0;j<values.length-1;j++){
      const a=values[j],b=values[j+1],m=Math.ceil((b-a)/.0068);
      for(let i=0;i<m;i++)stations.push(mix(a,b,i/m));
    }
    stations.push(extent);
    let last=null;
    for(const u of stations){
      const knot=field(u);
      const arc=(u+extent);
      const p=TAU*arc/.0287+offset;
      const crimp=(sin(p)+.62*cos(1.832*p)+.29*sin(.72*p))*clamp((extent-abs(u))/.0084,0,1);
      const r=.00384+.00039*crimp;
      const f=max(0,1-(extent-abs(u))/.0084);
      const c=1/hypot(1,f);
      const east=side?c*x:c*f*Math.sign(u);
      const south=side?c*f*Math.sign(u):c*x;
      const wrap=side?(h/2-u)/h:0;
      const dye=colour(wrap);
      const len=knot.y-knot.down;
      const ring=[];
      // A folded end is compact at the seam and thicker on the outside.
      for(const [radius,l,v,weight] of [
        [0,1,0,.958],[.55,.933,.00212,.988],[.981,.763,.0054,1.033],
        [1,.49,.0093,1.064],[.857,.192,.0126,.951],[.322,.041,.01518,.921],[0,0,.0165,.91],
      ]){
        const width=radius*r;
        const q=weight*(1+.051*crimp);
        const [a,b,d]=dye;
        const bleach=side?mix(.165,.261,f):.261;
        const y=knot.down+len*l+width*.103*crimp*sin(l*4);
        ring.push(mesh.add(knot.x+east*width,y,knot.z+south*width,
          arc+side*.117,v,q*mix(a,.518,bleach),q*mix(b,.412,bleach),q*mix(d,.292,bleach)));
      }
      if(last)for(let i=0;i<ring.length-1;i++){
        if(forward)mesh.quad(last[i],ring[i],ring[i+1],last[i+1]);
        else mesh.quad(ring[i],last[i],last[i+1],ring[i+1]);
      }
      last=ring;
    }
  }
  // Underside follows every boundary break, without a rectangular core
  // penetrating the lifted edges. Reduce density away from the perimeter.
  const pick=a=>a.filter((x,i)=>i<7||i>=a.length-7||i%3===0);
  const innerX=pick(xs);
  const row=(zsLocal,j)=>{
    const z=zsLocal[j];
    // The last few transverse picks are closer together than the
    // washed edge can move sideways. Match their stations exactly.
    const sel=j<5||j+5>=zsLocal.length?xs:innerX;
    return sel.map(x=>{
      const p=sample(x,z);
      return {x,id:mesh.add(p.x,p.down,p.z,x,z,.248,.209,.165)};
    });
  };
  let prev;
  // Keep the complete z boundary. A missing T junction would become
  // visible from underneath the corner at floor level.
  for(let j=0;j<zs.length;j++){
    const next=row(zs,j);
    if(prev){
      let a=0,b=0;
      while(a+1<prev.length||b+1<next.length){
        const i=prev[a].id,k=next[b].id;
        if(a+1<prev.length&&(b+1===next.length||prev[a+1].x<=next[b+1].x)){
          mesh.face(i,prev[++a].id,k);
        }else{
          mesh.face(i,next[++b].id,k);
        }
      }
    }
    prev=next;
  }
  return mesh.finish();
}

// Cross-section of the knot and of the lower, compressed yarns. The
// circumferential coordinates keep the twist attached to each curve.
function rope(mesh,points,n,tint,salt,knotted){
  if(mesh.inspect)mesh.inspect({points,knotted,start:mesh.p.length/3,ring:n,offset:mesh.indices.length});
  let prev=null,dist=salt%.913;
  for(let i=0;i<points.length;i++){
    const p=points[i],a=points[max(0,i-1)],b=points[min(points.length-1,i+1)];
    const xi=b.x-a.x,zi=b.z-a.z,yi=b.y-a.y;
    const q=1/hypot(xi,zi);
    const row=[];
    if(i){
      const t=points[i-1];
      dist+=hypot(p.x-t.x,p.y-t.y,p.z-t.z);
    }
    for(let j=0;j<n;j++){
      const phase=TAU*j/n+p.twist;
      const cross=p.r*cos(phase);
      const roll=knotted?p.wound*sin(phase+salt):0;
      const light=p.shade*(1+.048*sin(phase+salt));
      row.push(mesh.add(p.x+zi*q*cross+xi*q*roll,p.y+p.h*sin(phase),p.z-xi*q*cross+zi*q*roll,
        // A sign bit marks the cut ends. Restore the length before
        // interpolation so that the two plies keep a continuous twist.
        !knotted&&i===points.length-1?-dist:dist,knotted?.031+phase*.00181:phase*.0012,
        light*tint[0],light*tint[1],light*tint[2]));
      // A thread curves even when its silhouette is below a pixel. Its
      // normal follows the actual tapered ellipse along the strand.
      const nx=cos(phase)/p.r,ny=sin(phase)/p.h;
      let tan=q*(ny*yi+nx*cos(phase)*(b.r-a.r)+ny*sin(phase)*(b.h-a.h));
      // Loose fibres turn over at the cut end. Share a rounded normal
      // between the final side course and the short cut face.
      if(!knotted&&i===points.length-1)tan-=.862*hypot(nx,ny,tan);
      const inv=1/hypot(nx,ny,tan);
      mesh.spun.push((zi*nx-xi*tan)*inv*q,ny*inv,(-xi*nx-zi*tan)*inv*q);
    }
    if(prev)for(let j=0;j<n;j++){
      const k=(j+1)%n;
      mesh.quad(prev[j],prev[k],row[k],row[j]);
    }
    prev=row;
  }
  // Close the soft ends. The inner edge is always inside a knot or hem.
  for(let i=1;i<n-1;i++)mesh.face(prev[0],prev[i],prev[i+1]);
}

// Place short pliable cords under gravity. Look for overlap with already
// deposited cords in the adjacent bins and lift the section that crosses
// them. The first few millimetres are bound inside the knot.
function spread(){
  const slots=new Map(),step=.012;
  const bucket=(x,z)=>Math.floor(x/step)*4096+Math.floor(z/step);
  return points=>{
    const counts=points.length-1;
    for(let i=1;i<=counts;i++){
      const a=points[i-1],b=points[i];
      // Quadrature along the segment catches two cords crossing between
      // stations. Soft ends can flatten slightly where they touch.
      for(const t of [.25,.5,.75,1]){
        const x=mix(a.x,b.x,t),z=mix(a.z,b.z,t),id=bucket(x,z);
        const pieces=slots.get(id);
        if(!pieces)continue;
        const h=mix(a.h,b.h,t),r=mix(a.r,b.r,t);
        let bound=mix(a.y,b.y,t);
        for(const e of pieces){
          const u=clamp(((x-e.x)*e.dx+(z-e.z)*e.dz)*e.k,0,1);
          const d=(x-e.x-u*e.dx)**2+(z-e.z-u*e.dz)**2;
          const reach=(e.r+r)*.794;
          if(d>=reach*reach)continue;
          bound=max(bound,e.y+u*e.dy+.795*(e.h+h)*sqrt(1-d/(reach*reach)));
        }
        const rise=bound-mix(a.y,b.y,t);
        if(rise>0){
          if(i!==1)a.y+=rise*(1-t)/(t*t+(1-t)**2);
          b.y+=rise*t/(t*t+(1-t)**2);
        }
      }
    }
    for(let i=0;i<counts;i++){
      const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z;
      const e={x:a.x,y:a.y,z:a.z,dx,dy:b.y-a.y,dz,k:1/(dx*dx+dz*dz),
               r:.5*(a.r+b.r),h:.5*(a.h+b.h)};
      const x0=Math.floor((min(a.x,b.x)-.003)/step),x1=Math.floor((max(a.x,b.x)+.003)/step);
      const z0=Math.floor((min(a.z,b.z)-.003)/step),z1=Math.floor((max(a.z,b.z)+.003)/step);
      for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
        const key=x*4096+z;
        if(!slots.has(key))slots.set(key,[]);
        slots.get(key).push(e);
      }
    }
  };
}

export function ends(shape,{w,seed,body},inspect=null){
  const fabric=new Skin();
  fabric.spun=[];
  fabric.inspect=inspect;
  const foot=body==='lichen';
  const pitch=foot?.0152:.0163;
  const n=Math.round((w-.009)/pitch);
  const random=rng(seed+173);
  for(const sign of [-1,1]){
    const edge=shape.end(sign),settle=spread();
    const phase=random(0,TAU);
    for(let j=0;j<n;j++){
      const u=(w-.009)*((j+.5)/n-.5)+random(-.00082,.00082);
      const {x,y,z,down}=edge(u);
      const colour=random(.88,1.063);
      const tint=[.619*colour,.516*colour,.391*colour];
      // Traffic brushes a few adjacent tufts sideways near the bed
      // and where the walking line meets the corner of the large rug.
      const worn=foot?.71*Math.exp(-(((u-.262)/.069)**2)):-.62*Math.exp(-(((u+1.176)/.079)**2));
      const heading=.157*sin(u*8+phase)+.214*cos(u*17.9+1.38*phase)+.082*sin(u*6)+worn+random(-.216,.216);
      const comb=.00297*cos(54.9*u+3*phase)+random(-.00153,.00154);
      const s=random(.94,1.08);
      const length=random(.00819,.01075);
      const endX=x+length*heading*.373,endZ=z+sign*length;
      const start=down+(y-down)*.62;
      const join=max(.00264,start*.648)+random(-.00027,.00037);
      const knot=[
        [0,.00534,.00169,.92,0],[.421,.00337,.00151,.906,.00043],
        [.582,.00394,.00233,1.036,.00047],[.745,.00365,.00204,.969,.00046],
        [.86,.00386,.00219,1.023,.00044],[1,.00332,.00163,.882,.00041],
      ].map(([t,r,h,shade,wound])=>({
        x:mix(x,endX,t),y:mix(start,join,t),z:mix(z,endZ,t),r:r*s,h:h*s,
        twist:t*.39+u*3.33,shade,wound
      }));
      rope(fabric,knot,6,tint,53.9*j+seed,true);
      const tow=(foot?.047:.055)+random(-.0082,.0078)+.0052*sin(47*u+phase)-abs(worn)*.009;
      const strandCount=[3,4,4,4,4,4,5][Math.floor(random()*7)];
      for(let k=0;k<strandCount;k++){
        const fraction=k/(strandCount-1)-.5;
        const alpha=heading+random(-.108,.108)+fraction*random(.061,.194);
        const extent=tow*random(.807,1.103);
        const radius=random(.00094,.0013),base=join+random(-.00068,.00042);
        const ripple=random(0,TAU),shift=random(-.00211,.00214);
        const flip=random(-.19,.19);
        const colour0=random(.913,1.11);
        const points=[0,.126,.309,.526,.746,.899,1].map(t=>{
          const reach=t*extent;
          const curl=comb*t*sin(7.1*t+phase+u*38)+t*shift*sin(9*t+ripple)
                    +.00149*t*sin(11*t+phase+u*48)+.00106*t*t*sin(16*t+ripple);
          // All warps pass through the narrow waist of their own knot.
          const start=t===0?.00512:strandCount>4?.00648:.00591;
          const dx=fraction*start*(1+t*.57)+sin(alpha)*reach+cos(alpha)*curl;
          const r=radius*(t===1?.822:1+.058*sin(11*t+ripple));
          const h=r*(.825-.14*t);
          const lift=(base-radius*.825)*(1-t)**6;
          const twist=.29*sin(7*t+ripple)+flip+.43;
          const turn=.00068*t*sin(7*t+phase)+.00044*t*cos(u*87+3.5*t);
          return {
            x:endX+dx,y:h+.000041+lift+.00032*(sin(9*t+ripple)**6),
            z:endZ+sign*(cos(alpha)*reach-.00138+turn-sin(alpha)*curl),r,h,twist,
            shade:colour0*(.992+.047*cos(14*t+ripple)),
          };
        });
        // Loose cotton retains some bending stiffness. Relax the
        // centreline before the unilateral contacts with the boards.
        let a=points[0];
        for(let k=1;k<points.length-1;k++){
          const b=points[k],c=points[k+1];
          const u=hypot(b.x-a.x,b.z-a.z),v=hypot(c.x-b.x,c.z-b.z);
          const tx=mix(a.x,c.x,u/(u+v)),tz=mix(a.z,c.z,u/(u+v));
          points[k]={...b,x:mix(b.x,tx,.414),z:mix(b.z,tz,.414)};
          a=b;
        }
        settle(points);
        rope(fabric,points,4,tint,k+17.21*j,false);
      }
    }
  }
  const g=fabric.finish();
  g.attributes.normal.array.set(fabric.spun);
  return g;
}

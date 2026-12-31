import {Color,MathUtils} from 'three';
import {F,PI,TAU,Y,shift,sides,v3} from '../cycles/workshop.js';
import {surface,studs,coverCols,coverRows} from '../cycles/saddle.js';
import {joints} from '../civic/articulation.js';
import {patterns} from '../civic/patterns.js';

// The seat bone already moves 24 mm with the rider. Carry 17 mm on the
// telescoping post and 7 mm in the coils. The third skin byte blends
// toward the rigid frame in the existing surface and shadow shaders.
export const lowerSeat=Symbol('sprung support');
export const springShare=y=>Math.round(74*MathUtils.clamp((.914-y)/.039,0,1));
const skin=(coverCols+1)*(coverRows+1);

export function supportWeights(ids,p,parts){
  const post=parts.find(x=>x[1]==='post')[0],seat=parts.find(x=>x[1]==='seat')[0];
  for(let i=post;i<seat;i++)if(ids.getX(i)===joints.seat)ids.setZ(i,springShare(p.getY(i)));
}

export function replaceSaddle(remove,g,parts){
  const {position:p,uv}=g.attributes;
  const post=parts.find(x=>x[1]==='post')[0],k=parts.findIndex(x=>x[1]==='seat'),seat=parts[k][0];
  // Keep the underside, with its existing baked contact and bridge.
  remove.fill(1,seat,seat+skin);
  remove.fill(1,seat+2*skin,parts[k+1][0]);
  // The springs and bottom nuts are the only nickel behind the clamp.
  for(let i=post;i<seat;i++)if(p.getZ(i)>.89&&Math.floor(uv.getX(i)*4)===2&&
    Math.floor(uv.getY(i)*4)===2)remove[i]=1;
}

// Preserve the individual hide colour, including the courier's darker
// leather. The front of the sling is clear of the two oiled hollows.
export function hideColor(g){
  const {position:p,color}=g.attributes;
  const {parts}=p.count===patterns.market0.n?patterns.market0:patterns.courier0;
  const first=parts.find(x=>x[1]==='seat')[0];
  const c=new Color(0,0,0);
  for(let i=first;i<first+skin;i++){
    const t=Math.floor((i-first)/(coverCols+1))/coverRows;
    if(t<.1||t>.45)continue;
    const fade=.94+.064*Math.sin(PI*t);
    c.r=Math.max(c.r,color.getX(i)/fade);
    c.g=Math.max(c.g,color.getY(i)/fade);
    c.b=Math.max(c.b,color.getZ(i)/fade);
  }
  return {value:c};
}

function caps(){
  return sides.flatMap(side=>studs.map(([x,t])=>{
    const u=x*side,q=v3(surface(u,t));
    const du=v3(surface(u+.001,t)).sub(v3(surface(u-.001,t)));
    const dv=v3(surface(u,t+.001)).sub(v3(surface(u,t-.001)));
    return {q,axis:dv.cross(du).normalize()};
  }));
}

function sling(g){
  g.section(joints.seat);
  const rivets=caps();
  // Keep the original grid at the cut edge and spend extra rows where
  // the headed fasteners draw the leather into shallow dimples.
  const grid=(count,extra)=>[...Array.from({length:count+1},(_,i)=>i/count),...extra].sort((a,b)=>a-b);
  const us=grid(coverCols,sides.flatMap(s=>[.36,.616,.705].map(x=>.5+x*s/2)));
  const vs=grid(coverRows,[.101,.713,.905,.936]);
  const m=us.length-1,n=vs.length-1;
  g.patch(F.hide,m,n,(_u,_v,i,j)=>{
    const [x,y,z,fade]=surface(us[i]*2-1,vs[j]),p=v3([x,y,z]);
    for(const {q,axis} of rivets){
      const d=p.distanceTo(q);
      if(d<.012)p.addScaledVector(axis,-.00117*(1-MathUtils.smoothstep(d,.002,.012)));
    }
    const oil=Math.max(0,1-((Math.abs(x)-.046)/.055)**2-((z-.898)/.064)**2);
    return [p.x,p.y,p.z,fade*(1-.19*oil)];
  },{flip:true,tex:(_u,_v,i,j)=>[us[i],vs[j]]});

  // Roll the perimeter back under the sling. Match the old inner skin
  // linearly between its stations, including at the new near-edge knots.
  for(const s of sides)for(const lengthwise of [true,false]){
    const knots=lengthwise?vs:us,cols=lengthwise?coverRows:coverCols;
    const edge=(t,h)=>surface(lengthwise?s:2*t-1,lengthwise?t:(s+1)/2,h);
    g.patch(F.hem,knots.length-1,3,(_u,_v,i,j)=>{
      const t=knots[i],w=t*cols,k=Math.min(cols-1,Math.floor(w));
      const p=v3(edge(t,0)),x=lengthwise?s:2*t-1,v=lengthwise?t:(s+1)/2;
      const aft=Math.max(0,1-6*(1-v)),nose=Math.max(0,1-6*v);
      if(j===3)p.copy(v3(edge(k/cols,.005))).lerp(v3(edge((k+1)/cols,.005)),w-k);
      else{
        const turn=j===0?0:j===1?.00115:.0016;
        p.x+=turn*x;
        p.z+=turn*(aft*1.55-nose*.67);
        p.y-=[0,.0016,.0062+aft*.0028][j];
      }
      return [p.x,p.y,p.z,[.98,1.18,.8,.48][j]];
    },{flip:lengthwise?s<0:s>0});
  }
  for(const {q,axis} of rivets)g.turn(F.brass,q.toArray(),axis.toArray(),[
    [-.0019,.0035,.38],[-.00074,.00466,.59],[-.00009,.00463],
    [.00045,.00415],[.0007,.00012]],12);
}

function suspension(g,side){
  // Each coil closes under a dished washer. Tight final turns have a
  // smaller radius, leaving the central stud accessible with a socket.
  const base=[side*.053,.855,.923];
  const angle=t=>(side<0?2.05:-.31)+4.25*TAU*t;
  const level=t=>.863+.0628*(t-.84*Math.sin(TAU*t)/TAU);
  g.section(lowerSeat);
  g.patch(F.nickel,8,86,(u,t)=>{
    const a=angle(t),radial=Math.cos(u*TAU),up=Math.sin(u*TAU);
    const end=MathUtils.smoothstep(Math.min(t,1-t),.022,.257);
    const radius=.0085+.0107*end+.0026*Math.sin(PI*t)+.0026*radial;
    const y=level(t)+.0026*up;
    const shade=(.37+.63*end)*(.87+.13*radial);
    return [base[0]+radius*Math.cos(a),y,base[2]+radius*Math.sin(a),shade];
  },{wrapU:true});
  for(const t of [0,1]){
    const a=angle(t),s=2*t-1;
    g.disc(F.black,[base[0]+.0085*Math.cos(a),level(t),base[2]+.0085*Math.sin(a)],
      [-s*Math.sin(a),0,s*Math.cos(a)],.0026,8);
  }
  for(const s of sides){
    const y=s<0?.861:.928,axis=[0,-s,0],p=[base[0],y,base[2]];
    g.turn(F.black,p,axis,[[.0036,.0053],[.0039,.011],[.0045,.012],[.0054,.0115],[.006,.0055]],16);
    g.turn(F.steel,p,axis,[[.0057,.005],[.0063,.0067],[.0106,.0067],[.0114,.0056],[.0114,.003]],6);
    g.barrel(F.black,shift(p,0,-s*.00605),Y,.00345,.0141,8);
  }
  g.turn(F.rubber,base,Y,[[-.005,.0148],[-.003,.0175],[-.0019,.0173]],20);
  g.turn(F.black,base,Y,[[-.013,.0045],[-.012,.0065],[-.007,.0065],[-.006,.0045]],6);
  g.disc(F.steel,shift(base,0,-.0126),[0,-1,0],.0032,10);
}

export function closeSaddle(g){
  sling(g);
  for(const side of sides)suspension(g,side);
}

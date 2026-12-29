import {mix,R} from '../base/space.js';

const sides=[-1,1];
const arches=new Set(['weir','locks','gardens','nursery']);

export function archForm(r){
  if(!arches.has(r.id))return null;
  const [a,b]=r.clear,start=a-1.96,end=b+1.96;
  const span=end-start,n=span>90?10:8,high=span*(r.id==='nursery'?.115:.139);
  const width=span*.0061,depth=width*1.24;
  const lean=r.width>9?-.129:-.090;
  // Place even the inside corner outboard of the rail and the projecting
  // head of the lamps. The tie starts directly above the end bearing.
  const edge=r.radius+.431+width*.5;
  const reach=t=>4*high*(t-start)*(end-t)/(span*span)-.45;
  const line=y=>edge+lean*y;
  return {start,end,span,n,high,width,depth,lean,edge,line,reach};
}

// A continuous folded section gives the crown an unbroken highlight.
// The underslung flange is kept free for inspection of the hanger sockets.
export function rib(r,sheet,f,distant){
  const arch=archForm(r);
  if(!arch)return;
  const {start,end,n,width:w,depth:h,line,reach}=arch;
  const mat=distant?f.wash:f.rail;
  const steps=n*(distant?3:12);
  const rows=Array.from({length:steps+1},(_,i)=>mix(start,end,i/steps));
  const profile=distant?
    [[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5],[-.5,-.5]]:
    [[-.5,-.418],[-.5,.384],[-.478,.448],[-.416,.5],[.416,.5],[.478,.448],[.5,.384],
      [.5,-.418],[.423,-.5],[-.423,-.5],[-.5,-.418]];
  for(const side of sides){
    let v=0;
    const path=profile.map(([x,y],i)=>{
      if(i)v+=Math.hypot((x-profile[i-1][0])*w,(y-profile[i-1][1])*h);
      const hAt=t=>reach(t)+h*y;
      return [t=>side*(line(hAt(t))+w*x),hAt,v,y<0?.814:1];
    });
    sheet.section(mat,rows,path,distant?0x284639:0x346855,{reverse:side<0,rough:1.187,metal:.169});
    if(distant)continue;
    for(const sign of sides){
      const seam=y=>[t=>side*(line(reach(t)+y)+w*.506*sign),t=>reach(t)+y,y];
      sheet.strip(mat,rows,seam(-h*.36),seam(-h*.307),0xb38f5c,
        {reverse:side*sign>0,rough:1.23,metal:.573});
    }
  }
}

// Place a diagonal in the tangent frame of its midpoint. All end sockets
// follow the same vertical plane as their corresponding rib.
function member(r,k,arch,side,a,b,y0,y1,width,depth,mat,level=0){
  const mid=(a+b)*.5,y=(y0+y1)*.5,q=side*arch.line(y);
  const along=(b-a)*(1-r.grade(mid)*r.ds*r.ds/R),rise=y1-y0;
  const across=rise*arch.lean*side;
  const pitch=Math.atan2(rise,Math.hypot(along,across)),yaw=-Math.atan2(across,along);
  k.set(r.frame(mid,q)).box(mat,0,y,0,Math.hypot(along,across,rise)+.041,width,depth,
    {rot:[0,yaw,pitch],level});
}

export function framework(r,f,k){
  const arch=archForm(r);
  if(!arch)return;
  const {start,end,n,reach,width:w,depth:h,line,edge}=arch;
  for(const side of sides){
    for(let i=0;i<n;i++){
      const u=mix(start,end,i/n),m=mix(start,end,(i+.5)/n),v=mix(start,end,(i+1)/n);
      const y=reach(m);
      if(i>0)member(r,k,arch,side,u,m,-.495,y,w*.316,w*.452,f.chalk);
      if(i<n-1)member(r,k,arch,side,m,v,y,-.495,w*.316,w*.452,f.chalk);
    }
    for(let i=0;i<=n;i++){
      const t=mix(start,end,i/n);
      const d=edge-r.radius;
      k.set(r.frame(t,side*edge));
      k.box(f.char,0,-.625,-side*(d*.5+.099),1.036,.83,d+1.025);
      k.box(f.paint,0,-.483,0,1.147,1.083,w+.189);
    }
  }
  // Tie the two compression members together above the clear headroom.
  const outer=n>8?.35:.4375;
  for(const u of [outer,1-outer]){
    const x=mix(start,end,u),y=reach(x)-.06;
    const q=line(y);
    const d=w*.69;
    k.set(r.frame(x));
    k.box(f.paint,0,y,0,d,h*.448,2*q);
    k.box(f.char,0,y-h*.195,0,d+.069,.067,2*q,{level:1});
    for(const sign of sides){
      const dy=.77*w;
      k.box(f.paint,0,y-dy*.5,sign*(q-.62*w),d*.717,w*.18,w*1.532,
        {rot:[-sign*Math.atan2(.77,1.24),0,0],level:1});
    }
  }
}

export function ironwork(r,f,k){
  const arch=archForm(r);
  if(!arch)return;
  const {start,end,n,reach,width:w,depth:h,edge,line,lean}=arch;
  for(const side of sides){
    for(let i=0;i<=n;i++){
      const u=mix(start,end,i/n);
      const inner=side*(w*.5+.144);
      const d=edge-r.radius;
      k.set(r.frame(u,side*edge));
      // The pair of cheeks retains a pin, with an access cover on the
      // outer side. Transverse flanges carry its reaction into the box.
      k.box(f.char,0,-.529,inner-.046*side,.976,.864,.085,{level:2});
      k.box(f.paint,0,-.529,inner,.802,.719,.061,{level:2});
      k.box(f.paint,0,.048,0,1.181,.067,w+.268,{level:3});
      for(const x of [-.493,.493]){
        k.box(f.paint,x,-.838,-side*(d*.5+.158),.086,.34,d+.819,{level:2});
        for(const y of [-.797,-.529,-.255])
          k.post(f.gold,x*.69,y,inner+.043*side,.043,.067,
            {rot:[Math.PI*.5,0,0],seg:6,level:4});
      }
      k.post(f.copper,0,-.529,inner+.051*side,.169,.069,{rot:[Math.PI*.5,0,0],seg:12,level:3});
      k.post(f.char,0,-.529,inner+.088*side,.093,.047,{rot:[Math.PI*.5,0,0],seg:12,level:3});
      if(i===n)continue;
      const m=mix(start,end,(i+.5)/n),v=mix(start,end,(i+1)/n);
      const high=reach(m);
      const slope=Math.atan((reach(m+.05)-reach(m-.05))/.1);
      const tilt=Math.atan(lean*side);
      k.set(r.frame(m,side*line(high)));
      k.box(f.char,0,high,0,.199,h*1.102,w+.065,{rot:[tilt,0,slope],level:2});
      k.box(f.paint,0,high,0,.151,h*1.135,w+.08,{rot:[tilt,0,slope],level:2});
      // Thickened end ferrules keep the paint edge clear of the moving pin.
      for(const [a,b,ya,yb] of [[u,m,-.495,high],[m,v,high,-.495]]){
        if(a===start||b===end)continue;
        const len=Math.hypot(b-a,yb-ya);
        const socket=(p,q,w1,d1,finish,level)=>member(r,k,arch,side,
          mix(a,b,p/len),mix(a,b,q/len),mix(ya,yb,p/len),mix(ya,yb,q/len),w1,d1,finish,level);
        for(const [x,y] of [[.106,1.047],[len-1.047,len-.106]]){
          socket(x,y,w*.388,w*.539,f.paint,2);
          const centre=x<1?y:x;
          socket(centre-.046,centre+.046,w*.416,w*.574,f.gold,3);
        }
      }
    }
  }
}

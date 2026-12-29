import {mix} from '../base/space.js';
import {half,pi,signs} from './works.js';

// Three complementary elliptical profiles meet at a common crown. The
// ridges are true groins, not two full barrels passing through one another.
const spring=3.34,rise=4.02,rZ=3.42;
const spans=[[-9.44,3.64],[0,4.64],[9.44,3.64]];
const aisles=[-8,0,8];
const width=14.24;
const nrm=(x,y,z)=>{const l=Math.hypot(x,y,z);return [x/l,y/l,z/l]};
const xy=(x,y)=>[x,y];
const v=(p,n,uv)=>[p,n,uv];
const number=(k,a,b)=>k.rng(a,b);

const wellRatio=.304;
const shaftX=wellRatio*4.64,shaftZ=wellRatio*rZ;
function vault(k,rx,lantern){
  const gap=lantern?wellRatio:0;
  const split=Math.asin(gap),t0=3/14;
  const angle=t=>!lantern?t*half:t<t0?split*t/t0:mix(split,half,(t-t0)/(1-t0));
  const p=k.p;
  for(const sx of signs)for(const sz of signs){
    // The higher of the two barrel surfaces is the web. On either
    // side of the seam the other barrel lies outside the visible patch.
    k.grid(p.ivory,8,14,(u,v0)=>{
      const a=angle(v0),s=Math.sin(a),t=Math.cos(a);
      const x=sx*rx*s,z=sz*rZ*mix(Math.max(gap,s),1,.5-.5*Math.cos(Math.PI*u));
      return v([x,spring+rise*t,z],nrm(-sx*s/rx,-t/rise,0),xy(rx*a*sx,z));
    },{flip:sx===sz,xs:8,ys:2});
    k.grid(p.ivory,8,14,(u,v0)=>{
      const a=angle(v0),s=Math.sin(a),t=Math.cos(a);
      const x=sx*rx*mix(Math.max(gap,s),1,.5-.5*Math.cos(Math.PI*u)),z=sz*rZ*s;
      return v([x,spring+rise*t,z],nrm(0,-t/rise,-sz*s/rZ),xy(x,-rZ*a*sz));
    },{flip:sx!==sz,xs:8,ys:2});
  }
  // The dressed diagonal rib continues down to the impost and conceals
  // the junction between two different ellipse sections.
  k.detail(1,()=>{
    for(const sx of signs)for(const sz of signs){
      const path=[];
      for(let i=0;i<=12;i++){
        const a=mix(split,half,i/12);
        path.push([rx*sx*Math.sin(a),spring+rise*Math.cos(a),rZ*sz*Math.sin(a)]);
      }
      k.tube(p.pale,path,.089,{seg:7,segs:17});
    }
    if(lantern)return;
    k.rod(p.rose,[0,spring+rise-.096,0],[0,spring+rise+.03,0],.318,{seg:20});
    k.rod(p.cream,[0,spring+rise-.143,0],[0,spring+rise-.088,0],.231,{seg:20});
    k.ring(p.bronze,0,spring+rise-.153,0,.18,.018,{rot:[half,0,0]});
  });
}

function crossing(k,rx){
  // One transverse band between two cells. The lower intrados is set
  // one course below the web. Narrow side faces close the re-entrant edges.
  const p=k.p;
  const a=rx-.111,b=rise-.111,d=.58;
  k.grid(p.pale,30,3,(u,t)=>{
    const theta=pi*(u-.5),s=Math.sin(theta),c=Math.cos(theta);
    return v([a*s,spring+b*c,(2*t-1)*d],nrm(-s/a,-c/b,0),[a*theta,2*d*t]);
  },{xs:2,ys:3});
  for(const side of signs){
    k.grid(p.cream,30,1,(u,t)=>{
      const theta=pi*(u-.5);
      return v([(a+.116*t)*Math.sin(theta),spring+(b+.116*t)*Math.cos(theta),side*d],
        [0,0,side],[a*theta,t*.116]);
    },{flip:side<0,xs:2});
    k.detail(1,()=>{
      const points=[];
      for(let i=0;i<=18;i++){
        const theta=pi*(i/18-.5);
        points.push([a*Math.sin(theta),spring+b*Math.cos(theta),side*(d-.081)]);
      }
      k.tube(p.rose,points,.064,{seg:7,segs:31});
    });
  }
}

function supports(k){
  const p=k.p;
  for(const [x,rx] of spans)for(const z of aisles)k.frame(x,0,z,0,()=>vault(k,rx,x===0&&z===0));
  for(const [x,rx] of spans)for(const z of [-4,4])k.frame(x,0,z,0,()=>crossing(k,rx));
  for(const x of [-5.22,5.22])for(const z of aisles)k.frame(x,0,z,half,()=>crossing(k,rZ));
  for(const x of [-5.22,5.22])for(const z of [-4,4])k.frame(x,0,z,0,()=>{
    k.box(p.cut,0,.203,0,1.47,.54,1.47,{step:.37,faces:31});
    k.box(p.pale,0,1.891,0,1.16,2.898,1.16,{step:.24,faces:15});
    k.box(p.ivory,0,3.232,0,1.545,.224,1.545,{step:.58});
    k.detail(1,()=>{
      k.box(p.cut,0,.55,0,1.318,.15,1.318);
      k.box(p.rose,0,.674,0,1.236,.098,1.236);
      k.box(p.cream,0,3.014,0,1.318,.223,1.318);
      k.box(p.rose,0,2.864,0,1.232,.084,1.232);
      for(const y of [.936,1.378,1.821,2.267,2.712]){
        k.box(p.cut,0,y,0,1.164,.009,1.164,{faces:15});
      }
      for(const sx of signs)for(const sz of signs){
        const r=(m,y,h,width,taper)=>k.rod(m,[sx*.574,y,sz*.574],[sx*.574,y+h,sz*.574],width,{seg:12,taper});
        r(p.green2,.72,2.09,.077,.91);
        r(p.bronze,.68,.083,.116,.88);
        r(p.brass,.777,.047,.096,.81);
        r(p.green,2.711,.199,.079,1.79);
        r(p.brass,2.677,.053,.089,1.14);
        r(p.brass,2.887,.055,.141,1.05);
      }
    });
  });
}

// A semicircular opening cut into a masonry wall. Both reveals, the
// intrados, the spandrels and the thinner projecting stone ring are built
// from the same arcs, so the corner daylight follows the masonry precisely.
function arch(k,span,r,h,head,d,window){
  const p=k.p,segments=28;
  const pier=(span-r)*.5;
  for(const a of signs){
    const x=a*(span+r)*.5;
    k.box(p.brick,x,head*.5,0,pier*2,head,d*2,{step:.65,faces:a<0?11:7});
    k.block(x,0,pier*2,d*2);
    const band=span===4.51?.44:.352;
    const tx=x-a*band*.5;
    k.box(p.cut,tx,.303,-d-.073,pier*2-band,.607,.147,{step:.54,faces:29});
    k.box(p.pale,tx,h,-d-.091,pier*2-band,.197,.198,{step:.54,faces:61});
    k.detail(1,()=>{
      for(const y of [.61,.703,h-.221,h+.122]){
        k.box(y===.61?p.rose:p.cream,tx,y,-d-.085,pier*2-band,.092,y===.61?.20:.16);
      }
      for(const z of [-d-.019,d+.019]){
        k.box(p.pale,a*(r+.163),h*.5,z,.322,h,.18,{step:.49});
        k.box(p.cream,a*(r+.161),.319,z,.363,.522,.255);
        k.box(p.pale,a*(r+.18),h-.05,z,.44,.296,.273);
        for(let y=.74;y<h-.19;y+=.418){
          k.box(p.cut,a*(r+.163),y,z,.329,.012,.184,{faces:11});
        }
      }
    });
  }
  for(const side of signs){
    k.grid(p.brick,segments,9,(u,v0)=>{
      const a=(u-.5)*pi,x=r*Math.sin(a),y=mix(h+r*Math.cos(a),head,v0);
      return v([x,y,side*d],[0,0,side],[x*side,y]);
    },{flip:side<0,xs:1,ys:9});
  }
  k.grid(p.cream,segments,4,(u,v0)=>{
    const a=(u-.5)*pi,s=Math.sin(a),c=Math.cos(a);
    return v([r*s,h+r*c,(2*v0-1)*d],[-s,-c,0],[r*a,v0*2*d]);
  },{ys:4});
  const breadth=r>3.4?.48:.37;
  const stones=r>3.4?27:21;
  function arcFace(ra,rb,z,s,m,opt={}){
    k.grid(m,segments,1,(u0,v0)=>{
      const a=pi*(u0-.5),r0=mix(ra,rb,v0);
      const x=r0*Math.sin(a),y=h+r0*Math.cos(a);
      return v([x,y,z],[0,0,s],[x*s,y]);
    },{flip:s<0,...opt});
  }
  for(const side of signs)arcFace(r,r+breadth,side*(d+.022),side,p.rose);
  k.detail(1,()=>{
    for(const side of signs){
      const z=side*(d+.1);
      for(let i=0;i<stones;i++){
        const key=i===(stones-1)*.5;
        const theta=j=>pi*((i+j)/stones-.5),t0=theta(.014),t1=theta(.986);
        const rho=key?r+breadth+.163:r+breadth;
        const block=key?p.ivory:i%4===1?p.rose:p.pale;
        const tone=number(k,.858,1.055);
        const out=z+side*(key?.091:0);
        const edge=(a,b,f,g)=>[b*Math.sin(a),h+b*Math.cos(a),mix(side*(d+.02),g,f)];
        const a=edge(t0,r-.006,1,out),b=edge(t1,r-.006,1,out);
        const c=edge(t1,rho,1,out),e=edge(t0,rho,1,out);
        const a0=edge(t0,r-.006,0,out),b0=edge(t1,r-.006,0,out);
        const c0=edge(t1,rho,0,out),e0=edge(t0,rho,0,out);
        const face=(a,b,c,d)=>side>0?k.quad(block,a,b,c,d,{tone}):k.quad(block,d,c,b,a,{tone});
        face(a,b,c,e);face(a0,b0,b,a);face(e,c,c0,e0);
        if(key){face(a,e,e0,a0);face(b0,c0,c,b)}
      }
      const a=[];
      for(let i=0;i<=28;i++){
        const t=pi*(i/28-.5);
        a.push([(r+breadth+.055)*Math.sin(t),h+(r+breadth+.055)*Math.cos(t),side*(d+.063)]);
      }
      k.tube(p.rose,a,.069,{seg:7,segs:38});
    }
  });
  light(k,r,h,window,d);
}

function light(k,r,h,window,d){
  const p=k.p;
  // Cast frame, arch bars, fanlight. The centerways are left completely
  // open below the spring. The outer bays have deep sills and glazing.
  k.box(p.green2,0,h,0,2*r,.198,.289);
  k.box(p.brass,0,h-.106,-.135,2*r,.035,.07,{level:1});
  const glass=(m,r)=>k.grid(m,28,1,(u,v0)=>{
    const a=pi*(u-.5);
    return v([r*Math.sin(a),h+r*v0*Math.cos(a),0],[0,0,-1],[2*r*u,v0*r]);
  },{flip:true,level:1});
  glass(p.glass,r);
  k.detail(1,()=>{
    const bar=(x0,y0,x1,y1,w,m=p.green2)=>k.line(m,[x0,y0,0],[x1,y1,0],w,.106);
    const n=r>3?14:10;
    for(let j=1;j<n;j++){
      const a=pi*j/n;
      bar(r*Math.cos(a)*.275,h+r*Math.sin(a)*.275,r*Math.cos(a),h+r*Math.sin(a),j%2?.047:.086);
    }
    for(const [t,gauge,m] of [[.278,.072,p.green],[.745,.031,p.green2],[.986,.094,p.green]]){
      k.ring(m,0,h,0,t*r,gauge,{seg:32,cross:5,arc:pi});
    }
    for(const sc of signs){
      k.rod(p.green2,[0,h,0],[sc*.229*r,h+.127*r,0],.038);
    }
    k.rod(p.brass,[0,h,0],[0,h+.28*r,0],.037);
  });
  if(!window)return;
  k.box(p.brick,0,.539,0,r*2,1.078,2*d,{faces:3,step:.58});
  k.box(p.pale,0,1.112,0,r*2,.127,2*d+.29,{step:.4});
  k.block(0,0,r*2,d*2);
  k.detail(1,()=>{
    k.box(p.green,0,1.239,0,r*2,.14,.258);
    const count=10;
    for(let i=0;i<=count;i++){
      const x=r*(i*2/count-1);
      k.box(p.green2,x,(h+1.19)*.5,0,i%2?.058:.112,h-1.19,.128);
    }
    k.box(p.green2,0,h-.684,0,r*2,.074,.128);
    k.quad(p.glass,[r,1.183,0],[-r,1.183,0],[-r,h,0],[r,h,0]);
  });
}

function buttress(k,height){
  const p=k.p;
  k.box(p.brick,0,height*.5,.039,.847,height,.858,{step:.66});
  k.box(p.cut,0,.309,-.081,1.039,.622,1.036);
  k.detail(1,()=>{
    k.box(p.pale,0,.653,-.046,1.088,.129,1.023);
    k.box(p.rose,0,.843,-.071,.997,.231,.943);
    k.box(p.pale,0,height-.32,-.038,.967,.511,1.02);
    k.box(p.cream,0,height-.089,-.079,1.099,.175,1.15);
    for(const y of [1.153,3.243,5.927]){
      k.box(p.rose,0,y,-.062,.91,.135,.877);
      k.box(p.pale,0,y+.114,-.054,.927,.106,.913);
    }
  });
  k.block(0,-.042,1.037,1.173);
}

function envelope(k){
  const p=k.p;
  for(const side of signs){
    k.frame(0,0,side*12,side<0?0:pi,()=>{
      arch(k,5.22,3.96,3.18,8.03,.58,false);
      for(const sx of signs)k.frame(sx*9.73,0,0,0,()=>arch(k,4.51,2.793,3.18,8.03,.58,true));
      k.box(p.pale,0,8.117,0,width*2+.46,.19,1.416,{step:.5});
      for(const x of [-13.696,-5.22,5.22,13.696])k.frame(x,0,-.535,0,()=>buttress(k,8.137));
      for(const sx of signs){
        // The end gables close against both roof pitches.
        const x0=sx*width,rise=2.637;
        for(const sz of signs){
          k.grid(p.brick,9,3,(u,v0)=>{
            const x=x0*u,y=8.205+v0*rise*(1-u);
            return v([x,y,sz*.58],[0,0,sz],[x*sz,y]);
          },{flip:sx!==sz,xs:3,ys:3});
        }
      }
      k.detail(1,()=>{
        k.box(p.rose,0,7.868,0,width*2,.246,1.373,{step:.64,faces:51});
        for(let i=-35;i<=35;i++){
          k.box(p.pale,i*.397,8.235,-.599,.186,.191,.255,{faces:61});
        }
        k.box(p.cream,0,8.377,-.612,width*2+.324,.12,.315,{step:.73});
      });
    });
    k.frame(side*13.66,0,0,-side*half,()=>{
      for(const z of aisles)k.frame(z,0,0,0,()=>arch(k,4,2.79,3.18,8.03,.58,z!==0));
      k.box(p.pale,0,8.117,0,24.63,.182,1.416,{step:1.61});
      // The returns of the two end walls project 580 mm past the
      // last jamb. Close these faces before setting the corner pilaster.
      for(const a of signs){
        k.box(p.brick,a*12.29,4.015,0,.58,8.03,1.16,{step:.508,faces:1});
        k.frame(a*12.033,0,-.492,0,()=>buttress(k,8.13));
      }
      for(const x of [-4,4])k.frame(x,0,-.592,0,()=>buttress(k,8.137));
    });
  }
}

function roof(k){
  const p=k.p,slope=Math.atan2(2.637,width);
  for(const side of signs){
    const angle=-side*slope,w=14.925/Math.cos(slope);
    const y=10.998-Math.tan(slope)*7.45;
    const panel=(x0,x1,z,l)=>{
      const x=(x0+x1)*.5;
      k.box(p.slate,side*x,10.998-Math.tan(slope)*x,z,(x1-x0)/Math.cos(slope),.369,l,{rot:[0,0,angle],step:1.81});
    };
    panel(shaftX+.066,14.926,0,26.351);
    for(const sz of signs)panel(-.02,shaftX+.066,sz*(13.1755+shaftZ+.082)/2,13.1755-shaftZ-.082);

    k.detail(1,()=>{
      for(let j=-24;j<=24;j++){
        const x0=Math.abs(j)<=2?shaftX+.061:0,x=(14.9+x0)/2;
        k.box(p.patina,side*x,11.198-Math.tan(slope)*x,j*.536,(14.9-x0)/Math.cos(slope),.034,.052,{rot:[0,0,angle],step:1.93,faces:31});
      }
      for(const sz of signs){
        k.box(p.cut,side*7.45,y-.118,sz*13.107,w,.237,.314,{rot:[0,0,angle],step:1.64});
        k.box(p.pale,side*7.45,y+.104,sz*13.107,w,.194,.384,{rot:[0,0,angle],step:1.56});
      }
      k.rod(p.patina,[side*14.966,8.053,-13.209],[side*14.966,8.053,13.209],.167,{seg:12});
      for(const z of [-10.896,10.896]){
        const x=side*14.42;
        k.rod(p.green2,[x,.031,z],[x,7.621,z],.119,{seg:16});
        k.tube(p.patina,[[x,7.509,z],[x,7.72,z],[side*14.931,7.852,z],[side*14.965,8.041,z]],.12);
        for(const y0 of [.31,2.54,5.02,7.29]){
          k.rod(p.bronze,[x,y0,z],[x,y0+.078,z],.151,{seg:14});
          k.box(p.iron,x-side*.117,y0+.03,z,.212,.088,.086);
        }
        k.rod(p.green2,[x,.02,z],[x,.198,z],.163,{seg:18,taper:.714});
        k.rod(p.bronze,[x,.068,z],[x,.113,z],.159,{seg:18});
        k.circle(x,z,.153);
      }
    });
  }
  // The lantern is open all the way down to the vault. Its upstand
  // carries daylight to the basin at high sun. Baffled leaves at each
  // end convey humid air to the sides of the monitor.
  const a=shaftX,b=shaftZ;
  for(const s of signs){
    k.rod(p.patina,[0,11.176,s*(b+.071)],[0,11.176,s*13.287],.165);
    k.box(p.ivory,s*(a+.074),9.254,0,.148,4.32,b*2,{step:.55});
    k.box(p.ivory,0,9.254,s*(b+.074),(a+.148)*2,4.32,.148,{step:.57});
    k.box(p.pale,s*(a+.061),7.132,0,.286,.293,b*2+.522);
    k.box(p.pale,0,7.132,s*(b+.061),a*2-.164,.293,.286);
    k.box(p.green2,s*1.724,11.426,0,.254,1.45,10.443,{step:1.93});
    k.box(p.patina,0,11.549,s*5.164,3.421,1.301,.131);
    k.box(p.patina,s*.961,12.511,s*3.964,2.156,.184,3.682,{rot:[0,0,-s*.42]});
    k.detail(1,()=>{
      for(let j=0;j<7;j++){
        k.box(p.patina,s*1.911,11.146+j*.141,0,.183,.033,10.319,{rot:[0,0,-s*.41]});
        k.box(p.patina,0,11.146+j*.141,s*5.292,3.689,.036,.167,{rot:[s*.41,0,0]});
      }
      for(let i=-3;i<=3;i++)k.box(p.bronze,s*1.91,11.53,i*1.69,.163,1.17,.133);
      for(let i=-4;i<=4;i++){
        k.box(p.green,s*.964,12.511,i*.459,2.152,.114,.06,{rot:[0,0,-s*.42]});
      }
      const e=s*2.017;
      k.quad(p.glass,[0,12.946,-2.116],[e,12.042,-2.116],[e,12.042,2.116],[0,12.946,2.116]);
      for(const x of [s*.701,s*1.368,s*1.981])k.box(p.bronze,x,12.961-Math.abs(x)*.447,0,.057,.068,4.316);
    });
  }
  k.rod(p.patina,[0,12.966,-5.843],[0,12.966,5.843],.097);

}

export function masonry(k){
  envelope(k);
  supports(k);
  roof(k);
}

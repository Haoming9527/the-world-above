import { Matrix4, Quaternion, Vector3 } from 'three';
import { toSHZ,Y } from '../base/space.js';
import { coat as m, section, stationFrame, verticalFrame, offsetFrame } from './mesh.js';
import { depthAt } from './course.js';

const sides=[-1,1];
const cross=(g,f,mat,profile,thick)=>{
  // x, top, underside. Keep both faces and the taper, even directly below.
  const z=thick/2;
  for(let i=1;i<profile.length;i++) {
    const [x,y,u]=profile[i-1],[a,b,v]=profile[i];
    const dx=a-x;
    g.quad(f,mat,[x,y,z],[dx,b-y,0],[0,0,-thick],.86);
    g.quad(f,mat,[x,u,-z],[dx,v-u,0],[0,0,thick],.72);
    for(const dir of sides) {
      const k=g.vertex(f,x,u,z*dir,0,0,dir,mat,.87);
      g.vertex(f,a,v,z*dir,0,0,dir,mat,.87);
      g.vertex(f,a,b,z*dir,0,0,dir,mat,.97);
      g.vertex(f,x,y,z*dir,0,0,dir,mat,.97);
      if(dir>0)g.face(k,k+1,k+2,k+3);else g.face(k,k+3,k+2,k+1);
    }
  }
  for(const dir of sides) {
    const [x,y,u]=profile.at(dir>0?-1:0);
    g.quad(f,mat,[x,u,z*dir],[0,0,-dir*thick],[0,y-u,0],.94);
  }
};

function serviceDrop(pier){
  if(pier.support.length>1||pier.slim||pier.support[0].wet||Math.abs(pier.support[0].x)>1.3)return 0;
  return Math.round(pier.d/34)%2?1:-1;
}

function throat(foot,neck,eccentric){
  const low=Math.max(foot+.05,neck-(eccentric?3.9:1.63));
  return [low,Math.max(.1,neck+.09-low)];
}
const sweep=t=>t*t*(1.44-.44*t);

// An offset column has its own radial vertical. Using the spine normal
// instead displaces the footing by several centimetres on a tall bent.
function columnFrame(spine,x) {
  if(!x)return verticalFrame(spine);
  const base=verticalFrame(offsetFrame(spine,x,0,0));
  return offsetFrame(base,-x,0,0);
}

// Anchor studs compress a steel base ring against the concrete plinth.
// The outside of every washer remains on the bearing surface. The extra
// faceted pieces only appear in the innermost level of detail.
function baseFlange(g,f,x,seat,radius,n,tier) {
  const ring=(y,r,ao)=>[seat+y,r,r,x,0,ao];
  const lip=radius+.101;
  g.rings(f,m.seal,[ring(-.005,lip+.003,.57),ring(.017,lip+.003,.63)],n);
  g.rings(f,m.weather,[ring(.011,lip,.67),ring(.059,lip,.81),
    ring(.066,lip-.006,.91)],n,0,1);
  g.rings(f,m.shaft,[ring(.065,radius+.015,.69),ring(.082,radius+.004,.78),
    ring(.191,radius+.004,.85),ring(.205,radius-.002,.91)],n);
  if(tier<2)return;
  const pitch=radius+.056;
  for(let i=0;i<n/2;i++){
    const t=(2*i+1)*2*Math.PI/n;
    const a=x+pitch*Math.cos(t),b=pitch*Math.sin(t);
    const at=(h,r,ao)=>[seat+h,r,r,a,b,ao];
    g.rings(f,m.iron,[at(.065,.036,.48),at(.074,.036,.79)],10,0,1);
    g.rings(f,m.zinc,[at(.073,.028,.65),at(.105,.028,.86),at(.109,.024,.94)],6,0,1);
    g.rings(f,m.iron,[at(.108,.015,.81),at(.119,.015,.92)],8,0,1);
  }
}

function splice(g,f,start,dest,t,n){
  const a=new Vector3().fromArray(start);
  const delta=new Vector3().fromArray(dest).sub(a);
  a.addScaledVector(delta,t);
  const q=new Quaternion().setFromUnitVectors(Y,delta.normalize());
  const basis=new Matrix4().makeRotationFromQuaternion(q).setPosition(a).premultiply(f);
  basis.d=f.d+a.z;basis.bore=0;
  const ring=(y,r,ao)=>[y,r,r,0,0,ao];
  g.rings(basis,m.weather,[ring(-.223,.497,.72),ring(-.194,.532,.87),
    ring(.194,.532,.91),ring(.223,.497,.71)],n);
  g.rings(basis,m.zinc,[ring(-.042,.529,.77),ring(-.035,.542,.91),
    ring(.035,.542,.96),ring(.042,.529,.81)],n);
}

export function registerPiers(barriers,course){
  if(!barriers)return;
  const axis=new Vector3(),east=new Vector3();
  for(const pier of course.piers) {
    const f=stationFrame(course,pier.d);
    axis.setFromMatrixColumn(f,2);
    const pair=pier.support.length>1;
    for(const leg of pier.support) {
      const {ground,p}=leg;
      east.set(2560-f.elements[13],f.elements[12],0).normalize();
      const yaw=Math.atan2(axis.dot(east),axis.z);
      if(pier.slim)barriers.post(p.x,p.z,1.105,ground-.9,p.y-2);
      else barriers.box(p.x,p.z,(pair?2.02:2.84)*2560/(2560-ground),pair?1.95:2.34,ground-1.13,p.y-2,yaw);
      if(!pair&&leg.x===0&&p.y-ground<8.5){
        // At the foot of a cutting the ground can reach the widening
        // shoulders. Register their height as well as the smaller plinth.
        const neck=p.y-depthAt(course,pier.d)-.227-.62;
        const foot=Math.min(neck-.23,ground+.42);
        const [start,span]=throat(foot,neck,false);
        const scale=2560/(2560-ground);
        for(let j=1;j<=5;j++){
          const w=1.35+(2.72-1.35)*sweep(j/5);
          const low=start+span*(j-1)*.2-.033,high=start+span*j*.2;
          barriers.box(p.x,p.z,2*(w+.023)*scale,2.24*scale,low,high,yaw);
        }
        barriers.box(p.x,p.z,7.02*scale,2.19*scale,neck-.026,neck+.89,yaw);
      }
      const s=serviceDrop(pier);
      if(s){
        const at=toSHZ(new Vector3(leg.x+.786*s,0,1.238*s).applyMatrix4(verticalFrame(f)));
        barriers.post(at.x,at.z,.159,ground-1,p.y-2);
      }
    }
    for(const leg of pier.struts)barriers.post(leg.p.x,leg.p.z,.917,leg.ground-1.1,leg.ground+6.15);
  }
}

// A pair of inclined steel forks transfers the end load from each arch to
// supplementary foundations in the same greenway median. The main shaft
// carries the longitudinal shear and braces both of the splayed nodes.
export function strutGeometry(g,course,pier,tier){
  if(!pier.struts.length)return;
  const f=verticalFrame(stationFrame(course,pier.d));
  const inverse=f.clone().invert(),neck=-depthAt(course,pier.d)-.227-1.08;
  const n=tier===2?36:tier?14:7;
  for(const leg of pier.struts){
    const {x,low}=leg;
    const through=columnFrame(stationFrame(course,leg.axis),x);
    const towards=Math.sign(leg.axis-pier.d);
    const ring=(y,r,ao)=>[low+y,r,r,x,0,ao];
    g.rings(through,m.shaft,[ring(-.96,.765,.69),ring(5.27,.765,.93),
      ring(5.58,.852,.91),ring(6.119,.852,.86),ring(6.275,.724,.85),ring(6.344,.52,.78)],n,0,1);
    if(tier){
      g.rings(through,m.fascia,[ring(-1.06,.883,.47),ring(.026,.883,.53),
        ring(.172,.883,.88),ring(.396,.883,.89),ring(.427,.869,.89)],n,0,1);
      baseFlange(g,through,x,low+.427,.765,n,tier);
      g.rings(through,m.cream,[ring(5.636,.849,.82),ring(5.645,.861,.98),
        ring(5.804,.861,.96),ring(5.814,.849,.83)],n);
    }
    const node=new Vector3(x,low+5.782,0).applyMatrix4(through).applyMatrix4(inverse);
    const start=node.toArray();
    const main=[pier.support[0].x,node.y,0];
    g.rod(f,m.shaft,start,main,.416,n);
    for(const s of sides){
      const dest=[s*5.498,neck+.297,.523*towards];
      g.rod(f,m.shaft,start,dest,.503,n);
      if(tier){
        g.box(f,m.weather,s*5.498,neck+.019,.523*towards,1.28,.197,1.052,.91);
        const span=Math.hypot(...dest.map((x,j)=>x-start[j]));
        splice(g,f,start,dest,1.21/span,n);
        splice(g,f,start,dest,1-.89/span,n);
      }
    }
  }
}

// The longitudinal drainage gallery enters the box before the bearing.
// Fixed-wall downpipes terminate in a buried collection lateral.
function drainStack(g,f,s,x,foot,trunkEnd,top){
  const z=1.238*s;
  x+=s*.786;
  const low=foot-.536,end=top-.42;
  g.rod(f,m.zinc,[x,low,z],[x,end,z],.089,14);
  g.rod(f,m.zinc,[x,end-.041,z],[x,top+.026,z+s*.277],.089,14);
  g.rod(f,m.zinc,[x,top-.034,z+s*.259],[x,top+.106,z+s*.277],.091,14);
  const n=Math.max(2,Math.ceil((end-low)/1.76));
  for(let i=0;i<n;i++){
    const y=low+.596+i*(end-low-.812)/n;
    g.box(f,m.iron,x,y,s*1.166,.124,.094,.244,.84);
    g.rod(f,m.iron,[x,y-.035,z],[x,y+.035,z],.105,14);
    g.box(f,m.zinc,x-s*.119,y,z,.069,.041,.038,.93,3);
  }
  g.rod(f,m.weather,[x,foot-.552,z],[x,foot+.239,z],.122,14);
  g.box(f,m.iron,x,foot-.256,z-s*.052,.309,.162,.316,.78);
  g.rod(f,m.zinc,[x,foot+.202,z],[x,foot+.269,z],.134,14);
  if(trunkEnd>foot+1.65) {
    g.rod(f,m.green,[x,foot+.544,z],[x,foot+.914,z],.092,14);
    g.rod(f,m.stripe,[x,foot+.701,z],[x,foot+.758,z],.094,14);
  }
}

function pierGeometry(g,course,pier,tier,mark){
  const {d,station,arch,slim,support}=pier;
  const bridge=stationFrame(course,d),capFrame=verticalFrame(bridge);
  const top=-depthAt(course,d),cap=top-.227;
  const half=arch?6.197:support.length===2?5.87:3.49;
  const eccentric=support.length===1&&Math.abs(support[0].x)>1.3;
  const l=Math.min(-half,support[0].x-1.34),r=Math.max(half,support.at(-1).x+1.34);
  const depth=arch?1.08:eccentric?.96:support.length>1?.91:.62;
  const paired=support.length>1;
  strutGeometry(g,course,pier,tier);
  for(const leg of support) {
    const {x,low,wet}=leg;
    const f=x?columnFrame(bridge,x):capFrame;
    const width=slim?.94:paired?.90:1.35;
    const thick=slim?.94:paired?.87:1.10;
    const bottom=low-(tier?.99:2.1);
    const neck=cap-depth;
    const foot=Math.min(neck-.23,low+(wet?3.36:.42));
    const [flare,span]=throat(foot,neck,eccentric);
    const shift=paired||!eccentric?0:-x*.26;
    const wide=paired?1.22:eccentric?2.30:2.72;
    const start=(y,w,t,dx,ao)=>[y,w,t,x+dx,0,ao];
    if(tier) {
      const trunkEnd=Math.max(foot+.04,flare);
      const rings=[
        start(bottom,width,thick,0,.66),
        start(foot,width,thick,0,.79),
        start(Math.min(foot+.64,trunkEnd-.01),width,thick,0,.99),
        start(trunkEnd,width,thick,0,.97)
      ];
      const round=slim?(tier===2?40:14):0;
      g.rings(f,slim?m.shaft:m.pier,rings,round,.31);
      const shoulder=[start(trunkEnd,width,thick,0,.83)];
      const steps=slim&&tier===2?10:5;
      for(let i=1;i<=steps;i++){
        const t=i/steps,ease=sweep(t);
        shoulder.push(start(trunkEnd+span*t,width+(wide-width)*ease,thick+(1.026-thick)*ease,shift*ease,.87-.14*t));
      }
      g.rings(f,slim?m.shaft:m.pier,shoulder,round,.31,1,slim);
      const collar=slim?1.1:paired?1.01:1.42,extent=slim?1.1:paired?.97:1.17;
      const bevel=slim?.027:.06;
      const plinth=[start(bottom-.11,collar,extent,0,.51)];
      if(!wet&&foot>low+.27){
        plinth.push(start(low+.026,collar,extent,0,.53),start(low+.172,collar,extent,0,.86));
      }
      plinth.push(start(foot-bevel-.012,collar,extent,0,.84),start(foot,collar-bevel,extent-bevel,0,.93));
      g.rings(f,wet?m.footing:m.fascia,plinth,round,.25,1);
      if(slim)baseFlange(g,f,x,foot,width,round,tier);
      if(tier===2) {
        const drop=serviceDrop(pier);
        if(drop&&trunkEnd>foot+.84)drainStack(g,f,drop,x,foot,trunkEnd,top);
        // Dark compressible joints, bearing seams and impact-resistant base.
        for (const y of slim?[trunkEnd-.055]:[foot,trunkEnd-.055]) {
          g.rings(f,m.seal,[start(y-.042,width+.009,thick+.009,0,.82),
            start(y+.016,width+.009,thick+.009,0,.89)],round,.31);
        }
        if(!wet&&trunkEnd>foot+1.54)for(const s of sides){
          const sign=offsetFrame(f,x,foot+1.16,s*(thick+.018),s===1?0:Math.PI);
          mark(g,sign,'pier',Math.round(d/10),course.line.route);
        }
      }
    } else {
      // The distant silhouette preserves the offset of every load path.
      g.rings(f,slim?m.green:m.pier,[start(bottom,width,thick,0,.78),
        start(flare,width,thick,0,.97),start(neck+.07,wide,1,shift,.81)],0,.21);
    }
  }
  const f=capFrame;
  if(tier) {
    g.box(f,m.fascia,(l+r)*.5,cap-depth*.5,0,r-l,depth,2.15,.93);
    for(const s of sides) {
      const bx=s*2.254;
      g.box(f,m.seal,bx,cap+.101,0,1.18,.234,1.14,.75,3);
      g.box(f,m.iron,bx,cap+.025,0,1.32,.052,1.27,.91);
      g.box(bridge,m.iron,bx,top-.021,0,1.28,.064,1.18,.79);
      if(tier===2){
        for(const dz of [-.38,.38])g.box(f,m.zinc,bx,cap+.134,dz,1.19,.027,.112,.91);
      }
    }
  } else g.box(f,m.fascia,(l+r)*.5,(top+cap-depth)*.5,0,r-l,top-cap+depth,2.15,.85);
  if(station) {
    for(const s of sides) {
      const shape=[[2.33,cap+.015,cap-depth+.085],[3.53,-1.14,cap-depth+.16],
        [4.24,-.941,-2.64],[5.26,-.828,-2.24],[5.34,-.445,-2.19],[8.35,-.445,-1.02]];
      if(s<0){shape.reverse();for(const p of shape)p[0]*=-1;}
      cross(g,f,m.pier,shape,1.85);
      if(tier) {
        g.box(f,m.seal,s*7.196,-.434,0,1.91,.059,1.327,.73);
        g.box(f,m.iron,s*7.196,-.421,0,2.014,.027,1.48,.83);
      }
      if(tier===2)for(const z of sides) {
        g.box(f,m.iron,s*4.291,-1.127,z*.946,.557,.316,.084,.78);
        g.box(f,m.seal,s*4.289,-1.122,z*.983,.467,.234,.05,.72);
        g.box(f,m.iron,s*3.898,-1.189,z*.957,.241,.257,.089,.84);
      }
    }
  }
}

const beam=[[-.406,.53,m.enamel], [.406,.53,m.enamel],[.457,.45,m.cream],
  [.457,-.45,m.enamel,.95],[.405,-.53,m.iron,.82],[-.405,-.53,m.enamel,.82],
  [-.457,-.45,m.cream,.96],[-.457,.45,m.enamel],[-.406,.53]];
function archSpan(g,page,pair,tier){
  const [lo,hi]=pair,length=hi-lo,rise=length*.16,course=page.course;
  const start=Math.max(page.a,lo),end=Math.min(page.b,hi);
  const n=Math.ceil((end-start)/(tier===2?1.6:tier?3:5)),fs=[];
  const a=5.66,step=length/Math.ceil(length/5.8);
  const height=t=>-.32+4*t*(1-t)*rise;
  const pitch=t=>Math.atan(4*rise*(1-2*t)/length);
  for(let i=0;i<=n;i++)fs.push(stationFrame(course,start+(end-start)*i/n));
  for(const s of sides) {
    const lifted=fs.map(f=>{
      const t=(f.d-lo)/length;
      const M=offsetFrame(f,s*a,height(t),0);
      return M.multiply(new Matrix4().makeRotationX(-pitch(t)));
    });
    if(tier)g.sweep(lifted,beam);
    else g.sweep(lifted,section(-.45,.53,.90,1.06,m.enamel));
    g.sweep(fs,section(a-.47,.104,.94,1.5,m.girder),null,s);
    if(tier) {
      g.sweep(fs,section(a-.52,.13,1.04,.083,m.weather),null,s);
      g.sweep(fs,section(a-.52,-1.34,1.04,.10,m.weather),null,s);
      g.sweep(lifted,section(-.446,.539,.892,.029,m.zinc));
    }
    if(tier===2) {
      g.sweep(lifted,section(-.47,.432,.94,.036,m.cream));
      g.sweep(lifted,section(-.47,-.425,.94,.044,m.cream));
    }
  }
  for(let j=0;j<=Math.round(length/step);j++){
    const d=lo+j*step;
    if(d<page.a||d>=page.b)continue;
    const t=(d-lo)/length,h=height(t),f=stationFrame(course,d);
    for(const s of sides){
      const x=a*s;
      if(tier===2){
        // Inspection cover, flange stiffener and rows of through bolts.
        const splice=offsetFrame(f,x,h,0);
        splice.multiply(new Matrix4().makeRotationX(-pitch(t)));
        for(const face of sides){
          g.box(splice,m.enamel,.464*face,.001,0,.027,.824,.336,.91);
          for(const y of [-.281,.281])for(const z of [-.096,.096])
            g.box(splice,m.zinc,.486*face,y,z,.039,.047,.047,.94);
        }
        g.box(splice,m.zinc,0,.534,0,.776,.034,.356,.93);
      }
      if(h>.88) {
        if(tier) {
          g.rod(f,m.zinc,[x,.114,0],[x,h-.41,0],.058,tier===2?10:6);
          for(const y of [.296,h-.632]) {
            g.box(f,m.green,x,y,0,.26,.35,.36,.81);
            g.box(f,m.cream,x,y,0,.29,.144,.149,.96);
          }
          if(tier===2)for(const y of [.62,h-.938]) {
            g.rod(f,m.iron,[x,y-.16,0],[x,y+.16,0],.09,12);
            g.rod(f,m.enamel,[x,y-.074,0],[x,y+.074,0],.096,12);
          }
        }else g.box(f,m.iron,x,(h-.419)/2,0,.11,h-.592,.11,.97,3);
      } else g.box(f,m.green,x,-.87,0,1.03,2.10,1.53,.92);
      if(tier) {
        g.box(f,m.green,x,-1.801,0,.69,.889,.46,.78);
        g.box(f,m.weather,x+s*.48,-.614,0,.039,1.44,.154);
        if(tier===2) {
          g.box(f,m.green,x+s*.487,-.619,0,.073,1.417,.071,.92);
          for(const y of [-1.21,-.927,-.225,.006]){
            g.box(f,m.iron,x+s*.523,y,0,.023,.061,.064,.91);
            g.box(f,m.zinc,x+s*.539,y,0,.018,.041,.041,.92);
          }
        }
        if(j%2===1&&h>1.13)g.box(f,m.dot,x-s*.113,.47,0,.14,.071,.14);
      }
    }
    if(tier){
      const endSeat=h<=.88;
      g.box(f,m.green,0,endSeat?-2.255:-2.339,0,12.03,endSeat?.171:.302,.57,.81);
      if(endSeat)for(const s of sides)g.box(f,m.seal,s*a,-2.381,0,.654,.139,.783,.72);
    }
    if(h>7.95&&j%2===0) {
      g.box(f,m.enamel,0,h,0,10.5,.45,.557,.89);
      if(tier)for(const s of sides){
        g.rod(f,m.enamel,[s*5.42,h-.38,0],[s*3.92,h-.09,0],.15,10);
        g.box(f,m.cream,s*4.916,h,0,.688,.497,.714,.94);
        // Calculate the opposing node in world space. The deck still bends
        // in plan across the channel, so a flat rectangular bay would miss.
        const nt=t+2*step/length,next=height(nt);
        if(nt<1&&next>7.95){
          const target=course.line.point(d+2*step,-s*4.9,next+s*.122)
            .applyMatrix4(f.clone().invert()).toArray();
          g.rod(f,m.enamel,[s*4.9,h+s*.122,0],target,.091,tier===2?12:7);
        }
      }
    }
  }
}
function terminus(g,course,sign){
  const d=sign<0?8:course.line.length-8,f=stationFrame(course,d);
  for(const lane of sides) {
    const center=lane*2.15;
    for(const side of sides) {
      const x=center+side*.753;
      g.box(f,m.iron,x,.13,0,.205,.285,3.46,.86);
      g.box(f,m.green,x,.75,-sign*.91,.203,1.09,.259);
      g.rod(f,m.green,[x,.16,sign*1.2],[x,1.03,-sign*.86],.121,8);
      g.box(f,m.warning,x,1.46,-sign*.907,.126,.129,.115);
    }
    g.box(f,m.oxide,center,1.073,-sign*.91,2.54,.427,.289);
    for(let j=-3;j<=3;j++)g.box(f,m.cream,center+j*.38,1.08,-sign*1.065,.136,.369,.02);
  }
}
export function structures(g,page,tier,mark) {
  for(const p of page.piers)pierGeometry(g,page.course,p,tier,mark);
  for(const pair of page.arches)archSpan(g,page,pair,tier);
  for(const end of page.ends)terminus(g,page.course,end);
}

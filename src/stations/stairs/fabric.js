import {Matrix4,Vector3} from 'three';
import {R} from '../../base/space.js';
import {COURT} from '../../quay/address.js';
import {sides,back} from '../axis.js';
import {screen,fascia,axis} from './plan.js';

// One exact chord in its midpoint tangent frame. Glass and side plates
// are cut as parallelograms with vertical jambs. The normal of that face
// is unaffected by the shear. Solids are orthogonal sections following
// the true inclined length, with short laps into the landing bearings.
export function chord(K,p,a,lo,b,hi){
  const f=p.frame((a+b)*.5,(lo+hi)*.5);
  K.set(f);
  const r=(R-p.st.h),theta=(b-a)*.5/r,skew=1-Math.cos(theta);
  const z0=-(R-lo)*Math.sin(theta),z1=(R-hi)*Math.sin(theta);
  const y0=(lo-hi)*.5+(R-lo)*skew,y1=(hi-lo)*.5+(R-hi)*skew;
  const dy=y1-y0,dz=z1-z0,len=Math.hypot(dy,dz);
  const angle=-Math.atan2(dy,dz),cy=(y0+y1)*.5,cz=(z0+z1)*.5;
  function beam(mat,x,y,w,h,opt={},before=0,after=0){
    const extra=(after-before)*.5;
    K.box(mat,x,cy+y+extra*dy/len,cz+extra*dz/len,w,h*dz/len,len+before+after,
      {...opt,rot:[angle,0,0]});
  }
  function pane(mat,x,y,h,start=0,stop=1,opt={}){
    const mid=(start+stop)*.5,way=x<0?1:-1,d=(stop-start)*way;
    const mat4=new Matrix4().makeBasis(new Vector3(0,dy*d,dz*d),new Vector3(0,h,0),new Vector3(-way,0,0));
    mat4.setPosition(x,y0+y+dy*mid,z0+dz*mid);
    K.item('face',mat,new Matrix4().multiplyMatrices(f.mat,mat4),opt);
  }
  const at=(x,y,t)=>[x,y+y0+dy*t,z0+dz*t];
  return {beam,pane,at,f,len,dy,dz};
}

function pier(K,m,p,t,h,head){
  const x=head?-p.q*.408:0,w=.481+h*.042,d=.564+h*.018;
  const clear=h-COURT;
  K.set(p.frame(t,COURT,x));
  K.box(m.concrete,0,.062,0,w+.372,.273,d+.29,{tone:.815});
  K.box(m.limestone,0,.217,0,w+.301,.102,d+.194,{level:2,tone:.871});
  K.box(m.cinder,0,.278,0,w+.112,.055,d+.102,{tone:.75,level:2});
  K.box(m.concrete,0,(clear-.679)*.5,0,w,clear-.638,d,{tone:.934,swap:true});
  for(const s of sides){
    K.box(m.concrete,s*w*.449,(clear-.38)*.5,0,.132,clear-.931,d+.09,{tone:.901,level:2});
    K.box(m.rail,s*w*.449,.358,0,.139,.095,d+.11,{level:3});
    // Prestressed crossheads flare to the bearing line.
    K.box(m.concrete,s*(w*.5+.19),clear-.889,0,.291,.791,d-.057,
      {rot:[0,0,-s*.902],tone:.893,level:1});
  }
  K.box(m.concrete,0,clear-.614,0,head?2.979:2.213,.294,d+.213,{tone:.857});
  K.box(m.steelBlue,0,clear-.463,0,head?2.816:2.174,.082,d+.138,{level:2});
  K.block(0,(clear-.54)*.5,0,w+.245,clear-.39,d+.213);
  // A weathered metal boot protects the base of the rainwater conductor.
  const pipe=p.q*(w*.5+.169);
  K.post(m.guard,pipe,(clear-.474)*.5,0,.062,clear-.54,{seg:12,level:2});
  K.post(m.steelBlue,pipe,.445,0,.092,.603,{seg:12,level:2});
  K.post(m.brass,pipe,.735,0,.096,.033,{seg:12,level:3});
  const n=Math.ceil((clear-.835)/2);
  for(let k=1;k<n;k++){
    K.box(m.powder,pipe-p.q*.06,.752+k*(clear-1.271)/n,0,.24,.043,.152,{level:3});
  }
}

// Protect the low underside from passers-by and give the stair a service
// cupboard. Individual vertical folded panels die into the stringer flange.
function services(K,m,p){
  const a=p.foot+.421,b=p.legs[1].first+1.737;
  const n=22;
  for(let i=0;i<n;i++){
    const t0=a+(b-a)*i/n,t1=a+(b-a)*(i+1)/n,d=(t1-t0)*p.scale(COURT);
    const h=Math.max(.142,p.walk(t0)-COURT-.119);
    K.set(p.frame((t0+t1)*.5,COURT));
    K.box(m.powder,0,(h-.065)*.5,0,2.134,h+.065,d+.002,{tone:.691});
    for(const s of sides)K.box(m.ribbed,s*1.082,(h-.067)*.5,0,.055,h+.084,d-.007,{level:2,tone:.608,color:0x8da39b});
  }
  const L=(b-a)*p.scale(COURT);
  K.set(p.frame((a+b)*.5,COURT));
  for(const s of sides){
    K.box(m.cinder,s*1.079,.082,0,.122,.195,L+.076,{tone:.56,level:2});
    K.box(m.rail,s*1.089,.173,0,.11,.023,L+.055,{level:3});
  }
  const h=p.walk(b)-COURT-.186;
  K.set(p.frame(b,COURT));
  K.box(m.steelBlue,0,h*.5,.041,2.212,h,.099);
  K.box(m.seal,0,1.157,.095,1.712,2.192,.033,{level:2});
  for(const s of sides){
    K.box(m.steelBlue,s*.416,1.154,.113,.825,2.146,.038,{level:2});
    K.box(m.rail,s*.073,.96,.142,.051,.209,.026,{level:3});
    K.box(m.seal,s*.073,.959,.156,.028,.146,.01,{level:3});
    K.box(m.powder,s*.416,1.798,.138,.654,.583,.028,{level:3});
    for(let i=0;i<8;i++)K.box(m.steelBlue,s*.416,1.57+i*.065,.163,.598,.056,.039,
      {level:3,tone:.65,rot:[-.33,0,0]});
  }
  K.box(m.sable,0,.041,.083,2.211,.081,.139,{level:2});
  K.block(0,1.228,.093,2.21,2.506,.149);
}

function channel(m,c,s,flat,cap=false){
  const x=s*(fascia-.079);
  c.beam(m.steelBlue,x,-.16,.158,.568,{},flat?.057:.036,cap?0:flat?.162:.052);
  c.pane(m.cream,s*(fascia+.002),-.177,.337,.004,.996,{level:1,tone:.938});
  c.beam(m.powder,s*(fascia-.051),-.391,.128,.061,{level:1,tone:.85},.025,cap?0:flat?.118:.022);
  c.beam(m.rail,s*(fascia-.089),.121,.188,.036,{level:2},.008,flat?.002:.023);
  c.beam(m.champagne,s*(fascia+.001),.019,.018,.041,{level:2},.003,.005);
  c.beam(m.seal,s*(screen-.081),.037,.027,.086,{level:3},.003,.005);
}

function slab(K,m,p,f,top){
  const {q}=p;
  const x=top?-q*(axis-back-fascia)*.5:0,wide=top?axis-back+fascia:2*fascia;
  const L=f.landing,t=(f.last+f.to)*.5;
  K.set(p.frame(t,f.high));
  K.box(m.concrete,x,-.266,.006,wide-.116,.345,L-.014,{tone:.921});
  K.box(m.cinder,x,-.106,.006,wide-.084,.094,L-.014,{tone:.72,level:2});
  K.box(m.tread,x,-.052,.006,wide-.011,.092,L-.015,{tone:.831,swap:true});
  if(top){
    const edge=-q*(axis-back-.034);
    K.box(m.champagne,edge,-.012,0,.071,.034,L-.01,{level:2});
    const half=axis-back-fascia;
    K.box(m.steelBlue,x,-.156,L*.5-.062,wide,.573,.126);
    K.box(m.cream,x,-.178,L*.5+.004,wide-.024,.336,.014,{level:1});
    K.box(m.steelBlue,-q*(fascia+half*.5),-.156,-L*.5+.051,half,.544,.102);
    K.box(m.cream,-q*(fascia+half*.5),-.177,-L*.5-.005,half-.018,.337,.015,{level:1});
  }
  const c=chord(K,p,f.last,f.high,top?f.to:p.legs[p.legs.indexOf(f)+1].first-.281/p.scale(f.high),f.high);
  for(const s of sides)if(!top||s===q)channel(m,c,s,true,top);
  if(f!==p.legs[0])pier(K,m,p,t,f.high,top);
}

export function fabric(K,m,p,random){
  services(K,m,p);
  for(const f of p.legs){
    const top=f===p.legs.at(-1);
    const start=f.first-.281/p.scale(f.low);
    const c=chord(K,p,start,f.low,f.last,f.high);
    c.beam(m.concrete,0,-.309,2.223,.242,{tone:.911},.072,.083);
    for(const s of sides)channel(m,c,s,false);
    slab(K,m,p,f,top);
    for(let i=0;i<f.edges.length;i++){
      const {t,y,dt}=f.edges[i];
      K.set(p.frame(t,y));
      const width=2.074;
      if(i<f.edges.length-1){
        const depth=dt*p.scale(y);
        K.box(m.tread,0,-(p.rise+.076)*.5,depth*.5+.004,width,p.rise+.064,depth-.01,
          {tone:random(.83,.874),swap:true});
      }else{
        K.box(m.tread,0,-.113,.046,width,.213,.079,{tone:.835});
      }
      // Flush full-width contrasting tread and riser band, recessed grip
      // and a narrow exposed edge of the cast carrier.
      K.box(m.cinder,0,-.026,.026,width-.008,.058,.058,{tone:.561,level:2});
      K.box(m.sable,0,-.001,.031,width-.035,.011,.021,{level:3});
      K.box(m.champagne,0,-.004,.009,width-.014,.016,.007,{tone:.803,level:3});
      K.box(m.seal,0,-.062,.001,width-.017,.009,.007,{tone:.703,level:4});
    }
  }
}

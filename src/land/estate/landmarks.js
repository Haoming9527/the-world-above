import {cladding as F,plasters,darks,metals,pick,leaves,moduleHeight} from './plans.js';

// Each compound has one occupied base with service frontage. Above it,
// transfer floors carry the private terraces and pressure plant. Widths
// and locations refer to the surveyed, already contracted envelope.
import {frontage,roofLights,roofService} from './storeys.js';
import {upperWorks} from './crowns.js';
import {flue} from './service.js';
import {linkFloor} from './soffit.js';
import {towerDetail} from './louvers.js';
import {skyline,upperDuct} from './skyline.js';
import {gallery,stairLight} from './galleries.js';
import {sliding} from './housing.js';
import {wharfHouse} from './wharf/structure.js';
const STORIES=3.48;
const H=STORIES;
const p=(u,v)=>Math.min(u,v);
const roofGray=0x5d615d;

function penthouse(b,w,d,x,y,z,r,profile=0,level=1){
  const h=r(1.82,2.84),pw=w*r(.34,.62),pd=d*r(.39,.64);
  b.part(F.vent,pick(darks,r),pw,h,pd,x,y-.07,z,profile,0,0,level);
  b.part(F.cap,0xacac9b,pw+.15,.144,pd+.146,x,y+h-.092,z,profile,0,0,level);
  if(r()<.58&&pw>4){
    const q=p(pw*.29,1.5);
    b.part(F.seam,0x9c9b90,q,.59,q,x+.14*pw,y+h,z,3,0,0,1);
    b.part(F.white,0xb0a597,q*.52,.18,q*.52,x+.14*pw,y+h+.51,z,3,0,0,1);
  }
  return {pw,pd,high:h+.052};
}

export function lowRise(b,a){
  b.lease?.(a.id);
  if(a.wharf)return wharfHouse(b,a);
  const {sw:w,sd:d,use,style,rise,rand:r,mass,h,floors,stone}=a;
  frontage(a);
  const L=rise?(a.hip?-2:-1):0;
  if(a.order?.gallery)gallery(b,a);
  else b.part(use,mass,w,a.eaves??h,d,0,0,0,L,rise,stone,0,{
    door:a.door,style,floors:a.baseFloors??floors,tile:a.tile,site:a.id,sliding:sliding.has(a.id)
  });
  if(rise){
    roofLights(b,a);
    const slope=2*rise/d;
    if(r()<.78){
      const u=a.hip?(w-2*a.hip)*r(-.411,.411):w*r(-.324,.267);
      const seed=d*r(-.29,-.083),W=r(.53,.865),D=r(.51,.807);
      const point=flue(a,u,seed,W,D);
      if(!point)return;
      const {x,z:v}=point;
      const hc=h+rise-Math.abs(v)*slope-D*slope*.56-.12;
      const extra=slope*D+.273+r(.57,1.14);
      const tone=pick(darks,r);
      b.part(F.seam,style%3===1?0x90715f:0xb6ac96,W,extra,D,x,hc,v,0,0,0,1);
      b.part(F.cap,tone,W+.155,.122,D+.144,x,hc+extra-.04,v,0,0,0,1);
    }
    return;
  }
  const edge=pick(plasters,r),shade=pick(darks,r);
  stairLight(b,a);
  const finished=roofService(b,a,r);
  if(!finished&&(use===F.shed||floors>2||r()<.54)){
    const rw=p(w*.75,25),rd=p(d*.82,23);
    penthouse(b,rw,rd,w*r(-.18,.189),h,d*r(-.142,.129),r);
  }
  if(!finished&&use===F.shed&&w>33&&d>12){
    const n=Math.round(w/12);
    for(let i=0;i<n;i++){
      if(Math.abs(i+.5-n/2)<n*.32)continue;
      const x=w*((i+.5)/n-.5);
      b.part(F.vent,roofGray,2.42,1.02,d*.756,x,h-.06,0,0,0,0,1);
      b.part(F.array,0x647278,2.267,.186,d*.744,x,h+.94,0,0,0,0,1);
    }
  }
  if(floors>=4&&use!==F.shed&&!a.order?.gallery){
    const step=moduleHeight(use);
    const width=p(4.31,w*r(.11,.32)),s=r()<.5?1:-1;
    if(!a.deck&&w>=14&&a.door!==s+2&&a.door!==(s>0?1:3)&&r()>.29){
      b.part(F.shaft,shade,width,h+1.42,d+.63,s*(.5*w-.52*width),0,0,0,0,stone,1);
    }
    const jump=r()<.74?1:2;
    for(let i=a.deck?a.baseFloors-jump:floors;i>0;i-=jump){
      b.part(F.white,edge,w+.522,i===floors?.452:.209,d+.743,0,i*step-.163,0,0,0,0,1);
    }
  }
}

export function highRise(b,a){
  b.lease?.(a.id);
  const {sw:w,sd:d,h,rand:r,mass,stone,family,style,floors}=a;
  const edge=pick(plasters,r),shadow=pick(darks,r),alloy=pick(metals,r),green=pick(leaves,r);
  const core=pick(darks,r);
  const sign=r()>.48?1:-1,spin=r()>.5?1:-1;
  const floor=(f)=>f*H;
  const works=upperWorks(b,a,alloy,edge,sign,spin);
  let lease=0;
  const block=(kind,color,W,D,x,z,lift,rise,profile=0,level=0,n=0)=>
    b.part(kind,color,W,rise,D,x,lift,z,profile,0,0,level,
      {style,floors:n,tenant:(a.seed+(++lease)*.75487766625)%1});
  const slab=(W,D,x,z,y,height=.49,id=0,level=0,mat=edge)=>
    block(F.cap,mat,W,D,x,z,y-height,height,id,level);
  const cap=(W,D,x,z,y,id=0)=>{
    const service=penthouse(b,W,D,x,y+.317,z,r,id,0);
    const receiver={w:service.pw,d:service.pd,x:0,z:0};
    b.part(F.cap,edge,W+.44,.441,D+.55,x,y-.114,z,id,0,0,0,{tile:14,receiver});
    block(F.railing,shadow,W+.59,D+.63,x,z,y-.28,.113,id,2);
    works.attic(W,D,x,z,y+.327,service,id);
  };
  const garden=(W,D,x,z,y,profile=0)=>{
    slab(W,D,x,z,y,.59,profile);
    works.terrace(W,D,x,z,y,profile);
    block(F.railing,alloy,W+.07,D+.12,x,z,y-.663,.15,profile,2);
  };
  function stack(kind,color,W,D,x,z,start,end,id=0,pitch=0){
    const n=end-start;
    block(kind,color,W,D,x,z,floor(start)-.036,n*H+.036,id,0,n);
    if(pitch){
      for(let q=start+pitch;q<end;q+=pitch){
        slab(W+.67,D+.78,x,z,floor(q)+.02,.24,id,2);
      }
    }
  }
  const fins=(W,D,x,z,start,end,count,id=0)=>{
    for(let i=0;i<count;i++){
      const k=(i+.5)/count-.5;
      block(F.bronze,alloy,.224,D+.94,x+W*k,z,floor(start)-.01,H*(end-start)+.064,id,2);
    }
  };
  function aerial(x,z,y,height,radius=.31){
    block(F.seam,shadow,3.01,2.72,x,z,y-.01,2.67,1);
    block(F.white,edge,radius*2,radius*2,x,z,y+2.246,height,3);
    block(F.bronze,alloy,radius*.87,radius*.87,x,z,y+height+1.946,height*.37,3,1);
    block(F.glow,0xff6842,.49,.49,x,z,y+height*1.37+1.842,.524,3,1);
    works.aerial(x,z,y,height,radius*2.,family==='beacon'?1:0);
  }

  // The plinth returns around a continuous service and shop floor. Setbacks
  // leave a horizontal line of shade above each public door.
  b.part(F.shop,mass,w,4.615,d,0,0,0,0,0,stone,0,{door:a.door,style,floors:1});
  slab(w+.917,d+.83,0,0,4.906,.372,0,0,shadow);
  block(F.ceramic,mass,w*.963,d*.938,0,0,4.865,5.43,0,0,2);
  slab(w+.465,d+.47,0,0,3*H,.473);
  if(w>28)fins(w*.975,d*.935,0,0,1.45,2.85,Math.ceil(w/8));

  if(skyline(a,{block,slab,stack,cap,garden,works,core,aerial}))return;
  if(a.id===22||a.id===10){
    // Two unexpectedly small, tall leases. The narrow cores contain a
    // ladder, instrument risers and a passenger lift, not apartments.
    const small=a.id===22,top=h-9.58;
    const W=small?3.132:w*.533,D=d*.618;
    const X=small?0.:w*.082;
    block(F.flute,alloy,W,D,X,0,3*H-.021,top-3*H+.213,1);
    const shaft=W*.315;
    const side=sign*(W*.5+shaft*.158)+X;
    block(F.shaft,edge,shaft,D*.46,side,0,3*H-.03,h-3*H-3.04,0,0,floors-4);
    const ribs=works.plan(X,0,0);
    for(const dx of [-1,1])for(const dz of [-1,1]){
      ribs.piece(F.bronze,shadow,dx*W*.389,3*H-.074,dz*D*.496,.164,top-3*H+.234,.314,2);
    }
    for(let j=7;j<floors-3;j+=5){
      slab(W+.512,D+.617,X,0,j*H,.518,1,2,edge);
      slab(W+.531,D+.652,X,0,j*H-.152,.127,1,2,core);
    }
    const galleryW=small?w*.744:w*.822,galleryD=d*.869;
    slab(galleryW+.32,galleryD+.275,X,0,top+.218,.71,1,0);
    block(F.lantern,alloy,galleryW,galleryD,X,0,top+.093,4.27,1);
    slab(galleryW+.421,galleryD+.402,X,0,top+4.871,.527,1,0,edge);
    block(F.louvre,core,W*.83,D*.765,X,0,top+4.825,4.713,1);
    slab(W*.887,D*.815,X,0,h+.146,.316,1);
    aerial(X,0,h+.098,small?14.036:11.241,.184);
  }else if(family==='fork'&&a.id===644){
    // The old spillway houses. The lease runs almost axially along the
    // river. Here the light court therefore separates the *short* sides.
    // One wing holds a four-storey exchange, the other ends at a garden.
    const A=d*.281,B=-d*.318,wide=d*.301,thin=d*.246;
    const gallery=(W,D,x,z,start,end,step,face)=>{
      stack(face,mass,W,D,x,z,start,end,0);
      const n=Math.max(2,Math.ceil(D/4.6));
      for(let i=0;i<=n;i++){
        const u=z+(D-.694)*(i/n-.5);
        block(F.bronze,alloy,W+.854,.237,x,u,H*start-.14,(end-start)*H+.419,0,2);
      }
      for(let i=start+step;i<=end;i+=step){
        slab(W+1.01,D+.907,x,z,H*i+.054,.317,0,1);
        if(i===end||i%6)continue;
        const side=i%12?-1:1;
        works.veranda(x+side*W*.5,z-.063*D,H*i+.024,side*Math.PI*.5,D*.606,2.166,i===18?1:0);
      }
    };
    gallery(w*.674,wide,0,A,3,24,2,F.terrace);
    gallery(w*.576,wide*.942,-.017*w,A,24,32,1,F.terrace);
    stack(F.tower,core,w*.411,wide*.855,-.044*w,A,32,floors,1);
    gallery(w*.53,thin,.063*w,B,3,21,3,F.tower);
    stack(F.terrace,mass,w*.432,thin*.959,.041*w,B,21,26,0,2);
    const spines=[
      [-.217*w,A+.425*wide,34,w*.271],
      [.157*w,A+.453*wide,29,w*.186],
      [-.119*w,B-.446*thin,25,w*.219]
    ];
    for(const [x,z,n,W] of spines){
      block(F.shaft,edge,W,2.163,x,z,H*3-.11,H*(n-3)+.389,0,0,n-3);
      for(const dir of [-1,1]){
        block(F.bronze,alloy,.222,.441,x+dir*(W*.5-.176),z+Math.sign(z)*1.024,H*3-.32,H*(n-3)+.987,0,1);
      }
      slab(W+.38,2.52,x,z,H*n+.872,.596);
    }
    // The bridges land inside both wings. Their soffits are separate
    // structural beams and the upper gallery is taller, with a roof walk.
    for(const [bottom,top,cx,W] of [[9,10,-.084*w,.368*w],[20,22,.116*w,.287*w]]){
      const depth=.442*d,cz=-.017*d;
      stack(F.shop,alloy,W,depth,cx,cz,bottom,top);
      slab(W+.55,depth+.29,cx,cz,H*bottom+.037,.737,0,0,0x8d8980);
      linkFloor(works.plan(cx,H*bottom-.7,cz),a,{
        width:W+.55,span:depth+.29,drop:bottom===9?H*6-.7:H*10-1.146,
        south:[cz-B-.5*thin,.063*w-cx,w*.53],
        north:[A-cz-.5*wide,-cx,w*.674]
      });
      slab(W+.74,depth+.387,cx,cz,H*top+.446,.49);
      works.skygarden(cx,cz,H*top+.446,W+.74,depth+.387,top===22);
      for(const dir of [-1,1]){
        block(F.bronze,alloy,.295,depth+.315,cx+dir*W*.498,cz,H*bottom-.524,.533);
      }
    }
    cap(w*.424,wide*.886,-.044*w,A,h,1);
    cap(w*.438,thin*.987,.041*w,B,H*26);
    block(F.lantern,alloy,w*.357,thin*.669,.036*w,B,H*26+.38,3.492,1);
    slab(w*.432,thin*.864,.036*w,B,H*26+4.21,.38,1);
    aerial(-.051*w,A,h+1.761,12.573,.239);
  }else if(family==='fork'){
    // Paired wings, articulated at unequal heights. The short sky rooms
    // span the actual gap, leaving daylight through the full width below.
    const offset=.256*w*sign,wide=.332*w,slim=.325*w;
    const summit=Math.round(floors*.805);
    stack(F.terrace,mass,wide,d*.793,offset,0,3,floors,0,2);
    stack(F.tower,core,slim,d*.687,-offset,d*.044*spin,3,summit,1,4);
    const n=Math.max(2,Math.round((summit-3)/13));
    let below=3*H;
    for(let i=0;i<n;i++){
      const top=summit-(n-1-i)*Math.floor((summit-4)/n);
      stack(F.shop,alloy,w*.227,d*.416,0,0,top-2,top);
      slab(w*.238,d*.469,0,0,floor(top)+.396,.522);
      if(a.major)works.skygarden(0,0,H*top+.396,d*.469,w*.156,i===n-1,Math.PI*.5);
      slab(w*.214,d*.45,0,0,floor(top-2)+.26,.61,0,0,0x8f9191);
      const low=floor(top-2)-.35;
      // The projecting riser, rather than the glazing behind it,
      // is the bearing face on the wide wing.
      const A=[Math.abs(offset)-wide*(.415+.194*.5),0,.866*d];
      const B=[.0935*w,-.044*d*spin,.687*d];
      linkFloor(works.plan(0,low,0,Math.PI*.5),a,{
        width:d*.45,span:w*.214,drop:low-below,
        south:sign>0?B:A,north:sign>0?A:B
      });
      below=floor(top)+.396;
    }
    for(const dir of [-1,1]){
      block(F.shaft,alloy,wide*.194,d*.866,offset+dir*wide*.415,0,3*H-.14,
        h-3*H+3.38,0,0,floors-2);
    }
    cap(wide,d*.801,offset,0,h);
    cap(slim,d*.694,-offset,d*.044*spin,floor(summit),1);
    aerial(offset,0,h+2.,11.8);
  }else if(family==='drum'){
    // A sheltered, comparatively cool lab stack, with an exposed lantern.
    const cuts=[3,Math.round(.46*floors),Math.round(.88*floors),floors];
    for(let j=0;j<3;j++){
      const W=w*(.838-.053*j),D=d*(.85-.036*j);
      stack(j===1?F.tower:F.terrace,j===1?core:mass,W,D,0,0,cuts[j],cuts[j+1],3,j===1?3:2);
      works.columns(W,D,floor(cuts[j]),floor(cuts[j+1]),j);
      if(j!==2)garden(W+2.542,D+2.452,0,0,floor(cuts[j+1]),3);
    }
    const W=w*.742,D=d*.773;
    block(F.shaft,edge,w*.184,d*.349,sign*w*.357,0,3*H-.11,h-3*H-1.29,1);
    // The circular gallery has a broad brim shielding the glazing.
    slab(W+.91,D+.94,0,0,h,.617,3);
    block(F.lantern,alloy,W*.73,D*.736,0,0,h-.1,5.166,3);
    works.arcade(W,D,0,0,h);
    slab(W+1.405,D+1.385,0,0,h+5.687,.839,3,0,edge);
    block(F.louvre,alloy,W*.496,D*.494,0,0,h+5.604,3.631,3);
    block(F.cap,shadow,W*.48,D*.475,0,0,h+9.186,1.13,3);
    aerial(0,0,h+10.31,a.major?27.385:8.82);
    if(a.major)aerial(W*.134,0,h+9.413,14.76,.23);
  }else if(family==='sill'){
    // Stone-faced housing retreats against the rising light. One facade
    // stays plumb while the stepped side acquires a line of roof gardens.
    const n=Math.max(3,Math.ceil(floors/9));
    const lift=w*sign*.223;
    for(let i=0;i<n;i++){
      const f=i/n,j=(i+1)/n;
      const z=spin*f*d*.119;
      const x=f*lift;
      const W=w*(.88-.451*f),D=d*(.827-.241*f);
      const start=3+Math.round(f*(floors-3)),end=3+Math.round(j*(floors-3));
      stack(i===0?F.ceramic:F.terrace,mass,W,D,x,z,start,end,0,1);
      works.balconies(W,D,x,z,start,end,i);
      if(i<n-1)garden(W+.63,D+.84,x,z,floor(end));
      else cap(W,D,x,z,h);
      if(W>24)fins(W*.98,D,x,z,start,end,Math.floor(W/8)+1);
    }
    block(F.shaft,shadow,w*.139,d*.336,.373*w*sign,-.054*d*spin,H*3-.04,h-H*3+4.37);
    slab(w*.15,d*.353,.373*w*sign,-.054*d*spin,h+4.66,.393,0,0,alloy);
  }else if(family==='beacon'){
    // Twin-sided mast complex, assembled around a continuous service core.
    const j=Math.round(floors*.536),k=Math.round(floors*.78);
    const X=sign*.185*w;
    const centralH=h+8.45;
    block(F.shaft,alloy,.331*w,.558*d,X,0,H*3-.02,centralH-H*3);
    slab(.344*w,.57*d,X,0,centralH+.53,.815,0,0,shadow);
    stack(F.tower,core,w*.648,d*.764,-sign*.095*w,0,3,j,0,5);
    stack(F.tower,core,w*.523,d*.678,-sign*.072*w,0,j+1,k,0,5);
    stack(F.tower,mass,w*.424,d*.601,-sign*.052*w,0,k+1,floors,0,4);
    for(const [W,D,x,z,start,end] of [
      [w*.648,d*.764,-sign*.095*w,0,3,j],
      [w*.523,d*.678,-sign*.072*w,0,j+1,k],
      [w*.424,d*.601,-sign*.052*w,0,k+1,floors]]){
      const N=Math.max(4,Math.round(W/4.4));
      fins(W,D,x,z,start,end,N);
      if(end<floors){
        garden(W+1.07,D+1.14,x,z,H*end);
        stack(F.shop,shadow,W*.89,D*.786,x,z,end,end+1);
        slab(W+.84,D+.63,x,z,H*(end+1),.425);
      }
    }
    stack(F.terrace,mass,w*.3,d*.688,sign*w*.296,0,3,j-4,1,2);
    cap(w*.3,d*.688,sign*w*.296,0,H*(j-4),1);
    cap(w*.424,d*.602,-sign*.052*w,0,h);
    works.lookout(X,0,centralH+.53,.344*w,.57*d);
    aerial(X,0,centralH+.45,18.72);
  }else if(family==='mill'){
    const summit=Math.round(floors*.69);
    const width=w*.526,other=w*.402;
    stack(F.terrace,mass,width,d*.739,-sign*.169*w,0,3,floors,0,1);
    stack(F.tower,core,other,d*.812,sign*.251*w,spin*.046*d,3,summit,0,3);
    fins(other,d*.813,sign*.251*w,spin*.046*d,3,summit,Math.max(2,Math.round(other/4)));
    cap(width,d*.739,-sign*.169*w,0,h);
    cap(other,d*.812,sign*.251*w,spin*.046*d,H*summit);
    garden(other+1.861,d*.863,sign*.251*w,spin*.046*d,H*(summit-1));
    const h0=H*(floors-4);
    block(F.louvre,shadow,w*.088,d*.771,-sign*w*.413,0,H*3,h0+7.,0);
    if(a.major)aerial(-sign*.169*w,0,h+2.,8.49);
  }else{
    // Solar court. A plumb glass wall faces the horizon. The inward side
    // grows shallower at successive plant rooms, leaving an asymmetric crown.
    const n=Math.max(3,Math.ceil(floors/8)),front=spin*.404*d;
    for(let i=0;i<n;i++){
      const t=i/n,s=(i+1)/n;
      const W=w*(.867-.371*t),D=d*(.801-.313*t),x=sign*w*(-.414+W/(2*w)),z=front-D*spin*.5;
      const start=3+Math.round((floors-3)*t),end=3+Math.round((floors-3)*s);
      stack(F.tower,core,W,D,x,z,start,end,0);
      block(F.terrace,mass,W*.597,D*.244,x+W*sign*.143,z-D*spin*.397,H*start-.018,H*(end-start)+.037,0,0,end-start);
      if(i<n-1)garden(W+.23,D+.69,x,z,H*end);
      else cap(W,D,x,z,h);
    }
    block(F.shaft,alloy,w*.142,d*.385,sign*w*-.355,spin*d*.11,H*3,h-H*3+2.39);
    if(a.major)aerial(-sign*w*.169,spin*d*.11,h+2.,11.66);
  }
  towerDetail(a,works,sign,spin);
  upperDuct(a,works);
}


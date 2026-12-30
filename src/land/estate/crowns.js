import {Quaternion,Vector3} from 'three';
import {Y,rng,groundQuat,toXYZ} from '../../base/space.js';
import {cladding as F,leaves,pick} from './plans.js';

// Aster's coloured zinc troughs are sized to each landing. The free soil
// depth and the setback to the next facade govern the mature crown size.
// Only exposed branches use the district's shared, wind-animated nursery.
const quarter=Math.PI*.5,step=Math.PI/16;
const zinc=0x6a716f,tea=0x967356,oxide=0x4d766b,dark=0x404643,stone=0xc2bdb0;
const pairs=[-1,1];

export function nursery(high,woods){
  if(!woods.grove)return 0;
  let count=0;
  const tilt=new Quaternion(),rotation=new Quaternion(),root=new Quaternion();
  const origin=new Vector3(),p=new Vector3(),scale=new Vector3();
  for(const a of high){
    if(!a.orchard)continue;
    groundQuat(a.x,root).multiply(tilt.setFromAxisAngle(Y,a.yaw));
    toXYZ(a.x,a.level,a.z,origin);
    for(const t of a.orchard){
      rotation.copy(root).multiply(tilt.setFromAxisAngle(Y,t.turn));
      p.set(t.x,t.y,t.z).applyQuaternion(root).add(origin);
      scale.set(t.w,t.h,t.d);
      woods.grove.add(t.kind,p,rotation,scale,-1,t.shade);
      count++;
    }
  }
  return count;
}

export function upperWorks(b,a,alloy,edge,sign,spin){
  const {major,id}=a;
  const r=rng(id*18329+419345);
  const silver=pick([0xbfb9a7,0xb2afa3,0xc0beb5,0xc6bda4],r);
  const tone=pick([0x52655f,0x6c614e,0x81584b,zinc,oxide,tea],r);
  const soil=0x434532;
  a.orchard=[];
  function plan(x,y,z,turn=0){
    const c=Math.cos(turn),s=Math.sin(turn);
    return {
      piece(kind,colour,u,v,q,W,H,D,level=1,profile=0,extra=null){
        const options=extra?{...extra,turn}:{turn};
        b.part(kind,colour,W,H,D,x+c*u+s*q,y+v,z+c*q-s*u,profile,0,0,level,options);
      },
      plant(kind,u,v,q,scale,ratio,depth,angle=0){
        a.orchard.push({
          kind,x:x+c*u+s*q,y:y+v,z:z+c*q-s*u,turn:turn+angle,
          h:scale,w:scale*ratio,d:scale*depth,shade:r(.761,.943)
        });
      }
    };
  }
  function rail(x,y,z,turn,width,col=tone,depth=.073){
    if(width<.4)return;
    const {piece}=plan(x,y,z,turn);
    piece(F.railing,0x54706e,0,.045,0,width,1.036,depth,1);
    piece(F.bronze,col,0,1.071,0,width+.049,.062,depth+.026,1);
    piece(F.seam,silver,0,-.028,0,width+.095,.176,depth+.168);
  }
  // One row of lipped root boxes with a deliberately uneven canopy.
  // The outer edge sits on a continuous load-bearing line, and the metal
  // guard continues through breaks where the gardeners enter the bed.
  function trough(x,y,z,turn,length,depth,grove=0,rim=true){
    if(length<1.383)return;
    const {piece,plant}=plan(x,y,z,turn);
    const count=Math.min(12,Math.max(1,Math.round(length/5.194)));
    const pitch=length/count;
    const gap=count>2?.215:.064;
    const width=pitch-gap;
    const darkBox=r()<.474?tone:alloy;
    const height=depth>1.14?.954:r(.71,.874);
    if(rim)rail(x+Math.sin(turn)*(.5*depth+.078),y,z+Math.cos(turn)*(.5*depth+.078),turn,length);
    const inset=r(.123,.35);
    for(let j=0;j<count;j++){
      const u=(j+.5-count*.5)*pitch;
      const W=width-r(.0,inset);
      const lt=depth>1.11?.223:.102;
      piece(F.parapet,darkBox,u,-.038,0,W,height+.038,depth,2);
      piece(F.white,silver,u,height-.069,0,W+.073,.123,depth+.073);
      piece(F.seam,soil,u,height+.047,0,W-.124,.034,depth-.12);
      const crown=r(.411,.931);
      const colour=pick(leaves,r);
      piece(F.plants,colour,u,height+.046,0,W-.264,crown*.564,depth-lt,1,0,{height:crown});
      if(!major||grove<1||id>700&&j>0)continue;
      // Each tall specimen takes the load allowance of a complete
      // planter. The remaining bays carry ground cover below wind level.
      if(depth>=1.14&&W>3.274&&(j===0||j===count-1||j%3===1)&&grove>0){
        const scale=Math.min(depth/3.39,W/7.7,r(.43,.697));
        plant('pear',u+r(-.12,.12),height+.057,0,scale,.871,.864,r(-.55,.55));
        grove--;
      }else if(j&1&&W>1.55&&grove>0){
        const k=r(.625,.911);
        plant('shrub',u,height+.062,0,k,1.056,.868,r(-.17,.17));
        grove--;
      }else if(W>1.7&&grove>0){
        const k=r(.692,.949);
        plant('ivy',u+r(-.36,.36),height+.047,.5*depth+.089,k,1.26,.983);
        grove--;
      }
    }
  }
  function terrace(W,D,x,z,y,profile){
    if(profile===3){
      const count=32;
      for(let j=0;j<count;j++){
        const t=(j+.5)*step,s=Math.sin(t),c=Math.cos(t);
        const turn=Math.atan2(D*c,W*s);
        const coeff=.5*Math.cos(.5*step);
        const dx=W*c*coeff,dz=D*s*coeff;
        // Omit the sectors already occupied by the service shaft.
        if(sign*c>.789&&Math.abs(s)<.587)continue;
        const chord=Math.sin(.5*step)*Math.hypot(W*s,D*c);
        const X=x+dx,Z=z+dz,S=Math.sin(turn),C=Math.cos(turn);
        if(((j+id)%3===0)&&chord>1.46){
          const w=chord-.24;
          trough(X-.621*S,y,Z-.621*C,turn,w,.731,!((j+id)%6)?1:0,false);
        }
        rail(X-.123*S,y,Z-.123*C,turn,chord+.02);
      }
      return;
    }
    if(a.family==='sill'||a.family==='sail'){
      const stepX=a.family==='sail'?sign:-sign;
      const wide=a.family==='sill';
      const depth=Math.min(wide?2.176:1.385,Math.max(.793,W*.051));
      const X=x+stepX*(W*.5-.261-.5*depth);
      const length=D*r(.613,.854);
      const Z=z+D*r(-.052,.061);
      trough(X,y,Z,stepX*quarter,length,depth,wide?(id===48?2:4):2);
      const side=-spin;
      const Y=z+side*(.5*D-.681);
      trough(x-stepX*(id===48?-.068:.109)*W,y,Y,side>0?0:Math.PI,W*r(.438,.596),.795,major&&id!==48?2:0);
      const front=D*.5;
      for(const s of pairs){
        const span=.5*D+s*(z-Z)-.5*length;
        rail(x+stepX*(W*.5-.182),y,z+s*(front-.5*span),stepX*quarter,span+.019);
      }
    }else if(a.family==='beacon'){
      for(const side of pairs){
        const Z=z+side*(.5*D-1.323);
        const X=x-sign*.126*W;
        trough(X,y,Z,side>0?0:Math.PI,W*.592,1.83,2);
      }
      trough(x-sign*(.5*W-.778),y,z,-sign*quarter,D*.753,.974,2);
    }else{
      trough(x+sign*(.5*W-.502),y,z,sign*quarter,D*.81,.613,2);
    }
  }
  function columns(W,D,bottom,top,index){
    // The glass is installed in straight chords. Fins at their joins can
    // remain radial on the round towers or follow the normals of an oval.
    const pen=id===218?index===1?.591:.382:.22;
    const inc=id===218?index===1?2:1:id===1110?1:index===1?4:2;
    const depth=id===218?index===1?1.236:.937:id===120?.804:.682;
    const pigment=id===218?0xe7e3d5:index!==1?silver:tone;
    for(let i=0;i<32;i+=inc){
      const angle=i*step,c=Math.cos(angle),s=Math.sin(angle);
      if(sign*c>.794&&Math.abs(s)<.581)continue;
      const turn=Math.atan2(D*c,W*s);
      const u=.5*W*c+Math.sin(turn)*(.5*depth-.052);
      const v=.5*D*s+Math.cos(turn)*(.5*depth-.052);
      const {piece}=plan(u,bottom,v,turn);
      piece(id===218?F.white:F.bronze,pigment,0,-.149,0,pen,top-bottom+.251,depth,id===218?0:2);
      if(id===218||index===2&&id===120){
        piece(F.seam,alloy,0,.269,.5*depth,pen*(id===218?.22:.52),top-bottom-.696,.102,1);
      }
    }
    if(id===218&&index<2){
      const {piece}=plan(0,bottom+(index===0?20:18)*3.48,0);
      piece(F.cap,0xe0d7c0,0,-.518,0,W+4.31,.555,D+4.31,0,3);
      piece(F.seam,0x414648,0,-.824,0,W+3.81,.328,D+3.81,0,3);
      // A light guard follows the chords of the service gallery. The
      // projected clear gap between uprights equals the chord length.
      const across=W+4.07,along=D+4.07;
      const datum=bottom+(index===0?20:18)*3.48;
      for(let i=0;i<32;i++){
        const t=(i+.5)*step,c=Math.cos(t),s=Math.sin(t);
        const turn=Math.atan2(along*c,across*s);
        const span=Math.hypot(across*s,along*c)*Math.sin(.5*step);
        const shrink=.5*Math.cos(.5*step);
        const rail=plan(across*c*shrink,datum,along*s*shrink,turn);
        rail.piece(F.railing,0x618481,0,.022,0,span-.071,1.049,.104,1);
        rail.piece(F.bronze,0xbfaa85,0,1.055,0,span+.018,.108,.128,1);
        rail.piece(F.seam,0x675043,.5*span,.008,0,.108,1.173,.121,1);
      }
      piece(F.white,0xe5dcca,0,3.032,0,W+4.321,.408,D+4.321,0,3);
    }
  }
  function arcade(W,D,x,z,y){
    const {piece}=plan(x,y,z);
    const major=a.id===218;
    const finish=major?edge:tone;
    piece(F.seam,finish,0,-.029,0,W+.867,.419,D+.884,2,3);
    piece(F.white,stone,0,.37,0,W-.701,.103,D-.614,1,3);
    piece(F.glow,0x967348,0,.066,0,W+.918,.128,D+.916,1,3);
    // The cap of a public lantern overhangs its windows. Its fan beams
    // bear on uprights below, leaving usable maintenance space between.
    const height=5.078;
    for(let j=0;j<32;j+=2){
      const t=j*step,c=Math.cos(t),s=Math.sin(t);
      const turn=Math.atan2(c,s);
      const reach=.5*Math.hypot(W*c,D*s);
      const run=reach*.282;
      const rim=plan(x+.438*W*c,y,z+.438*D*s,turn);
      rim.piece(F.bronze,finish,0,.327,0,.163,height-.317,.277);
      const beam=plan(x+.411*W*c,y,z+.411*D*s,turn);
      beam.piece(F.white,silver,0,height-.345,0,.232,.327,run);
    }
  }
  function veranda(x,z,y,turn,span,depth,budget=0){
    if(span<3.48||depth<1.39)return;
    const {piece}=plan(x,y,z,turn);
    const s=Math.sin(turn),c=Math.cos(turn),reach=depth-.494;
    piece(F.cap,silver,0,-.291,.5*depth-.152,span,.352,depth+.323,2);
    piece(F.bronze,tone,0,-.364,.5*depth-.151,span-.088,.121,depth+.215,2);
    // Two cast-in joists continue into the floor plate. End face and cap
    // have separate finishes and protect the runoff lip beneath them.
    for(const d of pairs){
      const u=(span*.5-.087)*d;
      piece(F.seam,alloy,u*.816,-.481,.41*depth,.293,.217,.925*depth,2);
      rail(x+u*c+s*depth*.5,y+.051,z-u*s+c*depth*.5,turn+quarter*d,depth-.167);
    }
    const length=span-.217;
    trough(x+s*reach,y+.059,z+c*reach,turn,length,.671,budget);
  }
  function balconies(W,D,x,z,start,end,level){
    if(id!==66&&id!==82&&id!==433)return;
    const side=-sign;
    const depth=Math.min(a.sw*.044+level*.28,2.33);
    if(depth<1.721)return;
    const nx=Math.round(D/(id===82?3.41:3.68));
    const bay=D/Math.max(1,nx);
    const bank=Math.max(2,Math.min(4,Math.floor(nx/3)));
    const width=bank*bay-.29;
    for(let i=start+2;i<end-1;i+=id===82?2:3){
      const left=(i*2+id+level)%Math.max(1,nx-bank);
      const dx=x+side*(W*.5+.037);
      const dz=z+D*.5-bay*(left+.5*bank);
      veranda(dx,dz,3.48*i,side*quarter,width,depth,level%2===1?1:0);
    }
  }
  function grille(x,y,z,width,depth){
    const k=plan(x,y,z);
    const lip=Math.min(1.34,depth*.452,width*.414);
    const count=Math.max(1,Math.min(4,Math.floor(width/(lip*2.16))));
    k.piece(F.louvre,zinc,0,-.033,0,width,1.176,depth);
    k.piece(F.white,silver,0,1.084,0,width+.17,.116,depth+.15);
    for(let i=0;i<count;i++){
      const u=width*((i+.5)/count-.5);
      k.piece(F.vent,tone,u,1.164,0,lip*1.901,.371,lip*1.901,1,3);
      k.piece(F.fan,0x565854,u,1.493,0,lip*1.946,.115,lip*1.946,1,3);
    }
  }
  function screen(x,y,z,width,depth,height,lean=0){
    const frame=plan(x,y,z);
    const beam=alloy,beamY=height-.55;
    const count=Math.ceil(width/6.61);
    const W=width-.719;
    for(let j=0;j<=count;j++){
      const x0=(j/count-.5)*W;
      for(const s of pairs){
        const w=.31;
        const z=s*depth*.427+lean;
        frame.piece(F.white,silver,x0,-.067,z,w+.285,.327,w+.279,2);
        frame.piece(F.bronze,beam,x0,.221,z,w,height-.383,w,2);
      }
      frame.piece(F.flute,dark,x0,beamY,0,.306,.413,depth+.129,2);
    }
    const runs=Math.ceil(depth/2.96);
    for(let j=0;j<=runs;j++){
      const z=(j/runs-.5)*depth;
      frame.piece(F.white,silver,0,height-.198,z,width,.246,.187,2);
    }
    for(const s of pairs){
      const X=s*.5*width;
      frame.piece(F.bronze,beam,X,beamY,0,.15,.611,depth+.246,2);
      frame.piece(F.seam,stone,X,height+.016,0,.219,.04,depth+.268,1);
    }
    const n=Math.ceil(width/1.619),pitch=width/n;
    for(let i=0;i<n;i++){
      const u=pitch*(i+.5-n*.5);
      const absent=(i+id)%9===0;
      frame.piece(F.array,0x3a5664,u,height-.072,0,pitch-.12,.161,depth-.13,2);
      if(absent)frame.piece(F.seam,tone,u,height+.048,0,pitch*.135,.06,depth-.084);
    }
    frame.piece(F.glow,0x74634d,0,beamY+.029,depth*.5+.039,width,.095,.077);
  }
  // A penthouse has a maintenance route along two sides. On the larger
  // leases it feeds either a shaded terrace or a collector field above.
  function attic(W,D,x,z,y,pent,profile){
    if(profile||W<8.66||D<7.32)return;
    const {pw,pd,high}=pent;
    const half=(W-pw)*.5,back=(D-pd)*.5;
    const wide=W>15.88&&D>14.26;
    const ceiling=y+high,lip=.172;
    if(wide){
      if(major&&a.family!=='beacon'&&id!==644){
        const season=a.family==='sill'||id===75;
        const width=W*(season?.79:.51);
        const reach=D*(season?.28:.26);
        if(season){
          // The collector table cantilevers over the service yard.
          const front=z-spin*(D*.5-reach*.5-.689);
          const inset=back-.581;
          if(inset>2.6){
            screen(x, y, front, width, Math.min(reach,inset),4.594);
          }else{
            screen(x,y,z+spin*.026*D,pw*.86,pd*.731,5.347);
          }
        }else{
          screen(x,ceiling,z,width*.619,pd*.83,3.647);
        }
      }
      const plant=Math.min(5.417,half-.916);
      if(plant>1.2&&(a.family==='beacon'||a.family==='mill'&&y>=a.h)){
        // At the short mill the full-height duct occupies the normal fan bay.
        const bay=id===5527?sign:-sign;
        grille(x+bay*(.5*pw+.5*half),y,z,plant,Math.min(pd*.514,4.672));
      }
      // The continuous curb bears the shuttered wind screen and catches
      // storm wash before it reaches an occupied terrace.
      for(const s of pairs){
        const {piece}=plan(x,y,z);
        piece(F.seam,silver,0,-.049,s*(.5*D-lip),W,.426,.193,2);
        piece(F.bronze,alloy,0,.332,s*(.5*D-lip),W+.133,.116,.256,2);
        piece(F.seam,silver,s*(.5*W-lip),-.049,0,.194,.422,D-.281,2);
        piece(F.bronze,alloy,s*(.5*W-lip),.328,0,.235,.119,D-.245,2);
      }
      if(a.family==='sill'||a.family==='sail'){
        const dx=Math.min(half-.652,2.182);
        const free=a.family==='sill'?-sign:sign;
        trough(x+free*(W*.5-.638-.5*dx),y,z,free*quarter,D*.661,dx,2);
      }
    }
    if(pw>6&&pd>4){
      const {piece}=plan(x,ceiling,z);
      for(const s of pairs){
        piece(F.bronze,tone,s*(.5*pw-.244),-.06,0,.192,.326,pd-.236);
        piece(F.seam,silver,s*(.5*pw-.244),.191,0,.209,.123,pd-.21);
      }
      const W=Math.min(4.693,pw*.396);
      const D=Math.min(3.214,pd*.569);
      if(W>2.021&&D>1.623)grille(x-pw*.235,ceiling,z,W,D);
    }
  }
  function aerial(x,z,y,height,width,design=0){
    const {piece}=plan(x,y,z);
    const rails=Math.ceil(height/4.71);
    const cap=design===1?alloy:tone;
    for(let j=0;j<rails;j++){
      const Y=2.953+(height-1.737)*(j+.25)/rails;
      piece(F.white,silver,0,Y,0,width+.143,.206,width+.143,1,3);
      if(j===rails-1||!(j%2)){
        const dir=j%2===1?1:-1;
        piece(F.bronze,cap,0,Y,.553*dir,.076,.149,1.13);
        piece(F.flute,silver,0,Y-.71,1.05*dir,.233,1.583,.183);
      }
    }
  }
  function lookout(x,z,y,W,D){
    const p=plan(x,y,z);
    for(const side of pairs){
      const X=side*(.5*W-.736);
      p.piece(F.white,edge,X,-.043,0,.714,5.216,D*.761,0);
      p.piece(F.vent,alloy,X,4.427,0,1.104,2.77,D*.594,0);
      p.piece(F.seam,silver,X,7.087,0,1.296,.211,D*.637,2);
      const width=Math.max(1.5,.5*W-2.06);
      const dx=side*(W*.25-.336);
      screen(x+dx,y,z,width,D*.806,4.958);
      for(let j=0;j<6;j++){
        const Z=D*.9*((j+.5)/6-.5);
        p.piece(F.seam,alloy,X,-6.476,Z,.278,6.571,.632);
      }
    }
    p.piece(F.louvre,tone,0,-.118,0,W*.527,2.31,D*.527,2);
  }
  function skygarden(x,z,y,width,depth,top,angle=0){
    if(depth<3||width<4)return;
    const side=top?1:-1;
    const c=Math.cos(angle),s=Math.sin(angle);
    for(const flank of pairs){
      const u=flank*(width*.5-.567);
      const X=x+u*c,Z=z-u*s;
      if(side===flank){
        trough(X,y,Z,flank*quarter+angle,depth*.642,.697,3);
      }else rail(X+flank*.369*c,y,Z-flank*.369*s,flank*quarter+angle,depth*.675);
    }
    if(top){
      const run=depth*.538;
      const W=width*.452;
      const covered=plan(x-side*width*.144*c,y,z+side*width*.144*s,angle);
      covered.piece(F.white,edge,0,3.04,0,W,.186,run,2);
      for(const c of pairs){
        const X=c*(.5*W-.283);
        covered.piece(F.bronze,alloy,X,2.886,0,.169,.149,run+.124,2);
        for(const j of pairs)covered.piece(F.bronze,alloy,X,-.098,j*(run*.5-.29),.132,3.145,.132,2);
      }
      const count=Math.ceil(run/.971);
      for(let i=0;i<count;i++){
        const Z=run*((i+.5)/count-.5);
        covered.piece(F.seam,tone,0,3.21,Z,W+.073,.075,.133);
      }
    }
  }
  return {plan,rail,trough,veranda,balconies,terrace,columns,arcade,attic,aerial,screen,lookout,skygarden};
}


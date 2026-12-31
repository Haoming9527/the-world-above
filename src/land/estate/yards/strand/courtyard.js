import {mast} from './sleeve.js';
import {boatStand} from './wherry.js';
import {Frame} from '../../../../quay/works.js';
import {civicFootprints} from '../../../../civic/sites.js';
import {parkingShade} from './page.js';

// Offset the planted side of the public walk. Each licence is in metres,
// with its own orientation, frame, paving footprint and service approach.
const sites=[
  // west end of the greenway, reserved for the mill's loading cycles
  ['mill',-211.226,-376.816,.420,6.43,2.65,0x635e48],
  // two public charge rails across the grain of the east market
  ['landing',152.363,-336.646,Math.PI-.152,6.281,2.322,0x5b8076]
];
export function layOut(survey,plan,places,parasols){
  const {panel}=plan;
  panel(6,mast.s,mast.z,.449,.449,mast.yaw,.128);
  const inPlace=(type,s,z,a,width,depth)=>{
    const h=survey.height(s,z);
    return {type,s,z,a,width,depth,h,frame:new Frame(s,h,z,a)};
  };
  function add(kind,s,z,yaw,vehicles=null){
    const id=places.length;
    const [w,d]=civicFootprints[kind];
    places.push({kind,s,z,h:survey.height(s,z),yaw,seed:1890+id,id:'loading-'+id,vehicles,neighbours:[]});
    panel(6,s,z,w*.899,d*.901,yaw,.153);
    const rack=kind==='rack',chair=kind==='cafe';
    panel(8+(chair?.814:1.09),s,z,w*.91,d*(rack?.873:.67),yaw,.116);
    plan.surface.at(-1).cast=rack?.453:chair?.287:.238;
    if(!chair)parkingShade(places.at(-1),plan.surface.at(-2),plan.surface.at(-1));
  }
  const rails=sites.map(([type,s,z,a,w,d,paint],j)=>{
    const frame=inPlace(type,s,z,a,w,d);
    const f=frame.frame;
    for(const side of [-1,1]){
      const {x,z:v}=f.intrinsic(1.418*side,0,0);
      add('rack',x,v,a,(j===0?(side===1?[2,null,3]:[0,5,null]):(side===1?[4,0,3]:[2,1,null])));
    }
    const {x,z:front}=f.intrinsic(0,0,.374);
    panel(3,x,front,w+.517,d+1.182,a,.39);
    panel(102.672,s,z,w,d,a);
    return {...frame,paint};
  });
  add('rack',290.897,-289.287,.338,[2,null,1]);
  add('bicycle',174.36,-338.639,-.241);
  add('bicycle',173.805,-358.743,.088);
  add('bicycle',222.728,-332.253,-1.16);
  add('bicycle',304.315,-297.908,.319);
  const bike=plan.orchard.intrinsic(-2.93,0,1.972);
  add('bicycle',bike.x,bike.z,plan.orchard.a-.192);
  add('cafe',-191.469,-349.289,.417);
  const s=-191.469,z=-349.289,yaw=.417;
  const pole=new Frame(s,survey.height(s,z),z,yaw).intrinsic(0,0,-1.068);
  parasols.push({s:pole.x,z:pole.z,h:survey.height(pole.x,pole.z),yaw,r:1.568,color:0xb5452c});
  panel(102.79,pole.x,pole.z,2.73,2.73,yaw,.997);
  panel(6,pole.x,pole.z,.571,.571,yaw,.197);
  // A small summer terrace nestles between the old inn, plane and
  // winterbank. A stagger leaves the central service passage open.
  const awning=inPlace('Willow garden',193.681,-336.3,.017,6.196,2.318);
  for(const [x,v,yaw] of [[-1.581,.089,.017],[1.625,-.061,-.155]]){
    const p=awning.frame.intrinsic(x,0,v);
    add('cafe',p.x,p.z,yaw);
  }
  panel(2,awning.s,awning.z+.135,6.942,3.347,awning.a,.359);
  panel(103.063,awning.s,awning.z,5.834,1.937,awning.a,.318);
  const stall=inPlace('Lower Stores',232.786,-324.687,.351,4.324,1.274);
  panel(102.713,stall.s,stall.z,4.738,1.831,stall.a);
  panel(6,stall.s,stall.z,stall.width,stall.depth,stall.a,.11);
  panel(9.159,stall.s,stall.z,stall.width,stall.depth,stall.a,.11);
  plan.surface.at(-1).cast=.897;
  // Append the clock and shelter seats after the named café positions. The
  // civic sampler assigns the feet, contacts and sit/leave actions.
  for(const site of [plan.works.clock,plan.works.shelter]){
    for(const [s,z] of site.benches)add('bench',s,z,site.f.a);
  }
  return {rails,awning,dock:boatStand(survey,plan),stall};
}

const sides=[-1,1];
// The sheet courses share exact tangent lines and frame supports. The
// ridge slopes toward the rear gutter on the timber loading canopy.
export function roofs(app,b,{rails},signs){
  const m=app.quay.m;
  for(const {frame,width:w,depth:d,paint,type} of rails){
    const mill=type==='mill';
    const support=mill?m.oak:m.steel;
    const panel=mill?0x955133:0xa2a38d;
    const post=mill?.167:.119;
    const g=post*.5;
    const curve=t=>mill?2.664+.304*t:2.536+.268*(1-t*t)+.124*t;
    const chords=mill?2:10;
    const span=d*.545;
    const courses=Array.from({length:chords+1},(_,i)=>{
      const t=i*2/chords-1;
      return [span*t,curve(t)];
    });
    b.set(frame).detail(1);
    function strake(x,width,offset,height,tone,layer){
      for(let j=0;j<chords;j++){
        const [a,h]=courses[j],[v,y]=courses[j+1];
        b.box(m.steel,x,(h+y)*.5+offset,(v+a)*.5,width,height,Math.hypot(v-a,h-y)+.004,
          {rot:[-Math.atan2(y-h,v-a),0,0],color:tone,level:layer});
      }
    }
    strake(0,w+.135,.027,.066,panel,1);
    for(let i=0;i<=8;i++)strake((i/8-.5)*w,.023,.08,.052,0x87765c,3);
    for(const side of sides){
      const y=curve(side);
      b.box(m.steel,0,y-.018,span*side,w+.237,.176,.115,{color:paint});
      b.box(m.brass,0,y+.07,span*side,w+.271,.021,.131,{tone:.739,level:2});
    }
    const z=-.736;
    for(const x of [-2.921,0,2.921]){
      const h=curve(z/span)-.06;
      b.box(support,x,h*.5-.088,z,post,h+.202,post,{color:paint,tone:mill?1.46:1});
      b.box(m.limestone,x,.026,z,.263,.225,.267,{tone:.641});
      b.box(m.rail,x,.198,z,post+.04,.17,post+.038,{color:paint});
      b.box(m.steel,x,.127,z,.228,.027,.225,{color:0x625342});
      b.block(x,1.039,z,.239,2.331,.231);
      for(const sign of sides){
        b.peg(support,[x,1.871,z],[x,curve(sign*.842)-.101,span*sign*.842],
          mill?.05:.039,{color:paint,seg:12});
        b.post(m.brass,x,1.924,z,.027,post+.016,
          {rot:[0,0,Math.PI*.5],seg:12,level:3});
      }
      strake(x,.11,-.075,.155,paint,1);
      for(const sign of sides)b.box(m.rail,x,1.936,z+sign*(g+.019),post+.022,.114,.042,
        {color:paint,level:3});
    }
    if(mill){
      for(const x of [-2.921,0,2.921])for(const h of [.433,2.127])
        b.box(m.steel,x,h,-.957,.104,.096,.456,{color:paint});
      for(let i=0;i<27;i++){
        const x=(i-13)*.224;
        b.box(m.oak,x,1.297,-1.232,.111,1.883,.064,{tone:.83+.13*Math.sin(i*51)});
      }
      for(const h of [.433,2.127])
        b.box(m.steel,0,h,-1.167,w-.113,.098,.077,{color:paint});
      b.block(0,1.292,-1.192,w-.109,1.883,.167);
    }else{
      // The sign hanger is set inboard of the eave and above the
      // bicycle handles. Three clips resist uplift on the open side.
      b.box(m.steel,0,2.248,-1.042,w-.361,.316,.051,{color:0x3b574f});
      b.box(m.steel,0,2.389,-1.048,w-.323,.054,.089,{color:0xdfc58e});
      for(const x of [-2.921,0,2.921])
        b.box(m.rail,x,2.184,-.937,.089,.132,.385,{color:paint});
      for(const side of sides){
        for(const x of [.303,.646,2.347,2.627])
          b.post(m.brass,side*x,2.237,-1.011,.018,.019,{rot:[Math.PI*.5,0,0],seg:10,level:3});
        signs.inscription(b.at(side*1.427,2.235,-1.015),1.271,.238,0);
      }
    }
  }
}

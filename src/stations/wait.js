import * as T from 'three';
import {rng,Y} from '../base/space.js';
import {sides,squareTurn,platformId} from './axis.js';
import {bayPlan} from './canopy.js';

// The outboard service strip carries the seat rails as well as the roof
// shoes. Seat centres avoid the drainage joint under each pair of columns.
// The near edge of the whole assembly, including knees, stays beyond x 7.30.
function seatRail(K,frame,m,c,rand){
  K.set(frame);
  const d=Math.PI*.5;
  const length=c*.644,w=length-.272;
  K.block(0,.427,-.011,length,.856,.627);
  for(const s of sides){
    const x=s*w*.5;
    K.box(m.oil,x,.035,0,.176,.069,.477,{level:2});
    K.box(m.steelBlue,x,.157,0,.118,.259,.145,{level:2});
    K.peg(m.rail,[x,.146,.022],[x,.346,.191],.034,{level:3,seg:9});
    K.box(m.rail,x,.324,0,.063,.091,.52,{level:3});
    K.box(m.seal,x,.354,0,.093,.042,.524,{level:3});
    for(const z of [-.18,.18])K.post(m.champagne,x,.069,z,.018,.026,{level:4,seg:6});
  }
  K.box(m.steelBlue,0,.256,-.053,w+.121,.097,.173,{level:1});
  for(const s of sides)K.box(m.rail,0,.368,s*.171,length-.04,.053,.063,{level:2});
  for(let i=0;i<=c;i++){
    const x=.644*i-.5*length;
    K.box(m.rail,x,.363,-.001,.048,.053,.552,{level:2});
    K.box(m.powder,x,.613,-.267,.043,.554,.067,{level:2,rot:[-.144,0,0]});
    if(i===1||i===c-1)continue;
    const opt={level:3,seg:10};
    K.peg(m.steelBlue,[x,.377,.224],[x,.628,.154],.022,opt);
    K.peg(m.steelBlue,[x,.628,.154],[x,.659,-.263],.021,opt);
    K.box(m.fumed,x,.672,-.021,.069,.044,.384,{level:3,rot:[.071,0,0]});
    K.box(m.champagne,x,.656,.176,.066,.041,.041,{level:4});
  }
  for(let i=0;i<c;i++){
    const x=(i+.5)*.644-length*.5;
    for(let j=0;j<6;j++){
      const z=(j-2.5)*.078,turn=j>4?.116:0;
      const opts={level:2,swap:true,tone:rand(.732,1.032),u:rand(.1,3),v:rand(.4,2.46),rot:[turn,0,0]};
      K.box(m.fumed,x,.423-(j>4?.004:0),z,.592,.052,.071,opts);
    }
    for(let j=0;j<4;j++){
      K.box(m.fumed,x,.563+j*.091,-.214-j*.013,.592,.084,.044,
        {level:2,swap:true,tone:rand(.736,1.064),u:rand(.1,2),v:rand(.7,2.12),rot:[-.144,0,0]});
    }
    for(const s of sides){
      const u=x+s*.249;
      K.peg(m.rail,[u,.401,-.193],[u,.852,-.271],.022,{level:3,seg:8});
      K.box(m.rail,u,.396,-.001,.047,.035,.452,{level:3});
      for(const z of [-.195,.117])K.post(m.rail,u,.449,z,.007,.0011,{level:4,seg:8});
    }
  }
}

function cans(K,f,m){
  K.set(f);
  K.block(0,.484,0,.968,.971,.421);
  K.box(m.sable,0,.039,0,.762,.069,.335,{level:2});
  K.box(m.powder,0,.415,0,.898,.719,.396,{level:2});
  K.box(m.sable,0,.86,0,.935,.186,.441,{level:2});
  for(const d of sides){
    K.box(m.ribbed,d*.223,.425,.191,.427,.642,.042,{level:2});
    K.box(m.rail,d*.217,.886,.221,.369,.051,.033,{level:3});
    K.box(d===1?m.ochre:m.cream,d*.218,.86,.24,.379,.021,.022,{level:3});
    K.box(m.seal,d*.23,.96,.035,.384,.051,.226,{level:3});
    for(const i of sides)K.box(m.rail,d*.221,.973,.035+i*.114,.397,.011,.019,{level:4});
    for(const i of sides)K.box(m.rail,d*.221+i*.188,.973,.035,.021,.011,.233,{level:4});
  }
}
export function waitingRoom(app,K,m,st,side){
  const arc=bayPlan(st),choices=[];
  const rand=rng(325279+st.index*107+side*953);
  let person=200+st.index*24+(side>0?12:0);
  const s=side,id=platformId(st,side);
  for(let j=1;j<arc.length;j++){
    const t=(arc[j]+arc[j-1])*.5;
    if(Math.abs(st.shaft-t)<4.71||Math.abs(t)<.01)continue;
    if(!st.rim&&j%3===0)continue;
    choices.push({t,j});
  }
  const counts=st.terminating(s)?1:st.primary||st.transfer?4:2;
  const seats=[];
  for(const [index,{t,j}] of choices.entries()){
    const every=st.rim?3:4;
    const frame=st.at(t,side*7.903,0,-side*squareTurn);
    seatRail(K,frame,m,every,rand);
    if((j+(s>0?1:0))%3===1&&Math.abs(t-st.shaft)>6.36)
      cans(K,frame.offset(-2.491,0,0),m);
    // Keep one end free. Boarding actions are on the opposite side of
    // the concourse and cannot steal the reading or resting gesture.
    const available=.322*(every-1),toward=frame.point(0,1.517,8.78);
    const next=frame.point(available,1.172,.043);
    const name=id+'-wait-'+j;
    app.actions.add({id:name,label:'Take a seat',radius:.431,reach:2.177,
      point:frame.point(available,.551,.091),enabled:()=>!app.world.aboard,
      inspect:{eye:next,target:toward,up:Y.clone().applyQuaternion(frame.q),
        vertical:55,horizontal:49,back:'Stand up',turn:1.31,lean:.7}});
    const pose={frame,t,name,available,users:[]};
    seats.push(pose);
    if(index<counts){
      const a=(index+side)%2===0?-available:.644-available;
      const actor=app.crowd.settle(person++,frame,[a,.449,.022,rand(-.162,.107)],true);
      pose.users.push(actor);
      const x=frame.intrinsic(a,0,.263);
      app.barriers.post(x.x,x.z,.261,x.y-.053,x.y+1.334);
    }
  }
  return seats;
}


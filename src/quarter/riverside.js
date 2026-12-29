import {COURT} from '../quay/address.js';
import {rng} from '../base/space.js';
import {plantAt} from '../quay/street.js';
import {shz,side,pi,half,datum} from './paving.js';

const landing=(s,z,yaw=0)=>shz(s,z,yaw,COURT);

// Raised storage beds sit above the keel plating. Timber steps let a dry
// route thread between the shrubs when a seat is taken on the river side.
function raft(ctx,f,long,reverse){
  const {K,m,street,set}=ctx;
  K.set(f);
  const x=long/2-.147,d=1.351;
  K.box(m.cinder,0,.084,0,long-.259,.251,d-.152,{level:1,tone:.689});
  K.box(m.oil,0,.176,0,long-.148,.134,d-.101,{level:2});
  for(let i=0;i<10;i++){
    const z=(i-4.5)*.136;
    K.box(m.fumed,0,.26,z,long,.071,.131,{level:2,tone:.79+.112*Math.sin(133*i),swap:true});
    for(const j of side)K.post(m.satin,x*j,.294,z,.007,.006,{level:4,seg:6});
  }
  for(const sign of side){
    K.box(m.walnut,0,.197,sign*(d/2-.026),long-.001,.097,.059,{level:2,swap:true});
    K.box(m.oil,sign*(x+.116),.142,0,.049,.164,d-.077,{level:2});
  }
  set.reserve(f,long,d,'sun seat');
  K.block(0,.139,0,long,.312,d);
  // Set the higher, backed seats on the timber. Face the arriving ferry.
  const seat=set.fixture('bench',f.offset(0,.295,0,reverse?pi:0));
}
export function riverfront(ctx){
  const {K,m,street,set,app}=ctx;
  const {bed,fixture,lamp}=set;
  const random=rng(9181224);
  const positions=[
    [-183.727,5.03,'plane',.711],[-163.997,3.27,'pear',1.063,2,.92],
    [-147.368,5.51,'plane',.615,3,4.45],[-133.172,3.476,'pear',.902,1,5.89],
    [-101.392,4.811,'plane',.784],[-86.611,3.879,'pear',.991,1,.13],
    [-63.111,5.241,'plane',.859],[-48.731,4.988,'plane',.733],
    [-29.451,3.59,'pear',1.114,0,4.32],[-13.617,4.125,'plane',.75,2,0],
    [13.947,5.864,'plane',.772,3,0],[23.287,2.679,'pear',.813,2,0],
    [38.841,5.093,'pear',1.074,0,.92],[51.668,4.649,'plane',.712],
    [67.273,6.902,'plane',.808,2,4.84],[93.061,4.93,'plane',.746],[103.54,3.31,'pear',.941,0,2.75]
  ];
  for(const [i,[s,w,type,size,stock=i%2,turn]] of positions.entries()){
    const z=-120.972+(i%3===1?.317:0);
    const d=i%3===0?2.724:2.431;
    const f=landing(s,z);
    bed(f,w,d,[type,size,stock,.049,turn,i],i%3===1?.38:.501,i%4===0?0xefe2c5:0xfefcf1);
    if(i===4||i===6||i===10||i===15){
      const space=landing(s,z-d*.5-.749,pi);
      raft(ctx,space,Math.min(4.41,w-.493),false);
    }else if(i%3!==1){
      fixture('bench',landing(s-.37,z-d*.5-.482,pi),'quay-sit-'+i);
    }
    const sign=i===1||i===9||i===14?-1:1;
    const spot=s+sign*(w*.5+.566);
    if(i!==11)lamp(landing(spot,z-.756,pi-.237*sign),4.71);
    if([1,3,7,9,12,14,16].includes(i)){
      const point=landing(spot-sign*.081,z+.461);
      fixture(i%3===1?'recycle':'fountain',point.offset((i%3===1?1.044:0)*sign,0,0,-pi+sign*.061));
    }
  }
  // A wet boot channel drains the promenade to the tank room. Break the
  // channels around the cart routes and place a basket at each low point.
  for(const [x0,x1] of [[-189.703,-176.733],[-170.398,-123.731],[-114.944,-74.895],
    [-67.371,-41.447],[-35.682,-7.351],[7.933,27.618],[33.319,77.111],[88.024,106.274]]){
    const n=Math.ceil((x1-x0)/2.694);
    const len=(x1-x0)/n;
    for(let i=0;i<n;i++){
      const x=x0+len*(i+.5);
      const frame=landing(x,-124.048);
      K.set(frame);
      K.box(m.guard,0,.002,0,len-.004,.012,.087,{level:2,tone:.76});
      K.box(m.seal,0,.008,0,len-.005,.004,.034,{level:3,tone:.39});
      if(i===0||i>n*.4&&i%5===3){
        K.box(m.sable,0,.008,0,.419,.009,.382,{level:2});
        K.box(m.seal,0,.013,0,.36,.006,.326,{level:3});
        for(let k=-5;k<=5;k++)K.box(m.rail,0,.016,k*.028,.369,.005,.013,{level:3,tone:.516});
        for(const s of side)K.box(m.oil,s*.057,.019,0,.021,.006,.339,{level:4});
      }
    }
  }
  for(const [x,k] of [[-155.19,'cart'],[-88.934,'bicycle'],[-46.18,'cart'],[35.612,'cart'],[71.893,'bicycle']])
    fixture(k,landing(x,-129.583,pi+random(-.34,.34)));
  fixture('rack',landing(-55.941,-120.668,pi),'swift-parking');
  fixture('rack',landing(59.302,-120.544,pi),'canal-parking');
  fixture('rack',landing(-17.96,-120.852,pi),'ferry-parking',{vehicles:[1,0,null]});
  fixture('recycle',landing(-9.911,-129.741,pi));
  for(const x of [-7.714,-6.174,7.627,9.147,11.012,40.445,41.952,47.758,49.119])
    fixture('bollard',landing(x,-128.517));

  // A second linear garden carries the old dye works drain. Leave a
  // wide public lane down the middle to the quay.
  for(let i=0;i<4;i++){
    const s=i%2?-1:1;
    const z=[-66.689,-75.255,-101.129,-110.18][i];
    const f=landing(5.691*s,z,-half*s);
    bed(f,i===1?7.122:5.404,2.254,['pear',random(.762,1.103),i%2,.118,undefined,17+i],.431);
    if(i!==3)fixture('bench',landing(-5.926*s,z+.47,half*s),'canal-bench-'+i);
    lamp(f.offset(3.986,0,.219),4.371);
  }
  for(const [x,z,angle] of [[-6.124,-82.27,half],[6.101,-85.733,-half],[-6.036,-96.714,half],[6.007,-105.599,-half]])
    fixture('bollard',landing(x,z,angle));
  fixture('fountain',landing(5.971,-96.347,-half),'meadows-tap');
  fixture('bicycle',landing(-5.883,-62.703,half+.122));
  // Hand lanterns mounted in the centre refuge underneath the track.
  // The two clear strips either side also serve bicycles.
  for(const [s,z] of [[-188.633,-48],[-156.99,-48],[-122,-48],[-87,-48],
    [-44.2,-48],[-12.1,-48],[20.1,-48],[52.19,-48],[90,-47.9],[122,-46.56]]){
    const q=s< -65.375?datum:s<=86.8267?COURT:COURT+(datum-COURT)*(s-86.8267)/(136-86.8267);
    for(const sign of side){
      const S=s+sign*3.922;
      const height=s>86.8267?COURT+(datum-COURT)*(S-86.8267)/(136-86.8267):q;
      if(s< -185&&sign<0)continue;
      const f=shz(S,z,0,height);
      bed(f,4.627,1.691,null,.449,0xe8e1d5);
      if(sign<0||s< -80)lamp(f.offset(2.619*sign,0,0,sign*half),3.611);
    }
    fixture('bench',shz(s+3.899,z-1.33,pi,q),'viaduct-bench-'+s);
    if(s!==90&&s<120)fixture('bench',shz(s-3.838,z+1.33,0,q),'viaduct-seat-'+s);
  }
  fixture('rack',shz(63.138,-49.161,pi,COURT));
  fixture('parcel',shz(-20.931,-48.043,0,COURT));
  fixture('recycle',shz(12.018,-48.163,pi,COURT));
  fixture('bicycle',shz(-52.752,-48.126,pi,COURT));
  fixture('rack',shz(-29.625,-48.302,0,COURT),null,{vehicles:[null,1,5]});
}


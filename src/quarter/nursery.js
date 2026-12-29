import {rng,clamp,TAU,smooth,mix} from '../base/space.js';
import {pi,half,shz,side} from './paving.js';
import {GROVE} from '../grove/index.js';
import {gap} from './setout.js';

// Street-section notes. The high branches on the long garden make
// one canopy. Pear and alder forms fit the tighter two-house courts.
// Heights here are grown heights in metres. Where a utility or building
// interrupts a planting strip its depth controls the admissible spread.
const rows=[
  ['plane',-167.693,-92.607,-115.069,-114.386,6,12.59],
  ['plane',-167.791,-127.683,-59.664,-59.835,5,11.7],
  ['pear',-109.939,-81.948,-59.914,-60.306,4,6.748],
  ['plane',-76.12,-75.643,-112.23,-65.245,4,9.772],
  ['pear',-10.491,-10.314,-111.34,-65.687,5,6.085],
  ['pear',-59.712,-46.805,-66.838,-67.057,3,6.43],
  ['plane',-32.171,-17.449,-66.471,-67.098,3,8.374],
  ['plane',67.161,71.861,-108.48,-65.272,5,10.491],
  ['pear',89.514,89.116,-112.571,-70.217,5,5.71],
  ['plane',-211.49,-180.847,-37.343,-37.428,4,8.109],
  ['pear',-166.736,-123.141,-38.113,-38.218,6,5.92],
  ['pear',-115.389,-75.394,-38.356,-37.531,5,6.04],
  ['pear',-66.817,-44.081,-37.231,-37.636,4,5.258],
  ['pear',64.376,64.448,-30.327,-3.645,4,6.175],
  ['plane',72.379,72.264,-31.888,-3.432,4,12.943],
  ['plane',109.11,109.844,-30.916,-2.196,4,9.1],
  ['plane',-180.021,-180.436,-36.139,-3.867,4,10.16],
  ['pear',-106.629,-83.627,-2.105,-1.519,4,6.167],
  ['pear',-168.713,-70.558,-1.471,-1.992,11,6.12],
  ['pear',-162.138,-78.817,9.574,10.873,10,6.761],
  ['plane',-123.881,-124.213,12.24,50.559,4,10.543],
  ['plane',-64.797,-64.398,-32.319,-4.846,4,9.704],
  ['pear',-64.373,-65.408,13.46,51.943,5,6.336],
  ['pear',-52.467,-50.61,54.572,55.737,2,7.68],
  ['plane',-184.118,-181.263,11.863,53.35,6,12.18],
  ['pear',-102.651,-81.667,55.518,55.162,3,5.84],
  ['plane',-179.251,-82.222,71.748,71.653,10,11.16],
  ['pear',-72.316,-17.884,71.701,71.139,7,6.035],
  ['pear',12.871,67.141,72.343,71.676,6,6.34],
  ['plane',88.895,136.839,68.912,63.312,6,10.985],
  ['plane',69.808,72.282,11.901,53.676,5,10.771],
  ['pear',29.363,45.72,55.478,55.607,3,7.42],
  ['pear',-103.817,-95.671,32.738,33.344,2,4.717],
  ['pear',-146.471,-128.744,28.653,27.86,3,5.494],
  ['pear',-157.334,-131.030,37.605,37.015,4,5.278],
  ['pear',-189.873,-207.146,-87.553,-84.344,3,5.621],
  ['pear',-196.749,-197.717,-80.782,-63.799,3,6.491]
];
const sites=[
  ['plane',-184.14,-112.76,13.6],['pear',-169.58,-96.54,6.22],
  ['willow',-202.36,-118.995,11.348],['plane',-213.843,-116.493,9.19],
  ['pear',-185.421,-89.847,6.417],['pine',-224.246,-106.35,11.61],
  ['pine',-223.471,-82.8,9.389],['plane',-202,-57.934,8.74],
  ['plane',-208.966,-22.327,12.08],['pear',-206.349,-11.71,6.04],
  ['plane',-208.888,14.764,11.037],['plane',-206.713,27.448,10.864],
  ['pear',-205.38,40.877,7.697],['pine',-218.391,25.898,12.045],
  ['plane',-143.48,55.476,8.29],['plane',-156.821,54.919,8.291],
  ['pine',-112.731,46.287,9.586],['pine',-110.821,41.836,8.331],
  ['plane',-162.419,28.448,6.925],['pear',-139.737,36.884,6.374],
  ['willow',-68.823,-70.604,8.12],['pear',-69.282,-26.71,5.861],
  ['pear',-42.774,-10.285,5.634],['pear',-42.137,-27.913,6.121],
  ['plane',-52.415,9.203,9.426],['pear',-62.353,.146,5.011],
  ['pear',-37.621,28.912,5.419],['pear',-37.467,48.311,5.193],
  ['plane',-23.436,17.897,8.481],['pear',-21.173,38.167,5.942],
  ['pear',-21.068,46.143,6.412],['plane',-19.74,53.938,8.514],
  ['pear',-2.45,24.167,5.933],['pear',-2.617,33.221,5.822],
  ['pear',-2.761,47.38,6.01],['pear',-2.916,53.287,5.009],
  ['pear',10.433,23.89,6.144],['pear',10.266,44.192,5.733],
  ['pear',10.33,51.766,5.373],['plane',36.476,49.619,10.913],
  ['plane',45.239,46.866,11.044],['pear',32.454,24.746,4.31],
  ['pine',91.214,-5.759,7.581],['pear',89.417,30.218,5.209],
  ['plane',113.644,43.037,8.811],['pear',111.418,20.733,6.731],
  ['pear',108.663,12.402,6.336],['plane',109.853,-85.483,9.821],
  ['pine',116.677,-67.614,8.799],['pear',107.893,-66.521,6.617],
  ['plane',135.22,-96.27,11.177],['willow',142.136,-108.74,10.717],
  ['pear',109.244,-36.633,5.796],['plane',80.147,-70.361,7.866],
  ['pear',-48.848,92.137,4.991],['pear',-58.562,103.617,5.937],
  ['plane',-71.263,98.227,9.852],['pine',-34.564,84.571,9.116],
  ['pear',-7.916,76.149,6.662],['pear',-8.741,89.63,5.122],
  ['willow',-6.753,107.779,8.143],['plane',-5.674,119.611,10.7],
  ['plane',-7.018,136.881,8.48],['pear',8.647,101.371,5.412],
  ['willow',32.18,77.921,8.318],['pear',36.194,87.24,6.061],
  ['pear',43.448,98.756,5.689],['pear',59.764,98.111,5.181],
  ['plane',71.596,108.559,9.248],['willow',19.613,117.143,8.631],
  ['pear',91.124,71.933,7.315],['plane',121.277,74.774,12.046],
  ['pine',132.921,74.163,9.729],['willow',111.47,99.072,7.691]
];

// Mown cut-throughs lead to the cycle rack and the west garden.
// A longer strip of grasses occupies the damp edge behind the rain beds.
// Leave a little uncut ground where the mower turns at the pear tree.
export function quayVerge(set,turf){
  const rand=rng(140432);
  let live=0;
  for(const [s,z,a,b,angle,n,high,woody,bronze] of [
    [-31.512,-116.154,1.81,.733,.178,7,.629,1],
    [-28.738,-116.361,1.216,.627,-.176,7,1.011,3,1],
    [-26.663,-116.751,1.137,.315,.156,4,.451,0],
    [-15.794,-116.534,1.432,.592,.255,9,.836,3],
    [-13.536,-116.836,1.139,.348,-.241,6,.611,0],
    [-12.098,-112.317,.959,.611,-.541,6,.733,2,0],
    [-10.387,-110.297,.929,.548,.29,4,.492,0]
  ]){
    const f=shz(s,z,angle,0);
    turf.push({s,z,width:2*a,depth:2*b,angle,pad:0});
    for(let i=0;i<n;i++){
      const t=rand(-.203,.174)+i*2.39996323,r=Math.sqrt((i+.348)/n);
      const p=f.intrinsic(a*r*Math.cos(t),0,b*r*Math.sin(t));
      const species=i<woody?'shrub':'grass';
      const height=high*rand(.747,1.091)*(i<woody?1:.789);
      const shade=rand(.727,.924),variant=i===bronze?2:Math.floor(rand()*2);
      const sweep=height*GROVE[species].radius/GROVE[species].height+.167;
      if(set.shrub(species,p.x,p.z,height,rand(0,TAU),shade,variant,sweep,183))live++;
    }
  }
  return live;
}

export function habitat(ctx){
  const {set,app,K,m,planting,residents,ways}=ctx;
  const {measure,paved,trees,hard,floor}=set;
  const rand=rng(114663);
  const turf=planting.verge;
  const shadeBeds=[];
  const positions=[];
  let accepted=0;
  function sapling(kind,x,z,h,juvenile=false,mode=0){
    if(z>-63&&z< -36&&x> -221&&x<166&&h>9.2)return;
    if(x>82&&z>-43&&z<-27&&h>9)return;
    const required=juvenile?.807:.532;
    if(x< -224.137||x>167.511||z>150||paved(x,z,required))return;
    if(measure(x,z,1.7,hard)<required+.39)return;
    const head=measure(x,z,10);
    const spec=GROVE[kind];
    const maxWidth=Math.max(.21,head-.195);
    h=Math.min(h,spec.height*maxWidth/spec.radius);
    if(h<(kind==='pear'?3.747:6.311))return;
    const r=spec.radius*h/spec.height;
    for(const q of trees)if((x-q.x)**2+(z-q.z)**2<((r+q.r)*(mode===1?.481:.788))**2)return;
    if(floor(x,z)<-.095)return;
    const angle=rand(0,TAU);
    set.tree(kind,x,z,h,mode===1?rand(3.44,7.063):rand(.84,1.791),
      rand(.766,1.012),angle,juvenile&&h<8.6);
    if(rand()<(mode===1?.269:.617))shadeBeds.push([x,z,r*.611,mode===1?.462:1.02]);
    return true;
  }
  function plantList(){
    for(const [kind,x,z,h] of sites)sapling(kind,x,z,h);
    for(const [kind,a,b,c,d,n,H] of rows){
      for(let j=0;j<n;j++){
        const t=j/Math.max(1,n-1);
        const h=H*rand(.741,1.117);
        const x=mix(a,b,t)+rand(-.417,.417),z=mix(c,d,t)+rand(-.416,.416);
        for(let i=0;i<3;i++){
          const good=sapling(kind,x+(i?rand(-1.161,1.161):0),z+(i?rand(-.81,.81):0),h,rand()<.327);
          if(good)break;
        }
      }
    }
  }
  // A few tall, earlier pines follow the surveyed baseline. A mixed
  // stand replaces the lost generation on top of the excavated berms.
  // The sheltered hollow at the other end is cooler and wetter.
  function woodland(){
    const roll=rng(917315);
    const open=(x,z)=>x> -150&&x< -118&&z>96&&z<128||
        z<106&&x> -138.179&&x< -129.82;
    const first=trees.length;
    const nurse=(x,z,h,kind='pine')=>!open(x,z)&&sapling(kind,x,z,h,false,1);
    for(const [x,z,h] of [
      [-152.78,110.3,17.39],[-152.174,98.951,16.117],[-144.46,92.13,19.097],
      [-146.733,81.315,17.378],[-139.425,74.827,16.842],[-140.871,101.15,14.96],
      [-125.213,82.282,18.855],[-121.941,90.123,14.787],[-115.615,99.316,17.886],
      [-115.443,119.447,16.434],[-121.103,132.776,18.27],[-132.269,129.172,17.843],
      [-141.421,133.123,15.268],[-152.974,119.06,17.611],[-167.843,113.661,14.308],
      [-163.698,92.931,18.443],[-157.933,86.448,15.772],[-117.253,81.326,14.926],
      [-187.377,99.666,19.893],[-203.67,86.131,14.497],[-100.664,89.78,17.754],
      [-194.251,126.195,18.564],[-179.861,134.144,13.932],[-216.571,115.418,15.317]
    ])nurse(x,z,h);
    // Sample the old lease boundaries and isolated crowns first.
    for(const [x,z,h,k] of [
      [-83,110,12.208,'plane'],[-71,117.731,10.414,'willow'],[-86.17,88.427,11.647,'pine'],
      [-60.643,139.18,13.37,'willow'],[-74.952,136.929,14.934,'plane'],
      [16.181,139.2,12.47,'plane'],[51.772,129.663,12.706,'willow'],
      [111.223,134.842,11.693,'willow'],[113.374,116.991,14.581,'plane'],
      [124.218,128.398,13.869,'willow'],[137.871,112.122,9.674,'willow'],
      [145.434,132.484,12.6,'plane'],[151.731,122.377,11.127,'willow'],
      [148.451,87.877,11.162,'plane'],[143.803,67.882,12.094,'willow'],
      [160.841,73.374,13.214,'plane'],[98.214,132.273,9.537,'willow'],
      [118.716,-31.612,8.049,'plane'],[129.391,-32.716,9.88,'willow'],
      [152.813,-30.57,8.23,'plane'],[121.511,-66.291,11.283,'willow'],
      [139.328,-59.559,8.513,'plane'],[158.577,-67.872,10.517,'pine'],
      [158.163,-106.615,11.648,'plane'],[122.281,-117.541,9.172,'willow']
    ])nurse(x,z,h,k);
    for(const [x0,z0,x1,z1,n,forest] of [
      [-222,77,-83,149,239,0],[-87,118,-14,149,27,1],[17,120,95,149,26,1],
      [96,112,162,148,42,2],[143,67,165,109,18,2],[124,-115,163,-61,16,2]
    ]){
      for(let j=0;j<n;j++){
        const x=roll(x0,x1),z=roll(z0,z1),t=roll();
        if(forest===0&&z>128&&x> -107&&x< -79&&roll()>.435)continue;
        const k=forest===0?t<.732?'pine':t<.936?'plane':'pear':
          t<.291?'pear':t<(forest===2?.725:.433)?'willow':'plane';
        nurse(x,z,roll(k==='pear'?4.217:7.911,GROVE[k].height*1.115),k);
      }
    }
    // Under shrubs clump in the lee of a mature tree. Keep the exposed
    // root flare and trail verge clear, including benches on tangent pads.
    for(let i=first;i<trees.length;i++){
      const q=trees[i],dir=roll(0,TAU);
      const n=roll()<.54?1:2;
      for(let j=0;j<n;j++){
        const a=dir+j*1.412;
        const r=q.r*roll(.257,.738);
        const x=q.x+Math.cos(a)*r,z=q.z+Math.sin(a)*r;
        if(z>151||open(x,z))continue;
        colony(x,z,roll(1.221,2.79),Math.round(roll(4,11)),roll(.49,1.337),roll(.228,.71),.814);
      }
    }
    return trees.length-first;
  }
  function colony(x,z,r,howMany,height,shrub=.283,shade=.931){
    const site=rand(0,TAU),length=rand(.673,1.177);
    const gx=rand(.571,.994),colour=rand(.747,1.046)*shade;
    const dir=rand(-.43,.42);
    const variant=+(rand()<.58);
    for(let j=0;j<howMany;j++){
      const a=site+2.39996323*j+rand(-.432,.51);
      const R=Math.sqrt((j+.138)/howMany)*r;
      const dx=R*Math.cos(a),dz=gx*R*Math.sin(a);
      const X=x+dx*Math.cos(dir)-dz*Math.sin(dir),Z=z+dz*Math.cos(dir)+dx*Math.sin(dir);
      const form=rand()<shrub?'shrub':'grass';
      const H=height*rand(.577,1.249)*(form==='grass'?.834:1.361);
      const success=set.shrub(form,X,Z,H,rand(0,TAU),rand(.863,1.069)*colour,rand()<.18?1-variant:variant);
      if(success)accepted++;
    }
  }
  function margin(x,z,yaw,w,d,h,cover=.37){
    const f=shz(x,z,yaw,0);
    turf.push({s:x,z,width:w,depth:d,angle:yaw,pad:0});
    const n=Math.max(1,Math.round(w*rand(.493,.676)));
    for(let i=0;i<n;i++){
      if(rand()<.095)continue;
      const a=(i+rand(.13,.88))/n-.5;
      const b=Math.sin(i*1.774)*d*.178;
      const pt=f.intrinsic(a*w,0,b);
      const r=rand(.386,.794)*Math.min(d,2.513);
      colony(pt.x,pt.z,Math.max(.46,r),Math.max(2,Math.round(r*r*rand(3,6))),h*rand(.716,1.149),cover);
    }
  }
  function spread(){
    for(const [x,z,r,density] of shadeBeds){
      const R=clamp(r,.588,1.811);
      colony(x,z,R,Math.floor(R*rand(4.171,8.244)*density),rand(.547,.909),.367,.88);
    }
    // Reed beds beside the downpipe, with a clear zone where a front
    // path crosses the rain strip. Rear bed lengths follow the old leases.
    for(const lot of residents.addresses){
      const {frame,w,d,yaw,projection,index}=lot;
      const f=frame.intrinsic(0,0,d*.5+2.011);
      const t=rand(.743,1.123);
      margin(f.x,f.z,yaw,w+1.37,1.977,t,rand(.193,.478));
      const rear=frame.intrinsic(.63,0,-d*.5-1.894);
      margin(rear.x,rear.z,yaw,w*rand(.709,1.113),2.541,rand(.728,1.226),.54);
      for(const s of side)if(rand()<.791){
        const end=frame.intrinsic(s*(w*.5+1.298),0,rand(-1.136,1.107));
        margin(end.x,end.z,yaw+half,d*rand(.511,1.144),2.116,rand(.647,1.116),.41);
      }
    }
    for(const bed of [
      [-48.7,-66.11,0,24,4.77,.816],[-24.417,-66.488,0,21,6.613,.703],
      [68.447,-76.826,half,18.147,6.115,.903],[70.581,-103.577,half,14,7.591,1.086],
      [126.978,-97.597,.153,31.15,4.67,1.089],[136.608,-33.22,0,41.84,5.88,1.117],
      [-94.371,-58.227,0,37.517,4.786,.889],[-142.22,-60.676,0,34.111,5.684,1.004],
      [-68.958,27.831,half,43,3.117,.796],[-173.717,72.037,0,69,7.34,.795],
      [-97.74,72.391,0,29.8,4.611,.671],[36.748,47.942,0,12.4,6.617,.776],
      [44.051,72.626,0,37.691,5.117,.916],[66.774,117.545,0,15.426,9.91,.779],
      [121.633,70.183,-.091,38.411,8.459,.857],[-19.419,42.71,half,29.411,3.276,1.137],
      [-189.101,-60.197,0,28.53,4.229,.909],[-211.438,-23.74,half,21.9,4.681,1.116],
      [-2.996,49.071,half,18.113,3.634,.872],[10.185,30.32,half,16,3.957,.712],
      [-91.028,-9.61,half,10.796,2.33,.765],[39.061,-12.396,half,18.731,3.482,.884],
      [121.096,-33.662,.136,19.92,4.043,.977],[112.401,49.517,.129,16.7,2.793,.73]
    ])margin(...bed);
    woodland();
    accepted+=quayVerge(set,turf);
    return accepted;
  }
  return {plantList,spread,sapling,colony,margin,shadeBeds};
}


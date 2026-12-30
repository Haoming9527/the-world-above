import {Color} from 'three';
import {R,rng,smooth,clamp} from '../../base/space.js';
import {entrances} from './entrances.js';
import {houses} from './housing.js';
import {alterations} from './wharf/orders.js';

// A river district kept its masonry storehouses and added another storey
// or two. Farther in, the higher leases follow the old utility compounds.
const yards=[
  [540,-670,345],[-684,-1220,402],[429,-2880,498],[-823,-2746,507],
  [1723,-2140,530],[906,-4647,697],[-312,-7868,576],[-3247,-4818,701],
  [-4098,2192,490],[-5605,-1417,630],[4280,-4216,558],[3550,780,722],
  [3901,3984,589],[-6021,7140,662],[976,4115,581],[-593,990,423],
  [-1309,5768,533],[6138,-6452,636],[-2906,-8494,413],[1089,8889,594]
];
export const landmarks=new Map([
  [1,[74,'beacon']], [82,[42,'sill']], [207,[35,'sail']],
  [218,[78,'drum']], [200,[40,'mill']], [433,[33,'sill']], [1527,[46,'sail']],
  [644,[35,'fork']], [120,[27,'drum']], [66,[45,'sill']],
  [153,[67,'sail']], [257,[56,'mill']], [450,[84,'beacon']],
  [75,[94,'fork']], [48,[85,'sill']], [527,[57,'mill']], [1110,[73,'drum']]
]);
export const cladding=Object.freeze({
  lime:0,ceramic:1,tower:2,shed:3,flute:4,white:5,bronze:6,plants:7,seam:8,service:9,sign:10,
  glow:11,array:12,vent:13,brick:14,terrace:15,shop:16,shaft:17,railing:18,louvre:19,lantern:20,
  slate:21,parapet:22,cap:23,loft:24,monitor:25,clerestory:26,fan:27,soffit:28,strake:29,screen:30
});
const F=cladding;
export const col=values=>values.map(c=>new Color(c));
export const plasters=col([0xd4ccbd,0xe1d5bb,0xa59883,0xbeb3a1,0xbbb4a4,0xd4c2a7,0xd8d6cd,0xa2a399]);
const mineral=col([0x956049,0x9c8967,0xc88c5a,0x9c5e4a,0xd3b26b,0xe1ddcc,0xd4ac95,
  0xbf7562,0x7b9e90,0xe5d9cb,0x799085,0x936559,0xe0bb76,0xaa7f54,0xdcca91,0xd7d1c6]);
const porcelain=col([0xe4d4b8,0xd7ded5,0xa46e56,0xb9b6b1,0x7e9a8a,0xcbd4cb,0x6c8c8b,0xd3c1b1]);
const mortar=col([0xc4b8a6,0xac715a,0x885b4e,0xbca082,0x9a6450,0x95664c,0x936352]);
const works=col([0xa6a8a0,0xa2a6a7,0x839398,0x8d7566,0x778b86,0xb7afa2,0xb4a49a,0x99a4a7]);
const lime=col([0xdcbda3,0xc09c7f,0xd6cbaa,0xbdafa5,0xc0ad8a,0xdacca9,0x9aaca1,0xd5c7bb,0xc3b8a5,0xb08c74,0xe1dbbb,0xc1b79f,0xa7a5a2,0xc1b7a8,0xddd6c8,0xe4ceb6]);
export const darks=col([0x504a42,0x423f38,0x454a47,0x313c42,0x534941,0x483c36]);
export const metals=col([0x735341,0x836746,0x937955,0x99684e,0x62544d,0x456763,0x81644a]);
export const leaves=col([0x5e712d,0x637e3b,0x41552e,0x354d27,0x536433,0x52592d,0x4f662d]);
export const pick=(a,r)=>a[Math.floor(r(0,a.length))];
function density(x,z){
  let best=0;
  for(let i=0;i<yards.length;i++){
    const [u,v,r]=yards[i];
    const s=(x-u)/r,t=(z-v)/r;
    if(s*s+t*t<2.1)best=Math.max(best,1-smooth(.01,2.1,s*s+t*t));
  }
  return best;
}
export const wall=k=>k<=3||k===F.brick||k===F.terrace||k===F.shop||k===F.shaft||k===F.loft;
export const moduleHeight=k=>k===F.shed?5.8:k===F.tower||k===F.terrace||k===F.shaft?3.48:k===F.lantern?5.1:k===F.shop?4.62:3.2;
const pitches=[3.22,3.68,2.34,5.44,0,0,0,0,0,0,0,0,0,0,3.2,3.41,4.35,2.14];
// Entryways always occupy a complete bay. Mirroring each face in its own
// normal prevents the last opening from wrapping over a corner.
export function bays(width,kind,entry=false){
  const pitch=kind===F.loft?2.42:kind===F.monitor?1.416:pitches[kind]||3.42;
  const count=entry?Math.max(1,2*Math.floor(width/pitch*.5)+1):Math.max(1,Math.round(width/pitch));
  return Math.min(127,count);
}
function grade(survey,home,door,sw,sd,entryWidth){
  const {x,z,yaw}=home;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const mid=survey.height(x,z);
  const angle=yaw+door*Math.PI*.5;
  const ux=Math.cos(angle),uz=Math.sin(angle);
  const face=.5*(door&1?sw:sd);
  let level=mid;
  function ground(ds,dz){
    const r=R-survey.height(x+R*Math.atan2(ds,R-level),z+dz);
    return R-Math.sqrt(Math.max(1.,r*r-ds*ds));
  }
  function tread(offset,out){
    const d=face+out;
    return ground(uz*d+ux*offset,ux*d-uz*offset);
  }
  // A rigid tangent floor rises relative to the pavement toward its outer
  // ends. Position the entrance on the actual terrain at the step nosing.
  level=tread(0.,.31)+.122;
  let threshold=level,lowest=level;
  const count=Math.max(2,Math.ceil((entryWidth+.21)/.431));
  for(let i=0;i<=count;i++){
    const t=(i/count-.5)*(entryWidth+.21);
    const a=tread(t,.151),b=tread(t,.389);
    threshold=Math.max(threshold,Math.max(a,b)+.032);
    lowest=Math.min(lowest,a,b);
  }
  level=threshold;
  let lo=mid,hi=mid;
  const nu=Math.max(1,Math.ceil(sw/9)),nv=Math.max(1,Math.ceil(sd/9));
  function test(u,v){
    const ds=c*u+s*v;
    const sample=ground(ds,c*v-s*u);
    lo=Math.min(sample,lo);hi=Math.max(sample,hi);
  }
  for(let i=0;i<=nu;i++){
    test(sw*(i/nu-.5),-.5*sd);
    test(sw*(i/nu-.5), .5*sd);
  }
  for(let i=1;i<nv;i++){
    test(-sw*.5,sd*(i/nv-.5));
    test( sw*.5,sd*(i/nv-.5));
  }
  return {radial:mid,pad:level-mid,level,stone:Math.max(1.25,level-lo+1.25),relief:hi-lo,
    landing:level-lowest,retaining:hi-level};
}

export function estate(survey,i){
  const p=survey.home(i),{x,z,w,d,kind}=p;
  const rand=rng(863458+i*173),cluster=density(x,z),seed=rand();
  const era=.48+.24*Math.sin(.0087*x-.0056*z)+.14*Math.sin(.021*z+.003*x);
  const industrial=kind===2,major=landmarks.has(i);
  let floors=1,use=F.lime,family='street';
  const type=rand();
  if(major){
    [floors,family]=landmarks.get(i);use=F.tower;
  }else if(kind===3){
    use=type<.37?F.shed:type<.75?F.brick:F.lime;
  }else if(industrial){
    if(cluster>.035&&type<.19+cluster*.55&&d>15&&w<127){
      floors=Math.round(3+rand(1,1+cluster*27)*Math.min(1,d/26));
      use=floors>=15?F.tower:F.ceramic;
    }else{
      floors=rand()<.73?1:2;
      use=type<.21?F.brick:F.shed;
    }
  }else{
    floors=kind===1?Math.round(rand(5,11)+cluster*6):Math.round(rand(1.33,3.08)+Math.min(1,d/16)*(rand(.01,9.6)*cluster+rand(0,w>19?2.4:.45)));
    use=floors>=15?F.tower:floors<4?(type<.52+.45*era?F.lime:F.brick):type<.16?F.brick:F.ceramic;
  }
  const higher=floors>=15;
  if(higher&&!major)family=pick(['sail','sill','mill','fork','drum'],rand);
  const pitch=use!==F.tower&&floors<=4&&d<22&&w<37&&rand()<.32+era*.65;
  const rise=pitch?Math.min(d*.334,rand(1.17,3.54)):0;
  let h=floors*moduleHeight(use);
  if(kind===3)h=Math.min(h,rand(2.85,4.26));
  const door=entrances[i]&3,path=(entrances[i]&4)!==0;
  // The occupied shell, its outer lining, eaves and thermal cutoffs must
  // fit inside the surveyed lease, even at the roof's smaller spin radius.
  // Unrolling a rigid rectangle applies a stretch on one axis. In the
  // local axes of the house, both dimensions contribute to the width of
  // its projected envelope. Solve for their allowable extents together.
  const high=Math.max(0,survey.height(x,z))+(higher?16.4:h+rise+4.4);
  const k=R/(R-high)-1,co=Math.cos(p.yaw),si=Math.sin(p.yaw);
  const diagonal=Math.abs(co*si*k),ww=1+k*co*co,dd=1+k*si*si;
  const det=ww*dd-diagonal*diagonal;
  const rebate=higher?.913:pitch?.539:floors>3?.664:.492;
  const sw=(w*dd-d*diagonal)/det-2*rebate,sd=(d*ww-w*diagonal)/det-2*rebate;
  const entryWidth=use===F.shed?3.7:higher?2.72:1.48;
  const ground=grade(survey,p,door,sw,sd,entryWidth);
  const mass=pick(use===F.tower?plasters:use===F.brick?mortar:use===F.shed?works:lime,rand);
  // Crews re-use the same iron ochre, hydraulic lime and pale clinker
  // across a district. Renovation changes the finish without changing
  // either the civil survey or the random sequence behind the roofs.
  let pigment=mass;
  if(!higher&&use!==F.shed){
    const tonal=use===F.lime?mineral:use===F.brick?mortar:porcelain;
    const sample=tonal[Math.floor((seed*3.619%1)*tonal.length)];
    const amount=use===F.brick?.236:.63+.291*Math.sin(i*673.7);
    pigment=mass.clone().lerp(sample,amount).multiplyScalar(.861+.389*(seed*17.37%1));
  }
  const style=i===140?10:use===F.lime?Math.floor(rand(0,6)):use===F.brick?6+Math.floor(rand(0,4)):
              use===F.shed?10+Math.floor(rand(0,2)):12+Math.floor(rand(0,4));
  const order=houses.get(i);
  const wharf=alterations.get(i);
  // The old leases carry their new attics on the original foundations,
  // including the existing tangent projection onto the cylinder.
  const plan={...p,...ground,sw,sd,seed,cluster,major,era,door,path,h,floors,use,
    rise:order?.roof?.rise??rise,
    mass:order?.tone??pigment,higher,family,style:order?.style??style,order,rand};
  if(wharf){
    plan.wharf=wharf;
    plan.apronFloors=floors;
    plan.floors=wharf.floors;
    plan.h=wharf.floors*moduleHeight(use);
    if(wharf.plant==='drum'){
      plan.h+=(wharf.floors-wharf.base)*(moduleHeight(F.terrace)-moduleHeight(use));
    }
    plan.mass=wharf.tone;
    plan.rise=0;
  }
  return plan;
}


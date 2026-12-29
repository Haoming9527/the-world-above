import {Quaternion,Vector3} from 'three';
import {TAU,WATER,Y,groundQuat,toXYZ,rng} from '../base/space.js';
import {GROVE} from '../grove/index.js';

// Only a narrow planting strip on the opposite bank. The
// pedestrian bridge and its approach have a separate public reservation.
export function shelfRoom(s,z){
  if(z> -81||z< -449||s< -280||s>411)return -1;
  const line=s< -215?(z< -385?s+268-.00199*(z+385)**2:53-Math.hypot(s+215,z+385)):
    s>108?Math.hypot(s-108,z+42)-290:-332-z;
  return Math.min(9-Math.abs(line),Math.abs(s-82.667)-10,-81-z,z+449,s+280,411-s);
}
// Chainage u follows the head of the masonry. A positive offset b moves
// inland. The two tangent arcs are the ones used to survey the quay.
export function shelfPoint(u,b){
  if(u< -298.252){
    const along=u+298.252;
    return [-268+.00199*along*along+b,-385+along];
  }
  if(u< -215){
    const a=(u+215)/53;
    return [-215+(53-b)*Math.sin(a),-385+(53-b)*Math.cos(a)];
  }
  if(u>108){
    const a=(u-108)/290;
    return [108+(290+b)*Math.sin(a),-42-(290+b)*Math.cos(a)];
  }
  return [u,-332-b];
}

export function populateShelf(app,{stones,reeds,trees,exclude},{root,seat,outside,spacing}){
  const then=performance.now();
  const start=stones.length,initial=exclude.length;
  const shelf=(s,z,r)=>outside(app,s,z,r,shelfRoom);
  const floor=app.land.height,forest=app.woods.forest;
  const space=spacing();
  // Locate the actual level crossing in the bilinear DEM. The bank
  // curves are guides and never replace the local surveyed elevations.
  function along(u,h){
    let a=-4,b=5;
    for(let j=0;j<13;j++){
      const m=(a+b)*.5;
      if(floor(...shelfPoint(u,m))>h)b=m;else a=m;
    }
    return shelfPoint(u,(a+b)*.5);
  }
  // Mounded toe stones with most of their mass keyed below the water.
  // Leave the landward approach and the navigation channel unobstructed.
  const cast=rng(163179);
  const runs=[
    [-312,5.6],[-283,8.3],[-255,6.3],[-232,10.1],[-199,7.1],[-185,3.4],
    [-135,14.3],[-105,4.8],[-86,8.1],[-74,2.8],[-46,6.7],[-5,11.87],
    [28,6.32],[49,3.49],[111,7.89],[128,2.9],[173,13.8],[193,5.6],
    [231,11.01],[262,6.25],[286,13.21],[317,5.6],[333,9.1],[377,12.3],
    [397,5.34],[427,14.6],[449,5.4],[468,7.2]
  ];
  for(const [u,r] of runs){
    const mass=cast(.867,1.23),value=cast(.71,1.04);
    for(let j=0;j<r*9;j++){
      const t=cast(-1,1);
      const size=cast(.71,1.19)*mass*(1-.61*t*t)*(1-.86*j/(r*9));
      const [s,z]=along(u+r*t,WATER-size*cast(.034,.113));
      const h=floor(s,z);
      if(h< WATER-size*.152||h>WATER-.001||!shelf(s,z,size*.76)||!space(s,z,size*.367))continue;
      const a=cast(0,TAU);
      const rock=root(Math.floor(cast(0,8)),s,h,z,size*cast(.93,1.1),size*cast(1.12,1.39),size*cast(.81,1.08),
        a,cast(-.195,.214),cast(-.28,.243),value*cast(.79,1.15),cast());
      stones.push(rock);
      exclude.push({s,z,r:.337*size});
    }
  }
  const shrubs=[];
  const leaf=rng(9313);
  const orientation=new Quaternion(),turn=new Quaternion();
  function shrub(u,b,size,tone){
    const [s,z]=shelfPoint(u,b);
    const h=floor(s,z);
    if(h< -1.83||h>.43)return;
    const r=GROVE.shrub.radius*size;
    if(!shelf(s,z,r)||forest.query(s,z,r*.35)>0)return;
    const low=seat(floor,s,z,.182*size);
    if(h-low>.32*size)return;
    for(let j=shrubs.length-1;j>=0;j--){
      const a=shrubs[j];
      if(a.t<u-37)break;
      if((s-a.s)**2+(z-a.z)**2<.115*(r+a.r)**2)return;
    }
    const theta=leaf(0,TAU);
    const seatY=Math.min(h-.115*size,low);
    const plant={s,z,t:u,d:b,h,size,id:'shrub',r,seatY,rootSize:.062*size,foot:.17*size};
    groundQuat(s,orientation).multiply(turn.setFromAxisAngle(Y,theta));
    // Keep only the distant, inexpensive leaf shell visible from
    // across open water. All close ranges still scale with the plant.
    const reach=(size>.77?11.8:size>.51?7.4:3.1)/size;
    app.woods.grove.add('shrub',toXYZ(s,seatY,z),orientation,size,-1,tone*leaf(.84,1.08),reach);
    trees.push(plant);shrubs.push(plant);
    exclude.push({s,z,r:.51*r});
  }
  // Infill beside the wet runs. Dense thickets are separated by broad
  // open access to the water, especially at the pedestrian bridge.
  const ends=[[-312,6.2],[-281,7],[-253,3.7],[-230,11.2],[-197,9.6],[-175,3.19],
    [-142,8.3],[-106,8.9],[-90,3.3],[-74,9.6],[-34,5.12],[-17,12.38],[6,3.9],
    [34,8.1],[51,2.82],[106,9.3],[121,4.91],[136,8.6],[174,12],[194,5.2],[223,11.6],
    [251,3.75],[268,8.71],[291,14.6],[335,3.76],[346,7.9],[367,10.22],[404,8.1],
    [415,7.9],[439,6.6],[468,4.6]];
  for(const [u,r] of ends){
    const scale=leaf(.77,1.59),tone=leaf(.75,1.08);
    const base=leaf(.1,1.79);
    for(let i=0;i<r*4.78;i++){
      const t=leaf(-1,1);
      const x=i?u+t*r:u;
      const depth=base+leaf(-.94,2.11)+.875*Math.sin(x*.479);
      shrub(x,Math.max(.249,depth),scale*leaf(.4,1.16)*(1-.47*t*t),tone);
    }
  }
  // Climbing shoots drape from the cap. Align the hanging stem plane
  // with the 1:5.5 batter and embed the horizontal runners in the turf.
  const creep=rng(500516),ox=new Vector3(1,0,0);
  const patches=[[-197.,3.4],[-186.8,1.7],[-144.,3.6],[-139.,2.1],[-117.2,2.2],
    [-109.,4.7],[-99.,2.4],[-79.,2.7],[-74.,6.9],[-39.,1.2],[-33.8,3.4],
    [-23.3,3.1],[-17.8,8.3],[-9.3,2.6],[6.,2.8],[32.,7.29],[46.,2.38],[52.4,3.4],[100.,2.4]];
  let shoots=0;
  for(const [x,length] of patches){
    let s=x-length*.5;
    const amount=creep(.393,1.03),tone=creep(.84,1.08);
    while(s<x+length*.5){
      const k=amount*creep(.58,1.14);
      const sx=creep(.873,1.39)*Math.sqrt(k);
      const width=sx*.86;
      if(shelf(s,-332.,width+.27)){
        groundQuat(s,orientation).multiply(turn.setFromAxisAngle(ox,-Math.atan(1/5.5)));
        const scale=new Vector3(sx,k,creep(.79,1.06));
        const reach=8.7/Math.max(scale.x,scale.y,scale.z);
        app.woods.grove.add('ivy',toXYZ(s,-.036,-332.),orientation,scale,-1,tone*creep(.88,1.07),reach);
        shoots++;
      }
      s+=width*creep(1.16,2.14)+.01;
    }
  }
  let rushes=0;
  // The sloping return carries isolated reedmace in shallow water.
  // On top of the wall allow the existing meadow to grow unbroken.
  const seed=rng(713091);
  for(let u=317;u<482;u+=seed(1.97,6.41)){
    if(seed()<.24)continue;
    const r=seed(1.72,5.22),tone=seed(.91,1.19);
    for(let i=0;i<r*11.1;i++){
      const t=seed(-1,1);
      const [s,z]=along(u+t*r,WATER+seed(-.297,.48));
      const h=floor(s,z);
      const width=seed(.77,1.19);
      if(h<WATER-.31||h> -1.92||!shelf(s,z,.52*width)||!space(s,z,.133*width))continue;
      const low=seat(floor,s,z,.108*width);
      if(h-low>.21*width)continue;
      reeds.push(root(8+Math.floor(seed(0,3)),s,low,z,width,seed(.78,1.37),width,seed(0,TAU),0,0,tone*seed(.76,1.04),seed()));
      exclude.push({s,z,r:.171*width});rushes++;
    }
  }
  return {stones:stones.length-start,rushes,shoots,shrubs:shrubs.length,sites:exclude.length-initial,ms:performance.now()-then};
}

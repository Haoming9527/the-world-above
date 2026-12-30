import {R,mix,smooth} from '../base/space.js';
import {pearWalk} from './pear.js';
import {COURT} from '../quay/address.js';
import {pi,half,shz,side,datum,mainAxis,crossZ,eastCentre,axis,outer,westRail} from './paving.js';
import {court,avenue,boundary,bridle,cedar,market,frontage,willow,elm} from './streets.js';
export const wren='Clock Court',dye='The Dye Yards',flower='Pollen Close',home='The Cottages',
  clouds='The Upper Courts',seed='Scion Walk',fold='Kite Street',quick='Linden Green';
const E=mainAxis,X=westRail,C=COURT,G=datum;
const alpha=axis[1]/axis[0];
const westStore=X-3.361;
const z0=4-7.053/2,z1=4+7.053/2;
const xLeft=X+5.976/2,xRight=-118.962-2.62;
const xSeed=-118.962+2.62,xCoral=outer-3.1905;
const xSE=mainAxis-4.16;
export function stepAt(lot){
  const x=lot.n%2?0:-lot.pitch*.5,depth=lot.family==='screen'||lot.family==='beacon'?.613:.922;
  return lot.frame.offset(x,0,lot.d*.5+depth+.0955);
}

export function courts(ctx){
  const {ways,residents}=ctx;
  const {along:z,across:x,path,ribbon,patches}=ways;
  const first=patches.length;
  const short={step:.784};
  const ex=[E+4.16,E-4.16];
  const walk=2.972;
  // A double return behind the oldest shops. The western path meets
  // the wide stone strip under the rail; a narrow spur reaches the locks.
  x(wren,-219,westStore,-89.361,3.477,'lane');
  ribbon(wren,[-216.808,-87.6225,1.668,0,G],[-216.808,-54.811-.851*2.192/7,1.668,-.851*1.668/7,G],'lane');
  z(boundary,-213.072,-40.338,2.21,3.84,'court');
  x(boundary,-214.992,-204.871,4,3.58,'court');
  // External fields run down to the smaller irrigation yards at this edge.
  path(boundary,[[-213.072,5.79],[-213.072,14.356],[-213.249,22.44],[-213.72,35.886],
    [-211.535,46.65],[-204.208,56.449],[-196.891,crossZ],[-189.13,crossZ]],
    t=>mix(3.71,5.892,smooth(.24,1,t)),'lane',{samples:18,start:[1.855,0],end:[0,-2.946]});
  x(dye,xLeft,xRight,-19.454,3.477,'court');
  z(flower,-94.777,-40.338,z0,3.636,'court');
  x(home,xLeft,xRight,32.718,4.235,'lane');
  x(clouds,xSeed,xCoral,31.948,3.646,'lane');
  z(willow,-41.711,18.849,crossZ-4.362,3.637,'lane',G,G,
    {height:(t,s,z)=>G+(C-G)*(s+43.5295)/4.5185*(1-smooth(18.849,23.449,z)),step:.723});
  x(willow,-43.5295,-39.011,16.95,3.798,'court',G,C,short);
  // Lantern and Tern share a tall garden court. A short diagonal between
  // them is kept away from the steepest part of the waterfront.
  x(cedar,ex[0],125.326,-94.682,3.162,'court');
  z(cedar,115.371,-93.101,-55.908,2.91,'lane',G,G,{step:.713,
    height:(t,s,q)=>G+(C-G)*smooth(-62.985,-55.908,q)*(136-s)/(136-ex[0])});
  x(cedar,116.826,143.711,-64.777,3.362,'court');
  // Back garden slab: the route bends north beside the lido settlers.
  x(fold,26.115,xSE,36.201,2.893,'court');
  z(fold,29.067,37.6475,crossZ-4.362,3.271,'lane');
  z(fold,28.111,18.849,34.7545,2.921,'lane',C,G);
  // South slope joins the orchard valley. Timber breaks at the end of
  // a building's own tile slab; these paths keep to the curved shell.
  z(frontage,-76.93,crossZ+4.362,95.326,4.27,'lane');
  x(frontage,-79.065,-32.701,97.227,3.802,'court');
  z(frontage,-13.852,crossZ+4.362,99.128,3.608,'lane');
  z(frontage,-13.852,99.128,137.687,3.608,'lane');
  z(frontage,10.56,crossZ+4.362,111.78,2.712,'lane');
  z(quick,77.012,crossZ+4.362,92.032,2.931,'court');
  x(quick,32.382,78.4775,94.146,4.228,'court');
  z(quick,77.012,96.26,125.09,2.931,'lane');
  z(quick,34.152,96.26,123.478,3.54,'lane');
  x(quick,11.916,32.382,110.281,2.998,'lane');
  ribbon(bridle,[102.41,eastCentre(102.41)+4.3/axis[0],1.778,1.778*alpha,G],
    [102.41,101.885,1.778,0,G],'lane');
  x(bridle,100.632,141.848,103.773,3.776,'lane');
  const laneEnd=patches.length;
  const connections=[];
  const lookup=new Map(residents.addresses.map(l=>[l.name,l]));
  const sources=patches.slice();
  // Coordinates at a front edge are known as built. Project both ends of
  // that step along the unit's own normal until they meet the surveyed
  // curb. This is a miter, so angled houses keep parallel path edges.
  function link(name,w,a,b,c,style='lane',h1=G,target){
    const L=lookup.get(name);
    if(!L)throw Error('Missing address '+name);
    const f=L.step||stepAt(L);
    const u=Math.sin(L.yaw),v=Math.cos(L.yaw);
    const denominator=a*u+b*v;
    if(Math.abs(denominator)<.001)throw Error('Path parallel to street '+name);
    const starts=side.map(s=>f.intrinsic(w*.5*s,0,0));
    const ends=starts.map(start=>{
      const distance=(c-(a*start.x+b*start.z))/denominator;
      if(distance<=.01)throw Error('Inverted access to '+name+' '+distance);
      return {x:start.x+u*distance,z:start.z+v*distance};
    });
    const station=(p,h)=>[(p[1].x+p[0].x)*.5,(p[1].z+p[0].z)*.5,
      (p[1].x-p[0].x)*.5,(p[1].z-p[0].z)*.5,h];
    const p0=station(starts,(starts[0].y+starts[1].y)*.5),p1=station(ends,h1);
    const support=target||sources.find(rec=>{
      if(p1[0]<rec.a||p1[0]>rec.b||p1[1]<rec.c||p1[1]>rec.d)return false;
      return Number.isFinite(rec.grade(p1[0],p1[1]));
    });
    const access=ribbon(name,p0,p1,style,{step:.591,domestic:true,height:(t,s,z)=>{
      const lower=.096+(R-.096)*(1-1/Math.cos((s-L.s)/R));
      const e=((s-mix(p0[0],p1[0],t))*mix(p0[2],p1[2],t)+(z-mix(p0[1],p1[1],t))*mix(p0[3],p1[3],t))/
        (mix(p0[2],p1[2],t)**2+mix(p0[3],p1[3],t)**2);
      const hi=support?.grade(p1[0]+p1[2]*e,p1[1]+p1[3]*e);
      return mix(lower,Number.isFinite(hi)?hi:h1,t);
    }});
    connections.push({name,p0,p1,access,support,start:f});
  }
  const Z=(name,w,z,style,h)=>link(name,w,0,1,z,style,h);
  const S=(name,w,s,style,h)=>link(name,w,1,0,s,style,h);
  Z('Wren Works',4.48,-91.0995,'court');
  S('Salt Box',3.72,westStore);
  S('The Locks',2.879,-215.14);
  Z('Tern Gallery',2.699,-118,'quay',C);
  S('Lantern',3.562,ex[0]);
  Z('Marker House',3.725,-66.458);
  S('Ribbon Row',3.765,X-2.988);
  Z('Cutter Terrace',5.67,-21.1925);
  Z('Mill Court',4.89,-17.7155);
  S('Wax House',4.29,-96.595);
  S('Pollen',4.181,-92.959);
  S('The Reeds',5.282,-39.011,'court',C);
  S('Brass Court',3.122,39.011,'court',C);
  S('Ink House',3.906,ex[0]);
  // The small steps front on the western curve.
  const station=patches.find(p=>p.title===boundary&&p.row0[1]<30.59&&p.row1[1]>30.59);
  const [j0,j1]=station.corners.slice(1,3);
  const sx=j1[1]-j0[1],sz=j0[0]-j1[0];
  link('Wilder Steps',3.216,sx,sz,j0[0]*sx+j0[1]*sz,'lane',G,station);
  Z('Post Cottages',4.415,30.6005);
  Z('Sparrow',3.934,34.8355);
  Z('Rain Bird',4.027,30.125);
  Z('High Water',4.921,33.771);
  S('Jasmine Walk',4.396,-43.5295);
  S('Little Quay',2.944,-39.8925);
  S('Myrtle',4.013,4-4.356);
  S('Olive Row',5.639,4+4.356);
  Z('Lever House',4.772,34.7545);
  Z('Thimble',3.777,37.6475);
  S('New Keys',4.839,ex[0]);
  link('Kite Exchange',5.481,-alpha,1,eastCentre(0)-4.3/axis[0],'court');
  Z('Pool Road',2.941,34,'court');
  Z('Chestnut',3.277,95.326);
  S('South Steps',2.938,-15.656);
  Z('Another Spring',3.461,99.128);
  S('Seed Exchange',4.414,11.916);
  Z('East Field',4.001,92.032);
  Z('Linden',3.848,96.26);
  S('White Cloud',3.646,78.4775);
  Z('Stone Fruit',4.772,101.885);
  pearWalk(ways,connections);
  return {first,laneEnd,connections};
}


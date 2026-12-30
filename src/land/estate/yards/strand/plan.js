import {frontcourt} from './frontcourt.js';
import {terraces} from './terraces.js';
import {gardenWay} from './wicket.js';
import {gardensAtTheBend} from '../bend.js';
import {trees,species} from '../../trees.js';
import {allotments} from './lots.js';
import {mews} from './mews.js';
import {R} from '../../../../base/space.js';
import {estate} from '../../plans.js';
import {leases,trails} from './traces.js';

// Existing wall sections shortened at the new rights of way. The layout
// transform precedes collision registration, the paving, planting, and
// all levels of the masonry mesh. Keep the old gates to the rear streets.
const openings={
  3042:[0,.58],3043:[.545,.788],
  8750:[.27,.411],8754:[0,.79],8751:[.1,1],8752:[0,.223],8753:[.126,1],
  11419:[.791,1],11420:[0,.42],11421:[.664,1],11422:[0,.48],
  14440:[0,.243],14441:[.675,1],14941:[.58,1],
  19204:[.79,1],34246:[.27,1],19205:[.45,1],26227:[0,.683],26228:[.684,1],
  13917:[.531,1],16109:[.664,1],12180:[.186,.719],19206:[0,.636],22292:[.242,1],18055:[0,.794],
  30534:[0,.48],18864:[0,.797],27685:[.223,1],
};
export function gateways(bytes){
  const view=new DataView(bytes);
  for(const [index,[a,b]] of Object.entries(openings)){
    const start=16+12*index;
    const v=leases[index];
    for(let k=0;k<4;k++){
      if(view.getInt16(start+2*k,true)!==v[k])throw Error('Re-survey the river gate at '+index);
    }
    for(let k=0;k<2;k++){
      const d=v[k+2]-v[k];
      view.setInt16(start+2*k,Math.round(v[k]+a*d),true);
      view.setInt16(start+4+2*k,Math.round(v[k]+b*d),true);
    }
  }
  return bytes;
}

// Paving follows the terrain triangles. Physical runs are shared by the
// walk surface, vegetation reservations, aggregate, planting and lighting.
const walk=1,square=2,stone=3,soil=4,allotment=5;
export function pathDistance(row,x,z){
  const {s,c,si,w,d,r}=row;
  const a=x-s,b=z-row.z;
  const dx=Math.abs(a*c-b*si)-.5*w+r;
  const dz=Math.abs(b*c+a*si)-.5*d+r;
  return Math.hypot(Math.max(0,dx),Math.max(0,dz))+Math.min(0,Math.max(dx,dz))-r;
}
export function district(survey,extend=true){
  const surface=[],figures=[],lines=[],gates={};
  function panel(kind,s,z,w,d,yaw=0,r=0){
    const c=Math.cos(yaw),si=Math.sin(yaw);
    surface.push({kind,s,z,c,si,w,d,r,yaw});
  }
  function ribbon(kind,width,p,name=''){
    if(name)lines.push({name,points:p,width});
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],[u,v]=p[i];
      const len=Math.hypot(u-x,v-z);
      if(len<.002)continue;
      panel(kind,.5*(u+x),.5*(v+z),len+width,width,-Math.atan2(v-z,u-x),width*.5);
      // The treated gravel and stone share a walk line. The square as a
      // whole ages differently from the routes leading through it.
      if(kind<=3)surface.at(-1).tread=kind===walk?1:kind===square?.79:kind===stone?.91:.64;
    }
    return p;
  }
  const route=(id,w,k=walk,start=0,end=Infinity)=>{
    const p=trails[id].slice(start,end).map(([s,z])=>[s/3,z/3]);
    if(id==='bend'){
      // Expand the older towpath on the inland side where the public
      // right of way comes within five metres of the riparian plants.
      const drift={5:.441,6:.631,7:.719,8:.711,11:.438,12:.872,13:1.147,14:1.419,15:1.41,16:.919};
      for(const i in drift){
        const [s,z]=p[i],scale=drift[i]/Math.hypot(s-108,z+42);
        p[i]=[s+(s-108)*scale,z+(z+42)*scale];
      }
    }
    return ribbon(k,w,p,id);
  };
  function face(id,side,width,depth,shift,type){
    const lease=estate(survey,id);
    const {x,z,level,yaw,door,sw,sd}=lease;
    const a=yaw+.5*Math.PI*side;
    const s=Math.sin(a),c=Math.cos(a);
    const d=(side&1?sw:sd)*.5;
    function spot(i,j){
      const u=i+shift,v=d+j;
      return [x+R*Math.atan2(u*c+v*s,R-level),z-u*s+v*c];
    }
    const [frontX,frontZ]=spot(0,0);
    const [centerX,centerZ]=spot(0,depth*.5);
    const sill=spot(type==='grocer'?.61:0,depth+.28);
    const body={id,side,lease,type,a,shift,door:side===door,w:width,d:depth,
      at:[frontX,frontZ],x:centerX,z:centerZ,spot,sill};
    figures.push(body);
    gates[id]=body;
    return body;
  }
  // East. The two pieces of the old river walk used to meet only by a
  // steep inland detour. Keep both and carry the level run past the inn.
  const quay=route('bridgeE',5.22,walk,1);
  const lane=route('bend',5.11);
  // The bridge landing and its raised apron stay in their own frame.
  // Two at-grade links meet it at the north end of the feathered joint.
  const heel=[82.667,-351.168];
  ribbon(walk,4.174,[[60.726,-351.383],[65.137,-349.513],[71.891,-348.866],
    [77.269,-350.247],heel,[86.683,-351.109],[90.616,-350.483],[94.35,-348.884],
    [97.667,-346]],'landing');
  panel(square,82.384,-351.572,8.943,6.397,0,1.376);
  ribbon(walk,3.92,[quay.at(-1),[179.581,-334.483],[180.693,-334.78],[182.412,-334.065],
    [185.685,-333.423],[191.191,-333.724],[193.037,-331.658],[195.42,-330.71],
    [198.32,-330.08],[199.245,-327.114],[201.337,-326.652],[202.897,-326.356],lane[0]],'interchange');
  route('avenue',3.82,stone,0,5);
  route('yards',3.86,square);
  route('elms',3.22,stone);
  route('slot',3.75,stone);
  route('workshop',3.11,stone);
  route('school',3.86,square);
  // Stone fans at the corners keep the pedestrian line intact beside
  // benches and table groups. Tree basins are cut after the paving.
  panel(square,118.47,-341.415,27.106,7.64,-.08,2.55);
  panel(square,149.41,-341.313,29.8,9.02,-.137,2.32);
  panel(square,165.74,-337.795,25.2,9.84,-.244,2.618);
  const kiosk=face(36028,1,4.29,2.88,0,'tea');
  ribbon(stone,3.025,[kiosk.sill,[176.434,-357.617],[176.68,-355.571],[175.019,-354.372],[174.3,-348.72],[174,-346]],'tea');
  panel(square,176.22,-358.774,8.037,7.19,.108,.497);
  const house=face(8051,0,10.367,2.927,.795,'winter');
  ribbon(stone,3.15,[house.sill,[185.248,-357.31],[184.987,-355.831],[184.113,-349.493]],'winter');
  panel(square,184.147,-357.55,8.46,7.222,.336,1.326);
  const inn=face(10487,1,8.38,3.571,-.015,'inn');
  const [ix,iz]=inn.spot(0,3.116);
  panel(square,ix,iz,17.284,9.99,inn.a,.814);
  panel(square,202.671,-333.46,15.13,7.667,.078,2.12);
  ribbon(walk,4.18,[inn.sill,[201.57,-330.54],[196.98,-330.16]],'inn');
  ribbon(stone,3.94,[inn.spot(.239,4.332),inn.spot(4.259,4.447),inn.spot(5.338,3.638),[209.87,-337.67],[208.72,-344.9],[204.17,-354]],'upper');
  const shop=face(13469,1,8.59,3.147,.268,'grocer');
  panel(square,shop.x,shop.z,shop.w+.07,shop.d+.288,shop.a,.432);
  ribbon(walk,4.09,[shop.sill,[224.946,-328.675],[224.233,-326.45],[220.617,-324.036],[219.333,-321]],'grocer');
  panel(square,223.297,-327.271,11.72,13.81,.28,1.12);
  panel(square,234.664,-325.116,10.52,6.47,.353,.53);
  ribbon(stone,3.14,[[226.114,-325.601],[232.468,-324.281],[238.51,-324.323]],'shop court');
  const sail=face(14005,0,6.262,2.514,.15,'sail');
  panel(square,250.158,-313.694,13.432,10.15,.23,1.24);
  ribbon(walk,3.49,[sail.sill,[247.01,-313.73],[245.59,-307.05]],'sail');
  const lab=face(26816,1,7.1,3.43,-.21,'studio');
  panel(square,286.531,-291.17,13.25,10.97,.338,.92);
  ribbon(walk,3.85,[lab.sill,[286.12,-287.2],[283,-281.67]],'studio');
  const court=face(18765,0,7.9,2.81,.24,'workroom');
  panel(square,court.x,court.z,court.w+.03,court.d+.41,court.a,.231);
  ribbon(stone,2.844,[court.sill,[299.969,-303.068],[299.396,-301.192],[299.461,-300.354],[300.596,-299.461],[300.776,-298.267],[300.592,-296.254],[300.009,-293.471],[298.91,-287.961]],'school court');
  panel(square,302.112,-301.221,7.746,9.44,.319,.44);
  // West. A narrow old mill delivery apron becomes a broader gathering
  // space toward the river. The hedge shelters a working garden.
  const park=route('marina',4.67,walk,0,21);
  route('marina',3.03,stone,20);
  const mill=route('mill',4.782,square);
  route('training',3.312,stone);
  const green=route('green',3.629,stone);
  route('bridgeW',3.871,square);
  const terrace=face(7657,1,8.736,4.454,-.197,'table');
  const [tx,tz]=terrace.spot(-.664,4.58);
  panel(square,tx,tz,19.37,12.463,terrace.a,.721);
  ribbon(walk,4.051,[terrace.sill,[-186.427,-349.687],[-182.51,-341.251]],'cafe');
  const kiln=face(2167,2,24.877,4.635,1.118,'mill');
  const [sx,sz]=kiln.spot(0,3.95);
  panel(square,sx,sz,30.87,12.615,kiln.a,1.41);
  panel(stone,-210.499,-380.816,22.702,11.633,.353,1.348);
  ribbon(square,5.884,[kiln.sill,[-208.301,-386.02],[-213.647,-380.918],[-217.996,-372.04],mill.at(-1)],'mill court');
  ribbon(stone,4.224,[[-216.95,-374.219],[-212.215,-372.737],[-208.221,-368.741],[-199.001,-362.514],[-194.11,-352.618]],'mill to cafe');
  ribbon(walk,4.52,[[-195.314,-385.946],[-188.99,-389.005],[-180.114,-387.991],green.at(-1)],'unloading');
  ribbon(stone,4.63,[[-196.258,-388.045],[-191.363,-395.907],[-187.102,-400.177],[-188.283,-407.311],[-194.929,-417.745]],'stores');
  panel(stone,-192.929,-414.749,6.914,11.906,.432,.67);
  panel(square,-242.181,-355.167,22.727,9.334,-.617,2.88);
  panel(square,-253.007,-400.069,13.57,16.97,-.117,1.887);
  // The overhang and enclosure use the same receiver as the paving.
  // A thin arcade casts shade over the floor without behaving like an
  // opaque wall. The taller steel market annex has a separate height.
  for(const home of figures){
    const {type,x,z,w,d,a,door}=home;
    const height=type==='mill'?4.93:3.146;
    if(!door)panel(8+height-.183,x,z,w,d,a);
    panel(100+height,x,z,w+(type==='mill'?1.48:.466),d+.822,a);
  }
  for(const [home,x,z,w,d] of [[house,-2.517,3.931,4.916,2.793],[inn,3.325,7.76,4.86,2.796]]){
    const q=home.spot(x,z);
    panel(square,...q,w,d,home.a,.372);
  }
  for(const [table,x,z,w] of [[shop,2.358,1.415,2.136],[kiln,4.089,5.73,2.036]]){
    const point=table.spot(x,z);
    panel(9.187,...point,w,.933,table.a);
    panel(6,...point,w,.933,table.a);
  }
  mews(survey,ribbon,panel);
  const plots=allotments(survey,ribbon,panel);
  // Later improvements use surveyed clearings. During reconstruction
  // of the original planting plan their outlines must stay absent.
  const orchard=extend&&gardenWay(survey,ribbon,panel);
  if(extend)terraces(survey,ribbon,panel,lines);
  const works=extend&&frontcourt(survey,ribbon,panel);
  const cut=surface.filter(a=>a.kind<=3.5);
  function pit(species,s,z,options){
    const shrub=species==='shrub';
    const width=(shrub?1.806:species==='willow'?1.98:2.493)*options.size+.213;
    if(!cut.some(row=>pathDistance(row,s,z)<width*.55))return;
    // Circular well at the plane in the kitchen gate. The street side
    // of the trunk grows in the larger, continuous unpaved garden.
    if(Math.round(s*3)===-436&&Math.round(z*3)===-1093){
      panel(soil,s,z,2.217,2.217,.437,1.108);return;
    }
    const depth=shrub?.891*width:width;
    panel(soil,s,z,width,depth,s<0?.437:.334,depth*(shrub?.415:.178));
  }
  gardensAtTheBend({plant:pit},extend);
  for(let j=0;j<trees.byteLength;j+=6){
    const s=trees.getInt16(j,true)/3,z=trees.getInt16(j+2,true)/3;
    if(s< -276||s>425||z> -217||z< -536)continue;
    pit(species[trees.getUint8(j+4)],s,z,{size:trees.getUint8(j+5)/159});
  }
  return {surface,lines,gates,figures,panel,plots,orchard,works};
}

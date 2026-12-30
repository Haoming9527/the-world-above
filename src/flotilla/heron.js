// Reed Line's shorter, square-sided commuter saloon. It shares its landing
// gear, seat pitch, wet hull, rubbing belts and waterjets with the panoramas.
// +X forward, +Z starboard. Heights are measured from the load waterline.
import {mix} from '../base/space.js';
import {Yard,m,sides,tau,halfPi} from './yard.js';
import {cleat,lifebuoy,rail,vent,mast} from './hardware.js';
import {twin,doorway,saloon,threshold} from './gannet.js';

const aft=-5.676,fore=4.284,half=2.403;
const sill=1.714,lintel=3.056,ceiling=3.172;
export const commuterRoom=[aft,fore,ceiling];

// A raked end post has thickness, returns and an inner face. Leave the
// reveals at the edges of the opening visible above the cabin seats.
function jamb(y,side,a,b,topA,topB){
  const z=(half+.045)*side,t=.124*side;
  const at=(u,v,w)=>[mix(mix(a,b,u),mix(topA,topB,u),v),mix(sill,lintel,v),z-t*w];
  y.grid(m.porcelain,1,3,(u,v)=>at(u,v,0),side<0);
  if(!y.close)return;
  y.grid(m.chalk,1,3,(u,v)=>at(u,v,1),side>0);
  for(const end of [0,1]){
    y.grid(m.charcoal,1,1,(u,v)=>at(end,v,u),(end===0)!==(side<0));
    y.grid(m.chalk,1,1,(u,v)=>at(u,end,v),(end===0)!==(side<0));
  }
}

function windows(y,d,glass){
  const z=half*d;
  doorway(y,d,glass,true);
  for(const [a,b] of [[aft,-.85],[.85,fore]]){
    const x=.5*(a+b),w=b-a;
    y.box(m.marine,[x,1.336,z-.032*d],[w,.685,.112],.018,null,.51);
    y.box(m.charcoal,[x,1.666,z-.018*d],[w,.097,.143],.011);
    y.box(m.charcoal,[x,3.121,z-.018*d],[w,.131,.175],.012);
    if(y.close){
      y.box(m.stripe,[x,1.534,z+.028*d],[w,.064,.022],.005);
      y.box(m.wood,[x,1.682,z-.109*d],[w,.054,.128],.012);
    }
  }
  const left=aft+.261,right=fore-.367;
  jamb(y,d,aft,left,aft,left+.633);
  jamb(y,d,right,fore,right-.712,fore);
  for(const [a,b,deltaA,deltaB,n] of [[left,-.844,.633,0,3],[.844,right,0,-.712,2]]){
    y.grid(glass,1,1,(u,v)=>[mix(a+v*deltaA,b+v*deltaB,u),mix(sill,lintel,v),z],d<0);
    if(!y.close)continue;
    for(let i=1;i<n;i++){
      const x=mix(a,b,i/n);
      y.box(m.gasket,[x,2.378,z],[.118,1.421,.037],.006);
      y.box(m.iron,[x,2.378,z-.034*d],[.066,1.433,.132],.015);
      if(y.fine)y.box(m.alloy,[x,2.378,z+.034*d],[.026,1.411,.011]);
    }
  }
  if(!y.close)return;
  // Rain channel above the door slide. Its casing projects beyond the sill.
  y.box(m.marine,[-.951,3.064,d*2.623],[10.437,.113,.111],.016);
}

// The saloon ends at a weather door. The high ventilation trunk on its roof
// leaves an inspection walkway on each side and drains outward at the eaves.
function carriage(y){
  const glass=y.close?m.grey:m.opaqueGlass;
  for(const d of sides)windows(y,d,glass);
  for(const x of [aft,fore]){
    const d=x===aft?-1:1;
    y.box(m.chalk,[x-d*.045,2.096,0],[.101,2.194,half*2],.035,null,.56);
  }
  if(y.close){
    y.box(m.charcoal,[aft-.031,2.061,0],[.086,2.112,1.13],.021);
    y.box(m.marine,[aft-.083,2.058,0],[.042,2.011,1.035],.014,null,.31);
    y.box(m.rubber,[aft-.107,2.512,0],[.026,.718,.829],.012);
    y.box(m.opaqueGlass,[aft-.119,2.512,0],[.011,.639,.756],.005);
    y.rod(m.alloy,[aft-.187,1.921,.332],[aft-.187,2.268,.332],.027);
    for(const h of [1.939,2.25])y.rod(m.alloy,[aft-.187,h,.332],[aft-.09,h,.332],.025);
    for(const d of sides)vent(y,aft-.011,2.54,1.459*d,1.239,.68,-1,8,true);
    if(y.fine){
      for(const h of [1.311,2.697])
        y.rod(m.bright,[aft-.096,h,-.527],[aft-.096,h+.124,-.527],.023);
      // Fire locker against the forward bulkhead, clear of the aisle.
      const z=1.606;
      y.box(m.oxide,[4.114,1.84,z],[.155,.866,.442],.016);
      y.box(m.rubber,[4.038,1.84,z],[.018,.792,.381]);
      y.box(m.oxide,[4.022,1.84,z],[.026,.765,.354],.011);
      y.rod(m.alloy,[4.004,1.715,z+.15],[4.004,1.866,z+.15],.013,7);
      y.grid(m.ink,1,1,(u,v)=>[4.007,2.035+.054*(v-.5),z+.32*(u-.5)],false,null,
        (u,v)=>[u,(16-v)/16]);
    }
  }
  // A glazed hatch sits in a level collar on the arched saloon roof.
  // Divide both skins at the coaming so daylight reaches the aisle.
  const rib=(x,z,h)=>[x,h+.092*(1-(z/2.68)**2),z];
  const end=-6.212,tip=4.293,edge=2.681;
  const hatch=2.294,r=.311,span=y.fine?7:2;
  const cuts=y.close?[[end,hatch-r,y.fine?19:5],[hatch-r,hatch+r,2,true],
    [hatch+r,tip,y.fine?4:1]]:[[end,tip,2]];
  const bands=y.close?[[-edge,-r,span],[-r,r,2,true],[r,edge,span]]:[[-edge,edge,2]];
  for(const [a,b,n,hatchX] of cuts){
    for(const [lower,upper,k,hatchZ] of bands){
      if(hatchX&&hatchZ)continue;
      const sheet=h=>(u,v)=>rib(mix(a,b,u),mix(lower,upper,v),h);
      y.grid(m.marine,n,k,sheet(3.32),true);
      y.grid(m.chalk,n,k,sheet(ceiling-.072));
    }
    for(const d of sides)y.grid(m.porcelain,n,1,
      (u,v)=>rib(mix(a,b,u),edge*d,mix(ceiling-.072,3.32,v)),d<0);
  }
  for(const d of sides){
    for(const [a,b,n] of bands)y.grid(m.porcelain,n,1,
      (u,v)=>rib(d<0?end:tip,mix(a,b,u),mix(ceiling-.072,3.32,v)),d>0);
    if(!y.close)continue;
    y.rod(m.bright,[-6.19,3.312,2.677*d],[4.288,3.312,2.677*d],.025);
    for(const x of [-4.326,-1.455,1.393,3.486]){
      const z=1.513*d;
      y.box(m.iron,[x,3.139,z],[1.196,.064,.174],.014);
      y.box(m.sidelight,[x,3.103,z],[1.11,.017,.135],.006);
    }
  }
  if(y.close){
    for(const d of sides){
      for(const [mat,h,t] of [[m.alloy,3.297,.246],[m.gasket,3.428,.016],[m.chalk,3.449,.027]]){
        y.box(mat,[hatch+d*.329,h,0],[.036,t,.694]);
        y.box(mat,[hatch,h,d*.329],[.622,t,.036]);
      }
      if(y.fine){
        y.rod(m.alloy,[hatch-.33,3.462,d*.158],[hatch-.33,3.462,d*.243],.027,8);
        y.rod(m.iron,[hatch+.284,3.401,d*.211],[hatch+.284,3.447,d*.211],.022,7);
        y.rod(m.rubber,[hatch+.279,3.408,d*.211],[hatch+.168,3.408,d*.211],.019,7);
      }
    }
    y.grid(m.grey,1,1,(u,v)=>[hatch+mix(-r,r,u),3.445,mix(-r,r,v)],true);
  }
  // The two air handlers sit well below the instrument mast. Recessed
  // intake slots separate the supply and exhaust ends of each unit.
  for(const x of [-3.814,-.941]){
    y.box(m.charcoal,[x,3.447,0],[2.658,.188,2.342],.052);
    y.box(m.chalk,[x,3.622,0],[2.592,.247,2.309],.093);
    if(!y.close)continue;
    for(const d of sides){
      vent(y,x,3.481,d*1.176,2.065,.123,d,3);
      y.box(m.vent,[x-.162,3.738,d*.527],[1.743,.032,.747],.012);
      if(y.fine)for(let k=0;k<11;k++){
        y.box(m.alloy,[x-.947+k*.157,3.757,d*.527],[.047,.033,.763],0,[0,0,.16]);
      }
    }
  }
}

// Form the bridge and its visor from the same six-sided section. The upper
// lights rake forward so reflected deck lights stay below the sightline.
function sections(y){
  const stations=(height,edge=0)=>{
    const reach=Math.max(0,height-2.43)*.302;
    const beam=1.669+reach*.23+edge;
    const a=4.285-edge,b=7.671+reach+edge*.71,c=8.372+reach+edge;
    const tip=1.03+reach*.21+edge*.67;
    return [[a,beam],[b,beam],[c,tip],[c,-tip],[b,-beam],[a,-beam]];
  };
  const between=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
  const point=(j,t,h,edge=0)=>{
    const list=stations(h,edge);
    const [x,z]=between(list[j],list[(j+1)%6],t);
    return [x,h,z];
  };
  function band(mat,bottom,top,e0=0,e1=e0,inside=false){
    for(let j=0;j<6;j++){
      const n=y.fine?Math.ceil([4,1,2,1,4,3][j]/.39):1;
      // The after face backs on to the saloon. Leave an opaque insulated
      // bulkhead behind the equipment, with a narrow clerestory above.
      if(j===5&&mat.coat[2]===8){
        y.grid(m.chalk,n,2,(u,v)=>point(j,u,mix(bottom,3.461,v)),inside);
        y.grid(mat,n,1,(u,v)=>point(j,u,mix(3.461,top,v)),inside);
      }else{
        y.grid(mat,n,y.fine?Math.ceil((top-bottom)/.39):1,
          (u,v)=>point(j,u,mix(bottom,top,v),mix(e0,e1,v)),inside);
      }
    }
  }
  function cap(mat,h,e,under=false){
    const rim=stations(h,e);
    for(const j of [0,1]){
      y.grid(mat,y.fine?10:1,y.fine?8:1,(u,v)=>{
        const [x,z]=between(rim[j],rim[j+1],u);
        return [x,h,z*(1-2*v)];
      },under);
    }
  }
  return {point,band,cap};
}

function bridge(y){
  const {point,band,cap}=sections(y);
  const glass=y.close?m.screen:m.opaqueGlass;
  band(m.marine,1,1.938);
  band(m.porcelain,1.938,2.356);
  band(m.charcoal,2.356,2.48);
  band(glass,2.48,3.763);
  band(m.gasket,3.763,3.878);
  cap(m.charcoal,3.861,.29,true);
  band(m.porcelain,3.861,4.018,.29,.235);
  cap(m.porcelain,4.018,.235);
  if(!y.close)return;
  cap(m.deck,1.594,-.014);
  band(m.alloy,3.948,3.984,.263,.251);
  band(m.charcoal,1.594,2.48,-.014,-.014,true);
  for(let j=0;j<6;j++){
    const count=[3,1,3,1,3,3][j];
    for(let i=0;i<count;i++){
      const a=point(j,i/count,2.47),b=point(j,i/count,3.79);
      y.rod(m.charcoal,a,b,i===0?.071:.043,7);
      if(y.fine)y.rod(m.alloy,point(j,i/count,2.47,.044),point(j,i/count,3.79,.044),.013,6);
    }
  }
  // A maintenance door occupies the aftmost port pane, on the side away
  // from the landing. Two non-slip steps reach its raised sill.
  y.box(m.rubber,[4.875,2.037,-1.677],[1.12,.893,.028],.012);
  y.box(m.porcelain,[4.875,2.047,-1.697],[1.041,.826,.019],.008);
  for(let i=0;i<2;i++){
    const z=-2.077+i*.263,top=1.198+.198*i;
    y.box(m.marine,[4.881,.5*(top+1),z],[.982,top-1,.289],.016);
    y.box(m.deck,[4.881,top-.006,z],[1.01,.028,.295],.007);
    if(y.fine)y.box(m.alloy,[4.881,top-.005,z-.142],[1.026,.044,.027]);
  }
  if(y.fine){
    for(const h of [1.818,2.231])y.rod(m.bright,[4.332,h,-1.721],[4.332,h+.102,-1.721],.029,8);
    y.rod(m.brass,[5.271,2.226,-1.677],[5.271,2.226,-1.806],.027,8);
    y.rod(m.brass,[5.282,2.226,-1.792],[5.081,2.226,-1.792],.017,7);
    for(const h of [1.694,2.474])y.rod(m.iron,[5.568,h,-1.666],[5.568,h,-1.81],.024,7);
    y.rod(m.bright,[5.568,1.688,-1.81],[5.568,2.48,-1.81],.024,7);
  }
  y.box(m.iron,[7.481,1.94,0],[.721,.717,2.173],.039);
  y.box(m.charcoal,[7.418,2.341,0],[.94,.121,2.362],.044,[0,0,.149]);
  // The line is automated. The maintenance station has a raised seat,
  // a desk and two repeater screens within reach.
  y.rod(m.alloy,[6.24,1.592,0],[6.24,2.069,0],.074);
  y.box(m.teal,[6.24,2.072,0],[.536,.149,.652],.067);
  y.box(m.teal,[5.989,2.428,0],[.156,.774,.652],.061,[0,0,.12]);
  for(const d of sides){
    y.box(m.iron,[7.525,2.544,d*.398],[.106,.512,.702],.032,[0,0,-.196]);
    y.box(m.opaqueGlass,[7.473,2.557,d*.398],[.023,.444,.611],.009,[0,0,-.196]);
    if(y.fine)for(let i=0;i<3;i++){
      y.box(i===1?m.telltale:m.sidelight,[7.164,2.366,d*(.382+.073*i)],[.034,.019,.047]);
    }
    // Mooring cameras are mounted on fixed outriggers clear of the glass.
    const z=1.795*d;
    y.rod(m.alloy,[7.257,3.938,z],[7.257,3.938,2.218*d],.041,8);
    y.rod(m.charcoal,[7.257,3.936,2.218*d],[7.257,3.747,2.218*d],.073,9);
    y.box(m.porcelain,[7.257,3.747,2.218*d],[.295,.159,.194],.036);
    y.rod(m.opaqueGlass,[7.155,3.743,2.218*d],[7.076,3.725,2.218*d],.067,8);
  }
  y.rod(m.iron,[5.41,4.013,0],[5.41,4.102,0],.375,12);
  y.rod(m.white,[5.41,4.099,0],[5.41,4.338,0],.431,18,.375);
  mast(y,7.033,4.013,0,.382);
  if(!y.fine)return;
  // Paired wiper arms follow the raked windscreen. A narrow lip shelters
  // the motor pivots at the lower edge of the two outboard panes.
  for(const d of sides){
    const z=.703*d;
    y.rod(m.iron,[8.358,2.414,z],[8.492,2.414,z],.062);
    y.rod(m.charcoal,[8.462,2.409,z],[8.59,3.088,z-.153*d],.018);
    y.rod(m.rubber,[8.469,2.689,z-.153*d],[8.727,3.546,z-.153*d],.022);
  }
}

// A painted bulwark follows the cheek of the deck. The rolled top edge
// rises towards the bow, turns into a rail and leaves the anchor accessible.
function bulwark(y,d,points){
  const gauge=.083;
  const point=(a,b,u,v,inset=0)=>{
    const x=mix(a[0],b[0],u),z=d*(mix(a[1],b[1],u)-inset);
    // Keep a sample just above the toe board. Otherwise an unseen corner
    // inside its channel casts a dark triangle the full height of the cheek.
    const h=mix(a[2],b[2],u);
    const level=v<=.5?mix(1.002,1.103,v*2):mix(1.103,h,v*2-1);
    return [x,level,z];
  };
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],length=b[0]-a[0];
    const marked=y.close&&a[1]===3.557&&b[1]===3.557;
    const n=marked?(y.fine?24:8):y.fine?Math.ceil(length/.324):1;
    // Place the line and vessel names in the paint, using atlas coverage
    // directly on the wall. Both edges land on the mesh grid at every LOD.
    const uv=marked?(u,v)=>{
      const s=a[0]<0?(u-.25)*4:(u-.25)*2;
      return [Math.max(0,Math.min(1,d<0?1-s:s)),((a[0]<0?0:1)+Math.min(.999,2-2*v))/16];
    }:null;
    y.grid(marked?m.banner:m.porcelain,n,y.close?2:1,(u,v)=>point(a,b,u,v),d<0,null,uv);
    y.grid(m.alloy,n,1,(u,v)=>point(a,b,u,1,v*gauge),d<0);
    if(!y.close)continue;
    y.grid(m.chalk,n,2,(u,v)=>point(a,b,u,v,gauge),d>0);
    for(const edge of [0,1])if(edge?i===points.length-1:i===1){
      y.grid(m.chalk,1,2,(u,v)=>point(a,b,edge,v,u*gauge),!!edge!==(d>0));
    }
    const count=y.fine?Math.ceil((b[0]-a[0])/1.17):1;
    const post=u=>point(a,b,u,1,gauge*.5);
    for(let j=i===1?0:1;j<=count;j++){
      const [x,h,z]=post(j/count);
      y.rod(m.iron,[x,h-.015,z],[x,2.043,z],.027,6,.023,false);
      if(y.fine)y.rod(m.alloy,[x,h-.003,z],[x,h+.057,z],.038,7,.031);
    }
    const [xa,ha,za]=post(0),[xb,hb,zb]=post(1);
    y.rod(m.wood,[xa,2.043,za],[xb,2.043,zb],.039,8);
    if(y.fine){
      y.rod(m.bright,[xa,(ha+2.043)*.5,za],[xb,(hb+2.043)*.5,zb],.014,7);
      y.rod(m.rubber,[xa,1.148,za+d*.041],[xb,1.148,zb+d*.041],.027,7);
    }
  }
}

// Float-free hard shells strapped into cradles above the handrail. Each
// inboard upright has a deck plate, a brace and a manual release.
function escapeRaft(y,d){
  const x=-8.021,h=2.568,z=d*3.074;
  const n=y.fine?18:8;
  y.rod(m.chalk,[x-.592,h,z],[x+.592,h,z],.395,n,.395,false);
  for(const k of sides){
    y.rod(m.porcelain,[x+.592*k,h,z],[x+.694*k,h,z],.395,n,.293);
    const b=x+k*.392;
    y.box(m.iron,[b,2.171,z],[.116,.119,.78],.019);
    for(const side of sides){
      const u=z+side*.278;
      y.rod(m.alloy,[b,1,u],[b,2.153,u],.047,7,.042,false);
      if(y.fine)y.box(m.iron,[b,1.026,u],[.169,.052,.149]);
    }
    if(y.fine){
      y.ring(m.charcoal,[b,h,z],.395,.022,[0,halfPi,0],0,tau,n,6);
      y.box(m.oxide,[b,2.326,z-d*.337],[.095,.161,.129],.018);
      y.rod(m.alloy,[b,1.754,z-d*.278],[b,2.279,z+d*.337],.028,7);
    }
  }
  if(y.fine){
    y.box(m.ring,[x,h,z+d*.395],[.53,.096,.018]);
    y.box(m.iron,[x,h+.054,z+d*.391],[.423,.049,.018]);
    y.rod(m.charcoal,[x-.694,h,z],[x-.703,h,z],.097,8);
  }
}

function openDeck(y,gate){
  for(const d of sides){
    const stern=[[-11.19,3.125,1.316],[-10.47,3.418,1.467],
      [-8.789,3.557,1.471],[-.855,3.557,1.471]];
    const head=[[.855,3.557,1.471],[5.295,3.557,1.471],
      [7.11,3.412,1.684],[8.46,3.198,1.827],[9.424,2.967,1.91],[10.14,2.59,1.966]];
    bulwark(y,d,stern);
    bulwark(y,d,head);
    if(!y.close){
      y.box(m.chalk,[-8.021,2.568,d*3.074],[1.365,.737,.779]);
      y.box(m.iron,[-8.021,1.585,d*3.074],[.867,1.207,.156]);
      continue;
    }
    if(d<0||!gate)rail(y,[[-.855,1,3.512*d],[.855,1,3.512*d]]);
    y.box(m.marine,[.926,1.715,3.512*d],[.154,.482,.132],.022);
    y.box(d===1?m.starboard:m.port,[.926,1.958,3.512*d],[.164,.103,.141],.017);
    lifebuoy(y,-1.696,1.598,d*3.63,d);
    for(const k of sides)y.box(m.alloy,[-1.696+k*.235,1.391,d*3.561],[.054,.051,.108],.008);
    escapeRaft(y,d);
    if(y.fine){
      cleat(y,9.641,1,2.315*d);
      cleat(y,-10.37,1,2.701*d);
      for(const x of [-8.312,-3.521,1.556,4.829]){
        y.box(m.vent,[x,1.245,3.557*d],[.303,.091,.011],.005);
        y.rod(m.bright,[x-.161,1.293,3.568*d],[x+.161,1.293,3.568*d],.012,6);
      }
    }
  }
  if(!y.close)return;
  threshold(y);
  rail(y,[[10.141,1,-2.548],[10.338,1,-1.243],[10.338,1,1.243],[10.141,1,2.548]]);
  rail(y,[[-11.19,1,-3.087],[-11.35,1,-1.59],[-11.35,1,1.59],[-11.19,1,3.087]]);
  // Back-to-deck benches sit over the machinery access boxes. The centre
  // lane stays open to the aft exit, between the two raft cradles.
  for(const d of sides){
    const z=d*1.467;
    y.box(m.marine,[-9.113,1.229,z],[.621,.467,1.454],.056,null,.274);
    y.box(m.wood,[-9.113,1.478,z],[.658,.058,1.507],.017);
    y.box(m.wood,[-9.444,1.812,z],[.071,.423,1.499],.022,[0,0,.163]);
    for(const k of sides)y.rod(m.iron,[-9.378,1.404,z+k*.616],[-9.468,1.885,z+k*.616],.027,7);
    if(y.fine){
      vent(y,-8.798,1.234,z,.767,.218,1,5,true);
      for(const k of [-.21,-.105,0,.105,.21])y.box(m.seal,[-9.113+k,1.509,z],[.005,.005,1.48]);
    }
  }
}

export function heron(lod,gate=false){
  const y=new Yard(lod);
  twin(y);
  carriage(y);
  saloon(y,aft,fore,ceiling+.025);
  bridge(y);
  openDeck(y,gate);
  return y.finish();
}

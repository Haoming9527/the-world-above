import {mix,rng,TAU} from '../base/space.js';
import {datum as G,shz,side,half} from './paving.js';
import {plantAt} from '../quay/street.js';
import {GROVE} from '../grove/index.js';

const court='Pear Court';
const serviceX=-49.42;
const serviceHalf=3.45;
const serviceBack=103.498;
const serviceFront=106.372;

// Leave the canopy intact. A bench bay under the tree opens onto a
// wider turn at the head of the existing lane.
const elbow=[[-39.429,75.056],[-39.429,79.785],[-38.591,82.247],[-38.591,86.307],
  [-35.616,89.218],[-35.616,95.326]];
// Intersect the two offset lines at each change of heading. Cutting
// the brick courses at this miter keeps their width on the diagonal.
const angles=elbow.slice(1).map(([s,q],i)=>Math.atan2(s-elbow[i][0],q-elbow[i][1]));
const edges=elbow.map(([s,q],i)=>{
  const a=angles[Math.max(i-1,0)],b=angles[Math.min(i,angles.length-1)];
  const span=1.05/Math.cos((a-b)*.5),mid=(a+b)*.5;
  return [s,q,span*Math.cos(mid),-span*Math.sin(mid)];
});

// Tie the old orchard gate to the three leases on South Slope. Survey
// coordinates are arc and axial metres. A row is the centre and its
// signed half-width, so each junction shares a real edge with its host.
export function pearWalk(ways,connections){
  const opt={domestic:true};
  const x=(a,b,z,w,style='clay')=>ways.across(court,a,b,z,w,style,G,G,opt);
  const z=(s,a,b,w,style='clay')=>ways.along(court,s,a,b,w,style,G,G,opt);
  const run=(a,b)=>ways.ribbon(court,[...a,G],[...b,G],'clay',opt);
  run([-74.795,75.183,0,-.876],[-40.57,74.18,0,-.876]);
  x(-40.57,-15.656,74.18,1.752);
  z(-31.361,67.308,73.304,2.142);

  for(let i=1;i<edges.length;i++)run(edges[i-1],edges[i]);
  x(-41.415,-39.641,84.549,3.636,'stone');
  x(-34.566,-32.701,92.272,6.108,'lane');
  z(-34.501,99.128,110.013,2.19);
  x(-35.596,-15.656,110.842,1.658);

  // The return on Another Spring rises onto the angled entrance walk.
  // Intersect its actual outer edge at both corners of the new path.
  const {p0,p1,access}=connections.find(q=>q.name==='Another Spring');
  const edge=q=>mix(p0[0]+p0[2],p1[0]+p1[2],(q-p0[1]-p0[3])/(p1[1]+p1[3]-p0[1]-p0[3]));
  const width=2.09,a=serviceFront,b=a+width;
  const mid=(a+b)*.5;
  z(-69.49,99.128,a,width);
  x(-69.49-width*.5,serviceX+serviceHalf,mid,width,'lane');
  x(serviceX-serviceHalf,serviceX+serviceHalf,(a+serviceBack)*.5,a-serviceBack,'court');
  ways.ribbon(court,[serviceX+serviceHalf,mid,0,-width*.5,G],
    [(edge(a)+edge(b))*.5,mid,(edge(a)-edge(b))*.5,-width*.5,G],'lane',{
      domestic:true,step:.76,height:(t,x,q)=>mix(G,access.grade(edge(q),q),t)
    });
}

// The folded sheet falls towards the screened side of the cycle bay.
// A box gutter feeds the outlet at the back, beside the tap.
function shelter({K,m,set}){
  const f=shz(serviceX,(serviceBack+serviceFront)*.5);
  const post=2.881,rail=1.147,rise=.092,width=6.538,depth=2.918;
  const top=z=>2.737+rise*z;
  const along={rot:[-Math.atan(rise),0,0],level:1};
  const run=depth*Math.hypot(1,rise);
  // Use one metric hex profile for the exposed nuts and screw heads.
  const every={level:1},pipe={level:2,seg:12},hex={level:3,seg:6,tone:.514};
  K.set(f);
  // Decking spans across the rafters. The standing seams run down the
  // fall to the gutter, so the cap closes the narrow joints in the deck.
  const plank=(run-.016)/18,stock=rng(44563),rafter=(width-.026)*.964/6;
  for(let i=0;i<18;i++){
    const z=(i-8.5)*plank/Math.hypot(1,rise);
    K.box(m.fumed,0,top(z)-.028,z,width-.038,.044,plank-.003,
      {...along,swap:true,v:stock(-1,1),u:stock(-1,1),tone:stock(.672,.887)});
  }
  K.box(m.steel,0,top(0),0,width,.016,run,{...along,color:0x626b65});
  for(let i=-6;i<=6;i++){
    const x=i*(width-.026)/12;
    K.box(m.steelBlue,x,top(0)+.017,0,.019,.039,run+.003,{...along,tone:1.323});
    if(i%2===0)K.box(m.fumed,x*.964,top(0)-.123,0,.099,.149,run-.061,{...along,swap:true,tone:.764});
  }
  for(const s of side){
    const z=s*rail;
    K.box(m.oak,0,top(z)-.298,z,width-.101,.209,.147,{...along,swap:true,tone:.752});
    K.box(m.powder,0,top(s*depth*.5)-.056,s*depth*.5,width+.004,.127,.02,every);
    for(const t of side){
      const x=t*post,h=top(z)-.396;
      K.box(m.cinder,x,.039,z,.258,.092,.26,every);
      K.box(m.oil,x,.091,z,.237,.019,.237,{level:2});
      K.box(m.steelBlue,x,(h+.094)*.5,z,.133,h-.094,.133,every);
      // Steel shoe laps the beam on both faces. The cross pins clear
      // the top of the post, leaving room for seasonal wood movement.
      K.box(m.rail,x,h-.073,z,.144,.147,.157,{level:1,tone:.56});
      for(const v of side){
        K.box(m.steelBlue,x,h+.052,z+v*.079,.143,.208,.011,{level:2});
        for(const a of side){
          const end=z+v*.095;
          K.peg(m.satin,[x+a*.044,h+.097,z],[x+a*.044,h+.097,end],.012,hex);
        }
      }
      for(const a of side)for(const b of side)
        K.post(m.satin,x+.091*a,.105,z+.091*b,.011,.019,hex);
      K.peg(m.powder,[x,h-.306,z],[x-t*.537,h-.014,z],.031,{level:2,seg:10});
      if(s>0){
        K.block(x,h*.5,z,.167,h,.167);
        set.reserve(f.offset(x,0,z),.258,.26,'pear-column');
      }
    }
  }
  K.block(0,top(0)-.112,0,width,.502,depth);
  K.block(0,1.148,-rail,2*post+.19,2.353,.24);
  set.reserve(f.offset(0,0,-rail),2*post+.265,.268,'pear-screen');
  // Creosote-darkened rear screen. The lowest rail stands off the
  // paving to let leaves and cleaning water out.
  for(const h of [.314,1.144,2.039]){
    K.box(m.powder,0,h,-rail-.057,post*2-.126,.077,.068,every);
  }
  const rand=rng(501708);
  for(let i=-18;i<=18;i++){
    const x=i*.15;
    K.box(m.fumed,x,1.164,-rail,.112,1.981,.048,{level:1,tone:rand(.61,.87)});
    for(const h of [.314,2.039])
      K.peg(m.oil,[x,h,-rail+.022],[x,h,-rail+.029],.008,{...hex,tone:.877});
  }
  // Fall is 4 mm per metre along the gutter. Round clips bridge the
  // gap from the downpipe to the back of the post.
  const outlet=post,drain=-depth*.5-.064,fall=-.004;
  const gutter=top(-depth*.5)-.146;
  const lip={rot:[0,0,Math.atan(fall)],level:2};
  K.box(m.powder,0,gutter,drain,width,.018,.159,lip);
  for(const s of side){
    K.box(m.steelBlue,0,gutter+.05,drain+s*.072,width,.11,.016,lip);
    K.box(m.powder,s*(width*.5-.009),gutter+.051+fall*s*width*.5,drain,.014,.103,.143,{level:2});
  }
  for(let i=-3;i<=3;i++){
    const x=i*rafter;
    K.box(m.powder,x,gutter-.016+fall*x,-1.445,.047,.041,.308,{level:2});
    K.box(m.powder,x,gutter+.024+fall*x,-1.299,.047,.092,.047,{level:2});
  }
  const height=gutter+fall*outlet;
  K.post(m.metal,outlet,height*.5-.047,drain,.044,height+.097,{level:1,seg:20,tone:1.463});
  K.solidPost(outlet,height*.5,drain,.051,height);
  set.reserve(f.offset(outlet,0,drain),.121,.121,'pear-outlet');
  for(const h of [.42,1.946]){
    K.post(m.oil,outlet,h,drain,.05,.037,pipe);
    K.peg(m.oil,[outlet,h,drain],[outlet,h,-rail],.012,pipe);
  }
  // A shielded opal strip sits on a steel crossbar beneath the two
  // joists over the tap. Supply conduit runs inside the east post.
  const fx=1.5*rafter,fz=.133,sill=top(fz)-.216;
  K.box(m.powder,fx,sill,fz,rafter+.106,.047,.084,{level:2});
  K.box(m.steelBlue,fx,sill-.047,fz,.917,.051,.162,{level:2});
  K.box(m.lamp,fx,sill-.078,fz,.864,.018,.119,{level:2});
  for(const t of side){
    K.box(m.powder,fx,sill-.075,fz+t*.073,.914,.042,.017,{level:2});
    K.post(m.satin,fx+t*rafter*.5,sill-.026,fz,.011,.013,hex);
  }
  const lead=rafter*2+.059;
  K.peg(m.oil,[lead,sill+.043,fz],[lead,top(-rail)-.168,-rail],.011,pipe);
  K.peg(m.oil,[lead,sill+.043,fz],[fx+.373,sill-.039,fz],.011,pipe);
  K.peg(m.oil,[lead,top(-rail)-.168,-rail],[post,top(-rail)-.176,-rail],.011,pipe);
  set.fixture('rack',f.offset(-1.133,0,.098),'pear-cycles',{vehicles:[2,null,3]});
  set.fixture('fountain',f.offset(1.749,0,-.399),'pear-tap');
}

// Perennial beds in recut kerbstones. The lower course beds into
// the turf, while the raised fumed-wood coping faces the walk.
function beds({app,K,m,set}){
  const rand=rng(52146);
  const soil=app.depot.field('bank',{color:0x775334});
  for(const [s,z,a,w,d,h] of [
    [-34.827,76.416,Math.PI,5.496,2.067,.423],
    [-32.194,103.327,-half,6.628,1.673,.499],
    [-43.291,93.774,0,5.797,1.956,.419],
    [-55.008,104.719,0,3.742,2.126,.423]
  ]){
    const f=shz(s,z,a,set.floor(s,z));
    K.set(f);
    K.block(0,h*.5,0,w,h,d);
    set.reserve(f,w+.083,d+.084,'pear-bed');
    K.box(m.cinder,0,.021,0,w-.093,.129,d-.093,{level:1,tone:.61});
    K.box(soil,0,(h+.0145)*.5,0,w-.282,h-.1495,d-.287,{level:1,tone:.842});
    const n=Math.ceil(w/1.686),pitch=w/n;
    for(const v of side){
      const height=h-(v>0?.058:0);
      for(let j=0;j<n;j++){
        const x=(j-(n-1)*.5)*pitch;
        K.box(m.limestone,x,height*.5+.032,v*(d*.5-.075),pitch-.005,height-.064,.15,
          {level:1,tone:rand(.671,.881)});
        if(v===1)K.box(m.fumed,x,h-.028,d*.5-.082,pitch-.007,.058,.204,{level:1,swap:true,tone:rand(.868,1.126)});
      }
      K.box(m.limestone,v*(w*.5-.075),h*.5+.032,-.012,.15,h-.064,d-.338,{level:1,tone:.691});
      K.box(m.copper,v*(w*.5-.075),h*.5+.046,-d*.5+.156,.16,h-.08,.025,{level:3,tone:.693});
      K.box(m.copper,v*(w*.5-.075),h*.5+.012,d*.5-.17,.16,h-.045,.044,{level:3,tone:.69});
    }
    for(let i=0;i<n;i++){
      const x=(i-(n-1)*.5)*pitch;
      K.box(m.oil,x,.146,d*.5,.09,.029,.004,{level:3});
    }
    const plants=Math.round((w-.611)*(d-.605)*3.4);
    for(let j=0;j<plants;j++){
      const t=TAU*.381966*j,r=Math.sqrt((j+.34)/plants);
      const x=r*Math.cos(t)*(w-.627)*.5;
      const z=r*Math.sin(t)*(d-.598)*.5;
      const woody=j<plants*.36||rand()<.218;
      const kind=woody?'shrub':'grass';
      const height=woody?rand(.556,1.196):rand(.392,.624);
      const variant=woody&&j===3?2:rand()<.71?0:1;
      plantAt(app,f,x,h-.097,z,kind,height/GROVE[kind].height,rand(0,TAU),variant,rand(.739,1.004),false,181);
    }
  }
}

function borders({set,planting}){
  // Gable returns, the open strip below the balconies and a damp pocket
  // around the old tree. Keep leaves outside each paved approach.
  const rand=rng(134711);
  for(const [s,z,a,w,d,h] of [
    [-21.294,72.318,-.018,7.826,1.543,.913],
    [-32.316,82.278,half,8.162,1.828,1.313],
    [-35.659,84.623,.141,3.381,4.113,1.018],
    [-40.614,79.521,half,3.811,1.493,1.076],
    [-47.782,76.506,.018,8.431,1.538,.901],
    [-66.334,77.148,.018,7.812,1.729,1.158],
    [-31.787,92.664,half,5.167,1.562,.934],
    [-43.621,90.406,-.056,3.302,1.765,.889],
    [-65.622,92.386,-.043,8.298,2.147,1.159],
    [-32.013,106.402,half,4.812,1.904,1.249],
    [-44.403,102.286,.224,4.293,2.946,1.101],
    [-56.486,101.213,.104,5.963,2.602,1.025],
    [-52.716,109.416,-.063,7.544,1.544,.872],
    [-29.496,113.011,-.103,6.491,1.421,.839],
    [-17.058,85.423,half,8.238,1.335,1.089],
    [-17.826,101.662,half,5.675,1.882,.957],
    [-40.786,87.556,half,1.814,1.221,.695],
    [-38.583,92.315,.479,3.616,2.519,.831],
    [-61.811,103.582,-.438,3.813,2.434,1.061],
    [-36.752,102.886,-half,4.686,1.162,.876],
    [-23.781,72.046,.066,4.263,1.622,.72]
  ]){
    const f=shz(s,z,a,0);
    const n=Math.ceil(w*d*1.338);
    planting.verge.push({s,z,angle:a,width:w,depth:d,pad:0});
    for(let j=0;j<n;j++){
      const t=TAU*.381966*j,r=Math.sqrt((j+.25)/n);
      const p=f.intrinsic(w*r*Math.sin(t)*.5,0,d*r*Math.cos(t)*.5);
      const kind=j<n*.381||rand()<.36?'shrub':'grass';
      const height=h*rand(.713,1.239)*(kind==='grass'?.624:1);
      const radius=height*GROVE[kind].radius/GROVE[kind].height;
      if(set.measure(p.x,p.z,2)<radius+.173)continue;
      const variant=kind==='shrub'&&j===3?2:Math.floor(2*rand());
      set.shrub(kind,p.x,p.z,height,rand(0,TAU),rand(.672,1.037),variant,radius+.091,181);
    }
  }
}

export function pearCourt(ctx){
  const {K,m,set}=ctx;
  // Centreline masks leave two triangular gaps where the outside
  // paving meets at a miter. Reserve the actual crosshead between
  // the two kerbs so grass roots cannot seed inside that joint.
  for(const [s,z,u,w] of edges)if(w)
    set.pit(s,z,Math.atan2(u,w),2*Math.abs(w),2*Math.hypot(u,w)-.074,0);
  // Retaining courses at the square ends of the paved bays. The two
  // long edges of each path already have these in the paving mesh.
  for(const [x,z,w,d] of [
    [-35.552,110.842,.088,1.658],[-70.491,107.417,.088,2.09],
    [-41.371,84.549,.088,3.636],[-32.745,94.173,.088,9.91]
  ]){
    K.set(shz(x,z));
    K.box(m.cinder,0,-.063,0,w,.134,d,{level:1,tone:.838});
  }
  set.fixture('bench',shz(-40.794,84.196,half),'pear-seat');
  shelter(ctx);
  beds(ctx);
  borders(ctx);
}

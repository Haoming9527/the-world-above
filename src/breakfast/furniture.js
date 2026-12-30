import { group, patch, put, sweep, tau } from './workshop.js';

const { cos, sin, sign, abs, pow, exp, PI } = Math;
const power = (a,k) => sign(a)*pow(abs(a),k);

// The row layout is [station, across, above, semiwidth, semiheight, tint].
// For vertical members across and above correspond to X and Z in plan.
// Local V follows the length of the original board, including through the tapers.
function spar(parent, mat, name, axis, rows, seed, powerK=1, n=20) {
  const arc=PI*Math.max(...rows.map(r=>r[3]+r[4]));
  const project=(l,a,b)=>axis==='Y'?[a,l,b]:axis==='X'?[l,b,a]:[b,a,l];
  const g=patch(n,rows.length-1,(u,v,i,j)=>{
    const [l,offset,above,sw,sh,shade=1]=rows[j];
    const a=offset+sw*power(sin(u*tau),powerK);
    const b=above+sh*power(cos(u*tau),powerK);
    return [...project(l,a,b),seed+arc*u,seed*.851+l,shade];
  },{wrap:true});
  // Split UVs on the sawn ends. A radial unwrap would squeeze all the grain
  // through the spindle axis and produce a pinwheel on exposed tenons.
  for(const end of [0,rows.length-1]){
    const [l,offset,above,sw,sh,shade=1]=rows[end];
    const cap=patch(n,1,(u,v)=>{
      const a=v*sw*power(sin(u*tau),powerK);
      const b=v*sh*power(cos(u*tau),powerK);
      return [...project(l,offset+a,above+b),seed+a*1.4,seed*.851+b,.78*shade];
    },{wrap:true,flip:end>0});
    put(parent,name+' / end grain',cap,mat);
  }
  return put(parent,name,g,mat);
}

// Oil penetrates further where the cut opens the fibres. Project the
// smoothed normal onto the direction of the grain. On an eased edge the
// uptake falls continuously to zero on the flat crown.
function cutEnds(g,axis) {
  const {normal,color}=g.attributes;
  for(let i=0;i<normal.count;i++){
    const end=normal.getComponent(i,axis)**2;
    const base=color.getX(i);
    color.setXYZ(i,base*(1-.23*end),base*(1-.296*end),base*(1-.364*end));
  }
}

// Pegs have a slightly domed end. Their grain differs from their hosts.
function pin(g,mat,x,y,z,tint=.44,r=.0046) {
  const rows=[[-.004,1,.7],[0,1,.6],[.0007,.87,.66],[.00095,.5,.82]];
  if(x<0) rows.reverse();
  spar(g,mat,'End of pegged tenon','X',rows.map(([a,w,k])=>[x+sign(x)*a,z,y,w*r,w*r,k*tint]),y*1.7,1,10);
}

const seatDatum=(x,z)=>.328+z*.087+.011*(x/.29)**2;
const backDatum=(x,y)=>-.304-(y-.658)*.253-.026*(1-(x/.29)**2);
function chairEnd(g,ash,s) {
  const seed=s<0?.673:.25;
  const make=(label,axis,rows,d,k,n)=>{
    const axisIndex=axis==='Y'?1:2;
    for (const r of rows) r[axisIndex]*=s;
    return spar(g,ash,label,axis,rows,seed+d,k,n);
  };
  for(const z of [.33,-.37]) {
    make('Felt foot','Y',[[0,.32,z,.013,.013,.087],[.0028,.32,z,.013,.013,.09]],.23,1,12);
  }
  make('Rising leg','Y',[
    [.0028,.32,.33,.013,.013,.7],[.0037,.32,.33,.0146,.0146],
    [.006,.32,.33,.0156,.0156],[.14,.316,.304,.0173,.0175],
    [.302,.312,.276,.0204,.0214],[.346,.311,.272,.0207,.0224],
    [.395,.311,.271,.0195,.0208],[.476,.312,.27,.018,.018],
    [.542,.312,.269,.0186,.0182],[.568,.312,.269,.020,.0193],
    [.575,.312,.269,.0203,.0199],[.576,.312,.269,.0196,.019]
  ],.05);
  make('Continuous reclined post','Y',[
    [.0028,.32,-.37,.013,.013,.68],[.0036,.32,-.37,.0146,.0146],
    [.006,.32,-.369,.0155,.0159],[.128,.315,-.307,.0186,.0225],
    [.205,.311,-.272,.0208,.0275],[.239,.309,-.258,.0219,.030],
    [.275,.307,-.247,.0229,.0305],[.311,.305,-.241,.0229,.0285],
    [.339,.304,-.24,.022,.025],[.365,.304,-.241,.0209,.0219],
    [.425,.305,-.253,.0189,.0187],[.523,.306,-.271,.0189,.0198],
    [.573,.306,-.283,.019,.0201],[.661,.305,-.305,.0179,.0184],
    [.77,.304,-.333,.016,.0165],[.818,.304,-.345,.0149,.0154],
    [.822,.304,-.346,.0148,.0153],[.824,.304,-.346,.0128,.0131,.91]
  ],.234);
  // Seat and arm stretchers broaden at the knees, where bending is largest.
  make('Sculpted knee rail','Z',[
    [-.282,.205,.31,.034,.011],[-.266,.231,.309,.05,.018],
    [-.251,.251,.308,.054,.0185],[-.228,.27,.307,.052,.021],
    [-.204,.282,.307,.042,.021],[-.17,.291,.307,.036,.021],
    [-.139,.298,.307,.032,.021],[0,.314,.308,.028,.020],
    [.123,.325,.31,.028,.02],[.214,.328,.311,.032,.02],
    [.248,.326,.311,.037,.021],[.276,.324,.311,.041,.021]
  ],.1,.54,16);
  make('Arm bridge','Z',[
    [-.279,.554,.306,.018,.0162],[-.216,.552,.305,.0171,.0165],
    [-.139,.552,.304,.0174,.0167],[.021,.555,.306,.0181,.017],
    [.149,.556,.309,.0196,.0173],[.217,.554,.311,.021,.018],
    [.252,.549,.312,.026,.018],[.272,.544,.312,.032,.018]
  ],.317,.62);
  // The arm is sawn from a single blank. Keep its grain straight as it
  // flares outward, then ease it over the rounded edge toward the palm.
  const sections=[
    [.016,-.009,0],[.008,-.009,1],[.004,-.008,1],[.0014,-.005,1],[0,-.001,1],
    [0,.005,1],[.0008,.0074,1],[.002,.0086,1],[.0036,.009,1],
    [.0036,.009,.81],[.0036,.009,.55],[.0036,.009,.342],[.0036,.009,.13],[.0036,.009,0]
  ];
  // Unroll the small radii in both directions. The palm end has a
  // vertical span where projecting only onto the top collapses a UV axis.
  const rise=sections.map(()=>0);
  for(let i=7;i>0;--i){
    const [a,b]=sections[i],[c,d]=sections[i+1];
    rise[i]=rise[i+1]+Math.hypot(a-c,b-d)+a-c;
  }
  const rest=patch(64,sections.length-1,(u,v,i,j)=>{
    const [cut,y,k]=sections[j];
    const [a,b]=gusset(i,.052-cut,.287-cut,.034-cut);
    const z=.06+k*b;
    const t=1/(1+exp(-17*(z-.065)));
    const x=s*(.305+.011*t)+a*k*(.593+.407*t);
    const shade=1-.089*exp(-((z-.217)**2)*147-((a+.014*s)**2)*820);
    // Through the exposed end, continue the slight rake of the growth rings.
    const side=sign(a)*Math.max(0,(abs(a)-.018)/(.034-cut));
    const end=sign(b)*Math.max(0,(abs(b)*k-.253)/(.034-cut));
    const grain=rise[j]*side+(.009-y)*.34*s*end*end;
    return [x,.576+.007*t+y,z,seed+x+grain,seed+z+rise[j]*end,shade];
  },{wrap:true});
  cutEnds(rest,2);
  put(g,'Palm rest',rest,ash);
  pin(g,ash,s*.3318,.332,.273);
  pin(g,ash,s*.3276,.29,-.24);
  pin(g,ash,s*.324,.557,-.28);
}

// Distribute vertices uniformly along the straight lengths and corner arcs.
// u increases clockwise in plan starting on the front edge.
function gusset(i,halfW,halfD,r) {
  const q=Math.floor(i/16)%4, t=i%16;
  const a=halfW-r,b=halfD-r;
  if(t<10) {
    const k=t/5-1;
    return [[a*k,halfD],[halfW,-b*k],[-a*k,-halfD],[-halfW,b*k]][q];
  }
  const angle=(q+(t-10)/6)*PI/2;
  const [x,z]=[[a,b],[a,-b],[-a,-b],[-a,b]][q];
  return [x+r*sin(angle),z+r*cos(angle)];
}

function pad(g,cloth,back,stitchMat) {
  const w=back?.284:.288, d=back?.143:.274;
  const r=back?.024:.053, t=back?.043:.064;
  // Profile moves from the underside up the boxed edge, compresses around
  // the sewn welt and turns inward across the loose upper panel.
  const rows=[
    [0,0,0],[.56,0,0],[1,-.021,0],[1,-.011,.012],[1,-.004,.078],
    [1,-.0007,.205],[1,.001,.409],[1,.0011,.578],
    [1,.0001,.617,.82],[1,.00045,.659,.9],[1,.001,.705],
    [1,-.0002,.801],[1,-.003,.889],[1,-.009,.952],[1,-.018,.987],
    [1,-.029,1],[.932,-.03,1],[.854,-.03,1],[.704,-.03,1],
    [.56,-.03,1],[.418,-.03,1],[.299,-.03,1],[.179,-.03,1],
    [.085,-.03,1],[0,0,1]
  ];
  function form(i,s,shift,h) {
    const [X,Z]=gusset(i,w+shift,d+shift,Math.max(.008,r+shift));
    const z=Z*s, az=z/d;
    // Wool batting pushes slightly over the frame between the posts.
    const belly=back?0:.014*exp(-((az+.08)**4)*6);
    const x=X*s*(1+belly/w), ax=x/(w+belly);
    const puff=Math.max(0,1-ax*ax)*Math.max(0,1-az*az);
    const strain=(.27+sin(8*ax+1.5)*sin(6*az)) *
      (sin(ax*24+az*16)+.45*cos(az*49-ax*23))*(1-puff);
    const indent=exp(-((ax+.09)**2*4.5+(az+.13)**2*6));
    const y=h*t+strain*h*.0011+(back?.006:.009)*puff*h-(back?.004:.015)*indent*h;
    if(back) {
      return [x,.658-.969*z+.245*y,backDatum(x,.658-.969*z)+.969*y];
    }
    return [x,seatDatum(x,z+.033)+y,z+.033];
  }
  const uvLengths=rows.map(([s,e,h])=>[s*(w+e),s*(d+e),h*t]);
  const geo=patch(64,rows.length-1,(u,v,i,j)=>{
    const [s,e,h,k=1]=rows[j];
    const [a,b]=gusset(i,uvLengths[j][0],uvLengths[j][1],Math.max(.008,r+e)*s);
    // Extend UVs across the gusset from the crown, along the bias.
    const over=.97*(t-h*t);
    return [...form(i,s,e,h),a*(1+over/w)+(back?0:1.0804),-b*(1+over/d),k];
  },{wrap:true});
  put(g,back?'Bow-backed lumbar pad':'Wool seat pad',geo,cloth);
  const lip=Array.from({length:65},(_,i)=>form(i,1,.00138,.637));
  put(g,'Turned piping',sweep(lip,.00185,7,{loop:true,color:.81}),cloth);
  // Thread stops just short of the piping. Metered UVs keep a full stitch on
  // each repeat even when the rail is seen edge-on.
  const strand=Array.from({length:65},(_,i)=>form(i,1,.00114,.505));
  const arc=[0];
  for(let i=1;i<=64;i++)arc.push(arc[i-1]+Math.hypot(...strand[i].map((x,j)=>x-strand[i-1][j])));
  const repeats=Math.round(arc[64]/.064);
  const seam=patch(64,1,(u,v,i)=>{
    const delta=.00135/t;
    return [...form(i,1,.00121,v===0?.505-delta:.505+delta),arc[i]/arc[64]*repeats,v];
  },{wrap:true});
  put(g,'Saddle stitch',seam,stitchMat);
}

export function buildChair({ash,cloth,stitches}) {
  const g=group(null,'Lian’s reading chair');
  chairEnd(g,ash,-1);
  chairEnd(g,ash,1);
  const ribs=[-.206,-.077,.061,.195,.277];
  for(let j=0;j<ribs.length;++j){
    const z=ribs[j],face=j===0||j===ribs.length-1;
    const rows=[];
    for(let i=0;i<=12;++i) {
      const k=i/6-1,x=k*.307;
      const depth=face?.025:.009;
      // House each end beneath the top of the knee rail. The high centre
      // bears on the pad while the ends disappear into the mortises.
      const tenon=abs(k)**7;
      const drop=(face?.004:.013)*tenon;
      rows.push([x,z,seatDatum(x,z)-depth+.0015-drop,face?.018-.004*tenon:.039,depth]);
    }
    spar(g,ash,'Curved seat lath','X',rows,.097+j*.31,.35,12);
  }
  for(const y of [.542,.772]){
    const rows=[];
    for(let i=0;i<=16;++i) {
      const x=(i/8-1)*.304;
      rows.push([x,backDatum(x,y)-.0068,y,.008,.015]);
    }
    spar(g,ash,'Bow support','X',rows,y,.56,12);
  }
  pad(g,cloth,false,stitches);
  pad(g,cloth,true,stitches);
  return g;
}

export const tableHeight=.46;
export function buildTable({oak}) {
  const g=group(null,'River oak table');
  const w=.575,d=.32;
  const profile=[
    [0,0,-.030],[w-.021,d-.021,-.030],[w-.016,d-.016,-.029],
    [w-.012,d-.012,-.027],[w-.003,d-.003,-.018],[w-.0007,d-.0007,-.014],
    [w,d,-.012],[w,d,-.004],[w-.0007,d-.0007,-.002],
    [w-.002,d-.002,-.0006],[w-.004,d-.004,0]
  ];
  const edgeLength=[0];
  for(let k=1;k<=9;k++) {
    const [a,,h]=profile[10-k], [b,,g]=profile[11-k];
    edgeLength.push(edgeLength[k-1]+Math.hypot(a-b,h-g));
  }
  const top=patch(128,profile.length-1,(u,v,i,j)=>{
    const [a,b,h]=profile[j],t=u*tau;
    const x=a*sin(t), z=b*cos(t);
    // Preserve the grain across the lip. Use arc distance for the rolled edge.
    const rise=j>0 && j<10 ? edgeLength[10-j] : 0;
    // At both sawn ends the annual rings cross the thickness on a bias.
    // Preserve the radial figure around the sides and the match to the crown.
    const rake=abs(sin(t))**5*(.62-.95*z);
    const U=rise ? (d-.004+rise)*cos(t)-h*rake : z;
    const V=rise ? (w-.004+rise*abs(sin(t))**5)*sin(t) : x;
    return [x,tableHeight+h,z,.486+U,.782+V,j>0&&j<7?.9:1];
  },{wrap:true});
  // Preserve the eased edge normal from a coplanar crown without blending
  // the whole crown down into the bevel.
  const normals=top.getAttribute('normal');
  for(let i=normals.count-129;i<normals.count;i++) normals.setXYZ(i,0,1,0);
  cutEnds(top,0);
  put(g,'Eased library top',top,oak);
  const crown=patch(128,1,(u,v)=>{
    const x=(w-.004)*(1-v)*sin(tau*u),z=(d-.004)*(1-v)*cos(tau*u);
    return [x,0,z,.486+z,.782+x];
  },{wrap:true});
  crown.userData.lmTop=[1.15,.64,0];
  put(g,'Bookmatched crown',crown,oak,0,tableHeight,0);
  for(const sign of [-1,1]){
    const x=.337*sign;
    const seed=sign>0?.21:.76;
    for(const side of [-1,1]) {
      const footX=.361*sign,footZ=.202*side;
      spar(g,oak,'Felt button','Y',[[0,footX,footZ,.0145,.0145,.065],[.0028,footX,footZ,.0145,.0145,.08]],seed,1,12);
      const rows=[
        [.0028,.361,.202,.0155,.0155,.86],
        [.004,.36095,.2019,.0165,.0165],[.009,.3606,.2013,.0168,.0168],
        [.21,.348,.177,.019,.02],[.31,.342,.164,.02,.022],
        [.36,.339,.158,.022,.024],[.39,.337,.154,.024,.028],
        [.41,.337,.152,.024,.028]
      ];
      for(const r of rows){r[1]*=sign;r[2]*=side;}
      spar(g,oak,'Trestle foot','Y',rows,seed+.141*side,.72,16);
    }
    const upper=[
      [-.219,.416,x,.008,.013],[-.217,.414,x,.013,.021],
      [-.211,.413,x,.017,.025],[-.179,.406,x,.024,.026],
      [-.154,.401,x,.029,.026],[-.119,.403,x,.027,.024],
      [-.082,.407,x,.023,.022],[0,.409,x,.021,.022]
    ];
    const arch=upper.concat(upper.slice(0,-1).reverse().map(([z,...a])=>[-z,...a]));
    spar(g,oak,'Trestle saddle','Z',arch,seed+.274,.43,16);
    for(const n of [-1,1])pin(g,oak,sign*.363,.402,.153*n,.58,.0053);
    pin(g,oak,sign*.359,.406,0,.66,.006);
  }
  spar(g,oak,'Housed stretcher','X',[
    [-.334,0,.404,.016,.023],[-.289,0,.404,.015,.023],
    [-.201,0,.408,.014,.019],[0,0,.41,.014,.017],
    [.201,0,.408,.014,.019],[.289,0,.404,.015,.023],[.334,0,.404,.016,.023]
  ],.603,.46,14);
  return g;
}

// Turned profiles are [radius, height, linear tint] in millimetres.
import * as T from 'three';
import {group, put, patch, pathLengths, tau} from './workshop.js';
import {inTile,TILE} from './finishes.js';
import {tableHeight} from './furniture.js';

const {sin,cos}=Math;
const {eggshell,tenmoku,mat}=TILE;
const saucer=[.088,-.13],cupOffset=[.00067,.008,-.00018];
export const teaPoint=[saucer[0]+cupOffset[0],tableHeight+cupOffset[1]+.055,saucer[1]+cupOffset[2]];
const clayProfile=[
  [0,3],[23,3],[25,2.45],[26,.58,.56],[26.4,0,.59],[30.5,0,.58],
  [31.7,1.29,.8],[32,3.27],[32.7,4.25],[37.9,7.83],
  [43.4,13.4],[48,20],[51.3,27],[53.4,34.8],[54.37,43],
  [54,51.2],[52.66,58.6],[50.48,65.46],[47,72.6],[44.2,77.8],
  [44.1,80.48],[44.4,82.7],[44.03,83.83],[43.2,84.27],
  [42.1,84.36],[41.43,83.89],[41.1,83.23,.82],[41,81.9,.6],
  [40.5,81.67,.34],[37.4,81.67,.3],[37.2,74,.15],[0,74,.1]
];

export function wheel(parent,material,name,tile,rows,sides=56,modify=null) {
  const lengths=pathLengths(rows);
  const field=patch(sides,rows.length-1,(u,v,i,j)=>{
    const t=tau*u;
    const [radius,y,tint=1]=rows[j];
    const [r,h,k,uv]=modify?modify(t,radius,y,tint,j,u,v):[radius,y,tint];
    return [r*sin(t)*.001,h*.001,r*cos(t)*.001,
      ...(uv??inTile(tile,u,lengths[j]/lengths[rows.length-1])),k];
  },{wrap:true});
  return put(parent,name,field,material);
}

// A very small residual eccentricity survives trimming and firing.
function stoneware(t,r,h,tint) {
  const a=.00265*sin(2*t+.021*h)+.00139*sin(5*t+.3);
  return [r*(1+a),h+Math.min(1,h*.06)*r*.0019*cos(t*3-.09*h),tint];
}

// The first rings of the added clay were pressed flat against the thrown
// body while still wet. Match their depth to the local shoulder curvature.
function attachmentDepth(x,h,yaw) {
  const i=clayProfile.findIndex(row=>row[1]>=h);
  const [r0,h0]=clayProfile[i-1], [r1,h1]=clayProfile[i];
  const r=r0+(h-h0)*(r1-r0)/(h1-h0);
  const [R]=stoneware(yaw+Math.asin(x/r),r,h,1);
  return Math.sqrt(R*R-x*x);
}

function pourer(parent,material,label,rows,yaw,fittedRows) {
  // A ring perpendicular to the local bore, returning inside at the lip.
  const lengths=pathLengths(rows.map(([z,h,r],j)=>[j<fittedRows?52+z:z,h,r]),
    (a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]));
  const g=patch(44,rows.length-1,(u,v,i,j)=>{
    const [z,h,r,tilt,k=1,oval=1]=rows[j];
    const a=cos(u*tau)*r*oval;
    const x=r*sin(u*tau),y=h-a*cos(tilt);
    const base=j<fittedRows?attachmentDepth(x,y,yaw):0;
    return [x*.001,y*.001,(base+z+a*sin(tilt))*.001,
      ...inTile(tenmoku,(yaw>0?30+128*u:184+86*u)/496,.045+.87*lengths[j]/340),k];
  },{wrap:true});
  const o=put(parent,label,g,material);
  o.rotation.y=yaw;
}

function cover(parent,material) {
  const rim=40.4;
  const base=83;
  const rise=11;
  // Loft from the outside in toward the little drilled vent. The centre of
  // each ring drifts so that the vent falls clear of the lid knob.
  const rows=[
    [37.6,78.8,0,.34],[38.8,78.8,0,.5],[39,79.4,0,.51],
    [39,81.6,0,.71],[40,81.65,0,.77],[40.35,82,0,.92],[rim,base,0,1],
    [39,0,.024],[36,0,.106],[32,0,.207],[28,0,.312],[24,0,.419],
    [20,0,.519],[16,0,.632],[11,0,.748],[7,0,.845],[3,0,.946],
    [1.55,0,.991,.87],[1.29,-.14,1,.79],[1.11,-.44,1,.44],
    [1.1,-3.2,1,.17],[1.31,-3.45,1,.28]
  ];
  const geo=patch(64,rows.length-1,(u,v,i,j)=>{
    const [r,h,t,k=1]=rows[j];
    const x=r*sin(u*tau)-14.6*t;
    const z=r*cos(u*tau)+15.3*t;
    const y=j<=6?h:base+rise*(1-(x*x+z*z)/(rim*rim))+h;
    return [x*.001,y*.001,z*.001,...inTile(tenmoku,.51+x/298,.745-z/298),k];
  },{wrap:true});
  put(parent,'Vented lid',geo,material);
  wheel(parent,material,'Lifting knob',tenmoku,[
    [0,91],[10.8,91],[10.3,93.18],[9.4,93.72],[7,94.2],[6.2,94.7],
    [5.6,95.6],[5.15,98.2],[5,103.8],[5.36,106],[6.93,108.29],
    [7.05,109],[6.4,109.93],[4.5,110.64],[2.2,111],[0,111.05]
  ],32,(t,r,y,k,j,u,v)=>[r,y,k,inTile(tenmoku,(306+64*u)/496,.12*v+.16)]);
}

function pot(parent,m) {
  const base=group(parent,'Side-handle teapot',-.093,tableHeight,-.107);
  wheel(base,m,'Reed trivet',mat,[
    [0,0],[63,0],[65,.52],[65.6,1.25],[65.48,2.7],[64,3.64],
    [61,3.84],[0,3.84]
  ],96,(t,r,y,k,j)=>{
    // Carry the radial weave around the bevel and over the narrow side.
    // A flat projection here would collapse its tangent at the equator.
    const s=[0,64,67.74,66.8,65.3,63.53,61,0][j];
    return [r*(1+.0028*sin(t*16)+.0018*cos(t*7)), y,k,
      inTile(mat,.5+.00723*s*sin(t),.5-.00723*s*cos(t))];
  });
  const body=group(base,'Tea clay',0,.00384,0);
  wheel(body,m,'Thrown body',tenmoku,clayProfile,72,
    (t,r,y,k,j,u,v)=>[...stoneware(t,r,y,k),inTile(tenmoku,u,.47+v*.52)]);
  cover(body,m);
  pourer(body,m,'Flared side handle',[
    [-.8,48,17.9,0,.49],[.03,48,17.9,0,.57],[.34,48,17.72,0,.65],
    [.53,48,17.41,0,.85],[.49,48,17.07,0,.91],[.45,48,16.78,0,.93],
    [.5,48,15.91,0,.95],[.76,48,14.9,0,1],[1.52,48,13.5,0],
    [2.03,48.31,12.06,.03],[57.61,49.29,9.65,.165],
    [61.5,50.37,8.51,.239],[67,51.8,8.89,.259],[75,54,10.6,.272],
    [85,56.86,13.67,.289],[99,61.12,18.6,.311],[102,62.11,19.36,.32],
    [103,62.4,19.08,.32],[103.31,62.5,18.34,.32],[103.1,62.39,17.6,.32,.8],
    [102.5,62.34,16.95,.319,.79],[97,60.4,15.28,.301,.63],
    [78,55,8.9,.26,.39],[67,51.8,6.3,.246,.28],
    [56,49.13,6.73,.2,.16],[51,48,8,.1,.08]
  ],.555,10);
  pourer(body,m,'Drawn pouring lip',[
    [-.78,47.3,16.7,0,.53,1.24],[.06,47.3,16.7,0,.62,1.24],
    [.36,47.3,16.57,0,.68,1.24],[.58,47.3,16.31,0,.85,1.24],
    [.53,47.3,16.03,0,.9,1.24],[.47,47.3,15.76,0,.94,1.24],
    [.6,47.3,14.8,0,1,1.24],[.84,47.3,14.12,0,1,1.24],
    [1.31,47.3,13.1,0,1,1.24],[57.8,50.3,12,.31,1,1.14],
    [61.8,55.15,11.2,.58,1,1.067],
    [65.82,62,9.36,.95],[70,69.6,7.65,.96],[76,76.84,6.39,.84],
    [82,82.24,6.01,.64],[87,85.58,6.38,.59],
    [88,86.18,6.76,.58],[88.92,86.68,6.62,.57],
    [89.22,86.84,6.05,.57],[88.99,86.72,5.45,.57,.85],
    [87.75,86,5.04,.58,.74],[82,82.24,4.7,.64,.62],
    [76,76.84,4.57,.84,.47],[70,69.6,5.31,.96,.29],[60,55,8,.67,.13],
    [49,48,10.9,.1,.13]
  ],-1.207,9);
}

function drinkingBowl(parent,m,tea) {
  const p=group(parent,'Bowl of tea',saucer[0],tableHeight,saucer[1]);
  wheel(p,m,'Warmed saucer',eggshell,[
    [0,4.1],[33,4.1],[34.3,3.64],[34.9,.5,.78],[35.55,0,.73],[39,0,.76],
    [39.7,.57],[39.8,3.04],[40.79,4.04],[49.5,5.57],[57.3,8.02],[64.5,11.32],
    [70,15.32],[71.23,16.55,.89],[71.5,17.65,.78],[71.22,18.44,.84],
    [70.17,18.67],[68.2,17.91],[62.45,14.81],[56.1,12.08],
    [49.86,10.47],[39.8,9.44],[33,9.4],[31.42,8.6],[29.7,8],[0,8]
  ],64,(t,r,y,k,j,u,v)=>{
    const [R,h]=stoneware(t,r,y,k);
    return [R,j>=24?y:h,k,inTile(eggshell,.5+R*sin(t)/151,.5-R*cos(t)/151)];
  });
  const body=group(p,'Glazed rim',...cupOffset);
  wheel(body,m,'Iron slip drinking cup',eggshell,[
    [0,4],[17,4],[18.3,3.5,.75],[19,.49,.59],[19.69,0,.52],
    [23.12,0,.55],[23.8,.62,.79],[24,3.66],[24.77,5.11],[28.55,6.97],
    [31,8.7],[33.1,11.4],[35.25,16.2],[36.78,22],[37.33,25.82],
    [37.9,29.2],[38.8,34.5],[39.43,40.22],
    [40.7,48.52],[41.6,54.4],[42,60.1],[42.63,63.1],[43.03,64.3,.9],
    [43.1,65.48,.56],[42.75,66,.49],[41.24,66.26,.52],
    [40.5,65.86,.68],[40.12,64.98],[39.58,61.71],[39.18,56.43,.98],
    [39.11,53.1,.82],[37.7,42.22,.8],[34,21,.73],[30.11,12.49,.58],[0,11,.36]
  ],64,(t,r,y,k,j,u,v)=>{
    const [R,h]=stoneware(t,r,y,k);
    const b=(1.13+.125*sin(5*t)*cos(h*.327));
    return [R,h,(j===23||j===24)?[.39*b,.204*b,.102*b]:k];
  });
  wheel(body,tea,'Tea meniscus',eggshell,[
    [39.53,55.97,1.76],[39.07,55.77,[2.54,3.28,2.61]],[38.71,55.36,[2.88,4.28,3.11]],
    [37.86,55.06,[2.65,3.56,2.91]],[35.65,55,[1.79,2.11,1.88]],
    [30,55,1.13],[24,55,.83],[0,55,.71]
  ],64);
  for(const [t,r,d] of [[-1,.73,37.98],[-.961,.46,38.17],[-.88,.57,38.08],[-.847,.34,38.19],
    [-.817,.39,38.22],[-.76,1.02,37.62],[-.714,.38,38.25],[-.60,.56,38.07],[.56,.74,37.91],
    [.64,.46,38.14],[.71,.72,37.97]]) {
    const o=wheel(body,tea,'Bubble',eggshell,[
      [r,0,.84],[.873*r,.34*r,1.18],[r*.54,r*.56,2.05],[0,r*.68,2.56]
    ],9);
    o.position.set(sin(t)*d*.001,.055034,cos(t)*d*.001);
  }
}

export function serveTea(table,{pottery,tea}) {
  pot(table,pottery);
  drinkingBowl(table,pottery,tea);
  return new T.Vector3(...teaPoint);
}

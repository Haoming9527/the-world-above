import {mix,smooth} from '../base/space.js';
import {shz,crossZ,eastCentre,axis,pi,half} from './paving.js';
import {flag} from './stoop.js';

const pine='Pine Prospect',green='Orchard Green',hollow='Willow Hollow';
const slope='Lower Orchard',pools='Bathers Walk',old='Old Survey';
const H=.058;
const width=(a,b)=>t=>mix(a,b,smooth(.08,.92,t));

// A pair of former utility lines cut through the made ground at Pine
// Prospect. The surge-tank pit is now the court of the Falling Minute.
// The bench bays and three entrances sit at the original level datum.
export function trails(ctx){
  const {ways}=ctx;
  const {along:z,across:x,ribbon,path,patches}=ways;
  const first=patches.length;
  const Y=crossZ+4.362;
  z(pine,-134,Y,102,3.32,'trail',.08,H,
    {height:(t,s,d)=>mix(.08,H,smooth(Y,74,d)),step:1.127});
  path(pine,[[-144,112],[-152,112],[-160,110.454],[-167.666,105.33],
    [-171.013,97.521],[-172.76,87],[-173,77],[-173,Y,.08]],3.32,'trail',
    {h:H,step:1.094,samples:28,start:[0,1.66],end:[-1.66,0]});
  x(pine,-124,-107,112,3.32,'trail',H);
  path(pine,[[-107,112],[-100,111.37],[-91,108.472],[-82.001,105.985],
    [-78.623,103.562],[-76.93,99.128,.08]],3.32,'trail',
    {h:H,step:1.075,samples:16,start:[0,-1.66],end:[-1.66,0]});
  path(old,[[-111.64,113.66],[-110.581,118.543],[-103.482,122.37],
    [-95.761,123.817],[-89.141,126],[-76.616,127.116],[-64.814,129.753],
    [-50,131.367],[-39.271,134.571],[-29.472,136.667],[-21.818,141.077],
    [-18.327,142.162],[-16.94415,141.94298],[-15.69666,141.30735],[-14.70665,140.31734],[-14.07102,139.06985],[-13.852,137.687,.08]],
    width(2.92,3.608),'soil',{h:H,samples:47,step:1.141,start:[1.46,0],end:[-1.804,0]});
  path(green,[[34.152,123.478,.08],[34.22,128.188],[37.711,132.949],[47.213,135.604],
    [55.109,135.632],[64,135.58]],width(3.54,3.116),'trail',
    {h:H,start:[1.77,0],end:[0,-1.558],samples:19,step:1.1});
  x(green,64,85,135.58,3.116,'trail',H);
  z(green,77.012,125.09,134.022,2.931,'lane',.08,H);
  path(hollow,[[85,135.58],[93.318,136.305],[99.879,140.677],
    [108.181,144.147],[128.592,145.796],[140.328,146.082],[153.886,143.531],
    [160.113,137.761],[161.763,129.198],[162.229,120.402],[158.464,112.382],
    [151.737,105.127],[146.863,103.773],[141.848,103.773,.08]],width(3.116,3.776),'trail',
    {h:H,start:[0,-1.558],end:[0,1.888],samples:54,step:1.081});
  // The old street is slightly lower at the point where the bridge
  // departs. The surface meets both cheeks along the actual rake.
  const slopeZ=(eastCentre(139.964)-4.3/axis[0]+2*axis[1]/axis[0]-34)/(139.964-143);
  const grid=3.16;
  const t=(145+grid*.5/slopeZ);
  path(pools,[[169,4,.012],[172.723,4.04,.057],[176.383,6.571,.08],
    [177.019,13.778],[175.243,19.583],[172.343,28.214],[166.034,33.254],
    [155.716,35.264],[149.301,35.58],[t,35.58]],width(3.12,grid),'lane',
    {start:[0,-1.56],end:[grid*.5/slopeZ,grid*.5],step:.926,samples:26});
  x(pools,116.656,141,32.15,3.7,'court',.08,.08,
    {height:(t,s,z)=>.08+.212*(34-z)/6.24*smooth(136.9,141,s),step:.352});
  z(pools,118.302,6.9,30.3,3.292,'lane',.08,.08,
    {height:(t,s,z)=>.08+.212*(s-115)/7.696*(1-smooth(6.9,11.2,z)),step:.352});
  const g=(5.226-2.855)/29.7;
  ribbon(pools,[143,-39.972+7*g,2.016,2.016*g,.08],[143,-26,2.016,0,.012],'lane',{
    height:(u,s)=>mix(.08-.053*(s-136)/29.7,.012,u),step:.768});
  // The court is drawn after the lots. Attach the back door of Pool Road
  // to this curb for both the itinerary and the independent survey.
  const door=ctx.lanes?.connections.find(q=>q.name==='Pool Road');
  if(door&&!door.support){
    const [x,y]=door.p1;
    door.support=patches.slice(first).find(rec=>x>=rec.a&&x<=rec.b&&y>=rec.c&&y<=rec.d&&Number.isFinite(rec.grade(x,y)));
  }
  return {first,last:patches.length};
}

export function leads(ctx){
  for(const [type,s,z,a,name,h=H] of [
    ['bench',-136.5715,92.46,half,'arrival'],
    ['bench',-131.4285,81.343,-half,'pines'],
    ['bench',-116.153,109.4285,0,'survey'],
    ['bench',66.282,138.0495,pi,'linden'],
    ['bench',81.823,133.1105,0,'crossing'],
    ['bench',-82.221,68.2195,pi,'nursery',.08],
    ['bench',115.7445,16.876,half,'swimmers',.08],
    ['bench',132.277,29.3885,0,'pool',.08]
  ])flag(ctx,type,shz(s,z,a,h),'garden-'+name,'Garden seat');
}

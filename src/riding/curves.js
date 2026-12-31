import {CatmullRomCurve3,Color,MathUtils,Vector3} from 'three';
import {F,PI,TAU,X,between,shift,sides,v3} from '../cycles/workshop.js';
import {BB} from '../cycles/drive.js';
import {joints} from '../civic/articulation.js';
import {hideColor} from './saddle.js';

const bar=[0,1.056,.164],pivot=[0,1.024,.168+.282*.364];
const head=y=>[0,y,.168+(y-.742)*.364],axis=v3([0,1,.364]).normalize().toArray();
const z=-.092,grip=z-.145;
// Height, width, depth, bend radius, wire radius. The folding handle,
// grips, uprights and the two rubber buffers retain their old contact points.
const rails=[
  [.761,.317,.227,.025,.0047],
  [.889,.359,.261,.040,.0033],
  [.974,.387,.282,.046,.0055]
];
const bail=[[-.194,.94,z],[-.202,.945,z-.034],[-.193,.983,grip+.022],
  [-.157,.99,grip],[-.12,.991,grip],[.12,.991,grip],[.157,.99,grip],
  [.193,.983,grip+.022],[.202,.945,z-.034],[.194,.94,z]];

function hose(s){
  const pin=shift(between([s*.218,1.083,.223],[s*.307,1.103,.322],-.055),s*.014,-.014,-.041);
  return [pin,shift(pin,-s*.029,-.024,-.043),[s*.137,.964,.112],
    [s*.083,.893,.119],[s*.044,.837,.180],shift(head(.849),s*.026)];
}
export function hoseShare(x,y,z){
  const run=Math.hypot(Math.abs(x)-.032,y-.844,z-.198);
  return Math.round(255*(1-MathUtils.smoothstep(run,.034,.234)));
}

// Identify the pressed sleeves by their ring seats independently of the
// extra courier braces. The battery gasket follows the head forging.
const runs=new WeakMap();
function frameRuns(g){
  const {position:p,uv}=g.attributes;
  if(runs.has(p))return runs.get(p);
  const seats=[[.742,0,.033],[.903,-.017,.03186],[.941,-.011,.0305],[.742,-.006,.034],[.974,-.0025,.0178]];
  const starts=seats.map(([y,h,r])=>[y+h*axis[1]-r*axis[2],head(y)[2]+h*axis[2]+r*axis[1]]);
  const found=[];
  for(let i=0;i<p.count&&found.length<starts.length;i++){
    if(Math.abs(p.getX(i))>.00001)continue;
    const [y,z]=starts[found.length];
    if(Math.abs(y-p.getY(i))<.00001&&Math.abs(z-p.getZ(i))<.00001)found.push(i);
  }
  if(found.length!==starts.length)throw Error('Refresh upper frame ring seats');
  const [body,band,cap,end,collar]=found;
  let cover=body;
  while(cover<band&&uv.getX(cover)<.25&&uv.getY(cover)>.75)cover++;
  const spans={body,cover,band,cap,end,collar};
  runs.set(p,spans);
  return spans;
}

// Read the brightest unoccluded samples of the two original paints
// once per borrowed bicycle. All six finishes share the vertex buffers.
export function matchFramePaint(material,g){
  const {body,cover,band,cap}=frameRuns(g),paint=g.attributes.color;
  function sample(a,b){
    const color=new Color(0,0,0);
    for(let i=a;i<b;i++){
      // Lower tubes carry a separate deposit of road dust.
      if(g.attributes.position.getY(i)<.55)continue;
      color.r=Math.max(color.r,paint.getX(i));
      color.g=Math.max(color.g,paint.getY(i));
      color.b=Math.max(color.b,paint.getZ(i));
    }
    return {value:color};
  }
  const enamel=sample(body,cover),stripe=sample(band,cap),hide=hideColor(g);
  const key=material.customProgramCacheKey(),before=material.onBeforeCompile;
  material.customProgramCacheKey=()=>key+'-frame-paint-2';
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.uFrameEnamel=enamel;
    shader.uniforms.uFrameStripe=stripe;
    shader.uniforms.uSaddleHide=hide;
    shader.vertexShader='uniform vec3 uFrameEnamel, uFrameStripe, uSaddleHide;\n'+shader.vertexShader.replace(
      '#include <color_vertex>',`#include <color_vertex>
      if(skinIndex.w==4.)vColor.rgb*=uFrameEnamel;
      if(skinIndex.w==5.)vColor.rgb*=uFrameStripe;
      if(skinIndex.w==6.)vColor.rgb*=uSaddleHide;`);
  };
}

// Retain the shared fleet buffers. Locate tube starts at the first UV
// corner by backing out the radius along their actual packed normals.
// Only the ridden mesh's close index list omits these complete strips.
export function coarseCurves(g,parts,courier){
  const {position:p,normal:n,uv}=g.attributes,remove=new Uint8Array(p.count);
  const k=parts.findIndex(x=>x[1]==='steer'),first=parts[k][0],end=parts[k+1][0];
  const {body,cover,band,end:lowerRace,collar}=frameRuns(g);
  // Replace the cap and rubber lip up to the two original captive bolts.
  let fastener=cover;
  while(fastener<band&&!(uv.getX(fastener)>.25&&uv.getX(fastener)<.5&&uv.getY(fastener)>.75))fastener++;
  remove.fill(1,body,fastener);
  remove.fill(1,band,lowerRace);
  const corner=(i,u)=>Math.abs((1024*uv.getX(i))%256-u)<.02&&Math.abs((1024*uv.getY(i))%256-u)<.02;
  let collarEnd=collar+1;
  while(collarEnd<end&&!corner(collarEnd,12))collarEnd++;
  remove.fill(1,collar,collarEnd);
  function strips(from,to,targets){
    for(let i=from;i<to;i++){
      if(!corner(i,12))continue;
      for(const [[x,y,z],r] of targets){
        if(Math.abs(p.getX(i)-r*n.getX(i)-x)>.00001||
           Math.abs(p.getY(i)-r*n.getY(i)-y)>.00001||
           Math.abs(p.getZ(i)-r*n.getZ(i)-z)>.00001)continue;
        const start=i;
        while(i<to&&!corner(i,244))i++;
        if(i===to)throw Error('Incomplete cycle tube');
        remove.fill(1,start,i+1);
        break;
      }
    }
  }
  // The steering group begins with the post, its extension and pivot.
  let count=0;
  for(let i=first;i<end;i++)if(corner(i,12)&&++count===4){
    remove.fill(1,first,i);
    break;
  }
  strips(first,end,[[bar,.0117],...sides.map(s=>[hose(s)[0],.0028])]);
  if(courier){
    strips(cover,band,sides.map(s=>[shift(head(.883),s*.015),.010]));
  }else{
    // The steering group ends with two rounded cases and the live LCD
    // quad. The final basket plate and its label are tilted to match the
    // uprights. Only the plate carries a new label, the LCD is untouched.
    const box=6*4*4;
    remove.fill(1,end-4-2*box,end-4);
    remove.fill(1,p.count-box-4);
    const tubes=rails.map(([y,w,d,r,radius])=>[[w/2-r,y,z-d/2],radius]);
    strips(parts.at(-1)[0],p.count,[...tubes,[bail[0],.004]]);
  }
  return remove;
}

// Spend stations on the bends rather than dividing the whole perimeter
// evenly. Keep the true tangent at each end of the straight sections.
function outline(w,d,r,steps){
  const path=[];
  let distance=0;
  for(let k=0;k<4;k++)for(let j=0;j<=steps;j++){
    const a=(k-1+j/steps)*TAU/4,nx=Math.cos(a),nz=Math.sin(a);
    const x=(k<2?1:-1)*(w/2-r)+r*nx,z=(k===0||k===3?-1:1)*(d/2-r)+r*nz;
    if(path.length)distance+=Math.hypot(x-path.at(-1).x,z-path.at(-1).z);
    path.push({x,z,nx,nz,u:distance});
  }
  const length=distance+w-2*r;
  for(const p of path)p.u/=length;
  path.push({...path[0],u:1});
  return path;
}

function hoop(g,[y,w,d,r,wire]){
  const path=outline(w,d,r,12),first=g.count,slices=16;
  for(let j=0;j<=slices;j++){
    const v=j/slices,angle=v*TAU,c=Math.cos(angle),s=Math.sin(angle);
    for(const p of path)g.point(F.black,p.x+wire*c*p.nx,y+wire*s,z+p.z+wire*c*p.nz,
      c*p.nx,s,c*p.nz,p.u,v);
  }
  g.join(path.length-1,slices,first,true);
}

// A shallow moulded housing with rolled edges. At grazing angles the
// bevel has a continuously varying normal right up to the flat face.
function housing(g,finish,center,w,h,d,r,fillet){
  const path=outline(w,d,r,7),first=g.count,c=Math.cos(.63),s=Math.sin(.63);
  const project=(x,y,z,nx,ny,nz,u,v)=>g.point(finish,x,center[1]+c*y-s*z,center[2]+s*y+c*z,
    nx,c*ny-s*nz,s*ny+c*nz,u,v);
  for(const side of sides)for(let j=0;j<=4;j++){
    const a=(j/4+(side<0?-1:0))*TAU/4,up=Math.sin(a),out=Math.cos(a);
    const y=side*(h/2-fillet)+fillet*up,offset=fillet*(out-1);
    for(const p of path)project(p.x+p.nx*offset,y,p.z+p.nz*offset,
      p.nx*out,up,p.nz*out,p.u,y/h+.5);
  }
  g.join(path.length-1,9,first,true);
  for(const side of sides){
    const start=g.count;
    project(0,side*h/2,0,0,side,0,.5,.5);
    for(const p of path){
      const x=p.x-p.nx*fillet,z=p.z-p.nz*fillet;
      project(x,side*h/2,z,0,side,0,x/w+.5,.5-side*z/d);
    }
    for(let j=1;j<path.length;j++)g.triangle(start,start+j,start+j+1,side>0);
  }
}

// Subdivide the chord with the largest sag. Long, straight portions and
// the concealed ends of the fittings leave room for tighter bends within
// the same 16-bit draw. The original spline and chart coordinates survive.
const divisions=256;
function stations(paths,count,stops=[0,divisions]){
  const line=new Vector3(),v=new Vector3();
  function segment(a,b){
    let peak=-1,split;
    for(const points of paths){
      line.subVectors(points[b],points[a]);
      const scale=1/line.lengthSq();
      for(let i=a+1;i<b;i++){
        v.subVectors(points[i],points[a]);
        const error=v.addScaledVector(line,-MathUtils.clamp(v.dot(line)*scale,0,1)).lengthSq();
        if(error>peak){peak=error;split=i}
      }
    }
    return {a,b,peak,split};
  }
  const spans=stops.slice(1).map((b,i)=>segment(stops[i],b));
  while(spans.length<count-1){
    let k=0;
    for(let i=1;i<spans.length;i++)if(spans[i].peak>spans[k].peak)k=i;
    const {a,b,split}=spans[k];
    spans.splice(k,1,segment(a,split),segment(split,b));
  }
  return [...spans.map(s=>s.a),stops.at(-1)];
}

function sweep(g,finish,path,radius,count,rings,ends){
  const curve=new CatmullRomCurve3(path.map(v3));
  const centers=curve.getSpacedPoints(divisions),indices=stations([centers],count,ends);
  const {normals,binormals}=curve.computeFrenetFrames(divisions,false);
  const n=new Vector3(),first=g.count;
  for(const i of indices){
    const p=centers[i];
    for(let k=0;k<=rings;k++){
      const angle=TAU*k/rings;
      n.copy(normals[i]).multiplyScalar(-Math.cos(angle)).addScaledVector(binormals[i],Math.sin(angle));
      g.point(finish,p.x+radius*n.x,p.y+radius*n.y,p.z+radius*n.z,n.x,n.y,n.z,i/divisions,k/rings);
    }
  }
  g.join(rings,count-1,first,true);
}

// Evaluate the concentric tube, gasket and enamel directly. Normals
// follow the taper at the head independently of the spacing of the rings.
function frameSurface(path,radius,t){
  const q=path.getPoint(t),d=path.getTangent(t);
  const w=MathUtils.clamp((t-.86)/.14,0,1);
  const r=radius-.013*w*w*(3-2*w);
  const slope=w>0&&w<1?.013*6*w*(1-w)/(.14*path.getPoint(t+.0001).distanceTo(path.getPoint(t-.0001))/.0002):0;
  const scale=1/Math.hypot(1,slope);
  return (a,h=0)=>{
    const x=Math.sin(a),y=-Math.cos(a)*d.z,z=Math.cos(a)*d.y;
    return [x*(r+h),q.y+y*(r+h),q.z+z*(r+h),x*scale,(y+slope*d.y)*scale,(z+slope*d.z)*scale];
  };
}

function battery(g,path,radius){
  const cols=28,rows=16,first=g.count;
  const across=t=>.5-.5*Math.cos(PI*t);
  function cover(u,v,s,offset){
    const width=(1-.084*s),x=u*2-1;
    const edge=.022*Math.abs(x*width)**3;
    const t=.562+edge+(.348-2*edge)*(.009*s+(1-.018*s)*v);
    // Ease into the straight edge with a vertical tangent. The short
    // radius is inside the blank's original half-width at both ends.
    const k=Math.max(0,(Math.abs(x)-.89)/.11);
    const theta=.569*width*(x+Math.sign(x)*.11*k*k*(1-k));
    return frameSurface(path,radius,t)(theta,offset);
  }
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=across(i/cols),v=j/rows;
    g.point(F.enamel,...cover(u,v,1,.00255),u,v);
  }
  g.join(cols,rows,first);
  // A rolled gasket meets the cover along its perimeter. Remove the
  // former full backing face just 0.18 mm below the enamel.
  for(const end of [0,1])for(const side of [false,true]){
    g.patch(F.matte,side?rows:cols,3,(u,_v,_i,j)=>{
      const [s,h]=[[1,.00255],[.76,.00237],[0,.0021],[0,-.0006]][j];
      return cover(side?end:across(u),side?u:end,s,h).slice(0,3);
    },{flip:side?!!end:!end});
  }
}

export function downTube(g,courier){
  g.section(joints.frame);
  const path=new CatmullRomCurve3([shift(BB,0,.005,.017),[0,.301,.586],[0,.355,.521],
    [0,.579,.36],head(.83)].map(v3));
  const first=g.count,radius=courier?.036:.041;
  const profile=Array.from({length:divisions+1},(_,i)=>frameSurface(path,radius,i/divisions));
  const edges=[0,PI,PI/2].map(a=>profile.map(point=>v3(point(a))));
  // The first 26/256 of the spline lie inside the bottom bracket.
  const knots=stations(edges,32,[26,64,128,141,146,192,218,235,256]);
  for(const i of knots)for(let k=0;k<=48;k++){
    const u=k/48,t=i/divisions,a=TAU*(u-.5);
    const shade=(.51+.49*MathUtils.smoothstep(t,.035,.21))*(1-.48*MathUtils.smoothstep(t,.85,.98));
    const lip=MathUtils.smoothstep(t,.55,.57)*(1-MathUtils.smoothstep(t,.887,.916))*
      (1-MathUtils.smoothstep(Math.abs(a),.52,.69));
    g.point(F.body,...profile[i](a),u,t,shade*(1-.54*lip));
  }
  g.join(48,knots.length-1,first);
  battery(g,path,radius);
  if(courier)for(const side of sides){
    const brace=[shift(head(.883),side*.015),[side*.016,.802,.346],
      [side*.022,.651,.528],[side*.021,.611,.673],[side*.015,.588,BB[2]+.301*(.588-BB[1])]];
    sweep(g,F.body,brace,.010,26,24);
  }
}

// Unwrap the metal by profile length. Equal rows stretched a tiny
// section of the brushed swatch across the entire pivot crown.
function turned(g,finish,p,dir,profile,n){
  const lengths=[0];
  for(let i=1;i<profile.length;i++)lengths.push(lengths[i-1]+Math.hypot(
    profile[i][0]-profile[i-1][0],profile[i][1]-profile[i-1][1]));
  g.turn(finish,p,dir,profile,n,PI,PI+TAU,(u,_v,_i,j)=>[u,lengths[j]/lengths.at(-1)]);
}

function headset(g){
  g.section(joints.frame);
  // A continuous forging replaces the overlapping pressed sleeves.
  // Retain the fork crown, grommets and carrier mounting points.
  turned(g,F.body,head(.825),axis,[[-.0885,.033],[-.074,.0329],[-.064,.033],[-.054,.0342],
    [-.036,.037],[-.020,.038],[-.006,.0383],[.004,.038],[.017,.0373],
    [.032,.036],[.046,.0342],[.059,.032],[.068,.0306],[.076,.0295],[.118,.028]],64);
  turned(g,F.detail,head(.903),axis,[[-.017,.0302,.62],[-.017,.0313,.78],[-.01675,.03172],
    [-.0162,.03186],[.016,.03064],[.01665,.03044],[.017,.0299],[.017,.0284,.65]],64);
  // Dust skirt, tapered bearing cover and faced washer sit on the
  // stationary head. The quill turns with the handlebars.
  turned(g,F.rubber,head(.941),axis,[[-.012,.0283],[-.012,.0301],[-.0116,.03055],
    [-.0103,.03055],[-.0101,.0296]],56);
  turned(g,F.black,head(.941),axis,[[-.0105,.0294],[-.0102,.03015],[-.0096,.03048],
    [-.0088,.03045],[.0075,.0276],[.0091,.0271],[.01015,.02649],
    [.0108,.02565],[.011,.0244],[.011,.0214,.63]],64);
  turned(g,F.steel,head(.953),axis,[[-.002,.0209],[-.002,.0219],[.0018,.0219],
    [.00264,.02156],[.003,.0208],[.003,.0176,.71],[.0026,.0166,.49]],64);
}

export function steeringCurves(g){
  headset(g);
  g.section(joints.steer);
  // Put the swatch seams under the stem, out of the crown highlight.
  function tube(finish,a,b,r0,r1){
    const dir=v3(b).sub(v3(a)),length=dir.length();
    const profile=[[0,r0,.45],[.019,r0+(r1-r0)*.019/length,.72],
      [.030,r0+(r1-r0)*.030/length],[length*.78,r0+(r1-r0)*.78],[length,r1,.48]];
    turned(g,finish,a,dir.toArray(),profile,60);
  }
  tube(F.black,[0,.931,.168+.189*.364],pivot,.016,.018);
  turned(g,F.steel,head(.974),axis,[[-.0025,.0166],[-.0025,.01745],[-.0021,.0178],
    [.0021,.0178],[.0025,.01745],[.0025,.0166]],48);
  tube(F.enamel,shift(pivot,0,.004,-.008),bar,.0188,.016);
  const left=[[-.0215,.0156,.54],[-.0215,.0224],[-.02133,.02343],[-.02086,.02427],
    [-.02019,.02491],[-.01944,.02525],[-.0187,.0254],[-.0178,.0254,.66],
    [-.01755,.02586],[-.0167,.026],[-.009,.026]];
  const right=left.map(([x,r,a])=>[-x,r,a]).reverse();
  turned(g,F.black,pivot,X,[...left,...right],76);
  // Keep the polished tube distinct from the ring clamps, ferrules and
  // lever pivots sharing this steel swatch and the steering joint.
  const brushed={...F.steel,palette:5};
  for(const side of sides){
    const a=[side*.218,1.083,.223],b=[side*.307,1.103,.322];
    sweep(g,brushed,[bar,[side*.092,1.057,.162],[side*.158,1.067,.175],a,between(a,b,.11)],.0117,25,40,[16,237]);
    sweep(g,F.matte,hose(side),.0028,53,10);
  }
}

export function marketCurves(g){
  g.section(joints.steer);
  const meter=[0,1.083,.195];
  housing(g,F.enamel,meter,.077,.023,.073,.0055,.0026);
  housing(g,F.black,shift(meter,0,.009,.0066),.070,.006,.067,.0034,.0012);
  g.section(joints.fork);
  for(const rail of rails)hoop(g,rail);
  sweep(g,F.steel,bail,.004,70,14);
}

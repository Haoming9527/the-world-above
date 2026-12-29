import * as T from 'three';
import {mix} from '../../../base/space.js';

// Wrought copper tube, 48 mm outside diameter. A drawn return enters a
// shouldered bronze bush. The wall supports are socketed through the
// cap. On the open steps a smaller version lands on the upper steel tie.
const radius=.024,elbow=.074,inset=.122;
const bronze=0xe0ad6e,casting=0x9d7145,seal=0x3b3329,post=0x345c53;
const tau=2*Math.PI;
const V=T.Vector3,colour=new T.Color(),P=new V();
export const coping=.892,tie=.914;

function pin(layer,p,u,v,c){
  layer.p.push(p.x,p.y,p.z);
  layer.uv.push(u,v);
  colour.setHex(c);
  layer.colors.push(colour.r,colour.g,colour.b);
}
function zip(layer,start,before,n,wrap=true){
  for(let i=0;i<n;i++){
    const j=wrap?(i+1)%n:i+1;
    layer.index.push(before+i,start+i,before+j,before+j,start+i,start+j);
  }
}

// The foot, gasket, swaged stem and socket are one turned section. The
// first ring is set into the enamel rather than resting on the paint.
function fixing(r,layer,t,q,base,top,grade,terminal,stair){
  const seat=stair?tie:base;
  const foot=stair?(terminal?.043:.03):terminal?.061:.047;
  const section=terminal?[
    [-.006,foot-.003,seal],[.004,foot,seal],[.007,foot,casting],
    [.013,foot-.003,casting],[.015,.032,casting],[.022,.03,casting],
    [.024,.024,bronze],[.023,.011,seal]
  ]:[
    [-.006,foot,seal],[.008,foot,casting],[.015,.018,post],
    [top-seat-.033,.015,post],[top-seat-.029,.024,casting],
    [top-seat-.007,.021,casting]
  ];
  function turn(x,z,profile,sides,band){
    let old=-1;
    for(const [height,rad,c] of profile){
      const start=layer.p.length/3;
      for(let k=0;k<sides;k++){
        const a=tau*k/sides,at=x+rad*Math.cos(a);
        r.point(at,z+rad*Math.sin(a),seat+grade(at)+height,P);
        pin(layer,P,at,band+.073+height,c);
      }
      if(old>=0)zip(layer,start,old,sides);
      old=start;
    }
  }
  turn(t,q,section,terminal?14:8,10);
  if(terminal&&!stair){
    for(let k=0;k<4;k++){
      const angle=(k+.5)*Math.PI*.5;
      turn(t+.047*Math.cos(angle),q+.047*Math.sin(angle),[
        [.012,.0061,seal],[.016,.0061,seal],[.02,.0047,bronze],[.021,.0009,bronze]
      ],7,11);
    }
  }
}

function centreline(rows,t0,t1,grade,top,seat){
  const path=[];
  function add(t,y,zone=false){
    path.push({t,y:grade(t)+y,zone});
  }
  add(t0,seat+.011,true);
  for(let i=0;i<=8;i++){
    const a=Math.PI*i/16;
    add(t0+elbow*(1-Math.cos(a)),top-elbow+elbow*Math.sin(a),true);
  }
  for(const t of rows)if(t>t0+elbow+.001&&t<t1-elbow-.001)add(t,top);
  for(let i=0;i<=8;i++){
    const a=Math.PI*i/16;
    add(t1-elbow+elbow*Math.sin(a),top-elbow+elbow*Math.cos(a),true);
  }
  add(t1,seat+.011,true);
  return path;
}
export function handrail(b,material,station,rows,grade=()=>0,stair=false){
  const layer=b.layers.get(material),r=b.r;
  const seat=stair?tie:coping+.061,top=stair?1.032:1.091;
  const t0=rows[0]+inset,t1=rows.at(-1)-inset;
  const path=centreline(rows,t0,t1,grade,top,seat);
  const tally=b.grip??(b.grip={length:0,returns:0,anchors:0,gap:Infinity,spacing:0,surveys:[]});
  for(const knot of path){
    knot.p=new V();r.point(knot.t,station,knot.y,knot.p);
  }
  const T1=new V(),N1=new V(),B1=new V(),delta=new V(),normal=new V();
  let old=-1,distance=0;
  const sides=14;
  // Place one seam underneath. All ring normals are analytic, including
  // the duplicated UV seam, so the highlight continues around the elbow.
  const directions=b.tubeNormals??(b.tubeNormals=[]);
  const interval=t1-t0;
  const spans=Math.ceil(interval/1.723);
  const spacing=interval/spans;
  const splices=Math.max(1,Math.round(interval/4.4));
  const pitch=interval/splices;
  const start=layer.p.length/3;
  for(let j=0;j<path.length;j++){
    const {t,p,y}=path[j];
    if(j)distance+=p.distanceTo(path[j-1].p);
    T1.set(0,0,0);
    if(j)T1.add(delta.subVectors(p,path[j-1].p).normalize());
    if(j+1<path.length)T1.add(delta.subVectors(path[j+1].p,p).normalize());
    T1.normalize();
    r.point(t,station+.024,y,N1);
    N1.sub(p);
    B1.crossVectors(N1,T1).normalize();
    N1.crossVectors(T1,B1).normalize();
    const at=layer.p.length/3;
    for(let k=0;k<=sides;k++){
      const a=tau*k/sides-Math.PI*.5;
      normal.copy(N1).multiplyScalar(Math.cos(a)).addScaledVector(B1,Math.sin(a));
      P.copy(p).addScaledVector(normal,radius);
      pin(layer,P,(t-t0)/pitch,8.+k/sides*.5,bronze);
      directions.push(at+k,normal.x,normal.y,normal.z);
    }
    if(old>=0)zip(layer,at,old,sides,false);
    old=at;
  }
  tally.length+=distance;
  tally.returns+=2;tally.anchors+=spans+1;
  tally.spacing=Math.max(spacing,tally.spacing);
  tally.gap=Math.min(tally.gap,top-seat-radius);
  tally.surveys.push({start,count:path.length,sides,station,stair,t0,t1});
  for(let j=0;j<=spans;j++){
    const t=mix(t0,t1,j/spans);
    fixing(r,layer,t,station,seat,top,grade,j===0||j===spans,stair);
  }
}

export function burnish(b,mesh){
  const normals=mesh.geometry.attributes.normal;
  const a=b.tubeNormals;
  for(let i=0;i<a.length;i+=4)normals.setXYZ(a[i],a[i+1],a[i+2],a[i+3]);
  return b.grip;
}

// Round a change of pitch without lifting the entire flight above the
// nosings. The same tangent governs the shop-bent pipe and the clamps.
export function stairRail(rail){
  const runs=rail.slice(1).map(([d,h],i)=>(h-rail[i][1])/(d-rail[i][0]));
  const rows=[];
  for(let i=0;i<rail.length;i++){
    const d=rail[i][0];
    if(i){
      const a=rail[i-1][0],n=Math.ceil((d-a)/1.249);
      for(let j=1;j<n;j++)rows.push(mix(a,d,j/n));
    }
    if(i===0||i===rail.length-1)rows.push(d);
    else for(let j=-2;j<=2;j++)rows.push(d+j*.072);
  }
  rows.sort((a,b)=>a-b);
  function grade(t){
    for(let i=1;i<rail.length-1;i++){
      const [d,h]=rail[i],a=t-d;
      if(Math.abs(a)>.144)continue;
      const v=.5+a/.288;
      return h-.144*(1-v)**2*runs[i-1]+.144*v*v*runs[i];
    }
    const j=Math.min(runs.length-1,Math.max(0,rail.findIndex(a=>a[0]>=t)-1));
    const [start,h]=rail[t>rail.at(-1)[0]?runs.length-1:j];
    return h+(t-start)*runs[t>rail.at(-1)[0]?runs.length-1:j];
  }
  return {rows,grade};
}


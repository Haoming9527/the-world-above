import * as T from 'three';
import {group,box,cyl,peg,turn,wire,quad,visualOnly,add} from '../base/form.js';
import {vanityZ} from './lining.js';
import {folded} from './textile.js';

const half=Math.PI/2;
export const basinX=-1.769;
export const basinZ=3.94;
export const deckHeight=.777;
export const mirrorCenter=[basinX,1.677,4.121];
export const mirrorSize=[.71,1.02];
const vanityDepth=.435;
const faceZ=vanityZ-vanityDepth;
const halfDeck=.497;
const cabinetLeft=basinX-halfDeck;
export const wcX=-2.689;

// A rounded vertical slat uses eight profile stations. Keep the narrow
// polished arrises but omit dozens of subdivisions at buried end corners.
function slat(parent,mat,pos,w,u,v){
  const a=w*.5,b=.301*.5,r=.00145,k=.292893*r,f=-.0045;
  const profile=[
    [-a,-f,-1,0],[-a,f+r,-1,0],[-a+k,f+k,-.707,-.707],
    [-a+r,f,0,-1],[a-r,f,0,-1],[a-k,f+k,.707,-.707],
    [a,f+r,1,0],[a,-f,1,0]
  ];
  const indices=[],verts=[],norms=[],tex=[];
  const rows=[-b,-b+.044,.042,b];
  for(let i=0;i<rows.length;i++)for(let j=0;j<8;j++){
    const [x,z,nx,nz]=profile[j],y=rows[i];
    verts.push(x,y,z);norms.push(nx,0,nz);tex.push(x+u,y+v);
    const n=8*i+j,p=i*8+(j+1)%8;
    if(i>0)indices.push(n-8,n,p-8,p-8,n,p);
  }
  for(const s of [1,-1]){
    const n=verts.length/3;
    for(const [x,z] of profile){
      verts.push(x,s*b,z);norms.push(0,s,0);tex.push(u+x,v+z);
    }
    for(let j=1;j<7;j++){
      if(s===1)indices.push(n,n+j+1,n+j);
      else indices.push(n,n+j,n+j+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(norms,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));g.setIndex(indices);
  return add(parent,g,mat,pos,null,'Oiled lamella');
}

function carcass(parent,m,barriers){
  const cabinet=group(parent,'Wall-mounted oak linen press');
  const z=vanityZ-vanityDepth/2;
  barriers.box(basinX,z,halfDeck*2,vanityDepth,54.185,54.89);
  const top=box(cabinet,m.field,[basinX,deckHeight-.016,z],[halfDeck*2,.032,vanityDepth],.003,
    {u:.287,v:.071,name:'Stone counter'});
  // Reserve the high-density receiver chart for the face carrying the loose objects.
  top.geometry.userData.lmTop=[2*halfDeck,vanityDepth,.016];
  const ids=top.geometry.attributes.chartFace;
  for(let i=0;i<ids.count;i++)ids.setX(i,ids.getX(i)===2?4:0);
  const left=cabinetLeft+.009,right=basinX+halfDeck-.009;
  const w=right-left;
  box(cabinet,m.walnut,[basinX,.458,vanityZ-.014],[w,.567,.028],.001);
  box(cabinet,m.walnut,[basinX,.59,z+.0115],[w,.296,vanityDepth-.03],.0014);
  for(const x of [left+.01,right-.01])
    box(cabinet,m.walnut,[x,.461,z+.009],[.022,.568,vanityDepth-.024],.0012);
  for(const y of [.19,.423,.733])
    box(cabinet,m.walnut,[basinX,y,z+.005],[w-.018,.024,vanityDepth-.014],.002,{swap:true});
  for(let j=0;j<2;j++){
    const span=w/2-.002,xc=basinX+(2*j-1)*w*.25;
    // Closely spaced oak lamellae bonded to a thin door, lipped on both ends.
    box(cabinet,m.rim,[xc,.589,faceZ+.018],[span,.302,.016],.001);
    const n=15,
          pitch=span/n;
    for(let i=0;i<n;i++){
      slat(cabinet,m.wood(i%4===2?0xbaa997:0xc3b5a3),
        [xc+(i-(n-1)*.5)*pitch,.589,faceZ+.006],pitch-.00142,
        1.137-.005*j+pitch*i,.285+j*.37+i*.008);
    }
    box(cabinet,m.rim,[xc,.437,faceZ+.003],[span-.001,.004,.02],.0008);
    box(cabinet,m.bronze,[xc,.436,faceZ-.007],[span-.004,.006,.004],.00064);
  }
  // The drawer above is deep enough to enclose the bottle trap.
  folded(cabinet,m,[basinX-.21,.202,z-.023],+.033);
  folded(cabinet,m,[basinX+.197,.202,z-.016],-.047);
}

// A stone vessel spun from a single block. The shaped bore continues through
// the base. Its UVs follow the cut of the slab across the rim and into the bowl.
function basin(parent,m){
  const sink=group(parent,'Honed bowl and push waste',[basinX,deckHeight,basinZ]);
  const profile=[
    [.021,0],[.128,0],[.134,.002],[.136,.006],[.142,.009],[.16,.011],
    [.171,.016],[.175,.024],[.175,.115],[.174,.119],[.172,.12],
    [.169,.119],[.166,.116],[.163,.108],[.155,.093],[.138,.074],
    [.118,.059],[.093,.047],[.061,.037],[.038,.033],[.024,.03],
    [.021,.027],[.021,0]
  ];
  const bowl=turn(sink,m.field,[0,0,0],profile,64);
  bowl.name='Bored washbasin';
  const {position,uv}=bowl.geometry.attributes;
  // A radial unwrap anchored at the drain gives the veining continuous
  // arclength when it crosses the near-vertical outer and inner lips.
  const r=[...profile].map(p=>p[0]);
  for(let k=profile.length-4;k>=0;k--){
    const [x,y]=profile[k+1];
    r[k]=r[k+1]+Math.hypot(x-profile[k][0],y-profile[k][1]);
  }
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i);
    const f=r[i%profile.length]/Math.max(.001,Math.hypot(x,z));
    uv.setXY(i,.469+x*f,.513-z*f);
  }
  cyl(sink,m.shadow,[0,.019,0],.0207,.018,24);
  cyl(sink,m.rim,[0,.029,0],.0235,.002,36);
  cyl(sink,m.nickel,[0,.034,0],.008,.012,20);
  turn(sink,m.nickel,[0,.04,0],[[0,0],[.026,0],[.027,.001],
    [.027,.002],[.025,.003],[0,.004]],32).name='Waste cap';

  const stop=group(parent,'Brushed nickel spout',[basinX,1.069,vanityZ]);
  const aerator=.215;
  for(const x of [0,-.109]){
    cyl(stop,m.rim,[x,0,-.0023],.0315,.0045,32,undefined,[half,0,0]);
    cyl(stop,m.nickel,[x,0,-.005],.031,.004,32,undefined,[half,0,0]);
  }
  const pts=[[0,0,-.005],[0,0,-.159]];
  for(let i=0;i<=8;i++){
    const t=i*half/8;
    pts.push([0,.038*(Math.cos(t)-1),-aerator+.038*(1-Math.sin(t))]);
  }
  pts.push([0,-.055,-aerator]);
  wire(stop,m.nickel,pts,.0104,16,26);
  cyl(stop,m.rim,[0,-.055,-aerator],.0105,.0015,24);
  cyl(stop,m.nickel,[0,-.0615,-aerator],.01045,.012,24).name='Aerator';
  cyl(stop,m.rim,[0,-.068,-aerator],.0083,.001,24);
  cyl(stop,m.gun,[-.109,0,-.024],.019,.037,24,undefined,[half,0,0]);
  cyl(stop,m.nickel,[-.109,0,-.024],.022,.033,32,undefined,[half,0,0]);
  cyl(stop,m.nickel,[-.109,0,-.053],.022,.021,32,undefined,[half,0,0]);
  peg(stop,m.nickel,[-.123,.012,-.053],[-.157,.042,-.053],.005,15);
  for(const s of [-1,1])
    cyl(stop,s===1?m.pine:m.amber,[-.109+s*.009,.026,-.007],.0013,.0008,9,undefined,[half,0,0]);
}
function toiletries(parent,m){
  const tray=group(parent,'Cedar and lye',[basinX+.321,deckHeight,3.867],.122);
  const dish=turn(tray,m.pine,[0,0,0],[
    [0,0],[.047,0],[.048,.0025],[.064,.009],[.069,.015],
    [.069,.016],[.067,.018],[.064,.018],[.059,.013],[.045,.009],[0,.009]
  ],28);
  dish.geometry.scale(1,1,.73);
  dish.name='Glazed soap dish';
  // Two ribs let the bar dry in air between uses.
  for(const x of [-.022,.022])box(tray,m.pine,[x,.0118,0],[.005,.006,.047],.0024);
  const soap=box(tray,m.matte(0xe1c595),[0,.0282,0],[.089,.027,.06],.013,
    {name:'Sandal soap',rot:[0,.151,0],detail:2});
  const h=soap.geometry.attributes.position;
  for(let i=0;i<h.count;i++){
    const x=h.getX(i),y=h.getY(i),z=h.getZ(i);
    if(y>.007)h.setY(i,y-.0049*Math.exp(-(x*x*1000+z*z*1750)));
  }
  soap.geometry.computeVertexNormals();
  const cup=group(parent,'Tooth glass',[basinX-.346,deckHeight,4.046],.517);
  turn(cup,m.pine,[0,0,0],[
    [0,0],[.019,0],[.025,.001],[.029,.005],[.031,.022],
    [.035,.094],[.034,.097],[.032,.0975],[.031,.096],[.027,.022],
    [.025,.012],[.023,.009],[0,.009]
  ],27).name='Stoneware tumbler';
  const brush=group(cup,'Pearwood brush',[-.012,.009651,0]);
  brush.rotation.z=-.39301;
  const handle=box(brush,m.oak,[0,.078,0],[.013,.155,.0074],.0036);
  handle.name='Brush handle';
  box(brush,m.oak,[0,.167,0],[.012,.025,.0069],.0029);
  const bristle=m.matte(0xe2dcc4);
  for(let j=0;j<8;j++)for(let i=0;i<3;i++){
    const l=.0083+.0011*Math.cos(1.64*j+i*.9);
    cyl(brush,bristle,[(i-1)*.0032,.157+j*.00262,-.00345-.5*l],
      .0013,l,6,.00113,[half,0,0]);
  }
}

function mirrorPlate(parent,m){
  const frame=group(parent,'Mitered shaving mirror');
  const [x,y,z]=mirrorCenter,[w,h]=mirrorSize;
  box(frame,m.gun,[x,y,z+.023],[w-.055,h-.046,.032],.003);
  box(frame,m.rim,[x,y,z+.0038],[w+.002,h+.002,.007],.0016);
  for(const side of [-1,1]){
    box(frame,m.bronze,[x+side*(w+.004)*.5,y,z+.006],[.0043,h+.006,.016],.0007);
    box(frame,m.bronze,[x,y+side*(h+.004)*.5,z+.006],[w+.008,.0043,.016],.0007);
  }
  const mirror=visualOnly(quad(frame,m.silver,mirrorCenter,mirrorSize,[0,Math.PI,0],false,'Flat silver'));
  mirror.userData.size=mirrorSize;
  mirror.castShadow=false;
  // A linear reading light lets the eye catch the edge of the bronze frame.
  box(frame,m.rim,[x,y+h*.5+.052,4.092],[w+.087,.025,.136],.003);
  for(const sx of [-1,1])
    box(frame,m.bronze,[x+sx*(w+.005)*.5,y+h*.5+.039,4.057],[.003,.004,.056]);
  quad(frame,m.diffuser,[x,y+h*.5+.038,4.057],[w+.004,.053],[half,0,0],true,'Face light');
  return mirror;
}
export function casework(parent,m,barriers){
  carcass(parent,m,barriers);basin(parent,m);toiletries(parent,m);
  return mirrorPlate(parent,m);
}

// Ceramic shell swept around a D-shaped plan. Separate elastomer stops
// support the seat and cover and preserve the gap between the two.
function panSurface(parent,mat,profiles,name){
  const points=[],uv=[],indices=[];
  const arcCount=24;
  const cornerCount=5;
  function loop(w,d,pad){
    const front=d-w,r=.19*w;
    const ret=[];
    for(let k=0;k<=cornerCount;k++){
      const t=k*half/cornerCount;
      ret.push([w-r+r*Math.sin(t),pad+r*(1-Math.cos(t))]);
    }
    for(let k=0;k<=arcCount;k++){
      const t=k*Math.PI/arcCount;
      ret.push([w*Math.cos(t),front+w*Math.sin(t)]);
    }
    for(let k=0;k<=cornerCount;k++){
      const t=k*half/cornerCount;
      ret.push([-w+r*(1-Math.cos(t)),pad+r*(1-Math.sin(t))]);
    }
    return ret;
  }
  for(let j=0;j<profiles.length;j++){
    const [y,w,d,back]=profiles[j];
    const row=loop(w,d,back);
    const n=row.length;
    for(let i=0;i<n;i++){
      const [x,z]=row[i];
      points.push(x,y,-z);uv.push(x+.25,z);
      if(j>0){
        const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;
        indices.push(a,b,a+n,b,b+n,a+n);
      }
    }
    if(j===0||j===profiles.length-1){
      const a=j*n,center=profiles.length*n+(j?1:0);
      for(let t=0;t<n;t++){
        const i=a+t,k=a+(t+1)%n;
        if(!j)indices.push(center,k,i);
        else indices.push(center,i,k);
      }
    }
  }
  for(const [y,,d,pad] of [profiles[0],profiles.at(-1)]){
    points.push(0,y,-.5*(d+pad));uv.push(.25,.5*(d+pad));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return add(parent,g,mat,[0,0,0],null,name);
}
export function lavatory(parent,m,barriers){
  const wc=group(parent,'Cantilevered sanitary shell',[wcX,0,vanityZ]);
  barriers.box(wcX,vanityZ-.264,.366,.528,54.106,54.437);
  box(wc,m.rim,[0,.243,-.009],[.318,.265,.018],.006);
  panSurface(wc,m.white,[
    [.112,.117,.264,.012],[.115,.135,.283,.012],[.13,.149,.304,.012],
    [.157,.153,.344,.012],[.211,.158,.441,.012],[.248,.169,.485,.012],
    [.293,.177,.512,.012],[.322,.179,.52,.012],[.368,.18,.524,.012],
    [.381,.178,.522,.012],[.385,.173,.517,.014]
  ],'Glazed closet');
  box(wc,m.white,[0,.405,-.04],[.32,.045,.059],.008);
  for(const x of [-.104,.104]){
    cyl(wc,m.rim,[x,.404,-.078],.016,.034,16,undefined,[0,0,half]);
    for(const z of [-.165,-.423])for(const y of [.388,.413])
      cyl(wc,m.cream,[x,y,z],.009,.006,12);
  }
  panSurface(wc,m.white,[
    [.391,.17,.513,.082],[.395,.176,.52,.081],
    [.406,.177,.52,.081],[.41,.174,.516,.082]
  ],'Seat');
  panSurface(wc,m.white,[
    [.416,.175,.519,.082],[.421,.18,.525,.078],
    [.432,.18,.524,.076],[.437,.173,.518,.077],[.439,.151,.496,.086]
  ],'Soft-close lid');
  box(wc,m.rim,[0,1.052,-.0045],[.191,.121,.009],.003);
  box(wc,m.nickel,[0,1.052,-.0091],[.188,.118,.003],.001);
  for(const [x,r] of [[-.036,.021],[.027,.033]]){
    cyl(wc,m.gun,[x,1.052,-.0113],r+.0012,.0014,32,undefined,[half,0,0]);
    cyl(wc,m.nickel,[x,1.052,-.013],r,.0032,32,undefined,[half,0,0]);
  }
  const roll=group(parent,'Paper roll',[cabinetLeft-.09,.588,3.868]);
  barriers.box(cabinetLeft-.09,3.868,.108,.13,54.473,54.659);
  box(roll,m.rim,[.095,0,.058],[.012,.075,.036],.002);
  cyl(roll,m.nickel,[.044,0,.058],.006,.096,16,undefined,[0,0,half]);
  cyl(roll,m.rim,[0,0,0],.014,.12,18,undefined,[half,0,0]);
  cyl(roll,m.walnut,[0,0,0],.017,.098,20,undefined,[half,0,0]);
  cyl(roll,m.whey,[0,0,0],.051,.096,28,undefined,[half,0,0]);
  box(roll,m.whey,[-.05,-.056,0],[.001,.111,.096],0,{rot:[0,0,.02]});
}

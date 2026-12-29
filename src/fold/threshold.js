import * as T from 'three';
import {paper} from '../base/form.js';
import {flower,label,line,paint as ink} from '../quay/wayfinding.js';
import {S,Z,sides,absolute} from './route.js';
import {paint} from './finishes.js';
import {coat,Shell} from './form.js';
import {cableNodes,ribHeight} from './span.js';

const width=.58,height=.224,slope=.102;
const rest=.119,cap=1.317;
export const pedestal={offset:3.254,radius:.433,depth:.301};

// Archive plates face each bank. The measured line drawing uses the
// hangers and vertical alignment of the span above the visitor.
function archive(){
  if(typeof document==='undefined')return new T.MeshStandardMaterial({map:new T.Texture()});
  const panel=paper(672,520,(g,w,h)=>{
    const old='#cab389',enamel='#21403b';
    g.fillStyle=enamel;g.fillRect(0,0,w,h);
    for(const y of [0,260]){
      g.strokeStyle=old;g.lineWidth=2;g.strokeRect(15,y+15,w-30,230);
    }
    flower(g,82,109,79,old);
    label(g,'Spindle Bridge',383,133,80,ink.ivory,'center',476,'Newsreader',481);
    line(g,old,1.66,59,166,w-59,166);
    label(g,'Opened 6118   ·   Arch renewed 6296',w*.5,214,29,old,'center',597,'Manrope',548);
    const x=t=>71+(t-46)*(w-142)/108,y=h=>476-h*6.14;
    g.save();g.translate(0,-4);
    g.beginPath();g.strokeStyle=ink.ivory;g.lineWidth=5;
    for(let t=46;t<=154;t++)g.lineTo(x(t),y(ribHeight(t)));
    g.stroke();
    for(const {head,base,side} of cableNodes()){
      if(side===1)line(g,old,1.26,x(head.t),y(head.h),x(base.t),y(base.h));
    }
    line(g,ink.ivory,5,x(46),451,x(100),444,x(154),451);
    for(const t of [46,154]){
      line(g,old,4,x(t),449,x(t),475);
      line(g,old,2,x(t)-9,475,x(t)+9,475);
    }
    label(g,'108 m',w*.5,486,28,ink.ivory,'center',662);
    line(g,old,1.5,95,475,273,475);
    line(g,old,1.5,w-273,475,w-95,475);
    label(g,'MAIN  SPAN',w*.5,332,26,old,'center',643);
    g.restore();
  },{roughness:.47,metalness:.315});
  // A low-current ceramic inlay remains readable after dusk.
  panel.emissive.setHex(0xffbd82);panel.emissiveIntensity=.527;
  panel.emissiveMap=panel.map;panel.userData.lantern=.008;
  return panel;
}

// Cast as one piece with softened corners and a small fall to the drain.
// Round over each plan corner without smoothing across the courses.
function plinth(shell,x,t,bank,far){
  const dark=coat(0x413c34,1.28,1.36,.52);
  const bronze=coat(0xbf925c,1.37,1.12,.694);
  const band=coat(0x947951,1.45,1.38,.604,.0,.081);
  const lid=coat(0xb38c5d,1.45,1.06,.713,-2.,.137);
  const edge=coat(0xf4bd87,1.46,.86,.12,.628);
  const body=coat(0x794936,1.358,1.239,.177,.0,.147);
  const layers=far?
    [[-.016,.416,.295,.054,body],[1.226,.405,.269,.041,band],
      [cap,.418,.276,.043,bronze,true]]:
    [[-.016,.433,.301,.061,dark],[.135,.433,.301,.061,paint.grey],
      [.155,.421,.293,.053,bronze],[.167,.412,.287,.053,dark],
      [.194,.412,.287,.053,dark],[.198,.393,.271,.044,body],
      [1.064,.393,.271,.044,body],[1.097,.397,.265,.048,dark],
      [1.123,.397,.265,.048,edge],[1.136,.397,.265,.048,dark],
      [1.138,.412,.264,.051,band],[1.225,.412,.264,.051,dark],
      [1.249,.412,.264,.051,dark],[cap-.031,.418,.277,.052,bronze,true],
      [cap-.009,.418,.277,.052,bronze,true],[cap,.411,.27,.047,band,true]];
  const v=new T.Vector3(),segments=far?1:4;
  const ring=([h,a,b,r,,incline])=>{
    const points=[];
    let arc=0;
    for(let corner=0;corner<4;corner++){
      const sx=corner<2?1:-1,sz=corner===0||corner===3?1:-1;
      for(let j=0;j<=segments;j++){
        const angle=(corner+j/segments)*Math.PI/2;
        const u=sx*(a-r)+r*Math.sin(angle),z=sz*(b-r)+r*Math.cos(angle);
        const y=h-(incline?bank*slope*z:0);
        const p=points.at(-1);
        if(p)arc+=Math.hypot(u-p[0],z-p[2]);
        points.push([u,y,z,arc]);
      }
    }
    const end=points.at(-1),[u,y,z]=points[0];
    points.push([u,y,z,arc+Math.hypot(u-end[0],z-end[2])]);
    return points;
  };
  const rows=layers.map(ring);
  for(let i=0;i<rows.length-1;i++){
    const color=layers[i][4],n=rows[i].length;
    const base=shell.positions.length/3;
    for(const j of [i,i+1])for(const [u,y,z,q] of rows[j]){
      shell.vertex(absolute(t-z,x+u,rest+y,v),q,y,color);
    }
    for(let a=base;a<base+n-1;a++)shell.indices.push(a,a+1,a+n,a+n,a+1,a+n+1);
  }
  const top=rows.at(-1),id=shell.positions.length/3;
  shell.vertex(absolute(t,x,rest+cap,v),0,0,lid);
  for(const [u,y,z] of top)shell.vertex(absolute(t-z,x+u,rest+y,v),u,z,lid);
  for(let a=1;a<top.length;a++)shell.indices.push(id,id+a,id+a+1);
}

export function thresholds({k,f,app,plates,low,near}){
  const face=archive(),drawings=new Shell(),white=coat(0xffffff);
  for(const t of [0,200])for(const side of sides){
    const bank=t===0?1:-1;
    const x=side*pedestal.offset;
    for(const shell of [plates,low])plinth(shell,x,t,bank,shell===low);
    k.origin(S+x,rest,Z(t),t===0?0:Math.PI);
    const tilt=-Math.PI*.5+Math.atan(slope);
    const options={rot:[tilt,0,0],level:3};
    k.box(f.graphite,0,cap+.003,0,width+.041,.265,.009,options);
    k.box(f.bronze,0,cap+.01,.001,width+.022,height+.022,.008,options);
    const start=drawings.positions.length/3;
    for(const b of sides)for(const a of sides){
      const dy=height*b*.5;
      const p=k.frame.point(a*width*.5,cap+.0147+dy*Math.cos(tilt),.0015+dy*Math.sin(tilt));
      drawings.vertex(p,.5+.5*a,.5+.25*(b-side*bank),white);
    }
    drawings.indices.push(start,start+1,start+2,start+2,start+1,start+3);
    for(const a of sides)for(const b of sides){
      const z=b*.083;
      k.post(f.nickel,.34*a,cap+.004-slope*z,z,.012,.008,
        {rot:[Math.atan(slope),0,0],seg:6,level:4});
    }
    // The handrail dies into a keeper on the inboard face.
    const inside=-side*bank;
    k.box(f.graphite,.384*inside,.952,.013,.015,.125,.159,{level:2});
    k.peg(f.bronze,[.38*inside,.952,0],[.408*inside,.952,0],.043,{level:3,seg:12});
    app.barriers.box(S+x,Z(t),2*pedestal.radius,2*pedestal.depth,-.215,rest+cap+.038);
  }
  return drawings.add(near,face,'Archive plates',{cast:false,finish:false});
}

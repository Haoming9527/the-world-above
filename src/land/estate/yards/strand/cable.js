import * as T from 'three';
import {cutting} from './scarp.js';
import {Frame} from '../../../../quay/works.js';

// Depot on the access road above the irrigation gallery. Local plan
// station, offset, flange radius, axial width, remaining winding as a
// fraction of the radius, swivel on the pad, cheek paint and cable jacket.
const reels=[
  [64.31,-21.471,1.728,1.962,.772,.086,0xe89639,0x323637],
  [68.697,-21.8,1.838,2.123,.626,.097,0xe6dbc2,0x3d4846],
  [74.822,-20.632,1.332,1.541,.879,-.064,0xa34d29,0x282626],
  [78.441,-20.331,1.422,1.685,.713,-.039,0x867356,0x425052],
  [65.737,-28.519,1.246,1.784,.423,-.289,0x517073,0x674227],
  [68.647,-29.679,.911,1.216,.821,-.194,0xd0b383,0x363233],
  [79.01,-29.23,1.602,2.112,.771,1.441,0xe7a644,0x37393a]
];
export function cableStore(survey,panel){
  return reels.map(([u,v,r,w,fill,a,colour,cable])=>{
    const [s,z]=cutting(u,v),yaw=-Math.PI*.25+a;
    const f=new Frame(s,survey.height(s,z),z,yaw);
    const width=2*r+.074,depth=w+.739;
    let low=Infinity,high=-Infinity;
    // Pack the skids level on the sloping apron. Sample the perimeter
    // and interior on the same curved survey as the ground.
    for(let j=0;j<=8;j++)for(let k=0;k<=8;k++){
      const p=f.intrinsic((j/8-.5)*width,0,(k/8-.5)*depth);
      const h=survey.height(p.x,p.z)-p.y;
      low=Math.min(low,h);high=Math.max(high,h);
    }
    const frame=f.offset(0,high+.046,0);
    panel(8+2*r+.296,s,z,1.82*r,w,yaw);
    panel(6,s,z,width,depth,yaw);
    return {frame,width,depth,base:high-low+.391,r,w,fill,colour,cable};
  });
}

// Saw each outer plank to the actual rolled perimeter. In the timber
// frame, cut a 48-sided outline twice, first above the bed joint and
// then below the head joint. Keep both the exposed grain and the
// through gaps to the base ply. No square ends project off the drum.
function cut(outline,limit,side){
  const result=[];
  let [x,y]=outline.at(-1),inside=(y-limit)*side>=0;
  for(const [u,v] of outline){
    const next=(v-limit)*side>=0;
    if(next!==inside)result.push([x+(u-x)*(limit-y)/(v-y),limit]);
    if(next)result.push([u,v]);
    x=u;y=v;inside=next;
  }
  return result;
}
function cheeks(b,oak){
  const position=[],uv=[],color=[],index=[];
  const tint=new T.Color(),point=new T.Vector3();
  function ply(frame,batch,r,colour,y,face,sign,angle){
    const n=2*Math.round(5.32*r),pitch=2*r/n;
    const c=Math.cos(angle),s=Math.sin(angle);
    const outline=Array.from({length:48},(_,i)=>{
      const a=2*Math.PI*i/48-angle;
      return [(r-.008)*Math.cos(a),(r-.008)*Math.sin(a)];
    });
    for(let j=0;j<n;j++){
      const lo=j*pitch-r,mid=lo+pitch*.5;
      const polygon=cut(cut(outline,lo+.0035,1),lo+pitch-.0035,-1);
      if(sign<0)polygon.reverse();
      const stain=batch===4&&Math.abs(mid)>.281*r;
      tint.set(stain?0x436896:colour).multiplyScalar((stain?1.104:1.312)+.166*Math.sin(.814*j+batch*2.618));
      function add([x,h],d,gain=1){
        frame.point(c*x-s*h,y+s*x+c*h,face+d*sign,point);
        position.push(point.x,point.y,point.z);
        color.push(gain*tint.r,gain*tint.g,gain*tint.b);
        // Follow the grain down the length of each board. Offset
        // successive planks in both axes of the sawn oak sample.
        uv.push(h+d+.347*j,x+.816*j);
      }
      const first=position.length/3;
      for(const p of polygon)add(p,.025);
      for(let k=2;k<polygon.length;k++)index.push(first,first+k-1,first+k);
      for(let i=0;i<polygon.length;i++){
        const start=position.length/3,a=polygon[i],d=polygon[(i+1)%polygon.length];
        add(a,.025,.821);add(a,.001,.561);add(d,.001,.561);add(d,.025,.821);
        index.push(start,start+1,start+2,start,start+2,start+3);
      }
    }
  }
  function finish(){
    if(!position.length)return;
    const g=new T.BufferGeometry();
    for(const [key,data,size] of [['position',position,3],['color',color,3],['uv',uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,size));
    g.setIndex(index);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    const material=oak.clone();material.vertexColors=true;
    const mesh=new T.Mesh(g,material);
    mesh.name='North strand · cut oak reel cheeks';
    mesh.boundingBox=g.boundingBox;mesh.receiveShadow=true;
    b.group.add(mesh);b.parts.push({mesh,level:2,limit:173});
  }
  return {ply,finish};
}

// The reel turns on an axle carried by two triangular steel jacks. The
// drum clears both skids even with no cable left. Rings on the retained
// jacket approximate individual outer turns within walking distance.
export function winders(app,b,list){
  const m=app.quay.m,timberwork=cheeks(b,m.oak);
  // The enamel cheeks and rubber jacket have dielectric highlights.
  // They share the brushed map with the exposed galvanised axle.
  const paint=m.steel.clone();
  paint.roughness=.938;paint.metalness=.031;
  for(const [batch,{frame,width,depth,base,r,w,fill,colour,cable}] of list.entries()){
    const timber=[1,3,4,5].includes(batch);
    b.set(frame).detail(1);
    const y=r+.306,f=.5*w,stand=f+.201;
    b.box(m.limestone,0,-.5*base,0,width,base,depth,{tone:.719});
    b.block(0,(y+r-base)*.5,0,width,y+r+base,depth);
    const axis=(z,radius,len,color,level=1,mat=paint)=>{
      b.post(mat,0,y,z,radius,len,{color,seg:48,rot:[Math.PI*.5,0,0],level});
    };
    axis(0,r*fill,w-.142,cable);
    axis(0,.073,w+.728,0x887762,1,m.rail);
    const n=Math.floor((w-.18)/.088);
    for(let k=0;k<n;k++){
      const z=(w-.18)*((k+.5)/n-.5);
      axis(z,r*fill+.009,(w-.18)/n*.823,cable,3);
    }
    const ray=(t,d,z)=>[d*Math.cos(t),y+d*Math.sin(t),z];
    const ribs=r>1.5?16:12;
    // The last cable end is led out over the top of the winding and
    // strapped to the inner cheek. Keep the loose end inside the drum.
    const angle=.366+fill;
    let prev=ray(angle,r*fill,f-.129);
    for(let i=1;i<=7;i++){
      const p=ray(angle+.062*i,r*fill+.061*Math.sin(i*.39),f-.129);
      b.peg(paint,prev,p,.043,{color:cable,level:3});
      prev=p;
    }
    const [a,t]=ray(angle+.41,r*fill+.043,0);
    b.box(paint,a,t,f-.106,.127,.087,.131,{color:0xad703a,rot:[0,0,angle+.41],level:3});
    for(const sign of [-1,1]){
      const z=sign*stand,face=f*sign;
      axis(face-.042*sign,r,.087,timber?0x9d7f60:colour,1,timber?m.oak:paint);
      if(timber){
        const angle=.616+2.381*batch+sign*.289;
        timberwork.ply(frame,batch,r,colour,y,face,sign,angle);
        // Four through-rods hold the laminated cheeks to the barrel.
        for(let i=0;i<4;i++){
          const [x,h]=ray(angle+Math.PI*i*.5,.347*r,0);
          b.post(paint,x,h,face+.029*sign,.061,.027,{rot:[Math.PI*.5,0,0],seg:12,color:0x544637,level:2});
          b.post(m.steel,x,h,face+.048*sign,.034,.026,{rot:[Math.PI*.5,0,0],seg:8,level:3});
        }
      }else{
        // The rolled hoops are welded to the ribs. Keep their flats
        // narrow enough to read as gently faceted steel at arm's reach.
        for(const hoop of [.476,.869]){
          const n=hoop>.5?48:32,step=2*Math.PI/n;
          for(let i=0;i<n;i++){
            const phi=step*i,[x,h]=ray(phi,hoop*r,0);
            b.box(paint,x,h,face+.036*sign,2*hoop*r*Math.tan(step*.5)+.003,.024,.081,
              {color:colour,rot:[0,0,phi+Math.PI*.5],tone:.72,level:2});
          }
        }
      }
      axis(face+.019*sign,.246*r,.043,0x615951,2);
      axis(face+.041*sign,.182*r,.081,colour,2);
      // Flange stiffeners and recessed through-bolts extend from the
      // boss. The pair of collars are clear of both moving cheeks.
      for(let j=0;j<ribs;j++){
        const phi=2*Math.PI*j/ribs+fill;
        const [x,h]=ray(phi,.593*r,0);
        if(!timber)b.box(paint,x,h,face+.029*sign,r*.729,.046,.061,
          {color:colour,rot:[0,0,phi],level:2,tone:.813});
        if(timber&&j%2)continue;
        const [a,t]=ray(phi,.163*r,0);
        b.post(m.steel,a,t,face+.072*sign,.027,.029,
          {seg:12,color:0x64594c,level:3,rot:[Math.PI*.5,0,0]});
      }
      // Tin inspection plate on the cheek, with a stamped strip
      // and four riveted corners. Locate it between radial ribs.
      const step=Math.PI*2/ribs;
      const phi=timber?(batch===5?2.179:1.25):fill+step*(Math.floor((Math.PI*.5-fill)/step)+.5);
      const tag=timber?.713:.684;
      const [tx,ty]=ray(phi,r*tag,0),zTag=(f+(timber?.032:.008))*sign;
      const rot=[0,0,phi-Math.PI*.5];
      b.box(m.cream,tx,ty,zTag,.284,.169,.015,{rot,level:2});
      const [sx,sy]=ray(phi,r*tag+.038,0);
      b.box(paint,sx,sy,zTag+.009*sign,.183,.036,.005,{rot,color:0x68453b,level:3});
      for(const i of [-1,1])for(const k of [-1,1]){
        const [x,h]=ray(phi,r*tag+k*.064,0);
        b.post(m.rail,x+.119*i*Math.sin(phi),h-.119*i*Math.cos(phi),zTag+.009*sign,.01,.012,
          {seg:8,rot:[Math.PI*.5,0,0],level:3});
      }
      // Coating continues down the bearing cradles and the jacks.
      // The axle, clamp and mechanical fasteners remain bare.
      const iron=0x52615d;
      b.box(paint,0,.099,z,1.809*r,.208,.166,{color:iron});
      b.box(paint,0,y,z,.298,.29,.177,{color:0x43504a});
      b.box(m.rail,0,y+.157,z,.346,.052,.209,{color:0xafa389,level:2});
      axis(z+.109*sign,.109,.039,0xa79c86,2);
      for(const k of [-1,1]){
        const dx=r*.773*k,angle=Math.atan2(dx,y-.142);
        b.box(paint,dx*.5,(y+.142)*.5,z,.115,Math.hypot(dx,y-.142),.114,{color:iron,rot:[0,0,angle]});
        if(sign>0)b.box(paint,dx,.039,0,.163,.076,w+.497,{color:iron,level:2});
        b.box(paint,dx,.229,z,.203,.091,.189,{color:0xb68639,level:2});
        b.post(m.guard,dx,.298,z,.028,.053,{seg:12,level:3});
      }
    }
  }
  timberwork.finish();
}

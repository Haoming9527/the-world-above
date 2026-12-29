// Ceramic numbers made at Kite Exchange. A pair of sheets, kept at the
// same graphic scale throughout the estate, serve all these front doors.
import * as T from 'three';
import {paper} from '../base/form.js';
import {paint,label,line,flower,disk} from '../quay/wayfinding.js';
import {lots} from './address.js';

const traders={
  'Wren Works':['BELL & WREN','Industrial clock repair','06 — 16'],
  'Salt Box':['Salt Box','Dry provisions  •  refill','07 — 19'],
  'Cutter Terrace':['KNOTS','Dye and mend','09 — 18'],
  'Mill Court':['MILL 39','Barley     Flour     Malt','05 — 14'],
  'Ink House':['Riku & Son','Inks and drawing papers','08 — 17'],
  'Post Cottages':['Postal Room','Last collection  15.40','06 — 16'],
  'The Reeds':['Reeds','Oboe     Cello     Flute','08 — 20'],
  'Olive Row':['MIRI','Olive press  •  oil soap','09 — 18'],
  'Kite Exchange':['Exchange','Clay   •   Mineral  glazes','06 — 17'],
  'Seed Exchange':['Store 47','Scion library','06 — 14'],
  'East Field':['Co-op East','Flax and cotton','05 — 12'],
  'Stone Fruit':['PIP','Stone fruit     Preserves','06 — 13']
};
const slips=['#294c44','#83352b','#244055','#512b26','#303737','#3b553d'];
export function sheets(ctx){
  const {app}=ctx;
  const coarse=matchMedia('(pointer:coarse)').matches;
  const sheet=(width,height,cols,rows,names,render)=>{
    const face=paper(width,height,g=>{
      const W=width/cols,H=height/rows;
      names.forEach((entry,i)=>{
        g.save();g.translate(W*(i%cols),H*Math.floor(i/cols));
        g.scale(W/384,H/384);
        render(g,entry,i);
        g.restore();
      });
    },{fullResolution:true});
    face.roughness=.39;face.name='Vitrified lettering';
    const p=[],uv=[],indices=[],P=new T.Vector3();
    const add=(frame,x,y,z,w,h,i)=>{
      const a=p.length/3;
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        frame.point(x+(u-.5)*w,y+(v-.5)*h,z,P);
        p.push(P.x,P.y,P.z);
        uv.push((i%cols+.016+u*.968)/cols,1-(Math.floor(i/cols)+.984-v*.968)/rows);
      }
      indices.push(a,a+1,a+3,a+3,a+1,a+2);
    };
    const mount=()=>{
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();
      const item=new T.Mesh(g,face);
      item.name='Fired ceramic numbers';item.receiveShadow=true;
      ctx.K.group.add(item);app.quay.light.decorate(item);
      return item;
    };
    return {add,mount};
  };
  const numbers=sheet(coarse?960:1920,coarse?960:1920,6,6,lots,(g,{name,addr,family},i)=>{
    const ink=slips[Math.floor(i/4+i*4.7)%slips.length];
    g.fillStyle=ink;g.fillRect(0,0,384,384);
    const ochre='#e5b374',chalk='#f4ecd6';
    g.lineWidth=2;g.strokeStyle=ochre;g.strokeRect(19,19,346,346);
    flower(g,192,63,49,ochre);
    label(g,addr+'',190,238,180,chalk,'center',430,'Newsreader',293);
    line(g,ochre,2.4,93,268,291,268);
    label(g,name,192,319,35,chalk,'center',548,'Manrope',303);
    for(const u of [33,351])for(const v of [33,351]){
      disk(g,u,v,5,ochre);line(g,ink,2,u-3,v-1,u+3,v+1);
    }
  });
  const shops=Object.keys(traders);
  const trades=sheet(coarse?1024:2048,coarse?768:1536,2,6,shops,(g,key,i)=>{
    const [name,job,time]=traders[key];
    const dark=slips[(i+2)%6];
    const ground=i%4===2||i%5===0?'#f0dfbc':dark;
    const fg=ground===dark?'#efe4d1':dark;
    g.scale(1/4,1);
    g.fillStyle=ground;g.fillRect(0,0,1536,384);
    line(g,fg,4,63,31,1473,31);line(g,fg,3,63,353,1473,353);
    flower(g,155,192,116,fg);
    label(g,name,757,203,161,fg,'center',i%2===0?483:677,i%2===0?'Newsreader':'Manrope',965);
    label(g,job,757,295,54,fg,'center',581,'Manrope',934);
    line(g,fg,2,1265,100,1265,284);
    label(g,'Hours',1371,173,43,fg,'center',530);
    label(g,time,1371,235,41,fg,'center',651);
  });
  const smallTraders=new Map(shops.map((name,i)=>[name,i]));
  const elements=[];
  return {address:numbers.add,trade:trades.add,smallTraders,
    build(){elements.push(numbers.mount(),trades.mount())},
    update(camera,quality){for(const item of elements)item.visible=item.geometry.boundingBox.distanceToPoint(camera.position)<[39,58,81,137][quality]}
  };
}


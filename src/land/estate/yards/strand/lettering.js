import * as T from 'three';
import {paper} from '../../../../base/form.js';
import {paint,label,line,flower,disk} from '../../../../quay/wayfinding.js';

// A shared backing store for the cooperatives on the north bank. The fine
// print is a second plate inside each porch. Keep the projected lettering
// in plan and elevation with the glazing bars, even when flying past.
const signs=[
 // name, inscription, enamel, trim, cover width, left offset, foundation
 ['table','Field Glass','S U P P E R    R O O M','#1b4541','#fcdfaf',2.226,1.954,.317],
 ['mill','Mill Exchange','W H O L E    G R A I N    /    F L O U R','#344640','#f6e5be',4.982,-.186,.426],
 ['studio','Paper Garden','L E T T E R P R E S S','#365354','#ece4c9',1.935,-1.938,.31],
 ['inn','The Willow','R O O M S    A N D    B O A R D','#653727','#feebc7',2.568,-1.352,.284],
 ['tea','Camellia','T E A    H O U S E','#742e23','#fed9aa',1.794,.096,.339],
 ['winter','Hot House','P L A N T S    /    P O T S','#3e5038','#f8eacd',2.275,2.672,.26],
 ['sail','Reef & Line','C H A N D L E R Y','#24465a','#efe3c2',1.896,-.772,.279],
 ['grocer','Lower Stores','P R O D U C E','#334224','#ecdfac',2.463,.464,.292],
 ['workroom','Bound','R E P A I R S','#604131','#e1d3b4',1.642,-1.547,.296]
];
const varieties=['Clementines','Harbour reds','Limes','Poppy rye'];
function art(g){
  g.fillStyle=paint.enamel;g.fillRect(0,0,1024,1024);
  signs.forEach(([type,name,description,dark,light],i)=>{
    const left=(i&1)*512,top=(i>>1)*128;
    g.save();g.translate(left,top);
    g.fillStyle=dark;g.fillRect(0,0,512,128);
    g.strokeStyle=i%3===0?paint.brass:light;g.lineWidth=2;
    g.strokeRect(14,13,484,101);
    const industrial=type==='mill'||type==='studio'||type==='workroom';
    label(g,industrial?name.toUpperCase():name,256,76,industrial?52:58,light,'center',
      industrial?620:471,industrial?'Manrope':'Newsreader',451);
    label(g,description,256,100,13,paint.brass,'center',584,'Manrope',409);
    for(const dy of [20,107])for(const dx of [21,490]){
      disk(g,dx,dy,2.44,'#231e1a');
      disk(g,dx-.417,dy-.75,1.66,light);
    }
    g.restore();
    g.save();g.translate(i%5*204,642+188*Math.floor(i/5));
    g.fillStyle=dark;g.fillRect(0,0,204,188);
    flower(g,102,42,47);
    label(g,name,102,91,24,light,'center',494,'Newsreader',176);
    line(g,paint.brass,1.45,31,104,173,104);
    label(g,i<2?'MILL GARDENS':'NORTH STRAND',102,128,11,light,'center',573,'Manrope',161);
    label(g,'ASTER    /    VIII',102,152,12,paint.brass,'center',564,'Manrope');
    g.restore();
  });
  // The spare panel between the building signs and the smaller enamel
  // tags carries the public side of two working entries.
  g.save();g.translate(512,512);
  for(const [offset,name,color] of [[0,'C Y C L E    C H A R G I N G','#24443d'],[64,'M I L L    G A R D E N S','#593a2e']]){
    g.fillStyle=color;g.fillRect(0,offset,512,64);
    g.strokeStyle=paint.brass;g.lineWidth=1.51;
    g.strokeRect(12,offset+7,488,50);
    label(g,name,256,offset+43,35,paint.ivory,'center',614,'Manrope',434);
  }
  g.restore();
  varieties.forEach((name,i)=>{
    const y=830+i*47;
    g.fillStyle='#322e28';g.fillRect(816,y,208,47);
    label(g,name,920,y+33,27,'#eadfc5','center',520,'Newsreader',188);
  });
}
export function shopLetters(app,b){
  const m=app.quay.m,points=[],uv=[],idx=[];
  function card(frame,w,h,u,v,uw,vh){
    const j=points.length/3;
    for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
      const p=frame.point((x-.5)*w,(y-.5)*h,0);
      points.push(p.x,p.y,p.z);uv.push((u+uw*x)/1024,1-(v+vh*(1-y))/1024);
    }
    idx.push(j,j+1,j+2,j,j+2,j+3);
  }
  function letter(row,palette){
    const {type,d,w,door}=row;
    const j=signs.findIndex(s=>s[0]===type);
    const [,,,,,width,x,foot]=signs[j],mill=type==='mill';
    const h=mill?.759:width*.218;
    const base=palette[4]+palette[5]+.194;
    const z=d+(mill?.48:.218),y=base+foot*.54+h*.5;
    // Copper flashing covers the paired feet. A continuous angle under
    // the enamel transfers wind pressure back to the roof uprights.
    for(const i of [-1,1]){
      const a=x+i*.32*width;
      b.box(m.powder,a,base+.5*(h+.5*foot)-.034,z-.098,.08,h+.514*foot,.082);
      b.box(m.rail,a,base+.017,z-.108,.216,.042,.304);
      b.box(m.oil,a,base+.04,z-.159,.111,.063,.121);
    }
    b.box(m.steel,x,y,z,width+.074,h+.063,.119,{color:palette[1]});
    b.box(m.brass,x,y+h*.5+.029,z+.008,width+.118,.037,.161,{tone:.746});
    card(b.at(x,y,z+.06),width,h,(j&1)*512+6,(j>>1)*128+6,500,116);
    if(door)return;
    const room=mill?3.206:Math.min(2.272,w*.37);
    const stamp=.298;
    const a=room*.5+.234;
    b.box(m.brass,a,1.511,d+.039,stamp+.027,.308,.058,{tone:.792,level:3});
    b.box(m.powder,a,1.511,d-.044,stamp+.009,.296,.118,{level:3});
    card(b.at(a,1.511,d+.069),stamp,.278,j%5*204+4,646+188*Math.floor(j/5),196,180);
  }
  function install(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    const mat=paper(1024,1024,art,{roughness:.46});
    const mesh=new T.Mesh(g,mat);mesh.name='North strand · enamel';
    mesh.boundingBox=g.boundingBox;
    b.group.add(mesh);b.parts.push({mesh,level:1,limit:935});
  }
  function varietal(frame,index){
    card(frame,.236,.057,820,831+47*index,200,45);
  }
  function inscription(frame,w,h,id){
    card(frame,w,h,516,515+64*id,504,58);
  }
  return {letter,install,varietal,inscription};
}

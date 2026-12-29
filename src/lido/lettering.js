import * as T from 'three';
import {rng,TAU,upAt,toSHZ} from '../base/space.js';
import {swatch} from '../intake/finish.js';
import {S,Z,half,pi,signs} from './site.js';
import {front,cells} from './cabana.js';
import {west} from './gallery.js';
import {coat} from './finish.js';

const rects={
  west:[0,0,823,567],works:[825,0,823,567],
  rule:[1650,0,398,2048],
  south:[0,758,641,897],palm:[643,758,641,897],
  book:[1286,758,362,488],rosette:[1286,1247,362,362],
  badge:[0,1658,864,390],strip:[868,1658,773,390]
};
for(let i=0;i<6;i++)rects[i]=[275*i,569,272,186];
const cream='#f4ead2',gold='#e1ae64',enamel='#154440',blue='#266068',jade='#4e8f82',
      chestnut='#773427',orange='#b24d31',teal='#152f37';
function fill(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
function circle(g,c,x,y,r,stroke=0){
  g.beginPath();g.arc(x,y,r,0,TAU);
  if(stroke){g.lineWidth=stroke;g.strokeStyle=c;g.stroke()}
  else{g.fillStyle=c;g.fill()}
}
function line(g,c,w,...pts){
  g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(pts[0],pts[1]);
  for(let j=2;j<pts.length;j+=2)g.lineTo(pts[j],pts[j+1]);
  g.stroke();
}
function text(g,message,x,y,em,c,weight=560,face='Manrope',align='left',width=2048){
  g.font=weight+' '+em+'px '+face;g.fillStyle=c;g.textAlign=align;
  g.fillText(message,x,y,width);
}
function radial(g,x,y,scale,pigment,ground){
  g.save();g.translate(x,y);g.scale(scale,scale);
  circle(g,pigment,0,0,100,3.7);
  circle(g,pigment,0,0,88,2.4);
  for(let i=0;i<8;i++){
    g.rotate(pi/4);g.beginPath();g.moveTo(0,-77);
    g.bezierCurveTo(-26,-49,-5,-31,0,-12);
    g.bezierCurveTo(6,-31,25,-49,0,-77);
    g.fillStyle=pigment;g.fill();
  }
  circle(g,pigment,0,0,20);
  circle(g,ground,0,0,9);
  g.restore();
}
function wave(g,w,y,n,color,size,amp){
  g.strokeStyle=color;g.lineWidth=size;g.beginPath();
  for(let i=0;i<=144;i++){
    const x=w*i/144,b=y+amp*Math.cos(TAU*n*i/144);
    if(i===0)g.moveTo(x,b);else g.lineTo(x,b);
  }
  g.stroke();
}
function border(g,w,h,pigment,ground){
  fill(g,ground,0,0,w,h);
  for(const inset of [11,19]){
    g.lineWidth=inset===11?4:1.6;g.strokeStyle=pigment;
    g.strokeRect(inset,inset,w-inset*2,h-inset*2);
  }
}
function plate(g,w,h,id){
  border(g,w,h,gold,enamel);radial(g,w-116,112,.631,gold,enamel);
  text(g,'TAMARIND     /     EASTERN HEAT DISTRICT',54,81,23,gold,696);
  text(g,id==='west'?'East Lido':'The eight springs',53,176,id==='west'?94:75,cream,492,'Newsreader','left',565);
  line(g,gold,2,56,204,w-56,204);
  const rows=id==='west'?
    ['Warm pool     29 °C       ·       184 mm at the centre',
     'Walk in anywhere along the sloping edge.',
     'Wading only.  Please keep the rim clear.',
     'One pull on the lever starts a round of jets.',
     'Changing cabins on the south terrace.'] :
    ['The first hot water reached the baths in 6118.',
     'It came from the tram works. We still take',
     'their surplus heat through a stack of thin',
     'copper plates. The two waters never mix.',
     'Nine of the first plates remain in service.'];
  rows.forEach((row,i)=>text(g,row,55,273+47*i,29,cream,508,'Manrope','left',w-111));
  text(g,id==='west'?'BATHS COMMITTEE        ·        EAST LIDO':'HEAT EXCHANGER  6E        ·        REFIT OF 6317',55,516,21,gold,671);
}
function rule(g,w,h){
  const random=rng(6321);
  fill(g,'#cead7a',0,0,w,h);
  for(let i=0;i<284;i++){
    const x=random(0,w);
    line(g,'rgba(64,35,11,'+random(.022,.109)+')',random(.44,1.71),x,0,x+random(-6,6),h*.27,
      x+random(-8,8),h*.731,x+random(-4,4),h);
  }
  for(const side of [7,w-22])fill(g,'#977047',side,0,14,h);
  text(g,'C  03',w*.5,112,47,chestnut,703,'Manrope','center');
  // Surveyed marks. The ash board runs from 0.420 to 1.920 metres.
  const ypos=m=>h-(m-.42)/1.5*h;
  for(let cm=44;cm<=178;cm++){
    const y=ypos(cm/100);
    const a=cm%10===0?56:cm%5===0?37:14;
    line(g,'#714928',cm%10===0?2.95:1.21,26,y,26+a,y);
    if(cm%10===0)text(g,String(cm),88,y+9,24,'#6f4726',548);
  }
  for(const [y,name,c] of [
    [.743,'Meli   6331',teal],[.864,'Meli   6332',blue],[.961,'Sao    6173','#825339'],
    [1.048,'Mei    6258','#544138'],[1.149,'Meli  6335',teal],[1.248,'Sao   6177','#795534'],
    [1.313,'Meli   6337',teal],[1.404,'Meli   6338',blue],[1.482,'Mei    6264','#544138'],
    [1.566,'Meli   6340',teal],[1.637,'Meli   6341',orange],[1.706,'Sao   6182','#92684b']
  ]){
    g.save();g.translate(128,ypos(y));g.rotate(random(-.047,.044));
    line(g,c,2.7,0,0,219,random(-3.6,2.3));
    g.font='italic 526 39px Newsreader';g.textAlign='left';g.fillStyle=c;
    g.fillText(name,36,-9);
    g.restore();
  }
  radial(g,248,h-191,.756,chestnut,'#cead7a');
}
function poster(g,w,h,front){
  const bg=front?'#efd3a2':'#225255';
  const ink=front?teal:cream;
  fill(g,bg,0,0,w,h);
  circle(g,front?orange:gold,w*.5,333,176);
  for(let j=0;j<11;j++){
    const y=382+16*j;
    const col=[jade,cream,blue,enamel][j%4];
    wave(g,w,y,5,col,17,7.84);
  }
  fill(g,front?blue:enamel,0,545,w,h-545);
  radial(g,w*.5,294,1.063,front?cream:enamel,front?orange:gold);
  text(g,front?'EAST   LIDO':'TAMARIND',w*.5,105,64,ink,642,'Manrope','center');
  text(g,front?'The warm pool':'Eight springs',w*.5,689,74,cream,479,'Newsreader','center',w-92);
  text(g,front?'29 °C     /     WADING ONLY':'SINCE  6118',w*.5,764,31,cream,603,'Manrope','center');
  text(g,front?'C A B I N S    1 – 3':'C A B I N S    4 – 6',w*.5,836,26,gold,692,'Manrope','center');
  // The mural was fired in individual sections. Misregistration is
  // bounded by the pointing joint, and the repaired blues differ by kiln.
  const random=rng(6229);
  for(let y=0;y<h;y+=h/14)for(let x=0;x<w;x+=w/10){
    fill(g,'rgba(235,217,195,'+random(.0,.101)+')',x,y,w/10,h/14);
    line(g,'#8d8274',1.68,x,y,x+w/10,y);
    line(g,'#958778',1.57,x,y,x,y+h/14);
  }
}
function face(g,id,w,h){
  if(id==='west'||id==='works')plate(g,w,h,id);
  else if(id==='rule')rule(g,w,h);
  else if(id==='south'||id==='palm')poster(g,w,h,id==='south');
  else if(id==='book'){
    border(g,w,h,gold,enamel);
    text(g,'The eighth',w*.5,102,49,cream,485,'Newsreader','center');
    text(g,'spring',w*.5,153,49,cream,485,'Newsreader','center');
    radial(g,w*.5,267,.772,gold,enamel);
    text(g,'BATH SONGS',w*.5,399,24,cream,659,'Manrope','center');
    text(g,'TEO   /   6341',w*.5,441,19,gold,572,'Manrope','center');
  }else if(id==='rosette'){
    fill(g,enamel,0,0,w,h);radial(g,w*.5,h*.5,1.632,gold,enamel);
  }else if(id==='badge'){
    border(g,w,h,gold,enamel);radial(g,139,h/2,.882,gold,enamel);
    text(g,'EAST  LIDO',279,198,80,cream,557,'Manrope','left',519);
    text(g,'6118     /     EIGHT SPRINGS',281,266,34,gold,639);
  }else if(id==='strip'){
    border(g,w,h,enamel,cream);
    text(g,'PULL',w*.5,205,123,enamel,693,'Manrope','center');
    text(g,'O N C E',w*.5,311,58,blue,564,'Manrope','center');
  }else{
    const bg=id==='3'?chestnut:enamel;
    border(g,w,h,gold,bg);
    text(g,'0'+(Number(id)+1),w*.5,144,124,cream,546,'Newsreader','center');
  }
}
function paint(low){
  if(typeof document==='undefined')return new T.Texture();
  const atlas=document.createElement('canvas'),factor=low?.75:1;
  atlas.width=atlas.height=2048*factor;
  const g=atlas.getContext('2d');g.scale(factor,factor);
  fill(g,enamel,0,0,2048,2048);
  for(const [id,[x,y,w,h]] of Object.entries(rects)){
    g.save();g.translate(x,y);
    g.beginPath();g.rect(0,0,w,h);g.clip();
    face(g,id,w,h);g.restore();
  }
  const base=g.getImageData(0,0,atlas.width,atlas.height),a=base.data,t=rng(6118);
  for(let j=0;j<a.length;j+=4){
    const r=t(-3.8,3.8);
    a[j]+=r;a[j+1]+=r;a[j+2]+=r;
  }
  g.putImageData(base,0,0);
  const map=new T.CanvasTexture(atlas);map.name='Tamarind • fired inscriptions';
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return map;
}
function uv(id,u,v){
  const [l,t,w,h]=rects[id];
  return [(l+2+(w-4)*u)/2048,1-(t+2+(h-4)*(1-v))/2048];
}
function sign(k,id,x,y,z,w,h,angle=0){
  k.grid(k.p.letters,Math.max(1,Math.ceil(w/.12)),Math.max(1,Math.ceil(h/.124)),(u,v)=>{
    const q=(v-.5)*h;
    return [[x+w*(u-.5),y+q*Math.cos(angle),z+q*Math.sin(angle)],[0,-Math.sin(angle),Math.cos(angle)],uv(id,u,v)];
  });
}
function read(k,id,label,point,eye,target,vertical,horizontal,back='Step back'){
  const up=upAt(toSHZ(point).x);
  const inside=user=>Math.abs(user.p.x-S-cells[2])<1.449&&user.p.z>Z+front+.236&&user.p.z<Z+front+3.561;
  k.app.actions.add({id,label,point,fixed:true,reach:2.113,radius:.42,
    enabled:id==='lidoMarks'?inside:()=>true,
    inspect:{eye,target,up,vertical,horizontal,back}});
}
function stand(k,id,a){
  const p=k.p;
  k.frame(-19.674,0,a*2.393,-half,()=>{
    k.block(0,0,.827,.454,-.035,1.531);
    k.box(p.slate,0,.069,0,.819,.141,.428);
    for(const s of signs){
      k.box(p.green2,.298*s,.692,-.065,.061,1.142,.072);
      k.box(p.etched,.298*s,.182,-.065,.101,.114,.114);
    }
    k.box(p.etched,0,1.349,0,.818,.566,.061);
    sign(k,id,0,1.349,.034,.796,.544);
    for(const s of signs)for(const t of signs)k.rod(p.brass,[s*.376,1.349+t*.25,.033],
      [s*.376,1.349+t*.25,.041],.007,{seg:6});
    k.box(p.green,0,1.667,.043,.829,.047,.162);
    k.box(p.lamp,0,1.639,.064,.721,.009,.046,{faces:32});
    read(k,'lido'+id,id==='west'?'Read the enamel sign':'Read about the heat exchanger',
      k.point(0,1.321,.048),k.point(0,1.338,.893),k.point(0,1.349,.033),42,56);
  });
}

// Original cast letters, including the counters and the depth of the
// bronze returns. These stay legible from either approach in free flight.
function letters(k){
  const p=k.p;
  k.frame(west[0],0,0,-half,()=>{
    k.box(p.green2,0,6.293,.311,5.478,.112,.11,{step:.426});
    for(const i of [-2,-1,0,1,2]){
      k.box(p.etched,i*1.284,6.222,.311,.121,.209,.136);
      k.box(p.patina,i*1.284,6.149,.311,.191,.029,.213);
    }
    const span=.458,shift=.627;
    const contours={
      E:[[-.369,0],[.363,0],[.363,.131],[-.218,.131],[-.218,.434],[.244,.434],[.244,.565],[-.218,.565],[-.218,.868],[.363,.868],[.363,1],[-.369,1]],
      A:[[-.488,0],[-.104,1],[.104,1],[.488,0],[.317,0],[.222,.261],[-.222,.261],[-.317,0]],
      T:[[-.424,1],[.424,1],[.424,.866],[.076,.866],[.076,0],[-.076,0],[-.076,.866],[-.424,.866]],
      L:[[-.305,1],[-.154,1],[-.154,.131],[.358,.131],[.358,0],[-.305,0]],
      I:[[-.076,1],[.076,1],[.076,0],[-.076,0]]
    };
    const shape=letter=>{
      const c=new T.Shape();
      if(letter==='O'){
        c.absellipse(0,.5,.469,.513,0,TAU,false,0);
        const h=new T.Path();h.absellipse(0,.5,.317,.377,0,TAU,true,0);c.holes.push(h);
      }else if(letter==='D'){
        c.moveTo(-.376,0);c.lineTo(-.376,1);c.lineTo(-.04,1);
        c.bezierCurveTo(.526,1,.526,0,-.04,0);c.closePath();
        const h=new T.Path();h.moveTo(-.22,.143);h.lineTo(-.033,.143);
        h.bezierCurveTo(.329,.143,.329,.857,-.033,.857);h.lineTo(-.22,.857);h.closePath();c.holes.push(h);
      }else if(letter==='S'){
        c.moveTo(.328,.826);c.bezierCurveTo(.127,1.142,-.349,1.017,-.349,.736);
        c.bezierCurveTo(-.349,.401,.217,.484,.217,.253);
        c.bezierCurveTo(.217,.096,-.154,.071,-.26,.296);
        c.lineTo(-.388,.228);c.bezierCurveTo(-.232,-.143,.366,-.072,.366,.267);
        c.bezierCurveTo(.366,.601,-.195,.549,-.195,.748);
        c.bezierCurveTo(-.195,.933,.125,.895,.205,.759);c.closePath();
      }else{
        const [start,...rest]=contours[letter];
        c.moveTo(...start);for(const q of rest)c.lineTo(...q);c.closePath();
        if(letter==='A'){
          const h=new T.Path();h.moveTo(-.179,.391);h.lineTo(.179,.391);h.lineTo(0,.884);h.closePath();c.holes.push(h);
        }
      }
      return new T.ExtrudeGeometry(c,{depth:.137,curveSegments:8,bevelEnabled:false});
    };
    [...'EAST LIDO'].forEach((letter,i)=>{
      if(letter===' ')return;
      const x=(i-4)*shift+(i<4?.074:-.074);
      const g=shape(letter);
      k.shape(p.green,g,x,6.343,.285,undefined,[span,span,span]);
      k.shape(p.brass,g,x,6.343,.35,undefined,[span,span,.019]);
    });
  });
}

export function inscriptions(k){
  const mat=coat(new T.MeshStandardMaterial({map:paint(k.app.depot.compact)}),'Fired inscriptions');
  mat.userData.albedo=[.114,.143,.117];
  const p=k.p;p.letters=swatch(mat,0xffffff,.526,.093);
  k.detail(1,()=>{
    letters(k);
    for(const [id,s] of [['west',-1],['works',1]])stand(k,id,s);
    for(let i=0;i<6;i++)k.frame(cells[i],0,front,pi,
      ()=>sign(k,i,.891,1.663,.0699,.451,.288));
    for(const side of signs){
      const x=side*(Math.abs(cells[2])-1.572),z=front+1.916;
      k.frame(x,0,z,-half*side,()=>{
        k.box(p.etched,0,1.934,.02,1.263,1.76,.051,{step:.419});
        sign(k,side<0?'south':'palm',0,1.934,.049,1.224,1.713);
      });
    }
    for(const side of signs){
      k.frame(4.093*side,0,front+3.779,0,()=>{
        k.box(p.patina,0,1.554,.026,1.297,.604,.072,{step:.22});
        sign(k,'badge',0,1.554,.069,1.242,.557);
      });
    }
    // The ash jamb was saved every time the changing rooms were rebuilt.
    k.frame(cells[2]-1.477,0,front+1.637,half,()=>{
      k.box(p.walnut,0,1.173,0,.306,1.524,.044,{step:.168});
      sign(k,'rule',0,1.17,.024,.292,1.5);
      k.rod(p.brass,[0,.457,.024],[0,.457,.034],.008,{seg:8});
      k.rod(p.brass,[0,1.891,.024],[0,1.891,.034],.008,{seg:8});
      k.box(p.green,0,1.978,.082,.364,.036,.211);
      k.box(p.etched,0,1.969,.189,.379,.054,.027);
      k.box(p.lamp,0,1.955,.091,.264,.013,.128,{faces:32});
      read(k,'lidoMarks','Look at the pencil marks',k.point(0,1.283,.031),
        k.point(0,1.308,1.019),k.point(0,1.257,.035),68,26);
    });
    k.frame(-5.241,0,-18.383,.524,()=>k.frame(-.105,.6257,-.039,.254,()=>{
      sign(k,'book',0,0,0,.19,.268,-half);
    }));
    k.frame(-.56,.214,0,-half,()=>{
      k.box(p.bronze,0,0,0,.193,.098,.041);
      sign(k,'strip',0,0,.023,.179,.087);
      k.rod(p.patina,[0,0,-.191],[0,0,.001],.022,{seg:10});
    });
    k.shot('plaque',-20.852,-.015,-2.393,-19.674,1.364,-2.393);
    k.shot('height',cells[2]-.112,.008,front+1.77,cells[2]-1.479,1.206,front+1.637);
    k.shot('face',-27.338,-.184,-2.414,-18.976,3.194,-.364);
  });
}

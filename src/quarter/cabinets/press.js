import * as T from 'three';
import {rng} from '../../base/space.js';
import {tile,tau} from './bench.js';

const coal='#243b32',plum='#833923',paper='#eee4c9',linen='#d4c095';
function text(g,s,x,y,size,color=coal,font='Newsreader',weight=570,max=196){
  g.fillStyle=color;g.font=weight+' '+size+'px '+font+', serif';g.textAlign='center';
  g.fillText(s,x,y,max);
}
function fill(g,c,x=0,y=0,w=240,h=340){
  g.fillStyle=c;g.fillRect(x,y,w,h);
}
function mark(g,c,path){
  g.fillStyle=c;g.fill(new Path2D(path));
}
function draw(g,c,width,path){
  g.strokeStyle=c;g.lineWidth=width;g.stroke(new Path2D(path));
}
function disc(g,c,x,y,r,h=r){
  g.beginPath();g.ellipse(x,y,r,h,0,0,tau);g.fillStyle=c;g.fill();
}
function leaf(g,x,y,a,k,color=coal){
  g.save();g.translate(x,y);g.rotate(a);g.scale(k,k);
  mark(g,color,'M0 0 Q39 -32 93 -4 Q49 19 0 0');
  draw(g,paper,.89,'M0 0 Q36 -5 90 -4 M25 -2 l11 -11 M47 -3 l11 9');
  g.restore();
}
function paperGrain(g,count=1400){
  const rand=rng(2773);
  for(let i=0;i<count;i++){
    g.fillStyle=rand()<.55?'#62482223':'#fffdd04d';
    g.fillRect(rand(0,240),rand(0,340),rand(.2,1.23),rand(.26,1.82));
  }
}
function orchard(g){
  fill(g,'#e7dcb9');
  g.strokeStyle=coal;g.lineWidth=.8;g.strokeRect(12,13,216,314);
  text(g,'P Y R U S',120,44,17,coal,'Manrope',730);
  text(g,'Accessions     •     47',120,62,11,plum);
  draw(g,'#765534',3.6,'M119 142 Q134 99 109 83');
  leaf(g,123,106,-.37,.907);
  leaf(g,118,94,2.93,.806,'#626936');
  mark(g,'#59612d','M119 120 C139 118 140 146 164 169 C216 218 164 257 117 253 C72 257 30 213 71 171 C95 145 93 117 119 120');
  mark(g,'#c6a444','M118 125 C137 123 136 150 160 171 C211 218 163 253 117 250 C75 253 37 213 74 174 C99 142 93 125 118 125');
  mark(g,'#a27232','M137 148 Q224 216 142 244 Q185 214 137 148');
  mark(g,'#e9c975','M116 136 C113 160 68 181 85 218 C59 178 97 175 116 136');
  const r=rng(211);
  for(let i=0;i<526;i++){
    const x=r(-1,1),y=r(-1,1);
    if(Math.hypot(x,y)<1)disc(g,'#60372191',123+x*(51+10*y),199+46*y,r(.18,.8));
  }
  text(g,'October Bell',120,293,24,coal,'Newsreader',530);
  text(g,'Fig. 07     •     orchard archive',120,311,10,plum,'Manrope');
  paperGrain(g);
}
function press(g){
  fill(g,'#233f35');
  text(g,'M I R I',120,81,52,paper,'Manrope');
  draw(g,'#dfc78e',3,'M36 255 C63 206 138 159 182 107');
  for(let i=0;i<4;i++){
    leaf(g,67+i*31,213-i*29,-1.588+i*.061,.814-i*.073,'#d5c58f');
    leaf(g,54+i*33,232-i*30,.163,.811-i*.042,'#d5c58f');
  }
  for(const [x,y] of [[99,213],[128,186],[151,166],[75,254]])disc(g,'#b88c38',x,y,11,16);
  text(g,'Olive Row',120,301,25,paper);
  paperGrain(g);
}
function pip(g){
  fill(g,'#dcad6e');
  disc(g,plum,89,162,65);disc(g,'#cf5b25',152,195,59);
  mark(g,'#7e2d26','M136 137 Q92 177 121 245 Q103 198 136 137');
  leaf(g,125,128,-.42,1.151);
  leaf(g,128,130,-2.142,.715);
  text(g,'PIP',120,83,51,coal,'Manrope',800);
  text(g,'The soft ones first',120,292,23,plum);
  text(g,'APRICOT       •       DAMSON',120,312,10,coal,'Manrope',650);
  paperGrain(g);
}
const cards=[
  ['01','Amber graft','East garden'],
  ['08','Pyrus','October Bell'],
  ['17','Morello','South ridge'],
  ['44','Greengage','Stone Fruit'],
  ['STORE 47','Scion exchange','Bring two cuttings'],
  ['01   /   MIRI','Viridis','First press'],
  ['02   /   MIRI','Aurora','Olive Row'],
  ['MIRI','Pressed here','Weekly on Fifthday'],
  ['OLIVE  •  LYE','Castile soap','Cured six months'],
  ['P I P','Damson','Small batch  08'],
  ['P I P','Apricot','Small batch  11'],
  null,null,
  ['B  &  W','Central Station','Retired movement    W8'],
  ['No.   63','Regulator','Annual calibration'],
  ['SERVICE','Collection','Tag and receipt'],
  ['RECORDS','Spare wheels','Cut to order'],
  null,
  ['01','Rye','Upper mills'],
  ['02','Oats','Naked oat'],
  ['03','Lentils','Green'],
  ['04','Beans','Speckled'],
  ['SALT  BOX','Bring a jar','Tare at the scale'],
  ['KNOTS','Aizome','Blue vat   7'],
  ['KNOTS','Indigo','Blue vat   3'],
  ['KNOTS','Madder','Root dye'],
  ['KNOTS','Rose','Onion skins'],
  ['DROP IN','Mending circle','Sundays at three'],
  ['MILL   39','Barley','Stoneground'],
  ['MILL   39','Fine flour','White grain'],
  ['MILL   39','Malt','Slow roast'],
  ['THIRD GRIND','Malted flour','Ask for a sample'],
  ['BEDSTONE','Local basalt','32 years in use'],
  ['A','Riku','Batch 07'],
  ['B','Riku','Batch 17'],
  ['C','Riku','Batch 21'],
  ['D','Riku','Fibre paper'],
  ['MIXING DESK','Try a colour','One drop at a time'],
  null,null,null,null,
  ['DELIVERY','Local parcels','Two rounds daily'],
  ['COLLECTION','Postage paid','Up to ten kilos'],
];
cards[57-12]=['WOODWINDS','Flute and oboe','Workshop pair'];
cards[58-12]=['REEDS','Maple and spruce','Restored cello'];
cards[59-12]=['EVENING','Reading group','Fridays at seven'];
cards[60-12]=['EXCHANGE','Test firings','Oxidation and reduction'];
cards[61-12]=['ASH GLAZE','Handled pot','One litre'];
cards[62-12]=['COBALT','Bottle pair','Stoneware'];
cards[64-12]=['COTTON','Evening','Unbleached'];
cards[65-12]=['COTTON','Tidal blue','Organic'];
cards[66-12]=['FLAX','Sky','Double width'];
cards[67-12]=['FLAX','Haze','Warp dyed'];
cards[68-12]=['OPEN LESSON','At the loom','Fridays at six'];
function ticket(g,data,k){
  const [code,name,note]=data;
  const c=k%3===1?plum:coal;
  if(k===17||k===18){
    fill(g,k===17?paper:linen);
    leaf(g,51,87,-.42,1.372,c);
    text(g,code,120,127,22,c,'Manrope');
    text(g,name,120,195,52,c);
    text(g,note,120,229,19,c,'Manrope');
  }else{
    fill(g,k%4===1?'#e3d2a9':paper);
    g.save();g.scale(1,340/240);
    draw(g,c,2,'M16 72 h208 M16 174 h208');
    text(g,code,120,52,25,c,'Manrope',680);
    text(g,name,120,146,58,c,'Newsreader',525);
    text(g,note,120,210,22,c,'Manrope',610);
    g.restore();
  }
  paperGrain(g,220);
}
const plates={0:clock,1:salt,4:wash,5:collection,6:prelude,56:prelude,81:back,82:back,83:back,8:ceramic,51:stamp,52:stamp,53:stamp,2:stitch,10:bolts,3:meal,7:press,9:orchard,11:pip,23:clock,24:clock,29:clock};
export function proofs(compact){
  const size=compact?1024:2048;
  const c=document.createElement('canvas');c.width=c.height=size;
  const g=c.getContext('2d',{alpha:false});
  fill(g,paper,0,0,size,size);
  for(let k=0;k<84;k++){
    const [x,y,w,h]=tile(k);
    g.save();g.translate(x*size,y*size);g.scale(size*w/240,size*h/340);
    g.beginPath();g.rect(0,0,240,340);g.clip();
    if(plates[k])plates[k](g,k);
    else if(k>=69&&k<=80)pigeon(g,k);
    else if(cards[k-12])ticket(g,cards[k-12],k);
    g.restore();
  }
  const texture=new T.CanvasTexture(c);
  texture.name='Tamarind letterpress';
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=compact?2:4;
  return texture;
}

function clock(g,k=0){
  const ground=k===24?'#1e3634':k===23?'#ddc292':k===29?'#f1ddbe':'#eee8d3';
  const color=k===24?paper:'#192524';
  fill(g,ground);
  g.save();g.scale(1,340/240);g.translate(120,120);
  // A 10 kg dial covers a 240 degree sector in 200 g steps.
  // The pan is empty, so zero lines up with the unloaded pointer.
  const scale=k===29;
  for(let i=0;i<(scale?51:60);i++){
    const angle=scale?1.045+tau*i/75:i*tau/60,major=i%5===0;
    g.save();g.rotate(angle);
    const w=major?k===0?6:2.71:k===0?1.76:.97;
    const length=major?k===0?19:scale?9:11:6;
    fill(g,color,-w/2,-114,w,length);
    g.restore();
    if(major){
      const r=k===0?79:scale?94:84,number=scale?i/5:i===0?12:i/5;
      const roman=['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI'];
      text(g,k===23?roman[i/5]:String(number),r*Math.sin(angle),6-r*Math.cos(angle),k===0?23:scale?16:18,
        color,k===23?'Newsreader':'Manrope',k===0?760:650,52);
    }
  }
  if(k===23)for(const r of [105,68]){
    g.beginPath();g.strokeStyle=color;g.lineWidth=.76;g.arc(0,0,r,0,tau);g.stroke();
  }
  text(g,scale?'K I L O S':k===0?'BELL & WREN':'B  W',0,scale?-64:-26,scale?14:10,color,'Manrope',760,84);
  text(g,scale?'200 g':k===0?'TAMARIND':'No. 63',0,46,scale?11:8,color,'Manrope',600,68);
  disc(g,color,0,0,4);
  g.restore();paperGrain(g,410);
}
function salt(g){
  fill(g,'#ebd9ac');
  text(g,'SALT BOX',120,49,24,coal,'Manrope',800);
  draw(g,coal,6,'M73 101 L73 118 Q60 134 60 147 L60 211 Q60 227 76 227 H164 Q180 227 180 211 L180 147 Q180 134 167 118 V101 Z');
  fill(g,plum,67,79,106,17);
  for(let j=0;j<4;j++)for(let i=0;i<5;i++)disc(g,j%2?coal:plum,79+i*20+(j%2)*3,154+j*18,7,6);
  text(g,'Bring it back',120,278,30,coal);
  text(g,'Clean jars, any size',120,304,17,plum);
}
function meal(g){
  fill(g,'#e3c494');
  text(g,'S T O N E    M I L L',120,45,17,coal,'Manrope',720);
  text(g,'39',120,193,157,plum,'Newsreader',800);
  for(const s of [-1,1]){
    g.save();g.translate(120,238);g.scale(s,1);g.rotate(-.07);
    draw(g,coal,1.63,'M-11 -2 L94 4');
    for(let j=1;j<8;j++)for(const q of [-1,1]){
      g.save();g.translate(j*10,j*.46);g.scale(1,q);g.rotate(.597);
      disc(g,coal,8,0,10,3.79);
      draw(g,coal,.93,'M14 0 L31 0');g.restore();
    }
    g.restore();
  }
  text(g,'Before daybreak',120,288,24,coal);
  text(g,'The first batch leaves at five',120,309,11,plum,'Manrope');
  paperGrain(g);
}


function stitch(g){
  fill(g,'#214063');
  g.save();g.scale(1,340/240);
  g.setLineDash([3,2]);g.lineWidth=1.24;
  for(let i=-1;i<8;i++)for(let j=-1;j<8;j++){
    g.beginPath();g.arc(i*39,j*39,27.581,0,tau);
    g.strokeStyle=i===3&&j===3?'#db714f':'#ede4c8';g.stroke();
  }
  g.setLineDash([]);
  for(let y=0;y<=240;y+=2)fill(g,'#f5e7cc15',0,y,240,.45);
  g.restore();
}
function bolts(g){
  fill(g,'#233a5c');
  for(let x=5;x<240;x+=19){
    fill(g,'#a0b0ac',x,0,2,340);fill(g,'#a7b1ad',x+3,0,.81,340);
    fill(g,'#315685',x+5,0,8,340);
  }
  for(let y=0;y<340;y+=67){
    fill(g,'#b1af96',0,y,240,3);fill(g,'#bdb6a4',0,y+9,240,1);
    fill(g,'#192c47',0,y+2,240,5);
  }
  for(let y=0;y<=340;y+=2)fill(g,'#a3aca250',0,y,240,.51);
  for(const x of [4,228])fill(g,'#d1c4a6',x,0,4,340);
}

function wash(g){
  fill(g,'#e5debf');
  const random=rng(988881);
  disc(g,'#c35839',154,87,31);
  for(let i=0;i<5;i++){
    g.fillStyle=['#b5c7bc','#9faba1','#748e83','#466973','#264246'][i];
    g.beginPath();g.moveTo(0,340);
    for(let j=0;j<=85;j++){
      const x=240*j/85;
      const altitude=136+34*i+35*Math.cos(i+x*.024)+13*Math.sin(i*24+x*.036)+random(-4,3);
      g.lineTo(x,altitude);
    }
    g.lineTo(240,340);g.closePath();g.fill();
  }
  for(let i=0;i<27;i++)fill(g,'#c6cda34f',random(0,173),random(209,333),random(7,73),random(.3,1.9));
  for(let i=0;i<19;i++){
    const x=random(0,235),y=random(309,350);
    draw(g,'#152f31',.78,'M'+x+' '+y+'l'+random(-23,17)+' '+random(-91,-43));
  }
  fill(g,plum,19,27,17,23);text(g,'M',27,43,13,paper,'Newsreader',670);
  paperGrain(g,2321);
}
function collection(g){
  const post='#1d4c61';
  fill(g,paper);fill(g,post,0,0,240,116);
  for(let i=0;i<10;i++)fill(g,i%2?post:plum,i*24,326,13,14);
  mark(g,paper,'M116 59 Q88 53 93 26 Q116 32 116 59 M124 59 Q122 35 147 26 Q151 53 124 59 M120 45 Q107 23 120 17 Q130 22 120 45');
  text(g,'POST',120,98,31,paper,'Manrope',800,146);
  text(g,'Last collection',120,154,23,post);
  text(g,'15.40',120,228,67,plum,'Manrope',750);
  draw(g,post,1.9,'M23 249 H217');
  text(g,'Tamarind Terrace',120,279,24,post);
  text(g,'ROOM    81',120,303,14,post,'Manrope',720);
  paperGrain(g);
}
function stamp(g,k){
  const [name,place]=[['The graft keeper','145    Seed Exchange'],['Mei','73    Ink House'],['Bell & Wren','21    Wren Works']][k-51];
  fill(g,'#f1e6cb');
  g.save();g.scale(1,1.73);
  const c=k===52?plum:'#294455';
  fill(g,c,187,18,32,44);disc(g,paper,203,34,10);
  text(g,'A',203,39,11,c);
  for(let i=0;i<4;i++)draw(g,'#523c22',1.7,'M150 '+(31+5*i)+' q15 -5 35 0 t32 0');
  text(g,name,118,115,22,coal);text(g,place,117,148,20,coal);
  g.restore();
}
function pigeon(g,k){
  const keys=[21,25,29,33,37,41,45,49,53,57,61,65,69,73,77,81,85,89,93,97,101,109,125,145];
  fill(g,'#dac597');
  for(let s=0;s<2;s++)text(g,String(keys[k-69+12*s]),120,135+s*170,137,coal,'Manrope',730);
}


function ceramic(g){
  fill(g,'#dfcba2');
  g.save();g.scale(1,340/240);g.translate(120,120);
  const indigo='#26445a',rust='#803123';
  disc(g,indigo,0,0,117);disc(g,'#d2bb8d',0,0,114);
  const random=rng(7443);
  for(let i=0;i<3;i++){
    g.rotate(tau/3);
    const c=i===1?rust:indigo;
    mark(g,c,'M-23 -8 Q-8 -85 40 -95 Q102 -61 75 -13 Q56 18 46 -19 Q58 -64 28 -52 Q12 -41 -23 -8');
    for(let j=0;j<7;j++)draw(g,c,random(.8,1.7),'M-26 -12 Q'+(1+j*2)+' '+(-98+j*3)+' 42 -98');
    mark(g,c,'M12 -87 Q-8 -51 -31 -46 Q-44 -73 12 -87');
    for(let j=0;j<27;j++)disc(g,c,random(-23,6),random(-105,-77),random(.164,2));
    disc(g,c,28,-69,6);
  }
  g.restore();paperGrain(g,6611);
}

function prelude(g,k){
  fill(g,'#ece2c8');
  const pen='#35281f',p1=k===6;
  text(g,p1?'High Window':'Coda',120,34,20,pen);
  text(g,p1?'Prelude for cello':'Reeds    •    Parts',120,48,8,pen,'Manrope');
  const notes=p1?[0,2,4,5,2,4,1,0,6,5,3,1,2,2,0,-1]:[5,7,6,5,2,4,3,1,4,2,0,1,3,2,1,0];
  for(let row=0;row<5;row++){
    const y=77+row*52;
    for(let line=0;line<5;line++)fill(g,pen,16,y+line*5,208,.6);
    disc(g,pen,21,y+5,2.6);
    draw(g,pen,.936,'M21 '+(y+5)+' q11 -9 9 1 q-2 9 -12 12');
    for(const y1 of [2.4,7.4])disc(g,pen,35,y+y1,1);
    for(let bar=0;bar<4;bar++){
      const x=46+44*bar;
      fill(g,pen,x+43,y,.58,20);
      for(let q=0;q<4;q++){
        const n=notes[(bar*4+q+row*5)%notes.length];
        const a=x+q*9.7,b=y+20-n*2.5;
        disc(g,pen,a,b,3.25,2.09);
        fill(g,pen,n<4?a+2.5:a-3,n<4?b-15:b,.833,15);
      }
    }
  }
  text(g,p1?'1':'2',120,326,9,pen);
}
function back(g,k){
  const c=k===81?'#ae997a':k===82?'#cbc1a7':'#d8ccb4';
  fill(g,c);draw(g,'#665a4c',1.83,'M0 303 L91 164 M240 303 L149 164 M4 4 L120 188 L236 4');
  disc(g,'#a0513d',120,184,11,14);
}

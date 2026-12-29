import {label,arrow,paint,flower,line,disk} from '../quay/wayfinding.js';
import {planCorners} from './address.js';
import {rng} from '../base/space.js';
import {paper} from '../base/form.js';

// The walking map uses the same intrinsic coordinates as the pavement.
// Facing down the street toward the ferry, the river is at the top.
export const width=2048,height=1296,step=3.44,scale=.00079;
export const sx=x=>825+x*step,sy=z=>593+z*step;
const {enamel:ink,ivory,brass}=paint;
const field='#ced3b4',leaf='#a3b08b',lawn='#aaba8d',water='#89b2bd',deep='#357688',
  bone='#e7dfc7',stone='#b9ab96',road='#f8efd9',station='#316b63',rust='#a45233';
const stops=[
  ['Tamarind Court','Garden flats   /   lifts',1.635,3.407],
  ['Second Bloom','Bakery and grafting room',-19.25,-19.7],
  ['Quay Archive','Local records   /   reading room',18.67,-22.58],
  ['Tamarind Station','Rim Line',0,-48,station],
  ['Swift House','Cut flowers   /   market',-38.5,-91.5],
  ['Old Seed Garden','Pear alleys   /   Moon Room',33.2,-90.6],
  ['Pier 2','Reed Line   /   waterbus',4.425,-139.18,deep],
  ['Spindle Bridge','Footpath to the north bank',82.667,-141,deep],
  ['The old intake','Cistern   /   flood gate',-120,-93],
  ['Falling Minute','Public clock   /   Pine Prospect',-134,112],
  ['The Lido','Bathing   /   spring court',143,4],
];
export function walkingMap({residents,ways,set}){
  const mat=paper(width,height,(g,w,h)=>{
    const rand=rng(713309);
    const fill=(a,b,c,d,color)=>{g.fillStyle=color;g.fillRect(sx(a),sy(b),(c-a)*step,(d-b)*step)};
    const area=(col,corners)=>{
      g.beginPath();
      for(const [x,z] of corners)g.lineTo(sx(x),sy(z));
      g.closePath();g.fillStyle=col;g.fill();
    };
    const block=(corners,col=stone)=>{
      area('#a5957d',corners.map(([x,z])=>[x+1.2,z+1.12]));
      area(col,corners);
    };
    const box=(x,z,a,b,c)=>block([[x,z],[a,z],[a,b],[x,b]],c);
    const stroke=(col,l,...pts)=>line(g,col,l,...pts.map((v,i)=>i%2?sy(v):sx(v)));
    g.fillStyle=ink;g.fillRect(0,0,w,h);
    g.save();
    g.beginPath();g.rect(31,30,1437,1103);g.clip();
    fill(-250,-180,190,170,field);
    area(lawn,[[-235,-130],[-202,-99],[-207,28],[-175,55],[-112,57],[-84,89],[-76,120],[-19,127],[7,163],[-250,163]]);
    area(lawn,[[23,133],[83,124],[90,68],[182,33],[190,175],[16,156]]);
    area(water,[[-268,-66],[-235,-102],[-226,-109],[-194,-125],[-190,-132],[110,-132],[145,-119],[169,-105],[195,-79],[195,-180],[-268,-180]]);
    for(let i=0;i<71;i++){
      const x=rand(-231,170),z=rand(-164,-136.7);
      stroke('#a9c6c7',1.17,x,z,x+rand(1.23,6.7),z);
    }
    for(const q of set.trees)disk(g,sx(q.x),sy(q.z),q.r*step*.781,rand()<.5?'#93a47e':leaf);
    fill(-190,-132,110,-118,road);
    fill(-65.375,-58.275,68.21,-37.764,road);
    fill(-7.065,-118,7.065,-55,road);
    fill(-32.48,-37.764,32.48,12.12,road);
    fill(-4.632,-141,27.35,-132,road);
    fill(18.1,-137.8,46.5,-132,road);
    fill(79.85,-170,85.485,-132,road);
    for(const r of ways.patches){
      const natural=r.style==='soil'||r.style==='trail';
      area(natural?'#f5dfb7':road,r.corners);
    }
    for(const lot of residents.addresses)block(planCorners(lot));
    for(const [a,b,c,d] of [[-32,-7,-5.7,10],[5.7,-7,32,10],[-30,-33,-16.7,-11],[16,-32,30,-12],[-3,4,3,11]]){
      box(a,b,c,d,'#ae957a');
    }
    for(const x of [-4.55,-.02,4.55])fill(x-.44,-8,x+.44,5,'#d6cabe');
    fill(-166,-118,-78,-65,leaf);
    fill(-166,-98,-78,-92,road);fill(-122,-118,-116,-65,road);
    for(let x=-157;x<=-98;x+=22){
      box(x,-114,x+13,-102,'#809c99');box(x,-88,x+13,-74,'#7c9a99');
    }
    box(-134,-107,-106,-83,'#a68a68');
    fill(7.065,-118,63.7,-62,lawn);
    for(let x=12.1;x<59;x+=5.78)for(let z=-111;z<-68;z+=6.24)
      disk(g,sx(x),sy(z),6.4,'#768f62');
    fill(7.065,-93.48,79,-89.52,road);fill(28.43,-118,32.39,-58.28,road);
    box(47.44,-111.755,57.84,-103.845,'#a59577');
    fill(-63,-110,-14,-73,bone);
    fill(-64,-93.48,-14,-89.52,road);fill(-40.5,-110,-36.5,-73,road);
    box(-53.83,-101.01,-23.17,-81.99,'#be8e65');
    fill(-144,102,-124,122,bone);
    fill(115,1.12,123,6.88,road);fill(141,-26,145,34,road);fill(164,2.25,169,5.75,road);
    fill(122.696,-18.464,164.6,27.76,'#d6bea0');
    fill(124.1,-16.91,162.995,26.2,road);
    g.beginPath();g.ellipse(sx(143),sy(4),10.8*step,14.4*step,0,0,Math.PI*2);
    g.fillStyle=water;g.fill();
    stroke('#829c8c',6,-237,-48,96,-48,136,-47.6,168,-42,193,-30);
    stroke('#e4e5c8',2,-237,-48,96,-48,136,-47.6,168,-42,193,-30);
    fill(-33,-51.65,33,-44.3,station);
    const pathLabel=(t,x,z,angle=0,col='#595d50',size=15.5,track=1.67)=>{
      g.save();g.translate(sx(x),sy(z));g.rotate(angle);
      g.letterSpacing=track+'px';label(g,t,0,size*.342,size,col,'center',685);g.restore();
    };
    pathLabel('THE   LONG   GARDEN',-65,63.06);
    pathLabel('ELM   STREET',-145,4);
    pathLabel('ELM   STREET',-75,4);
    pathLabel('SPINDLE   WALK',82.667,5,-Math.PI*.5);
    pathLabel('SOUTH   SLOPE',4,57.12,-Math.PI*.5);
    pathLabel('VIADUCT   GARDENS',-160,-43.8,0,'#5f665d',13.37);
    pathLabel('FERRY   ROAD',116,57.44,-.182);
    pathLabel('PINE   PROSPECT',-178.2,128.2,0,ink,15);
    pathLabel('RIM    LINE',108,-51.6,0,station,14);
    pathLabel('THE   LANDING',-96,-125.3);
    pathLabel('N O R T H    B A N K',126,-150.3,0,ink,16);
    arrow(g,sx(91.84),sy(-151),17,-Math.PI/2,ink);
    stroke(ink,2,-217,133,-167,133);
    for(const x of [-217,-192,-167])stroke(ink,2,x,131.762,x,134.105);
    label(g,'50 m',sx(-192),sy(140),17,ink,'center',630);
    g.restore();
    function index(i,x,y,color,r=18){
      disk(g,x,y,r+2.1,ivory);disk(g,x,y,r,color);
      label(g,String(i+1),x,y+.365*r,r*1.048,ivory,'center',760);
    }
    line(g,brass,2,1517,183,2003,183);
    flower(g,1541,73,58,brass);
    label(g,'ASTER  VIII     /     DISTRICT  07',1594,83,21,brass,'left',687);
    label(g,'Tamarind Quay',1513,156,68,ivory,'left',435,'Newsreader',491);
    stops.forEach(([name,detail,x,z,col=rust],i)=>{
      const y=231+i*89.52;
      index(i,sx(x),sy(z),col);index(i,1540,y+6,col,20);
      label(g,name,1588,y+3,33.7,ivory,'left',604);
      label(g,detail,1588,y+34,21.9,'#d2cdb4','left',485);
    });
    line(g,brass,2,1517,1191,2003,1191);
    label(g,'SURVEY   6339     /     SHEET   07 A',1515,1248,21,brass,'left',605);
    disk(g,75,1200,23,ivory);disk(g,75,1200,18,'#cc3522');disk(g,75,1200,5,'#ef8766');
    label(g,'You are here',121,1214,42,ivory,'left',625);
    line(g,road,9,519,1201,592,1201);
    label(g,'Public streets',618,1211,29,ivory,'left',515);
    line(g,'#f5dfb7',6,853,1201,928,1201);
    label(g,'Woodland paths',955,1211,29,ivory,'left',515);
    arrow(g,1246,1200,24,-Math.PI*.5,brass);
    label(g,'To the river',1278,1211,29,ivory,'left',515);
  },{emissive:0xfff8ed,emissiveIntensity:.18});
  mat.roughness=.424;mat.emissiveMap=mat.map;
  mat.name='District survey · register 07 A';
  mat.userData.lantern=.187;
  return mat;
}


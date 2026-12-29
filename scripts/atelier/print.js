// Original artwork and lettering for Lian's bench. No scanned images or fonts
// are stored in the application. Regenerate the ink atlas with build.mjs.
import {rng} from '../../src/base/space.js';
import {layouts,atelierPrintSize} from '../../src/atelier/plates.js';
const rand=rng(698345);
const canvas=document.createElement('canvas');
canvas.width=canvas.height=atelierPrintSize;
const a=canvas.getContext('2d',{willReadFrequently:true});
const tau=2*Math.PI;
const shape=(s)=>typeof s==='string'?new Path2D(s):s;
function fill(d,c){a.fillStyle=c;a.fill(shape(d))}
function stroke(d,c,w=1){a.strokeStyle=c;a.lineWidth=w;a.stroke(shape(d))}
function ellipse(x,y,rx,ry,c,rot=0){a.beginPath();a.ellipse(x,y,rx,ry,rot,0,tau);a.fillStyle=c;a.fill()}
function line(x,y,X,Y,c,w=1){a.beginPath();a.moveTo(x,y);a.lineTo(X,Y);a.strokeStyle=c;a.lineWidth=w;a.stroke()}
function patch(x,y,w,h,c){a.fillStyle=c;a.fillRect(x,y,w,h)}
function label(msg,x,y,font,c,align='left',tracking=0){
  a.save();a.textAlign=align;a.font=font;a.fillStyle=c;
  if(!tracking)a.fillText(msg,x,y);
  else {
    const str=[...msg],width=str.reduce((v,ch)=>v+a.measureText(ch).width,0)+tracking*(str.length-1);
    if(align==='center')x-=.5*width;else if(align==='right')x-=width;
    a.textAlign='left';
    for(const ch of str){a.fillText(ch,x,y);x+=a.measureText(ch).width+tracking}
  }
  a.restore();
}
function within(d,fn){a.save();a.clip(shape(d));fn();a.restore()}
function place(x,y,theta,kx,ky,fn){a.save();a.translate(x,y);a.rotate(theta);a.scale(kx,ky);fn();a.restore()}
function draw(id,w,h,bg,fn){
  const [x,y,r,s]=layouts[id];a.save();
  a.translate(x,y);patch(-7,-7,r+14,s+14,bg);
  a.beginPath();a.rect(0,0,r,s);a.clip();
  a.scale(r/w,s/h);a.lineJoin='round';a.lineCap='round';fn();a.restore();
}
const black='#2f2b22',terracotta='#a3422c',olive='#596342';
function gradient(x,y,p,q,...stops){
  const g=a.createLinearGradient(x,y,p,q);stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));return g;
}
function halo(x,y,r,...stops){
  const g=a.createRadialGradient(x,y,0,x,y,r);stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));return g;
}
// Pigment pools along fine strokes. Use a second, wandering contour on turning edges.
function veins(x,y,theta,L,W,arc=22,paint=0){
  place(x,y,theta,L/300,W/140,()=>{
    const p=new Path2D(),cols=[
      ['#3e4930','#64723c','#7e843d','#bbb44e','#454b2b'],
      ['#495035','#495e3b','#6b7549','#99924d','#4a4627'],
      ['#343c2a','#34432d','#525b35','#877b3f','#363d25'],
      ['#83703f','#ac9046','#caae51','#ddd478','#5a562a']][paint];
    function off(t,s){
      return Math.pow(Math.sin(Math.PI*t),.86)*(69+27*(.5-t)+9*Math.sin(t*7+s)+3*Math.cos(t*25+3*s));
    }
    function spine(t){return arc*Math.sin(Math.PI*t)+3.5*Math.sin(t*2*Math.PI)}
    p.moveTo(0,0);
    for(const s of [-1,1])for(let i=1;i<=88;i++){
      const t=s===-1?i/88:1-i/88;
      p.lineTo(t*300,spine(t)+s*(off(t,s)+(i%2?rand(-.1,3.5):rand(-1,0))));
    }
    p.closePath();
    const wash=gradient(-8,-46,235,56,cols[0],cols[1],cols[2],cols[3],cols[4]);
    fill(p,wash);stroke(p,'#322d14dc',1.5);
    within(p,()=>{
      const shadow=new Path2D();
      shadow.moveTo(0,0);for(let i=0;i<=45;i++)shadow.lineTo(300*i/45,spine(i/45));
      shadow.lineTo(330,150);shadow.lineTo(-5,180);shadow.closePath();
      fill(shadow,'#22291580');
      for(let i=0;i<96;i++) {
        const t=rand(),j=rand(-24,24);
        ellipse(t*310,j+spine(t),rand(5,28),rand(.7,6),i%3?'#efd78917':'#201b1512',rand(-.35,.3));
      }
      for(let i=0;i<26;i++) {
        const t=i/27,s=i%2?1:-1;
        const r0=300*t,r1=r0+rand(12,22),r2=300*(.21+.78*t),r3=300*(.25+.745*t);
        const y0=spine(t),y1=y0+rand(-5,5),y3=spine(r3/300)+s*off(r3/300,s),y2=y3-s*rand(1,17);
        const path=new Path2D();path.moveTo(r0,y0);path.bezierCurveTo(r1,y1,r2,y2,r3,y3);
        stroke(path,'#211c1dc0',1.2);
        a.save();a.translate(.7,.93);stroke(path,'#edd285aa',.9);a.restore();
        for(let j=0;j<4;j++){
          const h=.12+.175*j,dh=1-h;
          const u=dh*dh*dh*r0+3*dh*dh*h*r1+3*dh*h*h*r2+h*h*h*r3;
          const v=dh*dh*dh*y0+3*dh*dh*h*y1+3*dh*h*h*y2+h*h*h*y3;
          line(u,v,u+8+rand(0,4),v+s*rand(-1,8),'#2b241f99',.6);
        }
      }
      for(let i=0;i<520;i++){
        const x=rand(5,300),y=rand(-110,130);
        line(x,y,x+rand(1,5),y+rand(-2,3),i%4?'#19181a4d':'#f5d78b5d',rand(.45,1.25));
      }
      let mid=new Path2D();for(let i=0;i<=78;i++)mid.lineTo(i*300/78,spine(i/78));
      stroke(mid,'#282726',3.9);stroke(mid,'#c8b971',2);
    });
  });
}
function branch(path,w,c1='#3e3227',c2='#685039',c3='#be9764'){
  stroke(path,c1,w);stroke(path,c2,w*.68);
  a.save();a.translate(-w*.19,-w*.12);stroke(path,c3,w*.15);a.restore();
}
function pear(x,y,theta,k,kind=0){
  place(x,y,theta,k,k,()=>{
    const pear='M -6 0 C -39 -8 -72 22 -80 76 C -92 132 -128 159 -161 213 C -204 283 -190 339 -170 378 C -146 423 -92 446 -45 450 C 4 455 64 450 101 439 C 156 422 190 374 186 305 C 182 222 121 164 95 99 C 73 38 58 -8 15 1 C 7 3 2 6 -6 0 Z';
    const colors=kind?['#e6cf6e','#bf9d39','#ad5528','#9c3b26','#602c22']:['#f2d883','#d6b944','#ba9538','#9e6a28','#693f21'];
    fill(pear,halo(-73,201,304,...colors));
    within(pear,()=>{
      fill(pear,gradient(-58,-20,111,343,'#58401c44','#72552200','#ddae4500','#b642235a'));
      fill(pear,halo(-140,260,212,kind?'#dc82348f':'#efe1a45f','#e8d4a200'));
      for(let i=0;i<560;i++){
        const x=rand(-240,220),y=rand(-44,502);
        const px=x-.2*(y-100);
        ellipse(x,y,rand(.6,12),rand(.7,13),px+rand(-150,220)>0?'#57270d0f':'#fff9bd17',rand(-1,1));
      }
      // Chipped stipple and very fine engraved hatching on the shaded side.
      for(let i=0;i<10400;i++){
        const u=rand(-190,190),v=rand(0,456),k=u/(90+92*Math.sin(v*Math.PI/669));
        const mark=rand(.27,1.15);
        if(rand()<.075)ellipse(u,v,mark*2,mark*1.5,'#64381874',k);
        if(rand()<.63-k*.14)ellipse(u+.43,v+.45,mark*.91,mark*.82,'#ffe6afab',k);
        else ellipse(u,v,mark*.96,mark*.79,'#3e2015a5',k);
      }
      for(let j=0;j<450;j++){
        const x=rand(-212,203),y=rand(108,495);
        const dx=(x+50)/175,dy=(y-231)/208;
        if(dx*dx+dy*dy+rand(-.17,.48)<1)continue;
        const d=rand(3.5,13);
        const x0=x-d*dy,y0=y+d*dx;
        line(x,y,x0,y0,'#3b1c1b6b',rand(.4,1.2));
      }
      // Calyx scar and short, downward-curled sepals.
      ellipse(7,444,42,13,'#52270e5b',-.04);
      ellipse(7,447,20,7,'#231910bb');
      for(let i=0;i<5;i++){
        const sign=i%2?1:-1;
        const p=new Path2D();p.moveTo(6,446);p.quadraticCurveTo(rand(-14,20),rand(436,448),6+sign*rand(15,36),rand(431,451));
        stroke(p,'#412718',2.8);
      }
    });
    stroke(pear,'#342410cc',1.8);
    a.save();a.translate(.9,.7);stroke(pear,'#4e341b66',1.8);a.restore();
    line(-14,-1,6,6,'#291c14',1.7);
  });
}
function seal(x,y,R){
  place(x,y,-.05,R/46,R/46,()=>{
    stroke('M -45 -45 H 45 V 45 H -45 Z','#a13722cc',4.6);
    const c='#a0361ecc';
    stroke('M -33 -33 H -16 V -6 L -34 11 V 34 H -10 M -8 -34 H 33 V 7 H 7 V -5 H 21 V -19 H -3 V 17 H 31 V 31 H 6',c,5);
    line(-31,-21,-31,-12,c,5);line(-21,18,-16,18,c,5);
  });
}
function fruitPlate(){
  draw('plate',1000,1400,'#ebdfbe',()=>{
    // Two matched impressions, from a historic series treasured by Lian.
    stroke('M 40 48 H 960 V 1352 H 40 Z','#74572d9b',1.2);
    stroke('M 45 53 H 955 V 1347 H 45 Z','#74572d74',.72);
    label('THE  SOUTH  ORCHARD',84,109,'21px "Nimbus Roman",serif',black,'left',3.3);
    label('Plate XXXVIII',914,109,'italic 24px "P052",serif',black,'right');
    a.save();a.translate(4,2);
    branch('M 208 1000 Q 239 911 235 876 Q 301 792 318 654 Q 363 602 371 511 Q 428 436 516 411 Q 634 350 690 276',18);
    branch('M 354 576 C 358 488 317 452 279 403 Q 258 377 272 317',11);
    branch('M 500 419 C 576 332 522 311 546 247',9);
    branch('M 620 344 Q 699 291 795 341',8);
    branch('M 236 896 Q 177 874 154 766',7);
    branch('M 334 614 C 373 577 406 487 467 476',10);
    branch('M 403 481 Q 449 459 545 474 L 650 440',9);
    for(const [x,y,r] of [[235,878,.1],[317,659,.3],[355,573,.5],[517,416,.6],[551,470,.15],[639,446,.7],[278,402,-.7]]){
      ellipse(x,y,11,15,'#403020',r);ellipse(x-2,y-3,6,10,'#7c5d37',r);
      for(let j=0;j<4;j++)line(x-rand(-5,6),y+rand(-4,4),x+rand(2,8),y+rand(-4,10),'#32261c',1);
    }
    veins(282,412,-2.03,244,118,17,0);
    veins(299,421,-1.23,251,152,-17,1);
    veins(536,335,-2.15,193,101,11,2);
    veins(571,379,-1.06,283,153,-23,0);
    veins(631,342,-.47,282,149,29,1);
    veins(648,441,-.33,245,140,-21,2);
    veins(650,445,.41,271,122,19,0);
    veins(391,495,-2.88,266,151,24,2);
    veins(229,872,-1.91,227,116,22,1);
    veins(242,863,-2.91,133,78,10,3);
    veins(245,897,.23,206,110,-21,2);
    branch('M 408 497 C 367 544 310 543 297 604',10);
    pear(297,603,.109,.63,1);
    veins(514,470,-3.76,268,147,-5,2);
    veins(616,451,1.966,260,98,24,0);
    branch('M 649 444 C 637 484 708 517 662 568',15);
    pear(663,565,.108,1.002);
    veins(387,466,-2.01,224,121,-49,0);
    veins(527,406,-1.94,230,112,15,1);
    veins(431,454,-.42,182,118,4,0);
    veins(300,895,1.33,214,131,-11,1);
    a.restore();
    const face='italic 58px "P052",serif';
    label('Pyrus communis',500,1181,face,black,'center',1.2);
    label('A M B E R F A L L',500,1242,'26px "Nimbus Roman",serif',terracotta,'center',1.4);
    label('Tamarind Quay    ·    6004',500,1298,'italic 24px "P052",serif',black,'center',.3);
    seal(853,1173,48);
    for(let i=0;i<28;i++){const u=rand(70,920),v=rand(60,1318);ellipse(u,v,rand(1,5),rand(1,3),'#9e5c2522',.34)}
  });
}
import {pen} from '../../src/atelier/hand.js';
function note(msg,x,y,k=1,angle=0,c='#3a3e34'){
  place(x,y,angle,k,k,()=>{
    for(const ch of msg){
      if(pen[ch])place(rand(-.22,.18),rand(-.68,.48),rand(-.076,.041),rand(.93,1),rand(.92,1.03),()=>{
        a.transform(1,0,-.18,1,1,0);stroke(pen[ch],c,rand(.7,1.22));
      });
      a.translate('.,1iljft '.includes(ch)?5.36:'mw'.includes(ch)?12.8:'es'.includes(ch)?7:8.5,0);
    }
  });
}
function specimen(){
  draw('diary',888,666,'#e5d7b9',()=>{
    const ink='#2f3837',wash='#9c3e25';
    for(const x of [0,444]){
      for(let y=94;y<632;y+=34)line(x+28,y,x+416,y,'#9b8e727c',1);
      line(x+28,64,x+416,64,ink,1.2);
      label('A S T E R   /   O R C H A R D   0 3',x+28,50,'bold 12px "Nimbus Sans",sans-serif',wash);
    }
    label('137',414,50,'italic 17px "P052",serif',ink,'right');
    label('138',860,50,'italic 17px "P052",serif',ink,'right');
    note('21 april 6341',42,77,1.45,-.03);
    note('amberfall, tree 38.',47,108,1.52,-.017);
    note('the blossom came early again.',45,144,1.48,-.016);
    note('first one opened in the dark.',44,175,1.4,-.004);
    place(175,346,-.37,.61,.61,()=>{
      veins(16,32,2.94,194,115,-12,2);veins(-20,6,-1,250,138,32,0);
      for(let j=0;j<5;j++){
        a.rotate(tau/5);
        const petal='M0 0C-36 -48 -88 -106 -31 -128Q-4 -139 0 -127Q25 -139 44 -120C82 -92 29 -22 0 0Z';
        fill(petal,gradient(0,-135,0,5,'#fdf8df','#f2e2cc','#b57f70'));stroke(petal,'#55453c',1.4);
        for(let i=0;i<6;i++){
          line(rand(-9,9),-12,rand(-30,31),rand(-110,-76),'#ab857977',.86);
        }
      }
      ellipse(0,0,16,16,'#a8743c');
      for(let i=0;i<25;i++){
        a.rotate(tau/25);const d=rand(34,60);line(0,-9,0,-d,'#886534',1.4);ellipse(0,-d,4,7,'#735232',.12);
      }
    });
    note('petal torn',263,277,1.41,-.04);
    stroke('M245 295Q224 302 218 316',ink,1.5);
    note('take a cutting for the quay.',41,450,1.4,-.018);
    note('one for the school.',46,484,1.43,-.017);
    note('one for my sister.',43,516,1.48,-.023);
    note('lian',296,548,2.6,-.114);
    stroke('M277 588Q328 565 376 578',ink,1.8);
    note('22 april',483,74,1.58,-.02);
    note('before the first tram',481,106,1.5,-.018);
    note('bring old ties and tape',532,178,1.47,-.026);
    note('return drawer key',532,210,1.5,-.019);
    note('pick up rain cards',532,246,1.46,-.019);
    for(const y of [181,215,249])stroke('M495 '+y+' h13 v13 h-13 z',ink,1.56);
    stroke('M494 186L502 192L515 170',wash,2.7);
    note('to meet mei at 8',485,346,1.61,-.024);
    note('east gate.',488,383,1.52,-.023);
    line(480,412,621,403,'#a5422f9b',2);
    note('38',793,551,2.12,-.04,wash);
    ellipse(795,557,31,34,'#b96e3414');
    const g=gradient(415,0,470,0,'#c5a36600','#9077441a','#5e372d20','#cbb67800');
    patch(415,0,55,666,g);
  });
}
function mat(){
  draw('pad',888,568,'#c4c7be',()=>{
    const pale='#e7ecdf',bone='#5a615d';
    // Faint rubbed area at the actual cut position and closed scored lines.
    patch(0,0,888,568,halo(426,305,466,'#f1eddb7c','#ebeadd11'));
    for(let i=0;i<=32;i++)line(44+25*i,34,44+25*i,534,i%4?'#68736d84':'#50544d9a',i%4?.9:1.3);
    for(let i=0;i<=20;i++)line(44,34+25*i,844,34+25*i,i%4?'#68736d84':'#50544d9a',i%4?.9:1.3);
    for(let j=0;j<2;j++){
      const x=44+j*800;
      for(let i=0;i<201;i++){
        line(x,34+2.5*i,x+(1-2*j)*(i%10===0?12:i%5?3:7),34+2.5*i,bone,.8);
        if(i%20===0)label(String(20-i/10).padStart(2,0),x+31*(2*j-1),39+2.5*i,'12px "Nimbus Sans",sans-serif',bone,j?'right':'left');
      }
    }
    for(let j=0;j<2;j++){
      const y=34+j*500;
      for(let i=0;i<=320;i++){
        const x=44+i*2.5;
        line(x,y,x,y+(1-2*j)*(i%10===0?12:i%5?3:7),bone,.8);
        if(i%20===0)label(String(i/10).padStart(2,0),x,y+(j?19:-11),'12px "Nimbus Sans",sans-serif',bone,'center');
      }
    }
    for(let i=0;i<34;i++){
      const u=rand(200,600),v=rand(110,390),d=rand(-24,90),q=rand(-15,61);
      line(u,v,u+d,v+q,'#3c433c5a',.94);line(u+1.4,v-1,u+d+1.4,v+q-1,pale,.97);
    }
    for(let j=1;j<=7;j++){
      a.beginPath();a.arc(718,157,12*j,0,tau);
      a.lineWidth=1;a.strokeStyle='#62695d8b';a.stroke();
    }
    label('cm',20,551,'12px "Nimbus Sans", sans-serif',bone);
  });
}
function archive(){
  const f='18px "Nimbus Sans",sans-serif';
  for(const [id,name,code] of [['chest','SCIONS','I'],['plums','TOOLS','II'],['pears','LABELS','III']]){
    draw(id,296,72,'#d5c398',()=>{
      patch(0,0,56,72,'#8d382a');
      label(name,80,45,'bold 24px "Nimbus Sans",sans-serif',black,'left',2.1);
      label(code,28,47,'italic 29px "P052",serif','#e9dec4','center');
      line(77,57,267,57,'#844331',.75);
    });
  }
  for(const [id,title,n,accent] of [['ledger','The  Orchard  Ledger','XX','#efd69f'],['river','RIVERS  OF  THE  RIM','IV','#704324'],['rain','The Almanac of Rain','19','#dbc48b']]){
    const base=id==='ledger'?'#414f39':id==='river'?'#c7ac7f':'#99462f';
    const h=layouts[id][3];
    draw(id,848,h,base,()=>{
      const ff=id==='ledger'?'italic 42px "P052",serif':id==='river'?'32px "Nimbus Roman",serif':'italic 47px "P052",serif';
      label(title,437,h*.61,ff,accent,'center',1.94);
      for(const x of [23,29,122,125,739,742,815,822])line(x,0,x,h,accent,x%2?1.72:1.05);
      label(n,76,h*.62,'32px "P052",serif',accent,'center');
      for(let i=0;i<4;i++){
        stroke('M759 '+(h*.36+i*9)+' q9 -6 20 0t20 0',accent,2);
      }
      for(let i=0;i<320;i++)ellipse(rand(0,848),rand(0,h),rand(.2,2),rand(.2,1),'#debb8c2b');
    });
  }
  draw('box',488,192,'#e3d5b2',()=>{
    stroke('M9 9H479V183H9Z','#6f4623',2);
    label('FRUIT  LIBRARY',37,53,'23px "Nimbus Sans",sans-serif',terracotta,'left',3.25);
    line(39,77,447,77,black,1.2);
    note('amberfall  /  38'.replace('/','-'),46,99,2.63,-.05);
    seal(426,125,26);
  });
  draw('slip',384,192,'#dac4a1',()=>{
    label('Q U A Y       ·       0 3',198,53,f,black,'center');
    line(50,65,343,65,black,1.4);note('38 - c',104,94,3.88,-.104);
  });
  for(const [id,n] of [['pear','I'],['flower','II'],['twig','III']]){
    draw(id,264,368,'#e8ddbd',()=>{
      line(21,42,243,42,olive);line(21,297,243,297,olive);
      if(id==='pear'){
        branch('M161 54Q141 66 153 80',5);
        pear(153,80,.188,.43);
      }else if(id==='flower'){
        place(128,177,-.156,.64,.64,()=>{
          veins(0,17,2.42,178,122,-14,0);veins(20,13,-.84,231,127,21,2);
          for(let j=0;j<5;j++){
            a.rotate(tau/5);
            const p='M0 0Q-71 -99 -31 -108Q-4 -120 0 -108Q25 -115 44 -105Q82 -92 0 0Z';
            fill(p,gradient(0,-125,0,5,'#fdf7dd','#e7cdc0','#a66659'));stroke(p,'#634f36',1.8);
          }
          ellipse(0,0,16,16,'#8a5f2f');
          for(let i=0;i<28;i++){
            a.rotate(tau/28);const d=rand(29,50);line(0,-8,0,-d,'#946e34',2);ellipse(0,-d,4,7,'#835431');
          }
        });
      }else{
        branch('M76 280Q124 181 158 92',6);
        veins(117,195,-2,146,92,-14,2);veins(106,220,-.48,151,89,15,0);
        veins(139,149,-1.15,104,68,-4,1);
      }
      label('38  /   '+n,132,339,'italic 24px "P052",serif',black,'center');
    });
  }
  draw('tray',888,136,'#d4bd90',()=>{
    for(let i=0;i<=100;i++){
      const x=44+8*i;line(x,111,x,i%10===0?69:i%5===0?82:98,'#63533b',2);
      if(i%10===0)label(String(i/10),x,47,'23px "Nimbus Sans",sans-serif',black,'center');
    }
    line(45,112,844,112,'#65583a',2);
  });
}
function fibre(){
  // Sparse irregular fibres in the washi support and grain in the engraved pigment.
  for(const id of ['plate','diary','pad','box','pear','flower','twig']){
    const [x,y,w,h]=layouts[id],count=Math.floor(w*h*.0034);
    for(let i=0;i<count;i++){
      const u=rand(x,x+w),v=rand(y,y+h);
      line(u,v,u+rand(-2,5),v+rand(-2,1),i%3?'#54402515':'#fef6cf47',rand(.5,1.6));
    }
  }
  const picture=a.getImageData(0,0,canvas.width,canvas.height),bytes=picture.data;
  for(let y=0,i=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++,i+=4){
    const dye=(bytes[i]+bytes[i+1]+bytes[i+2])/765;
    const v=rand(-1.0,1.0)+rand(-1,1)+rand(-1,1);
    const n=v*(bytes[i+3]<255?0:(dye<.62?5.0:2.7));
    for(let j=0;j<3;j++)bytes[i+j]+=n;
  }
  a.putImageData(picture,0,0);
}
export function print(){
  patch(0,0,2048,2048,'#d3c5a6');
  fruitPlate();specimen();mat();archive();fibre();
  return canvas;
}

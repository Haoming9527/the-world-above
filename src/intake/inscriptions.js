import * as T from 'three';
import {TAU,rng} from '../base/space.js';
import {pi,signs} from './works.js';

const plates={
  name:[0,0,1700,258],seal:[1700,0,348,348],
  west:[0,258,844,422],water:[844,258,850,422],
  time:[0,680,716,468],wash:[0,1148,716,72],fall:[716,680,840,542],
  button:[1694,350,354,326],gauge:[1560,683,484,484],
  tiles:[0,1222,1422,300],label:[1422,1222,626,300],
  notice:[0,1522,694,526],service:[694,1522,736,526],work:[1430,1522,618,526]
};
const enamel='#183d37',cream='#eee4c8',brass='#d2a567',sea='#276261',red='#953920',ink='#1e2f2d';

function fill(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
function line(g,c,r,...xy){
  g.strokeStyle=c;g.lineWidth=r;g.beginPath();g.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1]);g.stroke();
}
function text(g,t,x,y,em,c=cream,weight=560,font='Manrope',align='left',w=2048){
  g.fillStyle=c;g.font=weight+' '+em+'px '+font+', sans-serif';g.textAlign=align;g.fillText(t,x,y,w);
}
function circle(g,x,y,r,c,stroke=0){
  g.beginPath();g.arc(x,y,r,0,TAU);
  if(stroke){g.strokeStyle=c;g.lineWidth=stroke;g.stroke()}
  else{g.fillStyle=c;g.fill()}
}
function border(g,w,h,bg=enamel,rule=brass){
  fill(g,bg,0,0,w,h);
  g.strokeStyle=rule;g.lineWidth=4;g.strokeRect(14,14,w-28,h-28);
  g.lineWidth=1.6;g.strokeRect(23,23,w-46,h-46);
}
function mark(g,x,y,r,c=cream){
  g.save();g.translate(x,y);g.scale(r,r);
  circle(g,0,-.643,.192,c);line(g,c,.077,0,-.46,0,.017);
  for(let j=0;j<3;j++){
    g.strokeStyle=c;g.lineWidth=.086;g.beginPath();
    for(let i=0;i<=64;i++){
      const x=i/32-1,y=.127+j*.273+.082*Math.cos(TAU*x);
      if(i===0)g.moveTo(x,y);else g.lineTo(x,y);
    }g.stroke();
  }
  g.restore();
}
function monogram(g,r){
  circle(g,0,0,r,enamel);circle(g,0,0,r*.967,brass,7);
  circle(g,0,0,r*.863,cream,1.88);
  text(g,'Q',-r*.171,r*.176,r*.94,brass,511,'Newsreader','center');
  text(g,'W',r*.134,r*.414,r*.76,cream,444,'Newsreader','center');
}
function card(g,w,h,kicker,title,lines,foot){
  border(g,w,h);
  text(g,kicker,57,78,26,brass,713);
  text(g,title,54,169,68,cream,464,'Newsreader','left',w-106);
  line(g,brass,2,57,195,w-57,195);
  for(let i=0;i<lines.length;i++)text(g,lines[i],56,250+44*i,28,cream,531,'Manrope','left',w-112);
  if(foot)text(g,foot,58,h-56,24,brass,672,'Manrope','left',w-116);
}
function motif(g,w,h){
  fill(g,'#857564',0,0,w,h);
  const n=24;
  for(let j=0;j<5;j++)for(let i=0;i<n;i++){
    const dx=w/n,dy=h/5,x=i*dx,y=j*dy;
    const c=j===0||j===4?(i%2?enamel:sea):i%4===1?'#c8bfa0':cream;
    fill(g,c,x+1.71,y+1.53,dx-3.42,dy-3.06);
    if(j===0||j===4){
      g.save();g.translate(x+dx*.5,y+dy*.5);g.rotate(pi*.25);
      fill(g,brass,-6.4,-6.4,12.8,12.8);g.restore();
    }
  }
  for(let j=0;j<3;j++){
    const phase=.611*j;
    g.beginPath();g.strokeStyle=j===1?sea:enamel;g.lineWidth=j===1?11:6;
    for(let i=0;i<=144;i++){
      const a=i/144;
      const y=124+j*42+12*Math.sin(4*a*TAU+phase)+4*Math.cos(8*a*TAU);
      i?g.lineTo(a*w,y):g.moveTo(a*w,y);
    }
    g.stroke();
  }
  for(let i=0;i<4;i++){
    const x=w*(i+.5)/4;
    circle(g,x,103,17,red);circle(g,x,103,22,brass,3);
  }
}
function dial(g,w){
  g.translate(w*.5,w*.5);
  fill(g,'#dcd0ae',-w*.5,-w*.5,w,w);
  circle(g,0,0,224,ink,3);circle(g,0,0,213,ink,1.82);
  for(let i=0;i<=50;i++){
    const a=-.75*pi+1.5*pi*i/50;
    const pt=t=>[t*Math.sin(a),-t*Math.cos(a)];
    const major=i%5===0;
    line(g,i>42?red:ink,major?5.4:2.7,...pt(major?173:187),...pt(201));
    if(major){
      const [x,y]=pt(143);
      text(g,String(i*5),x,y+11,25,ink,639,'Manrope','center');
    }
  }
  mark(g,0,-67,17,ink);
  text(g,'kPa',0,78,34,ink,624,'Manrope','center');
  text(g,'Q.W.    318',0,112,17,ink,647,'Manrope','center');
}
function art(g,id,w,h){
  switch(id){
    case 'name':
      border(g,w,h);
      mark(g,118,126,59,brass);
      text(g,'Q U A Y   W O R K S',229,177,133,cream,524,'Newsreader','left',1113);
      line(g,brass,3,1391,53,1391,207);
      text(g,'Nº 6',1515,177,115,brass,539,'Newsreader','center');
      break;
    case 'seal':fill(g,enamel,0,0,w,h);g.translate(w*.5,h*.5);monogram(g,170);break;
    case 'west':
      card(g,w,h,'QUAY WORKS   /   06','The old intake',
        ['Water for Tamarind’s gardens still passes here.','Follow the old mains to the settling cistern.'],'FIRST WATCH     14 MAY 5936');break;
    case 'water':
      card(g,w,h,'CISTERN   /   01','Garden water',
        ['Silt settles below the clear water drawn off here.','The delivery pumps are in the west gallery.'],'IRRIGATION ONLY     •     DO NOT DRINK');break;
    case 'time':
      card(g,w,h,'CISTERN   /   02','A turn of the rim',
        ['Sixty marks, one rotation of Aster.','The pointer returns to its first mark','every 101.52 seconds.'],'LOOK UP     •     SPIN CLOCK');break;
    case 'fall':
      card(g,w,h,'Q.W.   /   06      •      THE DROP TEST','Will it fall straight?',
        ['Release the ball. It falls 3.8 metres.','The deck travels faster than the release point','and runs ahead of the falling ball. Watch it land','138 millimetres behind the brass line.'],'LOW PRESSURE     •     0.88 SECONDS IN FLIGHT');break;
    case 'wash':
      fill(g,enamel,0,0,w,h);
      text(g,'WASH    /    10 s    •    AUTO RETURN',w*.5,51,36,cream,692,'Manrope','center',w-34);
      break;
    case 'button':
      border(g,w,h,enamel,brass);mark(g,w/2,87,49,brass);
      text(g,'RELEASE',w/2,193,43,cream,704,'Manrope','center');
      line(g,cream,4,177,218,177,266);line(g,cream,4,157,247,177,267,197,247);
      break;
    case 'gauge':dial(g,w);break;
    case 'tiles':motif(g,w,h);break;
    case 'label':
      border(g,w,h,cream,ink);
      text(g,'WEST    /    06',53,88,26,red,717);
      text(g,'No. 2  Delivery',51,165,64,ink,520,'Newsreader');
      line(g,ink,1.95,53,185,572,185);
      text(g,'142 kPa     •     SERVICE LINE',53,247,27,ink,721);
      break;
    case 'notice':
      card(g,w,h,'WEST MOORING     •     06','Oriole',
        ['Service launch for the intake staff.','Keep clear of the lines.','The passenger boat calls at Tamarind','Station, along the quay to the east.'],'CREW ONLY BEYOND THE GATE');break;
    case 'service':
      card(g,w,h,'WATER  /  06     •     INLET','The river screen',
        ['A rake lifts broken leaves out of the screening','bars. The two white staffs show the difference','in level across the screen. A larger gap means','the bars are clogging.'],'ESTABLISHED 5936     •     GARDEN LINE');break;
    case 'work':
      border(g,w,h,'#d9cfa8','#533e28');
      text(g,'QUAY WORKS     •     REPAIR',49,82,27,red,738);
      text(g,'22 April 6341',48,159,56,ink,539,'Newsreader');
      line(g,ink,2,49,186,563,186);
      text(g,'At the landing steps',49,252,34,ink,551);
      text(g,'Fit brass seal to Gauge 6.',49,305,32,ink,541);
      text(g,'Leave old ring in the tray.',49,359,32,ink,541);
      text(g,'RETURN     /     READING ROOM',49,459,24,red,712);break;
  }
}

export function tablet(compact){
  if(typeof document==='undefined')return new T.Texture();
  const canvas=document.createElement('canvas'),size=compact?1024:2048;
  canvas.width=canvas.height=size;
  const g=canvas.getContext('2d',{alpha:false});
  g.scale(size/2048,size/2048);fill(g,enamel,0,0,2048,2048);
  for(const [id,[x,y,w,h]] of Object.entries(plates)){
    g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip();art(g,id,w,h);
    g.restore();
  }
  // Bright glass frit and darker pinholes are confined to the enamel.
  const random=rng(48165);
  for(let i=0;i<21573;i++){
    fill(g,random()<.61?'rgba(20,17,14,.085)':'rgba(246,243,229,.061)',random(0,2048),random(0,2048),1.5,1.5);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=compact?2:6;
  map.name='Quay Works lettering';return map;
}
export function uvFor(id,u,v){
  const [left,top,w,h]=plates[id];
  return [(left+2+(w-4)*u)/2048,1-(top+2+(h-4)*(1-v))/2048];
}
export function lettering(k,id,x,y,z,width,height,opt={}){
  const x0=x+width*.5,x1=x-width*.5,y0=y-height*.5,y1=y+height*.5;
  k.quad(k.p.letter,[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],{
    uv:(x,y,z,u,v)=>uvFor(id,u,v),step:width<1?.057:.161,...opt,
  });
}
export function roundel(k,id,x,y,z,r,opt={}){
  k.grid(k.p.letter,36,3,(u,v)=>{
    const a=TAU*u,s=v*Math.cos(a),t=v*Math.sin(a);
    return [[x+r*s,y+r*t,z],[0,0,-1],uvFor(id,.5-.5*s,.5+.5*t)];
  },opt);
}
export function plaque(k,id,x,y,z,w,h,brass=false){
  const p=k.p,t=.008*Math.min(2,Math.sqrt(w)),pad=Math.min(.031,.019*w);
  k.box(brass?p.brass:p.green2,x,y,z,w+2*pad,h+2*pad,t*4,{step:.263});
  lettering(k,id,x,y,z-t*2-.0014,w,h);
  for(const sx of signs)for(const sy of signs){
    const a=x+(w*.5-.025)*sx,b=y+(h*.5-.025)*sy;
    k.rod(brass?p.steel:p.brass,[a,b,z-t*2-.0061],[a,b,z-t*2+.005],.0068,{seg:8,level:2});
  }
}
// Low-profile reading lights added when the works became a public
// gallery. The turned-down outer lip screens a standing reader's eyes.
export function hood(k,x,level,z,w,offset=.126){
  const p=k.p,depth=w>1?.028:.013;
  k.box(p.green2,x,level,z-offset*.5,w,.013,offset+.023);
  k.box(p.bronze,x,level-.013,z-offset-.011,w+.009,.039,.014);
  k.box(p.lamp,x,level-.008,z-offset+.018,w*.885,.003,depth,{faces:32});
}
export function worksSigns(k){
  const p=k.p;
  for(const dir of signs)k.frame(0,0,dir*12,dir<0?0:pi,()=>{
    k.detail(1,()=>{
      k.box(p.cut,0,9.164,-.609,6.297,1.117,.169);
      k.box(p.pale,0,9.741,-.652,6.526,.157,.225);
      k.box(p.cream,0,8.577,-.652,6.478,.155,.219);
      k.box(p.green2,0,9.184,-.709,6.155,.996,.052);
      lettering(k,'name',0,9.184,-.741,6.065,.918);
      hood(k,0,9.721,-.708,6.093,.358);
      for(const side of signs){
        const x=side*9.73;
        k.rod(p.green2,[x,7.099,-.661],[x,7.099,-.56],.509,{seg:32});
        k.ring(p.brass,x,7.099,-.672,.478,.029,{seg:32,cross:6});
        roundel(k,'seal',x,7.099,-.674,.451);
        k.box(p.cut,x,.611,-.626,4.779,.853,.116);
        lettering(k,'tiles',x,.611,-.694,4.65,.804);
        k.box(p.pale,x,.172,-.653,4.851,.107,.157);
      }
      for(const side of signs){
        plaque(k,side===1?'west':'water',side*5.22,1.488,-1.068,.777,.388);
      }
    });
  });
  k.detail(2,()=>{
    k.frame(0,0,-6.976,0,()=>{
      k.box(p.green2,0,.847,0,.069,.405,.084);
      plaque(k,'time',0,.861,-.058,.464,.302,true);
      hood(k,0,1.051,-.013,.495,.151);
    });
  });
}

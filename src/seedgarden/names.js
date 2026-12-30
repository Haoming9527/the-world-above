import * as T from 'three';
import {Y,rng,TAU,smooth,mix} from '../base/space.js';
import {group,box,leaf,paper,panel,cyl,ring,wire,turn as lathe,peg} from '../base/form.js';
import {arrow,label,flower,disk,line,plaque} from '../quay/wayfinding.js';
import {signed38} from './press.js';
import {pencil} from '../atelier/hand.js';
import {turn,half,both,walk,frame,centre,east,west,north,south,lane,path,oldTree,lastTwig} from './site.js';

const cream='#eddfba',ink='#233d36',red='#8a3123',copper='#bb8755',moss='#72804d';
const cultivars=['Williams','Comice','Seckel','Conference','Winter Nelis','Belle de Tours',
   'Concorde','Shinseiki','Winter Cole','Harrow Sweet','Louise Bonne','Forelle','Chojuro','Clapp’s Favourite'];
function patina(g,x,y,w,h,drops,rand){
  // Speckles are broken up along the raised metal flange where dew collects.
  for(let i=0;i<drops;i++){
    const s=rand(x,x+w),t=rand()<.74?h*Math.pow(rand(),6.1):h*rand();
    g.fillStyle=rand()>.613?'rgba(210,182,128,.27)':'rgba(35,31,22,.19)';
    g.beginPath();g.ellipse(s,t+y,rand(.55,3.61),rand(.33,1.48),rand(-.47,.608),0,TAU);g.fill();
  }
}
function inscriptions(ctx,trees){
  const {app,letters,K,m}=ctx;
  const rand=rng(93732);
  const across=7,down=Math.ceil(trees.length/across),w=280,h=134;
  const numbers=trees.map((t,i)=>i===0?38:i+9);
  const names=trees.map((t,i)=>i===0?'Amberfall':cultivars[(i*5+3)%cultivars.length]);
  const mat=paper(across*w,down*h,g=>{
    for(let i=0;i<trees.length;i++){
      g.save();g.translate(i%across*w,Math.floor(i/across)*h);
      g.fillStyle=i?ink:red;g.fillRect(0,0,w,h);
      g.strokeStyle=copper;g.lineWidth=1.56;g.strokeRect(7,7,w-14,h-14);
      label(g,'No. '+numbers[i],21,38,20,cream,'left',580);
      label(g,i?'ROW '+(i<14?'A':'C'):'SCHOOL',w-21,38,15,cream,'right',590);
      label(g,names[i],w/2,89,39,cream,'center',486,'Newsreader',231);
      label(g,i?'P Y R U S':'O L D   Q U A Y',w*.5,114,13,cream,'center',583);
      patina(g,3,2,w-6,h-4,178,rand);
      g.restore();
    }
  },{fullResolution:true,retainCanvas:true,roughness:.53,metalness:.126});
  for(const [i,t] of trees.entries()){
    const sign=t.z<lane?1:-1;
    const yaw=sign===1?rand(-.157,.157):turn+rand(-.11,.11);
    const f=frame(t.s+(i?-.217:-1.144),t.z+(i?1.146*t.scale:1.102)*sign,yaw);
    const y=i?rand(.455,.614):.741;
    const w=i?.324:.483,h=w*.476;
    const angle=-.57;
    const holder=f.align(group(letters,'Inscribed pear '+numbers[i]));
    K.set(f);
    K.box(m.fumed,0,y*.5-.042,0,.07,y+.093,.068,{level:2,tone:rand(.538,.914)});
    K.box(m.steelBlue,0,.111,0,.074,.22,.074,{level:3});
    const face=group(holder,'Enamel',[0,y,.064]);face.rotation.x=angle;
    if(!i)signed38(face,ctx,w,h);
    else{
    K.box(m.oil,0,y,.064,w+.028,h+.021,.028,{level:2,rot:[angle,0,0]});
    K.box(m.champagne,0,y+.007,.072,w+.012,h+.012,.024,{level:2,rot:[angle,0,0]});
    const l=leaf(face,mat,[0,0,.0262],[w,h]);
    const uv=l.geometry.getAttribute('uv');
    for(let j=0;j<uv.count;j++)uv.setXY(j,(uv.getX(j)+i%across)/across,
      (uv.getY(j)+down-1-Math.floor(i/across))/down);
    for(const s of both)cyl(face,m.satin,[s*(w*.5+.002),0,.027],.0046,.006,8,.0046,[half,0,0]);
    }
    K.block(0,y*.5,.036,w,y+.112,.139);
    const point=f.point(0,y,.064);
    if(!i){
      app.actions.add({id:'tree-38',label:'Look at Amberfall 38',point,radius:.356,reach:2.27,
        inspect:{eye:f.point(.183,y+.417,.683),target:point,up:Y.clone().applyQuaternion(f.q),back:'Stand up',
          vertical:33,horizontal:49,turn:.84,lean:.68,optics:{distance:.740,fStop:7.1}}});
    }
  }
}

function guide(ctx,trees){
  const {app,letters,K,m}=ctx;
  const f=frame(34.484,-64.889,-.202);
  const panel=f.align(group(letters,'Morning field book'));
  const tilt=-.153;
  K.set(f);
  for(const d of both){
    K.box(m.fumed,.533*d,.944,0,.099,2.029,.095,{tone:d<0?.722:.876});
    K.box(m.steelBlue,.533*d,.156,0,.111,.352,.113,{level:1});
    K.box(m.cinder,.533*d,.031,0,.156,.089,.156,{level:2});
    K.box(m.copper,.533*d,1.956,0,.119,.026,.119,{level:2});
  }
  K.block(0,.988,.032,1.373,1.989,.295);
  K.box(m.fumed,0,1.366,.101,1.386,.979,.077,{swap:true,rot:[tilt,0,0]});
  K.box(m.rail,0,1.417,.138,1.326,.842,.035,{level:2,rot:[tilt,0,0],tone:.795});
  K.box(m.copper,0,1.913,.086,1.542,.041,.414,{rot:[.168,0,0],level:1});
  K.box(m.oil,0,1.868,.272,1.546,.046,.026,{level:2});
  K.box(m.lamp,0,1.861,.247,1.202,.011,.022,{level:2});
  const block=group(panel,'Old Seed Garden · index',[0,1.409,.134]);
  block.rotation.x=tilt;
  const artist=(g,w,h)=>{
    const rand=rng(56294);
    g.save();g.scale(w/1536,h/948);
    g.fillStyle='#ded8be';g.fillRect(0,0,1536,948);
    label(g,'The school orchard',54,124,89,ink,'left',456,'Newsreader');
    label(g,'O L D   S E E D   G A R D E N    /    0 3',1472,107,22,red,'right',611);
    line(g,ink,3,53,161,1474,161);
    const p=(s,z)=>[66+(s-west)*12.11,221+(z-north)*12.11];
    g.fillStyle='#b8bd8b';g.fillRect(66,221,(east-west)*12.11,(south-north)*12.11);
    for(const [s,z,ds,dz] of [[west,lane,east, lane],[centre,north,centre,south]])line(g,cream,43,...p(s,z),...p(ds,dz));
    g.strokeStyle=ink;g.lineWidth=5;g.strokeRect(66,221,(east-west)*12.11,(south-north)*12.11);
    for(const {s,z,h} of trees){
      const [u,v]=p(s,z);
      disk(g,u,v,h*5.39,'#889463');
      disk(g,u,v,5,ink);
    }
    for(const [x,z] of [[22.024,-83.866],[22.024,-75.043],[lastTwig[0]+2.28,lastTwig[1]]]){
      const [u,v]=p(x,z);
      g.fillStyle='#586744';g.fillRect(u-46,v-7,92,14);
    }
    g.fillStyle='#7c664b';g.fillRect(...p(47.44,-111.758),126,96);
    for(const [s,z,text] of [[...oldTree,'38'],[...lastTwig,'47']]){
      const [u,v]=p(s,z);
      disk(g,u,v,29,cream);disk(g,u,v,26,red);
      label(g,text,u,v+10,28,cream,'center',719);
    }
    const [a,b]=p(lastTwig[0]+.47,lastTwig[1]);
    label(g,'Row D',a,b+54,22,ink,'left',632);
    const [i,j]=p(centre,south);
    disk(g,i,j,13,ink);disk(g,i,j,7,cream);
    label(g,'You are here',i,872,25,ink,'center',667);
    const e=p(east,lane);
    label(g,'East gate',e[0]-16,e[1]+9,23,ink,'right',660);
    label(g,'To Pier 2',i,204,23,ink,'center',678);
    label(g,'38    Amberfall',785,301,52,red,'left',528,'Newsreader');
    label(g,'The school has kept this pear since 6004.',788,363,29,ink,'left',498);
    label(g,'Each class takes a slip of young wood and',788,409,29,ink,'left',498);
    label(g,'binds it to a new tree. Look for the seam.',788,455,29,ink,'left',498);
    line(g,'#768071',1.86,787,514,1462,514);
    label(g,'47    The boatman’s pear',785,603,52,red,'left',528,'Newsreader');
    label(g,'Our last Snyder came from a cutting by',788,666,29,ink,'left',498);
    label(g,'the old landing. It spent a year in Row D',788,712,29,ink,'left',498);
    label(g,'before we saw a single white bud.',788,758,29,ink,'left',498);
    pencil(g,rand,'check it in the morning.',791,809,2.811,-.014);
    line(g,red,2.2,794,859,1212,855);
    flower(g,1423,836,72,ink);
    patina(g,0,0,1536,947,2307,rand);g.restore();
  };
  plaque(block,m,[0,0,.042],[1.314,.811],artist,0,{resolution:1536,emissive:.154,plate:m.guard});
  for(const s of both)for(const d of both)cyl(block,m.satin,[s*.634,d*.383,.054],.0064,.0067,12,.0064,[half,0,0]);
  const point=f.point(0,1.413,.184);
  app.actions.add({id:'orchard-index',label:'Read the orchard guide',point,radius:.602,reach:2.454,
    enabled:()=>app.user.p.z> -64.86,
    inspect:{eye:f.point(.017,1.59,1.453),target:point,vertical:40,horizontal:58,back:'Step away',optics:{fStop:9}}});
}

export function remember(ctx,trees){
  const {app}=ctx;
  inscriptions(ctx,trees);
  guide(ctx,trees);
  const f=frame(...oldTree,0,.026);
  const union=f.point(.027,1.357,.635);
  const spur=f.point(.746,1.648,2.481);
  const up=Y.clone().applyQuaternion(f.q);
  app.actions.add({id:'old-graft',label:'Look at the graft',point:union,radius:.379,reach:2.146,
    enabled:()=>app.user.p.z>oldTree[1]+.695,
    inspect:{eye:f.point(.169,1.525,1.184),target:union,up,vertical:40,horizontal:48,back:'Step back',optics:{fStop:6.8}}});
  app.actions.add({id:'pear-cluster',label:'Study the flowers',point:spur,radius:.321,reach:2.11,
    enabled:()=>app.user.p.z>oldTree[1]+2.076,
    inspect:{eye:f.point(.797,1.682,2.742),target:spur,up,vertical:32,horizontal:42,back:'Look up',optics:{distance:.208,fStop:8}}});
}

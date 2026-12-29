import {BufferGeometry,Float32BufferAttribute,Mesh} from 'three';
import {paper} from '../../base/form.js';
import {COURT} from '../../quay/address.js';
import {paint,disk,line,arrow,label} from '../../quay/wayfinding.js';
import {stations} from '../../railtime/names.js';
import {sides} from '../axis.js';

const jade='#103230',shell='#f3e7cd',bright='#ffcf81';
function incoming(g,p){
  const {st,side,q}=p,local=st.rim?paint.local:paint.express;
  g.fillStyle=jade;g.fillRect(0,0,300,720);
  g.fillStyle=local;g.fillRect(0,0,300,12);
  disk(g,39,54,18,local);
  disk(g,39,54,9,bright);
  label(g,st.brand,72,65,32,shell,'left',638);
  label(g,st.name,23,135,54,shell,'left',466,'Newsreader',251);
  line(g,'#63857a',2,24,162,276,162);
  label(g,'Platform',23,218,33,shell,'left',580);
  label(g,side<0?'1':'2',14,421,233,shell,'left',645);
  disk(g,228,356,45,local);
  arrow(g,228,356,47,-Math.PI*.5,shell);
  label(g,'Next stop',23,499,26,bright,'left',529);
  label(g,stations[st.next(side)],22,552,43,shell,'left',570,'Manrope',257);
  line(g,'#63857a',2,24,599,276,599);
  const lhs=q>0;
  arrow(g,lhs?246:54,658,45,lhs?0:Math.PI,bright);
  label(g,'Lifts',lhs?24:276,674,46,shell,lhs?'left':'right',590);
}
function outgoing(g,p){
  const dir=p.q>0;
  g.fillStyle=jade;g.fillRect(0,0,740,135);
  g.fillStyle=bright;g.fillRect(0,0,740,6);
  arrow(g,dir?66:674,72,55,dir?Math.PI:0,bright);
  label(g,'Way out',dir?133:36,96,68,bright,'left',665);
  label(g,'Tamarind Quay',dir?709:607,94,38,shell,'right',552);
}

// Both sets of signs use a common backlit enamel sheet with margin bleed.
// The carriers are true folded metal sections in the station detail pass.
export function marks(app,root,K,m,plans){
  const w=768,h=1024;
  const face=paper(w,h,g=>{
    g.fillStyle=jade;g.fillRect(0,0,w,h);
    for(let i=0;i<plans.length;i++){
      g.save();g.translate(20+i*345,6);incoming(g,plans[i]);g.restore();
      g.save();g.translate(14,737+i*146);outgoing(g,plans[i]);g.restore();
    }
  },{roughness:.493});
  face.emissive.set(0xffedd3);face.emissiveMap=face.map;face.emissiveIntensity=.906;
  face.userData.lantern=.25;face.name='Tamarind • sign faces';
  const pos=[],uv=[],index=[];
  function plaque(f,W,H,x,y,a,b){
    const i=pos.length/3;
    for(const [sx,sy] of [[0,0],[1,0],[1,1],[0,1]]){
      pos.push(...f.point((sx-.5)*W,(sy-.5)*H,0).toArray());
      uv.push((x+sx*a)/w,1-(y+(1-sy)*b)/h);
    }
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  for(let i=0;i<plans.length;i++){
    const p=plans[i],{q,foot,summit,tail}=p;
    const post=p.frame(foot-.34,COURT,-q*1.607);
    K.set(post);
    K.box(m.cinder,0,.105,0,.738,.251,.371,{tone:.78});
    K.box(m.steelBlue,0,1.146,0,.641,2.077,.215);
    K.box(m.powder,0,.352,0,.679,.371,.253,{level:2});
    K.box(m.champagne,0,2.192,0,.682,.06,.249,{level:2});
    K.box(m.lamp,0,2.137,-.116,.561,.027,.023,{level:2});
    K.box(m.rail,0,1.367,-.11,.613,1.437,.041,{level:2});
    K.block(0,1.14,0,.695,2.281,.315);
    for(const s of sides){
      K.box(m.brass,s*.321,1.353,0,.029,1.612,.134,{level:2});
      K.box(m.ribbed,s*.31,.745,0,.057,.311,.201,{level:3});
    }
    for(let k=0;k<6;k++)K.box(m.powder,0,.69+k*.172,.112,.569,.022,.033,{level:3});
    plaque(post.offset(0,1.367,-.132,Math.PI),.58,1.392,20+i*345,6,300,720);
    const cap=p.frame((summit+tail)*.5,p.H,q*1.112).offset(0,0,0,-q*Math.PI*.5);
    K.set(cap);
    for(const s of sides){
      K.box(m.steelBlue,s*.866,1.389,0,.048,.384,.049,{level:1});
      K.box(m.rail,s*.866,1.269,0,.093,.06,.104,{level:2});
    }
    K.box(m.steelBlue,0,1.678,0,2.235,.455,.104,{level:1});
    K.box(m.champagne,0,1.676,.046,2.189,.423,.027,{level:2});
    K.box(m.powder,0,1.91,.018,2.27,.048,.194,{level:2});
    plaque(cap.offset(0,1.675,.061),2.146,.3915,14,737+i*146,740,135);
  }
  const g=new BufferGeometry();
  g.setIndex(index);
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  const signs=new Mesh(g,face);signs.name='Station entrance and exit signs';
  signs.receiveShadow=true;
  root.add(signs);
  app.quay.light.decorate(signs);
}

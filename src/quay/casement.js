import * as T from 'three';
import {group,box,peg,quad,leaf,cyl,mobile,material} from '../base/form.js';
import {join,sides} from './finish.js';
import {label,line,paint,plaque,flower,disk} from './wayfinding.js';
import {clamp,smooth,toXYZ} from '../base/space.js';

function shopName(root,m,isGraft){
  const face=isGraft?'#243c30':'#153446';
  const color=isGraft?'#dcd5ab':'#e4e5dc';
  plaque(root,m,[0,2.597,.167],[5.296,.562],(g,w,h)=>{
    g.fillStyle=face;g.fillRect(0,0,w,h);
    const p=h*.5;
    if(isGraft){
      flower(g,132,p,142,color);
      label(g,'The Grafting Room',291,h*.722,149,paint.chalk,'left',477,'Newsreader',1265);
      line(g,paint.brass,3,1618,50,1618,h-50);
      label(g,'SEED BANK',1819,94,40,color,'center',657);
      label(g,'Gates  3 – 8',1819,159,46,color,'center',483);
    }else{
      for(const a of [0,1]){
        g.beginPath();g.arc(144+a*87,p,54,0,Math.PI*2);
        g.strokeStyle=a?'#f1af6f':paint.ivory;g.lineWidth=12;g.stroke();
        disk(g,144+a*87,p,9,color);
      }
      label(g,'L O O P',365,h*.731,141,paint.chalk,'left',766);
      line(g,'#bebca8',2,994,51,994,h-52);
      label(g,'Wheel Works',1106,h*.721,128,color,'left',429,'Newsreader',859);
    }
  },0,{resolution:2048,emissive:.632,plate:m.champagne,thick:.04,radius:.007});
}

function panelFixed(root,m){
  const ink=m.steelBlue;
  for(const s of sides){
    box(root,m.limestone,[s*2.824,1.947,.076],[.346,3.897,.251],.004);
    box(root,m.cinder,[s*2.825,.143,.079],[.351,.285,.258],.005);
    box(root,m.rail,[s*2.824,.296,.207],[.348,.014,.012],.002);
    // Interior face is behind both leaf travel and the fixed panels.
    box(root,ink,[s*2.634,1.946,.069],[.05,3.871,.164],.0031);
    box(root,m.rail,[s*2.634,1.946,.14],[.032,3.868,.032],.0029);
    box(root,ink,[s*1.182,1.146,.081],[.097,2.292,.109],.0052);
    box(root,m.champagne,[s*1.196,1.144,.125],[.028,2.248,.036],.0041);
    box(root,ink,[s*1.922,.166,.068],[1.414,.332,.172],.004);
    box(root,m.ribbed,[s*1.922,.175,.158],[1.377,.254,.031],.003);
    box(root,m.satin,[s*1.922,.338,.067],[1.478,.019,.19],.003);
    box(root,m.guard,[s*1.919,.362,.074],[1.441,.04,.107],.0026);
    quad(root,m.glass,[s*1.919,1.34,.083],[1.416,1.979]);
    quad(root,m.glass,[s*1.34,3.382,.062],[2.639,.975]);
    for(let k=1;k<=2;k++)box(root,ink,[s*.859*k,3.39,.065],[.039,.972,.083],.0034);
    for(const h of [.937,.987])box(root,m.cream,[s*1.923,h,.088],[1.39,.014,.003]);
    box(root,m.dark,[s*1.319,3.828,.214],[2.62,.087,.249],.004);
    for(const y of [.1,2.11,3.689])cyl(root,m.champagne,[s*2.634,y,.154],.012,.013,16,undefined,[Math.PI/2,0,0]);
  }
  box(root,m.powder,[0,3.373,.047],[.072,1.11,.158],.006);
  box(root,m.limestone,[0,3.974,.089],[5.997,.236,.289],.002);
  box(root,m.oil,[0,3.855,.126],[5.315,.036,.201],.002);
  box(root,m.steelBlue,[0,2.601,.051],[5.351,.66,.181],.003);
  box(root,m.rail,[0,2.242,.037],[2.357,.077,.169],.004);
  box(root,m.lamp,[0,2.917,.174],[5.224,.009,.041],.0018);
  box(root,m.seal,[0,2.285,.151],[.284,.088,.124],.009);
  box(root,m.lamp,[0,2.279,.216],[.055,.01,.007],.002);
  box(root,m.rail,[0,-.026,.022],[5.894,.054,.171],.002);
  for(let i=0;i<6;i++)box(root,i===4?m.seal:m.powder,[0,.001,-.041+.025*i],[2.546,.006,.013],.001);
}
function moving(root,m,s){
  const door=group(root,'Thermally broken sliding light');
  const w=1.134;
  for(const d of sides){
    const edge=d*(w*.5-.017);
    box(door,m.powder,[edge,1.092,-.013],[.034,2.185,.052],.0028);
    box(door,m.champagne,[edge,.984,.014],[.015,.422,.006],.0016);
  }
  box(door,m.seal,[-s*(w*.5+.0015),1.092,-.012],[.004,2.183,.041],.0013);
  box(door,m.steelBlue,[0,.077,-.012],[w,.144,.056],.0043);
  box(door,m.rail,[0,.086,.014],[w-.076,.088,.011],.002);
  box(door,m.steelBlue,[0,2.202,-.013],[w,.083,.051],.003);
  box(door,m.guard,[0,2.236,-.013],[w-.03,.049,.063],.002);
  quad(door,m.glass,[0,1.15,-.012],[w-.057,2.08]);
  for(const h of [.937,.987]){
    for(const d of sides)box(door,m.cream,[d*.353,h,-.006],[.347,.014,.003]);
  }
  box(door,m.sable,[0,.968,-.008],[.239,.071,.009],.003);
  for(let i=0;i<3;i++)for(const t of sides){
    box(door,m.champagne,[s*(-.042+.046*i),.967+t*.009,-.002],
      [.032,.009,.005],.001,{rot:[0,0,-t*s*.553]});
  }
  join(door);
  mobile(door);
  return door;
}

export function casement(app,block,parent,graft){
  const {frame}=block,{m}=app.quay;
  const bound=frame.align(group(parent,'Shopfront'));
  const fixed=group(bound,'Bronze pressure frame');
  panelFixed(fixed,m);shopName(fixed,m,graft);join(fixed);
  const leaves=sides.map(d=>moving(bound,m,d));
  const check=frame.mat.clone().invert(),v=new T.Vector3();
  const knob=frame.point(0,1.967,.05);
  const data={phase:0,travel:0,request:false,hold:0};
  const signs=[-1,1];
  const state=()=>{
    const d=data.travel=smooth(0,1,data.phase);
    for(let i=0;i<2;i++)leaves[i].position.x=signs[i]*(.571+d*1.143);
  };
  state();
  function update(dt){
    const p=app.user.p;
    const local=toXYZ(p.x,p.y,p.z,v).applyMatrix4(check);
    const near=Math.abs(local.y)<.21&&!app.user.flight&&Math.abs(local.x)<1.614&&Math.abs(local.z)<2.147;
    if(near)data.hold=2.227;
    else data.hold=Math.max(0,data.hold-dt);
    const opening=data.hold>0;
    if(data.request!==opening){
      data.request=opening;
      app.sound.play('slide',knob,.51);
    }
    data.phase=clamp(data.phase+dt*(opening?1.221:-1.024),0,1);
    state();
  }
  app.world.mechanisms.push(update);
  for(const s of sides){
    const p=frame.intrinsic(2.057*s,0,.042);
    app.barriers.box(p.x,p.z,1.867,.213,p.y-.073,p.y+3.937,frame.a);
  }
  const p=frame.intrinsic(0,0,-.018);
  app.barriers.box(p.x,p.z,2.285,.058,p.y-.057,p.y+2.32,frame.a,()=>{
    const v=toXYZ(app.user.p.x,app.user.p.y,app.user.p.z).applyMatrix4(check);
    return Math.abs(v.x)+.241>1.126*data.travel;
  });
  return {bound,fixed,data,leaves};
}


import {Quaternion,Vector3} from 'three';
import {Y,TAU} from '../../base/space.js';
import {ribbons} from '../../quay/plinth.js';
import {COURT} from '../../quay/address.js';
import {sides} from '../axis.js';
import {axis,outer} from './plan.js';

// Existing station court and market paving stop at different joints on
// the shop and canal sides. Preserve their exact UV and walking datums.
export function verge(app,root,m,st,side,plans){
  const apron=ribbons(app,app.ward.access,st.name+' • stair aprons');
  for(const p of plans){
    const a=side<0?p.end*32.477:p.coord(p.foot-3.84),b=p.coord(p.tail+2.14);
    const z0=side<0?-37.764:-58.275,z1=st.z-side*13.69;
    const from=Math.min(a,b),to=Math.max(a,b);
    apron.rect(m.paving,from,to,Math.min(z0,z1),Math.max(z0,z1),COURT,
      {tone:.917,title:st.name+' Station'});
  }
  apron.commit();
  root.add(apron.root);
}

function bed(app,K,m,p,random,soil,t,h,x,d,elevated){
  const {q}=p;
  const w=elevated?.684:1.164;
  const y=elevated?.183:.477;
  const f=p.frame(t,h,q*(x-axis));
  K.set(f);
  if(!elevated){
    K.box(m.cinder,0,.087,0,w-.05,.371,d-.066,{tone:.63});
    K.box(m.concrete,0,.242,0,w,.337,d,{tone:.848});
    K.block(0,.206,0,w+.095,.641,d+.096);
  }else{
    K.box(m.steelBlue,0,-.115,0,w-.026,.49,d-.023,{tone:.79,level:1});
    K.box(m.cream,q*(w*.5-.01),-.103,0,.027,.231,d-.063,{tone:.897,level:2});
    for(const s of sides){
      K.box(m.powder,-q*.227,-.373,s*(d*.5-.128),w+.26,.084,.093,{level:2});
      K.box(m.rail,-q*.027,-.343,s*(d*.5-.125),w-.164,.027,.117,{level:2});
    }
  }
  const cap=elevated?m.champagne:m.limestone,edge=elevated?.076:.133;
  for(const s of sides){
    K.box(cap,s*(w*.5-edge*.5),y-.042,0,edge+.049,.085,d+.056,{level:2,tone:.845});
    K.box(cap,0,y-.042,s*(d*.5-edge*.5),w-2*edge-.052,.085,edge+.049,{level:2,tone:.84});
  }
  K.box(soil,0,y-.094,0,w-.109,.097,d-.107,{tone:.794,level:2});
  const plant=(kind,size,a,b)=>{
    const rot=f.q.clone().multiply(new Quaternion().setFromAxisAngle(Y,random(0,TAU)));
    app.woods.grove.add(kind,f.point(a,y-.069,b),rot,size,random()>.5?1:0,random(.71,.998));
  };
  const count=elevated?3:6;
  for(let i=0;i<count;i++){
    const grass=i%3!==1,a=random(-.144,.144);
    const size=grass?random(.534,.976):random(.391,.631);
    plant(grass?'grass':'shrub',elevated?size*.783:size,a,(i-(count-1)*.5)*(d-.644)/(count-1)+random(-.063,.063));
  }
  if(elevated){
    plant('ivy',random(.431,.571),q*.236,random(-.379,.374));
    return;
  }
  // Cast in short sections with a narrow shadow joint continuing down
  // from each coping. Rain drains through the two slots above the plinth.
  for(const s of sides){
    const z=s*d/6;
    for(const v of sides)K.box(m.powder,v*(w-edge)*.5,y+.001,z,edge+.049,.004,.008,{level:3,tone:.53});
    K.box(m.powder,q*(w*.5+.0005),.238,z,.003,.309,.008,{level:3,tone:.549});
    K.box(m.powder,q*(w*.5+.002),.126,s*(d*.5-.19),.007,.028,.119,{level:3,tone:.469});
    K.box(m.champagne,q*(w*.5+.009),.147,s*(d*.5-.19),.028,.015,.137,{level:3});
  }
  if(t<p.foot+9){
    // A young grafted pear in the bed beside the service casing. The
    // crown is trained upright to stay clear of the first flight.
    const a=q*(12.78-x),b=random(-.431,.431);
    const r=random(.249,.274),scaleY=random(.339,.376);
    plant('pear',new Vector3(r,scaleY,r),a,b);
    // Tie below the first fork where the unpruned wood is nearly axial.
    const stake=a-q*.126,tie=y-.069+scaleY;
    const bottom=y-.136,top=tie+.113;
    K.post(m.guard,stake,(bottom+top)*.5,b,.018,top-bottom,{level:3,seg:12});
    K.box(m.oil,(a+stake)*.5,tie,b,.183,.044,.043,{level:3,tone:.791});
  }
}

export function gardens(app,K,m,p,random){
  const soil=app.depot.field('bank',{color:0x8d664a});
  bed(app,K,m,p,random,soil,p.foot+5.745,COURT,12.55,3.192,false);
  bed(app,K,m,p,random,soil,p.tail-1.339,COURT,12.52,3.782,false);
  for(const i of [1,4]){
    const f=p.legs[i];
    bed(app,K,m,p,random,soil,(f.last+f.to)*.5,f.high,outer+.327,i===4?2.03:1.438,true);
  }
}

export function warning(K,m,p){
  // Corduroy ribbed warning strips. No intermediate bands while the
  // guardrails remain continuous. Each edge starts 400 mm off the step.
  for(const bottom of [true,false]){
    const y=bottom?COURT:p.H;
    const d=bottom?.80:.4,t=bottom?p.foot:p.summit,s=bottom?-1:1;
    K.set(p.frame(t+s*(.4+d*.5)/p.scale(y),y));
    K.box(m.cinder,0,-.005,0,2.032,.019,d,{level:2,tone:.793});
    for(let i=0;i<Math.round(d/.04);i++){
      K.box(m.rubber,0,.004,(i+.5)*.04-d*.5,2.021,.009,.021,{level:3,tone:.845});
    }
    K.box(m.champagne,0,.002,s*d*.5,2.047,.006,.019,{level:3});
  }
}

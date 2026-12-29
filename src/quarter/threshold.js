import {side} from './paving.js';

export function porch(ctx,L,p,unit){
  const {m,K,press}=ctx;
  const {x,y,height:h,aperture:w}=unit;
  const W=Math.min(1.18,w-.227),a=x-.183;
  const H=2.417;
  const oak=p.trim===m.fumed?m.walnut:m.fumed;
  // Sunken vestibule, one operating leaf, and a narrow light to the right.
  // The lock and the chute both face the rain shadow of the canopy.
  const d=-.097;
  K.box(m.seal,x,h/2,-.183,w,h,.079,{level:1});
  K.box(oak,a,H*.5,-.118,W,H-.024,.071,{level:1,tone:p.rand(.724,.97)});
  for(const s of side){
    K.box(p.metal,a+s*(W/2+.041),H*.5,d,.079,H,.142,{level:2});
    K.box(oak,a+s*(W/2-.092),H*.5,-.078,.119,H-.088,.044,{level:2});
    K.box(oak,a,s<0?.197:2.274,-.064,W-.071,s<0?.301:.23,.048,{level:2,swap:true});
    K.box(m.champagne,a,s<0?.087:H-.024,-.033,W,.097,.034,{level:3,tone:.677});
  }
  K.box(p.metal,x,H+.074,-.117,w,.122,.141,{level:2});
  const transomH=h-H-.167;
  if(transomH>.12){
    K.pane(m.window,x,H+.134+transomH/2,-.129,w-.131,transomH,0,{level:1});
    K.box(p.metal,x,H+.132+transomH/2,-.058,.041,transomH,.065,{level:2});
  }
  for(let i=0;i<6;i++)K.box(oak,a+(i-2.5)*.122,1.245,-.079,.118,1.741,.031,
    {level:3,tone:p.rand(.766,.921),u:i*.121});
  const handle=a+W/2-.122;
  K.box(p.metal,handle,1.122,-.031,.085,.662,.029,{level:3});
  for(const y of [.894,1.357])K.peg(m.brass,[handle,y,-.03],[handle,y,.049],.016,{seg:12,level:3});
  K.post(m.brass,handle,1.125,.044,.019,.584,{seg:12,level:3});
  K.box(p.metal,a,.673,-.037,.39,.086,.026,{level:3});
  K.box(m.seal,a,.695,-.022,.343,.019,.009,{level:4});
  const rightEdge=x+w*.5;
  for(const [u,v] of [[x-w/2,a-W*.5-.08],[a+W*.5+.08,rightEdge]]){
    if(v-u<.039)continue;
    const span=v-u,center=(v+u)*.5;
    K.box(p.trim,center,1.205,-.108,span,2.408,.078,{level:1,tone:.763});
    if(span>.31){
      K.box(p.metal,center,1.27,-.061,span-.095,1.974,.044,{level:2});
      K.pane(m.window,center,1.278,-.036,span-.161,1.908,0,{level:1});
      for(const y of [.624,1.107,1.77])K.box(p.metal,center,y,-.009,span-.111,.027,.051,{level:3});
    }
  }
  const plaqueX=rightEdge+.264,plaqueY=1.653;
  K.box(m.bloodstone,plaqueX,plaqueY,.031,.375,.375,.062,{level:2});
  K.box(m.brass,plaqueX,plaqueY,.069,.362,.362,.017,{level:2,tone:.804});
  press.address(K.frame,plaqueX,plaqueY,.078,.354,.354,L.index);
  K.box(m.seal,plaqueX,1.224,.041,.139,.271,.081,{level:3});
  K.box(m.satin,plaqueX,1.224,.083,.123,.259,.011,{level:3,tone:.737});
  K.post(m.powder,plaqueX,1.191,.091,.036,.008,{rot:[Math.PI/2,0,0],seg:16,level:3});
  for(let k=0;k<5;k++)K.box(m.seal,plaqueX,1.281+.012*k,.09,.066,.004,.002,{level:4});
  if(!unit.screen&&!unit.broad){
    const c=Math.min(.869,L.d*.087);
    K.box(p.metal,x,h+.141,c*.45,w+.571,.165,c,{level:1});
    K.box(m.fumed,x,h+.079,c*.45,w+.508,.079,c-.126,{level:2,swap:true});
    for(const s of side){
      const bx=x+s*(w*.5+.103);
      K.peg(m.oil,[bx,h+.176,c*.845],[bx,h+.551,.047],.018,{level:2,seg:10});
      K.box(m.satin,bx,h+.519,.044,.081,.147,.089,{level:2});
    }
  }
  K.box(m.powder,x,h-.029,.203,.627,.124,.25,{level:2});
  K.box(p.lamp,x,h-.104,.215,.56,.041,.191,{level:1});
  // Coir can drain through a perforated brass surround.
  K.box(m.seal,a,.009,.337,1.297,.022,.673,{level:3});
  K.box(m.hessian,a,.02,.337,1.236,.016,.62,{level:3,tone:.621});
  for(let j=0;j<17;j++)K.box(m.hessian,a,.029,.061+j*.034,1.179,.005,.02,{level:4,tone:.812});
}


export function merchant(ctx,L,p,unit){
  const {m,K,press}=ctx;
  const {aperture:w,x,storey:h}=unit;
  const y=h-.45;
  const tone=p.rand(.736,1);
  const panelX=K.frame;
  K.box(m.oil,x,y,.148,w+.171,.736,.171,{level:1});
  K.box(p.metal,x,y,.237,w+.123,.713,.039,{level:2});
  press.trade(panelX,x,y,.257,2.758,.686,press.smallTraders.get(L.name));
  for(const sign of side){
    const u=x+sign*(w/2-.127);
    K.box(m.brass,u,y,.26,.019,.677,.026,{level:3,tone:.861});
    K.peg(m.powder,[u,h-.876,.017],[u,h-.817,.721],.022,{level:2,seg:8});
    K.box(p.lamp,u,h-.827,.69,.11,.067,.116,{level:2});
  }
  if(unit.screen||unit.broad)return;
  K.box(p.shade,x,h-1.046,.477,w+.09,.076,1.021,{rot:[.237,0,0],level:1,tone});
  K.box(p.shade,x,h-1.269,.966,w+.089,.252,.046,{level:2,tone:tone*.88});
  for(const s of side)K.peg(m.guard,[x+s*(w*.5-.152),h-1.52,.041],[x+s*(w*.5-.152),h-1.211,.924],.019,{seg:8,level:2});
  for(let j=-3;j<=3;j++)K.box(m.cream,x+j*(w/7),h-1.013,.487,.041,.025,1.011,{level:3,rot:[.237,0,0],tone:.733});
}


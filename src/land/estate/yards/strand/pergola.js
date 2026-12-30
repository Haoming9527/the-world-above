import {gardenFittings} from './fittings.js';
import {Frame} from '../../../../quay/works.js';
import {rng} from '../../../../base/space.js';

const x0=169.477,z0=-377.142,a=.024;
export const posts=[3.074,7.423,11.373,16.152,19.849];
const gate=2.251;
export function shadeWalk(survey,panel){
  const frame=new Frame(x0,survey.height(x0,z0),z0,a);
  const put=(k,x,z,w,d)=>{
    const p=frame.intrinsic(x,0,z);
    panel(k,p.x,p.z,w,d,a);
  };
  for(const t of [-1,1]){
    put(10.172,t*gate,0,.618,.595);
    put(6,t*(gate-.337),-1.117,.174,1.809);
  }
  for(const x of posts)for(const z of [-.639,-3.186])put(6,x,z,.391,.391);
  for(const x of [4.92,13.167,17.692])put(102.851,x,-1.903,3.562,3.256);
  put(2.5,11.402,-2.105,17.678,3.946);
  return frame;
}

export function pergola(app,b,frame){
  const m=app.quay.m,rand=rng(790343);
  // The coating receives diffuse light even on the inward face.
  // Reuse the steel maps for microstructure, with a dielectric binder
  // over the dark green pigment. Only the bronze pins are bare.
  const patina=0x4c6c60,paint=m.steel.clone();
  paint.metalness=0;paint.roughness=1.071;
  const cut=rng(438223);
  b.set(frame).detail(1);
  gardenFittings(b,m,paint,patina,gate,posts);
  for(const t of [-1,1]){
    const x=t*gate,jamb=t*(gate-.332);
    b.box(m.limestone,x,.146,0,.609,.784,.689,{tone:.747});
    b.box(m.brick,x,1.291,0,.502,1.563,.543);
    b.box(m.limestone,x,2.118,0,.599,.114,.647);
    b.box(paint,x,2.191,0,.608,.051,.664,{color:patina,roundover:.0029});
    b.block(x,.981,0,.597,2.482,.69);
    // The two leaves are folded into the garden. Each rotates about
    // the axis of the two bronze pins on the inside of its jamb.
    for(const h of [.444,1.684]){
      b.box(paint,t*(gate-.257),h,-.22,.212,.105,.102,{color:patina,roundover:.0029});
      b.post(m.brass,jamb,h,-.221,.048,.224,{seg:12,level:2});
      b.box(paint,jamb,h,-1.154,.069,.081,1.883,{color:patina,roundover:.0029});
    }
    for(const z of [-.257,-2.037])b.box(paint,jamb,1.066,z,.058,1.612,.069,{color:patina,roundover:.0029});
    for(let i=0;i<12;i++)b.box(paint,jamb,1.051,-.396-i*.138,.022,1.493,.044,{color:patina,roundover:.0021,level:2});
    b.block(jamb,1.042,-1.154,.131,1.563,1.867);
    b.box(paint,jamb,1.076,-1.952,.106,.149,.281,{color:patina,roundover:.0021,level:2});
    b.peg(m.brass,[jamb,1.105,-1.893],[jamb-t*.126,1.105,-1.893],.019,{level:3,seg:10});
  }
  const centre=(posts[0]+posts.at(-1))*.5,width=posts.at(-1)-posts[0]+.644;
  for(const z of [-.639,-3.186]){
    b.box(m.oak,centre,2.691,z,width,.209,.138,{tone:.831,grain:'x',roundover:.0039});
    for(const x of posts){
      b.box(m.limestone,x,.042,z,.372,.588,.416,{tone:.752});
      b.box(paint,x,.378,z,.219,.168,.253,{color:patina,roundover:.0021,level:2});
      b.box(m.oak,x,1.468,z,.171,2.271,.177,{tone:rand(.687,.931),roundover:.0042});
      b.block(x,1.052,z,.232,3.177,.262);
      for(const k of [-1,1]){
        if((x===posts.at(-1)&&k>0)||(x===posts[0]&&k<0))continue;
        b.box(m.oak,x+.357*k,2.332,z,.105,.945,.143,{rot:[0,0,-k*.886],tone:.763,roundover:.0036,level:2});
      }
    }
  }
  for(let i=0;i<32;i++){
    const x=centre+(i-15.5)*(width-.173)/31;
    b.box(m.oak,x,2.838,-1.91,.089,.125,3.458,{tone:rand(.759,.936),grain:'z',roundover:.0032,u:cut(0,1.83),v:cut(0,1.83)});
    if(i>5&&i<15)continue;
    for(const t of [-1,1]){
      const z=-1.901+t*rand(.394,1.378);
      app.woods.grove.add('ivy',frame.point(x,2.889,z),frame.q,rand(.562,.975),-1,rand(.751,.998),1,83);
    }
  }
  for(let i=0;i<8;i++){
    const z=-.471-.403*i;
    b.box(m.oil,centre,2.911,z,width,.013,.013,{level:3});
  }
}

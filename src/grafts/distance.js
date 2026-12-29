import {group,box,cyl,peg,material} from '../base/form.js';
import {batchRoom} from '../light/batch.js';
import {rng} from '../base/space.js';
import {both,dye} from './common.js';

// Coarse geometry only through the arch. Exposed plaster, receivers under the
// lamps and shadowed shelves have separate tints for the distant light rig.
export function farGrafts(p){
  const root=group(null,'The Grafting Room • open front');
  const m=material(0xffffff,.784,0,{vertexColors:true});
  m.name='Grafting Room interior';
  const oak=0x75513a,wood=0x513927,shadow=0x261f1b,card=0xa69470,green=0x294036,
    stone=0x857964,wall=0x8e8377,coal=0x25231e,pots=0x9b583e,pearl=0xb4aa8f;
  const block=(c,x,y,z,w,h,d,rot)=>dye(box(root,m,[x,y,z],[w,h,d],0,{rot}),c);
  const pot=(c,x,y,z,r,h,n=7,t=1)=>dye(cyl(root,m,[x,y,z],r*t,h,n,r),c);
  const stem=(c,a,b,r=.012)=>dye(peg(root,m,a,b,r,5),c);
  block(stone,0,-.031,-2.674,5.998,.062,5.23);
  block(wall,0,3.97,-2.679,5.998,.25,5.242);
  block(wall,0,1.923,-5.238,5.998,3.846,.124);
  block(green,0,1.704,-5.132,2.873,2.767,.088);
  block(pearl,0,.337,-4.854,2.698,.363,.645);
  block(wood,0,.092,-4.854,2.628,.182,.528);
  block(oak,0,3.253,-4.628,2.55,.072,.197);
  block(wood,0,.669,-2.354,1.802,.314,.807);
  block(oak,0,.877,-2.354,2.04,.082,.942);
  block(oak,0,.205,-2.354,1.692,.172,.757);
  block(card,-.483,.988,-2.272,.581,.139,.43);
  block(green,.211,.921,-2.149,.512,.006,.288);
  block(wood,0,1.112,-4.87,.069,1.277,.065);
  box(root,p.opal,[0,3.208,-4.628],[2.421,.019,.162]);
  block(oak,0,3.072,-5.089,2.745,.048,.079);
  const r=rng(612);
  for(const s of both){
    block(wall,s*2.9485,1.923,-2.617,.101,3.846,5.118);
    block(0x776b58,s*2.723,1.923,-.178,.35,3.846,.24);
    const x=s*2.121;
    block(wood,x,.622,-4.899,1.368,1.244,.53);
    block(shadow,x,1.985,-4.978,1.322,1.464,.376);
    for(let i=0;i<4;i++)block(oak,x,1.265+.464*i,-4.861,1.358,.064,.422);
    for(let i=0;i<3;i++){
      block(0x796d54,x+(i-1)*.391,2.353,-4.936,.348,.313,.36);
      block([wood,green,oak][i],x+(i-1)*.391,1.929,-4.936,.344,.271,.36);
      for(let j=0;j<2;j++)pot(pots,x+(i-1)*.388+(j-.5)*.18,1.412,-4.831,.071,.214,6,.767);
    }
    for(let i=0;i<4;i++)block(shadow,x,.315+.25*i,-4.614,.837,.024,.049);
    block(wood,s*.846,.453,-1.996,.114,.906,.12);
    block(card,s*.549,.393,-2.302,.439,.243,.336);
    for(let i=0;i<3;i++){
      const w=s*[1.064,.646,.219][i];
      const h=1.027+.347*i;
      stem(wood,[0,h,-4.859],[w,h+.082,-4.883],.018);
      stem(wood,[w,h+.082,-4.883],[w,2.814,-4.883],.014);
      for(let j=0;j<4;j++)block(0x9b9e78,w+r(-.05,.05),h+.211+(2.748-h)*j*.242,-4.821,
        r(.037,.082),r(.029,.062),.055);
    }
    block(green,s*2.817,.538,-2.174,.121,1.066,3.682);
    block(wood,s*2.04,.384,-.65,1.007,.705,.537);
    block(oak,s*2.04,.753,-.65,1.007,.061,.537);
    for(let i=0;i<3;i++){
      const x=s*(1.718+i*.301);
      pot(s<0?pearl:pots,x,.872,-.647,.094,.17);
      for(let j=0;j<3;j++)stem(wood,[x,.939,-.651],[x+.116*(j-1),r(1.19,1.44),-.663],.006);
    }
    pot(green,s*.556,2.438,-2.354,.193,.185,11,.324).rotation.x=Math.PI;
    cyl(root,p.opal,[s*.556,2.33,-2.354],.169,.032,11);
    pot(coal,s*.556,3.02,-2.354,.008,1.049,5);
    for(let j=0;j<3;j++){
      const z=[-.492,-2.354,-4.206][j];
      block(wood,s*2.797,3.108,z,.202,.916,.212);
      block(wood,s*2.434,3.304,z,.139,.944,.143,[0,0,s*Math.PI/4]);
    }
  }
  for(const z of [-.492,-2.354,-4.206])block(wood,0,3.706,z,5.796,.28,.237);
  block(oak,-2.469,.439,-2.784,.746,.878,2.668);
  block(pearl,-2.469,.867,-2.784,.767,.054,2.668);
  block(pearl,-2.239,.762,-2.567,.312,.283,.749);
  block(0x67786a,-2.807,1.288,-2.784,.067,.784,2.678);
  for(const y of [1.791,2.268]){
    block(wood,-2.67,y-.022,-2.784,.376,.044,2.557);
    for(let j=0;j<9;j++)pot(j>4?green:pots,-2.638,y+.094,-1.746-j*.249,.086,.188,6,.751);
  }
  block(wood,2.428,.437,-2.292,.717,.815,1.868);
  block(oak,2.428,.874,-2.292,.788,.06,1.966);
  block(pearl,2.315,1.006,-2.266,.271,.043,.447,[0,0,.289]);
  block(card,2.835,1.879,-2.469,.053,.812,.619);
  block(0x777a6c,2.434,1.102,-3.927,.748,2.048,1.032);
  const {group:far}=batchRoom(root);
  far.removeFromParent();
  far.name='Grafting Room • street view';
  return far;
}

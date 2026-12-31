import * as T from 'three';
import {R,HOME,toXYZ,smooth,mix} from '../base/space.js';
import {COURT} from './address.js';
import {Frame,works} from './works.js';
import {promenade} from '../harbour/concourse.js';
import {passageWear} from '../harbour/wear.js';
import {decks,ribbons} from './plinth.js';
import {streetGarden} from './street.js';
import {mills} from './mill.js';
import {secondBloom} from './apron.js';
import {arcades} from './market.js';
import {gardenHouse} from './house.js';

// Flush cast terrazzo crossing the stone courses. Each replaceable slab
// has a 5 mm sealed joint and two small ground bevels. Keep the worn lip
// below the walk surface so a tyre rolls smoothly across the joint.
const span=6.884/8,course=.416;
const edgeCuts=d=>[0,.0025,.0055,.016,.046,d-.046,d-.016,d-.0055,d-.0025,d];
const fromEdge=(x,z)=>Math.min(x,span-x,z,course-z);
const inset={
  x:edgeCuts(span),z:edgeCuts(course),
  relief(x,z){return -.00165*(1-smooth(.0025,.0055,fromEdge(x,z)))}
};
function bandWear(x,z){
  const d=fromEdge(x,z);
  return (.4+.44*smooth(.0025,.0055,d)+.16*smooth(.0055,.046,d));
}

function grounds(app,access){
  const m=app.quay.m,p=ribbons(app,access,'Tamarind • market ground');
  const title='Tamarind Quay',f='Tamarind Station';
  const yard=(s,z)=>{
    const camber=(R-COURT)*(1.-1./Math.cos(s/R));
    return COURT+camber*(1.-smooth(6.1,12,Math.abs(s)))*(1.-smooth(6.5,10,Math.abs(z)));
  };
  function stone(material,a,b,c,d,tone=1,params={}){
    return p.rect(material,a,b,c,d,yard,{title,tone,...params});
  }
  stone(m.paving,-32.477,32.477,-8.15,8.304,1);
  for(const s of [-1,1]){
    const from=s<0?-32.477:1.896,to=s<0?-1.445:32.477;
    stone(m.paving,from,to,8.304,12.115,.912);
    // Tangent floors sit below the curving pavement at the backs of
    // the shops. Carry only the front few millimetres under the sills.
    const slab=(a,b,c,d)=>stone(m.paving,a,b,c,d,.973,{swapped:true});
    if(s<0){
      slab(-32.477,-8.445,-37.764,-34);
      for(const z of [-34,-16]){
        slab(-32.477,-18.9,z,z+6);
        slab(-13.66,-8.445,z,z+6);
      }
      slab(-32.477,-19.0,-28,-16);
      slab(-32.477,-8.445,-10,-8.15);
    }else{
      slab(8.445,32.477,-37.764,-31);
      slab(8.445,13.273,-31,-16);
      slab(23.6,32.477,-31,-16);
      slab(8.445,32.477,-16,-8.15);
    }
    const ox=s*6.91;
    stone(m.tread,ox-1.535,ox+1.535,-37.764,-8.15,.626,{swapped:true});
    stone(m.paving,s*4.472-.776,s*4.472+.776,-37.764,-8.15,.855);
    stone(m.cinder,s*5.311-.064,s*5.311+.064,-37.764,-8.15,.85);
    stone(m.limestone,s*3.568-.129,s*3.568+.129,-37.764,-8.15,.75,{swapped:true});
  }
  const z1=-37.764;
  const gap=(-8.15-z1)/6;
  for(let j=0;j<6;j++){
    const z=z1+j*gap;
    stone(m.paving,-3.442,3.442,z,z+gap-course,j%3===0?1.082:.963,{angle:Math.PI*.5,offset:[1.17*j,1.66*j]});
    const top=z+gap-course;
    // Bedding is visible at the outside edges where the bevel meets
    // the adjacent pavement. Stop sunlight leaking through that slit.
    p.rect(m.tread,-3.442,3.442,top-.002,z+gap+.002,
      (x,z)=>yard(x,z)-.0026,{swapped:true,tone:.29,walk:false});
    access.rect(-3.442,3.442,top,z+gap,yard,title);
    for(let i=0;i<8;i++){
      const left=-3.442+i*span;
      const batch=.752+.039*Math.sin(11.68*i+41.7*j);
      stone(m.tread,left,left+span,top,z+gap,batch,{swapped:true,walk:false,profile:inset,
        offset:[.43*i,.51*j],wear:(x,z)=>bandWear(x-left,z-top)});
    }
  }
  stone(m.paving,-65.375,68.21,-58.275,-37.764,.917,{title:f});
  stone(m.paving,-7.064,7.064,-118,-58.275,1.027,{step:.512,depthStep:1.719,wear:passageWear});
  promenade(p,m);
  p.commit();
  return p;
}

export async function square(app){
  const access=decks(app);
  const house=gardenHouse(app,access);
  const surfaces=grounds(app,access);
  const group=new T.Group();group.name='The south arcade';app.scene.add(group);
  const [cafe,garden]=await Promise.all([secondBloom(app,access),streetGarden(app,access)]);
  const shops=mills(app);
  const market=await arcades(app,access,garden.cycles);
  const district=[house,cafe,shops,garden,market];
  const update=camera=>{for(const kit of district)kit.update(camera)};
  const setQuality=n=>{for(const kit of district)kit.setQuality?.(n)};
  return {group,access,house,surfaces,cafe,shops,garden,market,district,update,setQuality};
}

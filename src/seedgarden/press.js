import * as T from 'three';
import {add,roundShape,ring,wire,box,turn,group,leaf,panel,material} from '../base/form.js';
import {Y,TAU} from '../base/space.js';
import {SNYDER} from '../pear/snyder.js';
import {both,half,lastTwig} from './site.js';

function pressing(depot,name,height){
  const get=end=>depot.loader.load('/school/'+name+end+'.webp');
  const map=get(''),form=get('-form');
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=form.anisotropy=8;
  return material(0xffffff,1,1,{map,bumpMap:form,bumpScale:height,metalnessMap:form,roughnessMap:form});
}

function dies(g,mat,w,h,r,d,hole=null){
  const shape=roundShape(w,h,r);
  if(hole){
    const punch=new T.Path();
    punch.absarc(...hole,0,TAU,true);
    shape.holes.push(punch);
  }
  const b=Math.min(.00036,d*.43);
  const a=new T.ExtrudeGeometry(shape,{bevelEnabled:true,bevelSize:b,bevelThickness:b,
    bevelSegments:3,curveSegments:16,depth:d-b*2});
  a.translate(0,0,-d+b);a.clearGroups();
  const {uv,position:p}=a.attributes;
  for(let j=0;j<p.count;j++)uv.setXY(j,p.getX(j)/w+.5,p.getY(j)/h+.5);
  return add(g,a,mat);
}

export function signed38(face,{app,m},w,h){
  // Vitreous enamel, bolted to a cast frame on two inset washers.
  box(face,m.oil,[0,0,0],[w+.032,h+.028,.028],.009);
  panel(face,m.champagne,[0,0,.016],[w+.019,h+.017,.016],.013,.002);
  panel(face,m.guard,[0,0,.024],[w+.006,h+.006,.004],.008,.0007);
  const plate=dies(face,pressing(app.depot,'amber',.000512),w,h,.0076,.004);
  plate.position.z=.0292;
  for(const k of both){
    const x=k*(w*.5-.022);
    const washer=ring(face,m.oil,[x,0,.02935],.0071,.00113,[0,0,0]);
    const c=turn(face,m.champagne,[x,0,.0293],[
      [.0076,-.0009],[.0077,.0004],[.0059,.0024],[.0038,.0032],[.00001,.00334]],28);
    c.rotation.x=half;
    box(face,m.guard,[x,0,.03268],[.0115,.00174,.0004],.00019,{rot:[0,0,k===1?1.914:.296]});
  }
}

export function signed47(ctx,f){
  const {app,letters,m}=ctx;
  const base=f.align(group(letters,'Snyder · D 47'));
  // Concave crescent of a rolled brass eyelet and tinned horticultural
  // wire. The back of this little loop bears against the bark.
  const face=group(base,'Accession',[.0029,1.353,.048],-.119);
  face.rotation.x=-.139;
  face.rotation.z=.084;
  const mat=pressing(app.depot,'boatman',.000279);
  dies(face,mat,.118,.072,.0048,.00144,[0,.027,.00448]);
  ring(face,m.champagne,[0,.027,.00013],.00467,.00091,[0,0,0],36);
  ring(face,m.brass,[0,.027,-.00135],.00461,.00094,[0,0,0],36);
  const [x,y,z]=SNYDER.tie;
  const hole=new T.Vector3(0,.0297,-.00077).applyQuaternion(face.quaternion).add(face.position);
  const cord=material(0x826249,.484,.628);
  const tangent=b=>[x+.0056*Math.cos(b),y-.0004*b,z+.0056*Math.sin(b)];
  const hoop=[];
  for(let j=0;j<=14;j++)hoop.push(tangent(.833+TAU*j/14));
  // The strand crosses from back to front only at the drilled hole.
  wire(base,cord,[...hoop,[x,1.415,.0294],[x-.0034,1.398,.0375],
      [hole.x,hole.y,hole.z-.006],hole.toArray(),[hole.x,hole.y+.002,hole.z+.005],
      [x-.0038,1.3973,.049],[x+.001,1.414,.034],[x+.0036,1.42,.027],hoop[0]],.00074,9,115);
  for(let i=0;i<3;i++){
    ring(base,cord,[x+.0018,1.417+i*.00181,.0287-i*.00077],.00229,.000683,[1.18,.09,0],21);
  }
  const front=new T.Vector3(.041,.058,.303).applyQuaternion(face.quaternion).add(face.position);
  const eye=f.point(...front.toArray()),target=f.point(...face.position.toArray());
  app.actions.add({id:'tree-47',label:'Read the brass tag',point:target,radius:.096,reach:1.893,
    enabled:user=>user.p.z>lastTwig[1]+.298,
    inspect:{eye,target,vertical:18,horizontal:30,back:'Step back',up:Y.clone().applyQuaternion(f.q),
      optics:{distance:eye.distanceTo(target),fStop:9}}});
}

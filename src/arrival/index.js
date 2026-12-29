import * as T from 'three';
import {group, box, peg, wire} from '../base/form.js';
import {keyring} from './key.js';

const railY=1.756;
const hangerX=.012;
const pegZ=.122;
const pegLocations=[[-.233,'spare'],[hangerX,'jacket'],[.257,'key'],[.502,'tote']];

function cabinet(parent,m) {
  const wood=group(parent,'Orchard kit • ash cupboard');
  const board=(mat,p,size,r=.002,opts={})=>box(wood,mat,p,size,r,opts);
  // A recessed plinth leaves the room's skirting untouched.
  board(m.fumed,[-.542,.044,.194],[.304,.088,.312],.003);
  board(m.dark,[-.542,1.181,.185],[.324,2.186,.364],.003);
  for (const x of [-.714,-.370]) {
    board(m.oak,[x,1.181,.195],[.020,2.186,.39],.002);
  }
  board(m.light,[-.542,.987,.381],[.322,1.794,.028],.003,{u:.264,v:.14});
  board(m.light,[-.542,2.0815,.381],[.322,.385,.028],.003,{u:.264,v:1.937});
  board(m.oak,[-.542,2.284,.198],[.364,.020,.396],.003,{swap:'x'});
  for(const y of [1.086,1.234]){
    peg(wood,m.oil,[-.422,y,.393],[-.422,y,.414],.005,14);
  }
  peg(wood,m.fumed,[-.422,1.057,.414],[-.422,1.263,.414],.008,20);
}

function hooks(parent,m) {
  const rail=group(parent,'Hooks and field shelf');
  box(rail,m.oak,[.168,railY,.017],[1.055,.075,.034],.004,{swap:'x',u:.734,v:.515});
  for (const [x,role] of pegLocations) {
    peg(rail,m.fumed,[x,railY,.034],[x,railY,.16],.013,24,.011).name=role+' peg';
    peg(rail,m.oak,[x,railY,.159],[x,railY,.171],.020,28,.019);
    peg(rail,m.oil,[x,railY,.171],[x,railY,.172],.004,14);
  }
  box(rail,m.oak,[.168,1.899,.128],[1.055,.026,.256],.003,{swap:'x',u:.314,v:.981,name:'hat shelf'});
  for(const x of [-.285,.646]) {
    box(rail,m.fumed,[x,1.843,.022],[.027,.086,.044],.002);
    peg(rail,m.oil,[x,1.817,.041],[x,1.886,.189],.005,12);
  }
  const X=hangerX;
  const Z=pegZ;
  // The jacket hangs from an arched hanger with a wire crown seated on the peg.
  wire(rail,m.champagne,[
    [X,1.637,Z],[X,1.694,Z],[X+.014,1.724,Z],[X+.019,1.752,Z],
    [X+.013,1.766,Z],[X,1.77021,Z],[X-.014,1.765,Z],[X-.017,1.744,Z]
  ],.0024,8,26).name='hanger hook';
  for(const sign of [-1,1]){
    const points=[];
    for(let i=0;i<9;i++){
      const x=sign*i*.0216;
      points.push([X+x,1.643-.072*Math.pow(Math.abs(x)/.212,1.29)-.033*x,Z]);
    }
    wire(rail,m.fumed,points,.00781,12,14).name=sign<0?'left shoulder':'right shoulder';
  }
}

function bench(parent,m) {
  const seat=group(parent,'Low bench');
  for (const x of [-.27,.266]) {
    for (const z of [.082,.334]) {
      box(seat,m.oak,[x,.197,z],[.044,.394,.044],.004);
    }
    box(seat,m.fumed,[x,.378,.208],[.045,.032,.208],.002,{swap:'z'});
  }
  for (const z of [.082,.334]){
    box(seat,m.fumed,[-.002,.371,z],[.492,.046,.026],.002,{swap:'x'});
  }
  box(seat,m.oak,[-.002,.411,.203],[.664,.034,.362],.005,{swap:'x',u:.556,v:.262});
}

export async function createArrival(assets,m) {
  const g=group(null,'17D • Field cupboard');
  const sewn=await assets.loadGLB('/arrival/orchard.glb');
  const surfaces={
    coat:['linen',0xffffff],
    cord:['weave',0xffffff],
    canvas:['linen',0xffffff],
    insole:['linen',0xffffff,{roughness:.97}],
    boot:['linen',0xffffff,{roughness:.556}],
    lining:['linen',0x4d282f,{roughness:.86,normalScale:.42}],
    outsole:['linen',0x542a29,{roughness:.77,normalScale:.487}],
    binding:['linen',0x495e59],
    straw:['linen',0xffffff,{roughness:.81}],
    ribbon:['weave',0x424848],
  };
  const materials={snaps:m.champagne};
  sewn.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const source=mesh.material;
    const key=source.name;
    if (!(key in materials)){
      const [surfaceId,color,params]=surfaces[key];
      const mat=assets.surface(surfaceId,{color,...params,name:'Orchard • '+key,side:T.DoubleSide});
      const {panel,albedo}=source.userData;
      if(panel) {
        const [x,y,w,d]=panel;
        for(const id of ['map','normalMap']) {
          const texture=source[id];
          if(!texture)continue;
          texture.wrapS=texture.wrapT=(key==='straw'||key==='cord')?T.RepeatWrapping:T.ClampToEdgeWrapping;
          texture.repeat.set(1/w,1/d);
          texture.offset.set(-x/w,-y/d);
          texture.anisotropy=assets.compact?2:4;
          texture.updateMatrix();
          mat[id]=texture;
        }
        if(source.normalMap)mat.normalScale.set(w/Math.min(w,d),d/Math.min(w,d));
        if(albedo)mat.userData.albedo=albedo;
      }
      materials[key]=mat;
    }
    mesh.material=materials[key];
    source.dispose();
  });
  g.add(sewn);
  cabinet(g,m);
  hooks(g,m);
  keyring(g,m);
  bench(g,m);
  g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
  return g;
}

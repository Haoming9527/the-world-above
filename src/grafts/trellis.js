import * as T from 'three';
import {group,peg,cyl,ball,wire} from '../base/form.js';
import {rng,TAU,mix} from '../base/space.js';
import {box,both,H,dye,paint,print,v,grid,timber} from './common.js';
import {canopy} from './blossom.js';
import {brassLabel} from './wares.js';

const trainingZ=-4.931;
const runs=[1.078,1.425,1.772,2.119,2.466,2.813];

function stoneBed(g,p,rand){
  box(g,p.green,[0,1.746,-5.151],[2.873,2.688,.05],.003);
  for(const s of both){
    box(g,p.walnut,[1.372*s,1.772,-5.096],[.073,2.715,.08],.003);
    box(g,p.bronze,[1.329*s,1.777,-5.076],[.013,2.625,.026]);
  }
  box(g,p.fumed,[0,3.102,-5.083],[2.831,.069,.095],.003,timber);
  for(const y of runs){
    peg(g,p.oil,[-1.355,y,trainingZ],[1.355,y,trainingZ],.0025,6);
    for(const s of both){
      const x=s*1.338;
      peg(g,p.bronze,[x,y,-5.103],[x,y,trainingZ+.01],.0091,8);
      cyl(g,p.enamel,[x,y,trainingZ-.015],.017,.016,10,.017,[H,0,0]);
      cyl(g,p.bronze,[x,y,trainingZ+.003],.013,.011,9,.013,[H,0,0]);
    }
  }
  box(g,p.cinder,[0,.069,-4.856],[2.572,.138,.479]);
  box(g,p.limestone,[0,.275,-4.859],[2.654,.327,.548],.005);
  box(g,p.oil,[0,.437,-4.588],[2.65,.023,.023],.002);
  box(g,p.compost,[0,.451,-4.859],[2.626,.058,.55]).geometry.userData.lmScale=1.66;
  for(const s of both){
    box(g,p.limestone,[1.315*s,.475,-4.853],[.087,.089,.648],.005);
    box(g,p.limestone,[0,.475,-4.853+s*.281],[2.546,.089,.086],.005);
  }
  brassLabel(g,p,[0,.281,-4.583],'trellis',.464,.136);
  for(let i=0;i<64;i++){
    const r=rand(.012,.039);
    dye(ball(g,p.quarry,[rand(-1.22,1.22),.477,rand(-5.027,-4.646)],[r,r*.369,r*.706],6),
      [0x746854,0x69563f,0x928168][i%3]);
  }
  wire(g,p.bronze,[[-1.245,.463,-4.908],[-1.245,.566,-4.908],[-1.171,.592,-4.951],
    [-1.075,.592,-5.024],[-1.036,.592,-5.130]],.011,8,10);
  peg(g,p.oil,[-1.178,.564,-4.951],[-1.178,.633,-4.951],.013,9);
  cyl(g,p.bronze,[-1.178,.635,-4.951],.029,.012,7);
}

function limb(g,p,knots,r0,r1,steps,sides,tint){
  const curve=new T.CatmullRomCurve3(knots);
  const {normals,binormals}=curve.computeFrenetFrames(steps,false);
  const points=curve.getSpacedPoints(steps);
  const length=curve.getLength(),width=TAU*mix(r0,r1,.5);
  const bark=grid(g,p.bark,sides,steps,(u,t,i,j)=>{
    const a=TAU*u;
    const r=mix(r0,r1,t)*(.964+.053*Math.cos(t*26+2*a)+.032*Math.sin(a*3+t*6)
      +.16*Math.exp(-t*17)+.076*Math.max(0,Math.cos(19*t))**4);
    const center=points[j].clone().addScaledVector(normals[j],r*Math.cos(a))
      .addScaledVector(binormals[j],r*Math.sin(a));
    return [center.x,center.y,center.z,u*width*.524,t*length*.736];
  },'Pear • winter wood');
  const a=bark.geometry.attributes.normal;
  for(let j=0;j<=steps;j++){
    const i=j*(sides+1),z=i+sides;
    const n=v(a.getX(z)+a.getX(i),a.getY(z)+a.getY(i),a.getZ(z)+a.getZ(i)).normalize();
    a.setXYZ(i,n.x,n.y,n.z);a.setXYZ(z,n.x,n.y,n.z);
  }
  const col=new T.Color(tint);
  dye(bark,(x,y,z)=>col.clone().multiplyScalar(1+.16*Math.sin(x*16+y*34+z*17)));
  return t=>curve.getPointAt(t);
}

function tie(g,p,point,axis,y,r){
  const q=point.clone();
  const z=trainingZ-.004;
  const v0=axis==='x'?v(0,1,0):v(1,0,0);
  const path=[];
  for(let i=0;i<10;i++){
    const a=TAU*i/10;
    const k=q.clone().addScaledVector(v0,r*Math.cos(a));
    const back=.5-.5*Math.sin(a);
    k.z=mix(q.z+r,z,back);
    k.y=mix(k.y,y,back**6);
    path.push(k.toArray());
  }
  dye(wire(g,p.paint,path,.00167,5,14,true),0xa28852);
}

function blossomSpur(g,p,can,rand,q,seed,n){
  const tip=q.clone().add(v(rand(-.093,.086),rand(.059,.147),rand(-.016,.149)));
  const elbow=q.clone().lerp(tip,.47).add(v(rand(-.014,.012),.016,.014));
  limb(g,p,[q,elbow,tip],.00371,.00154,4,5,0xc29671);
  const blossoms=seed%13===4?0:n;
  can.cluster(tip,3+seed%3,blossoms,rand(.985,1.234),tip.y<2.14&&tip.z>trainingZ+.07);
  if(seed%3===0)can.cluster(elbow,2,seed%2===1?2:1,.852);
}

function candelabra(g,p,rand){
  const knots=[v(-.083,.463,-4.841),v(-.052,.633,-4.865),v(-.043,.958,-4.891),
    v(-.011,1.305,-4.907),v(.008,1.652,-4.903),v(-.001,1.697,-4.892)];
  const trunk=limb(g,p,knots,.056,.017,28,11,0x846f63);
  for(let i=0;i<5;i++){
    const a=TAU*i/5,flank=v(Math.sin(a),0,Math.cos(a));
    limb(g,p,[knots[1],trunk(.041).addScaledVector(flank,.037),
      v(-.093,.459,-4.84).addScaledVector(flank,.158)],.018,.008,6,6,0x796d5d);
  }
  for(let i=0;i<4;i++){
    const q=trunk(.152+i*.181);
    const d=v((i%2===0?.68:-.46),.44,.762).normalize();
    const u=q.clone().addScaledVector(d,.079-i*.009);
    const end=u.clone().addScaledVector(d,.00048);
    const r=.012-.00151*i;
    dye(peg(g,p.bark,q,u,r*1.96,9,r),0x957862);
    dye(peg(g,p.paint,u,end,r*.788,9),0xa27b58);
  }
  const can=canopy(g,p,rand);
  let spur=0;
  for(let j=0;j<3;j++)for(const s of both){
    const root=knots[2+j];
    const x=s*[1.077,.658,.227][j]+rand(-.03,.031);
    const y=runs[j],z=trainingZ+.034+rand(-.007,.008);
    const stem=[root,v(x*.232,y-.032,z+.025),v(x*.648,y+.006,z+.004),
      v(x*.911,y+.057,z+.019),v(x,y+.177,z)];
    const last=rand(2.777,2.908);
    for(let a=y+.281;a<last-.076;a+=rand(.144,.214)){
      stem.push(v(x+rand(-.032,.027),a,z+rand(-.014,.039)));
    }
    stem.push(v(x+rand(-.052,.048),last,z+.05));
    const bough=limb(g,p,stem,.023-j*.0021,.0033,36,9,0x96816f);
    tie(g,p,stem[2],'x',y,.0193-j*.0018);
    for(const height of runs.slice(j+1)){
      if(height>last-.112)continue;
      let a=0,b=1;
      for(let i=0;i<12;i++){
        const t=(a+b)*.5;
        if(bough(t).y>height)b=t;else a=t;
      }
      tie(g,p,bough(.5*(a+b)),'y',height,.0018+mix(.023-j*.0021,.0033,a));
    }
    const count=14-j*2;
    for(let i=0;i<count;i++){
      const t=.092+.905*(i+rand(-.201,.144))/count;
      blossomSpur(g,p,can,rand,bough(t),spur++,Math.floor(rand(3.7,6.3)));
    }
    const end=stem.at(-1);
    can.cluster(end,4,3,1);
  }
  can.finish();
}

export function espalier(root,p,stock){
  const g=group(root,'Shinseiki • 6318'),rand=rng(26319);
  stoneBed(g,p,rand);candelabra(g,p,rand);
  for(const {parent,point,count} of stock){
    const can=canopy(parent,p,rand);
    for(let i=0;i<count;i++){
      const q=v(...point),h=rand(.204,.376),s=i===0?1:-1;
      const v1=q.clone().add(v(.016*s,h*.412,rand(-.031,.035)));
      const v2=q.clone().add(v(rand(.008,.047)*s,h,rand(-.051,.063)));
      const stem=limb(parent,p,[q,v1,v2],.0032,.0015,6,6,0xb2996a);
      for(let j=0;j<3;j++){
        const b=stem(.37+j*.314);
        can.cluster(b,j===2?5:2,0,j===1?.71:.779);
      }
    }
    can.finish();
  }
}

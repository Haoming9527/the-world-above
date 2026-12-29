// Nursery rows. Each leader is tied at known wire elevations and divides
// below a bud. The new apples and pears carry leaves, not fruit.
import * as T from 'three';
import {TAU,rng,clamp,mix} from '../base/space.js';
import {frame,both,half,lastTwig} from './site.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Y=V(0,1,0),Z=V(0,0,1),golden=2.39996322973;
const leafTile=[936,1000,168,280],budTile=[1104,1000,168,280];
// Atlas rectangles match scripts/pear/skin.py. A closed loop of radial
// faces across the cut carries unbroken rings of the young bark.
function cuttings(app,pears,f){
  const pos=[],nor=[],uv=[],twig=[],tri=[];
  function vertex(p,n,x,y,part,brightness,flex=0,light=.855){
    pos.push(p.x,p.y,p.z);nor.push(n.x,n.y,n.z);uv.push(x,y);
    const tone=clamp(Math.round((brightness-.48)*31/1.12),0,31);
    twig.push(.004*flex,flex,(part+8*tone)/255,light);
  }
  function stem(p,q,r0,r1,tone=.911,sides=8){
    const delta=q.clone().sub(p),length=delta.length();
    const axis=delta.multiplyScalar(1/length);
    const offset=V().crossVectors(axis,Math.abs(axis.z)<.89?Z:Y).normalize();
    const third=V().crossVectors(axis,offset).normalize();
    const base=pos.length/3;
    for(let i=0;i<=sides;i++){
      const angle=i*TAU/sides;
      const n=offset.clone().multiplyScalar(Math.cos(angle)).addScaledVector(third,Math.sin(angle));
      const n1=n.clone().addScaledVector(axis,(r0-r1)/length).normalize();
      const st=i*TAU*r0/(sides*.328);
      vertex(p.clone().addScaledVector(n,r0),n1,st,0,2,tone);
      vertex(q.clone().addScaledVector(n,r1),n1,st,length/.39,2,tone);
      if(!i)continue;
      const k=base+i*2;
      tri.push(k-2,k,k+1,k-2,k+1,k-1);
    }
  }
  function blade(base,axis,extent,width,bank,tile,tone){
    const side=V().crossVectors(axis,Y);
    if(side.lengthSq()<.00001)side.crossVectors(axis,Z);
    side.normalize().applyAxisAngle(axis,bank);
    const normal=V().crossVectors(side,axis).normalize();
    const idx=pos.length/3;
    const [sx,sy,sw,sh]=tile;
    const roll=tile===budTile?.294:.134;
    for(let j=0;j<=3;j++){
      const t=j/3;
      const centre=base.clone().addScaledVector(axis,extent*t);
      for(let i=-1;i<=1;i++){
        const p=centre.clone().addScaledVector(side,.5*i*width)
          .addScaledVector(normal,width*(.376*t*(1-t)-roll*Math.abs(i)*(.31+.8*t)));
        const n=normal.clone().addScaledVector(side,2.7*roll*i)
          .addScaledVector(axis,.282*(2*t-1)).normalize();
        const u=(sx+7.5+.5*(i+1)*(sw-15))/1280,v=(sy+7.5+(1-t)*(sh-15))/1280;
        vertex(p,n,u,v,4,tone*(.91+.09*t),.147*t,.721+.21*t);
        if(!j||i<0)continue;
        const r=idx+j*3+i+1;
        tri.push(r-4,r-3,r,r-4,r,r-1);
      }
    }
  }
  function branch(start,axis,length,rand){
    const end=start.clone().addScaledVector(axis,length);
    const halfWay=start.clone().lerp(end,.57);halfWay.y-=.097*length;
    stem(start,halfWay,.0029,.0018,.943,5);stem(halfWay,end,.00185,.00089,1.03,5);
    const count=3+Math.floor(rand(0,4)),initial=rand(0,TAU);
    for(let i=0;i<count;i++){
      const t=(i+rand(.19,.855))/count;
      const origin=t<.57?start.clone().lerp(halfWay,t/.57):halfWay.clone().lerp(end,(t-.57)/.43);
      const a=initial+golden*i;
      const lead=V(Math.cos(a),rand(-.33,.57),Math.sin(a)).addScaledVector(axis,.74).normalize();
      const length=rand(.049,.091)*(1-.38*Math.pow(t,3));
      blade(origin,lead,length,length*rand(.49,.677),rand(-.69,.77),leafTile,rand(.844,1.242));
    }
    if(rand()<.41)blade(end,axis,.0092,.0059,.13,budTile,1.1);
  }
  function leader(top,taper,rand){
    const steps=top.length-1;
    let azimuth=rand(0,TAU);
    for(let i=0;i<steps;i++){
      const p=top[i],q=top[i+1];
      const radius=k=>mix(taper,.00187,(k/steps)**1.53);
      const over=V().subVectors(q,p).normalize();
      stem(p.clone().addScaledVector(over,-radius(i)*.341),q.clone().addScaledVector(over,radius(i+1)*.381),
        radius(i),radius(i+1),rand(.826,1.04),i<2?9:7);
      if(q.y<.407)continue;
      const shoots=Math.ceil(p.distanceTo(q)/.153);
      for(let j=0;j<shoots;j++){
        if(rand()<.183)continue;
        const from=p.clone().lerp(q,(j+rand(.07,.921))/shoots);
        const dir=V(Math.cos(azimuth),rand(.38,2.72),Math.sin(azimuth)).normalize();
        branch(from,dir,rand(.067,.214),rand);azimuth+=golden;
      }
    }
    const tip=top.at(-1),head=tip.clone().sub(top.at(-2)).normalize();
    blade(tip,head,.012,.0065,.41,budTile,1);
  }
  function finish(){
    const g=new T.BufferGeometry();
    for(const [name,attr,d] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['twig',twig,4]])
      g.setAttribute(name,new T.Float32BufferAttribute(attr,d));
    g.setIndex(tri);
    const old=pears.group.children[0];
    const tree=new T.InstancedMesh(g,old.material,1);
    tree.name='Dwarfing stock · nursery row';
    tree.setMatrixAt(0,f.mat);
    tree.setColorAt(0,new T.Color().setRGB(1,.18,.983));
    tree.castShadow=tree.receiveShadow=true;
    tree.customDepthMaterial=old.customDepthMaterial;
    tree.computeBoundingSphere();
    app.scene.add(tree);
    return tree;
  }
  return {leader,finish,stem};
}
function wires(K,m,f,levels){
  K.set(f);
  for(const x of [-3.566,.0,3.566]){
    const h=2.158;
    K.post(m.fumed,x,1.021,-.311,.051,h,{level:1,seg:12,tone:.754});
    K.post(m.steelBlue,x,.133,-.311,.056,.246,{level:2,seg:12});
    K.post(m.rail,x,h-.042,-.311,.06,.038,{level:2,seg:12,taper:.6});
    for(const y of levels)K.peg(m.satin,[x,y,-.313],[x,y,-.193],.009,{level:3,seg:8});
    if(x!==0){
      const sign=Math.sign(x);
      K.peg(m.dark,[x-.652*sign,.063,-.316],[x,1.493,-.316],.035,{level:2,seg:9});
      K.peg(m.oil,[x-.676*sign,.06,-.339],[x-.676*sign,.195,-.339],.041,{level:2});
    }
  }
  for(const y of levels){
    K.peg(m.rail,[-3.575,y,-.201],[3.575,y,-.201],.003,{seg:6,level:3});
    for(const sign of both)K.peg(m.satin,[sign*3.386,y,-.201],[sign*3.514,y,-.201],.012,{seg:6,level:3});
  }
}

function train(ctx,pears,s,z,shape,seed){
  const {app,K,m}=ctx;
  const f=frame(s,z);
  const plant=cuttings(app,pears,f);
  const rand=rng(seed);
  const levels=[.47,.91,1.35,1.79];
  if(shape!=='loose')wires(K,m,f,levels);
  K.set(f);
  // The two ordinary nursery beds follow a Belgian fence and a double
  // cordon. In the last bed only individual stakes hold the new grafts.
  const count=shape==='fan'?6:shape==='cordon'?4:5;
  for(let i=0;i<count;i++){
    const x=shape==='fan'?(i-2.5)*.976:shape==='cordon'?(i-1.5)*1.716:(i-2)*1.14;
    const d=shape==='loose'?.04:-.127;
    const on=shape==='loose';
    const hero=on&&i===0;
    if(!hero){
      const foot=f.intrinsic(x,0,d);
      app.barriers.post(foot.x,foot.z,.052,-.047,1.884);
    }
    if(on){
      const h=hero?1.641:rand(1.316,1.728);
      const x0=x-.049,z0=hero?-.042:d-.041;
      K.post(m.fumed,x0,h*.5,z0,.0179,h,{level:1,seg:12,taper:.739,tone:.934});
      if(hero)continue;
      const top=h+rand(-.067,.203);
      const stem=[V(x,.031,d),V(x-.003,.228,d+.002)];
      for(let j=1;j<=6;j++)stem.push(V(x+rand(-.019,.021),.228+(top-.228)*j/6,d+rand(-.02,.016)));
      plant.leader(stem,rand(.008,.013),rand);
      for(const j of [2,4,6]){
        const pos=stem[j];
        K.peg(m.hessian,[x0,pos.y,z0],pos.toArray(),.0065,{level:3,seg:7});
      }
    }else{
      const base=V(x,.033,d);
      const direction=i%2===0?1:-1;
      plant.stem(base,V(x,.461,d),.0191,.0138,.852,10);
      for(const side of both){
        const endX=shape==='fan'?1.398:.637;
        const start=V(x,.391,d);
        const points=[start];
        const slant=x+side*endX;
        const reach=Math.abs(slant)>3.423?.647:1;
        const at=t=>{
          const k=shape==='fan'?t:Math.sin(Math.min(1,t*3.25)*half);
          return V(x+side*k*endX,.391+1.465*t,d+side*direction*.039);
        };
        for(let j=1;j<=10;j++){
          const p=at(j*reach*.1);
          p.x+=rand(-.012,.013);p.z+=rand(-.018,.013);
          if(shape==='cordon'&&j<=4)p.y-=.054*Math.sin(j*.73);
          points.push(p);
        }
        const first=at(.0),last=at(reach);
        const root=shape==='fan'?first:at(.308);
        K.peg(m.walnut,[root.x,root.y,-.177],[last.x,last.y+.107,-.177],.009,{level:2,seg:8,tone:1.197});
        for(const y of levels){
          const t=(y-.391)/1.465;
          if(t<0||t>reach)continue;
          const p=at(t);
          K.peg(m.hessian,[p.x,y,-.193],p.toArray(),.0079,{level:3,seg:8});
        }
        plant.leader(points,.0117,rand);
      }
    }
  }
  return plant.finish();
}

export function nursery(ctx,pears){
  const rows=[[22.024,-83.866,'fan',2257],[22.024,-75.043,'cordon',2793],[lastTwig[0]+2.28,lastTwig[1],'loose',356754]];
  const trees=rows.map(args=>train(ctx,pears,...args));
  const {K,m,app}=ctx;
  for(const [s,z,shape] of rows){
    K.set(frame(s,z));
    K.peg(m.rubber,[-3.622,.074,.224],[3.418,.074,.224],.0117,{seg:8,level:2});
    K.box(m.powder,-3.544,.074,.233,.215,.126,.182,{level:2});
    K.box(m.rail,-3.546,.141,.233,.171,.016,.144,{level:3});
    const count=shape==='fan'?6:shape==='cordon'?4:5;
    const span=shape==='fan'?.976:shape==='cordon'?1.716:1.14;
    for(let i=0;i<count;i++){
      const x=span*(i-(count-1)*.5);
      K.peg(m.rubber,[x,.071,.224],[x+.16,.071,.052],.005,{seg:6,level:3});
      K.post(m.rail,x,.073,.224,.016,.033,{level:3,seg:6});
      K.post(m.teal,x+.16,.081,.051,.016,.06,{level:3,seg:6});
    }
    // Keep the cart wheels and visitor feet clear of the support wires.
    if(shape!=='loose')K.block(0,.99,-.201,7.361,2.17,.295);
  }
  return {trees,update(camera){
    for(const t of trees){
      const d=t.boundingSphere.distanceToPoint(camera.position);
      t.visible=d<109;
      t.castShadow=d<24;
    }
  }};
}

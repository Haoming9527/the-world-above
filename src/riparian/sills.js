import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {weather} from './timber.js';
import {joints,bevel,wales} from './wale.js';
import * as T from 'three';
import {WATER,toXYZ,rng,mix,smooth} from '../base/space.js';
import {works} from '../quay/works.js';

// The fender piles mark the empty reaches where the lock keeper can
// come alongside. Channels and the boarding jetty have separate geometry.
import {fenders,ladders} from './deposits.js';

function substrate(app,gardens){
  const position=[],uv=[],rgb=[],tri=[];
  const v=new T.Vector3();
  const add=({s,h,z,u,d,v:t,gain},side=false)=>{
    toXYZ(s,h,z,v);
    position.push(v.x,v.y,v.z);
    uv.push(.629*u+.132*d,.629*(side?h:d)-.132*u);
    const occlusion=.36+.64*smooth(.19,.98,d)*(1-.386*smooth(.76,.987,t));
    const value=occlusion*gain*smooth(WATER-.35,WATER+.32,h);
    rgb.push(.172+.743*value,.182+.838*value,.132+.618*value);
    return position.length/3-1;
  };
  for(const bed of gardens){
    const rows=bed.rows,n=rows[0].data.length;
    for(let r=0;r<rows.length;r++){
      const row=rows[r];
      for(let j=0;j<n;j++){
        const q=add(row.data[j]);
        if(j&&r)tri.push(q-n-1,q-n,q,q-n-1,q,q-1);
      }
    }
    const sides=[...rows[0].data.slice(0,-1),...rows.map(p=>p.data[n-1]),...rows.at(-1).data.slice(0,-1).reverse()];
    let x=0;
    for(let j=0;j<sides.length;j++){
      const p=sides[j];
      if(j)x+=Math.hypot(sides[j-1].s-p.s,sides[j-1].z-p.z);
      const top=add({...p,u:x},true);
      add({...p,u:x,h:-5.82},true);
      if(j)tri.push(top-2,top-1,top+1,top-2,top+1,top);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(tri);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const mat=app.depot.field('bank',{normalScale:.83,roughness:.937,vertexColors:true});
  const mesh=new T.Mesh(g,mat);
  mesh.matrixAutoUpdate=false;
  mesh.name='Canal gardens • alluvial shelf';
  mesh.receiveShadow=true;
  return mesh;
}

// Keep the old quay accessible. Timber and the low shelves are on the
// channel side, built independently of the original wall.
export function sills(app,gardens){
  const k=works(app,{name:'Reed Line • timber sills'});
  const oak=app.depot.surface('oak',{color:0x958779,normalScale:1.17,roughness:1.13});
  const strap=app.depot.surface('steel',{color:0x534d41,normalScale:.73,roughness:1.01,metalness:.48});
  const wood={seg:44,level:1};
  const hoop={seg:44,level:3};
  const iron={seg:14,level:3};
  const fixtures=[],runs=[],caps=[];
  const uniform=rng(780809);
  const shell=substrate(app,gardens);
  k.group.add(shell);
  function driven(s,z,r,h,tone,collared=false){
    const base=-6.69;
    k.origin(s,0,z,uniform(0,Math.PI*2));
    k.post(oak,0,.5*(h+base),0,r,h-base,{...wood,tone});
    fixtures.push({s,z,r,h,base});
    if(collared){
      const y=h-uniform(.094,.123);
      k.post(strap,0,y,0,r+.005,.061,{...hoop,tone:uniform(.67,1.59)});
      k.post(strap,0,y,0,r+.009,.009,{...hoop,tone:1.3});
      caps.push({s,z,r:r+.009,h:y});
    }
  }
  for(const {edges} of gardens){
    const r=uniform(.153,.204);
    const level=WATER+uniform(-.029,.018);
    const turns=joints(edges);
    for(let i=1;i<turns.length;i++){
      const a=turns[i-1],b=turns[i];
      runs.push({a,b,h:level,r,tone:uniform(.461,.861)});
      runs.push({a,b,h:level-r*1.89,r:r*.99,tone:uniform(.371,.615)});
    }
    for(let i=1;i+1<turns.length;i++){
      const b=turns[i];
      const radius=uniform(.086,.111);
      const factor=r*bevel+(radius-.015)/Math.hypot(b.e,b.n);
      driven(b.s+factor*b.e,b.z+factor*b.n,radius,
        WATER+uniform(.26,.47),uniform(.72,1.42),uniform()<.71);
    }
  }
  const logs=wales(runs,oak);
  k.group.add(logs);
  app.shadows.add(logs);
  // Replaceable vertical fenders lie on packing blocks against the
  // stonework. The angle and bolt axes follow the batter of the quay.
  const slope=-Math.atan(1/5.5),c=Math.cos(slope);
  const rot=[slope,0,0],bolt=[Math.PI/2+slope,0,0];
  for(const [a,b] of fenders){
    for(const s of [a,mix(a,b,.5),b]){
      const top=uniform(-.41,-.028);
      const bottom=uniform(-4.53,-3.74);
      const depth=uniform(.252,.351),width=uniform(.302,.477);
      const h=(top+bottom)*.5,thick=.082;
      k.origin(s,0,-332);
      const line=(height,face)=>-height/5.5+face/c;
      k.box(oak,0,h,line(h,thick+depth*.5),width,(top-bottom)/c,depth,
        {level:1,rot,tone:uniform(.81,1.43)});
      fixtures.push({s,z:line(h,thick+depth*.5)-332,h:top,base:bottom,r:width*.5,fender:true});
      for(const y of [top-.22,top-1.47,top-2.915]){
        k.box(strap,0,y,line(y,.032),width+.072,.252,.116,{level:1,rot});
        k.box(strap,0,y,line(y,depth+thick+.007),width-.023,.122,.022,{level:2,rot});
        for(const side of [-1,1]){
          k.post(strap,side*.28*width,y,line(y,depth+thick+.024),.041,.019,{...iron,rot:bolt});
          k.post(strap,side*.28*width,y,line(y,depth+thick+.043),.022,.031,
            {level:3,seg:6,rot:bolt,tone:1.48});
        }
      }
    }
  }
  // Rungs on the masonry at an unobstructed landing, recessed between
  // the taller fenders. Top bar below the walking edge.
  for(const s of ladders){
    k.origin(s,0,-332);
    for(const side of [-.246,.246]){
      k.post(strap,side,-1.657,.303+.232/c,.031,3.289,{...iron,level:2,rot,tone:2.1});
      for(const y of [-.126,-1.387,-2.88]){
        k.post(strap,side,y,-y/5.5+.109/c,.027,.281,{...iron,level:2,rot:bolt});
        k.box(strap,side,y,-y/5.5+.019/c,.148,.237,.05,{level:3,rot});
        for(const dy of [-.081,.081])
          k.post(strap,side,y+dy,-(y+dy)/5.5+.053/c,.017,.031,
            {level:3,seg:6,rot:bolt,tone:1.53});
      }
    }
    for(let i=0;i<11;i++){
      const h=-.163-.295*i;
      k.peg(strap,[-.261,h,-h/5.5+.232/c],[.261,h,-h/5.5+.232/c],.028,{
        ...iron,level:2,tone:i<2?4.8:2.33
      });
    }
  }
  k.commit();
  weather(logs.material,false);
  for(const mesh of k.stock)if(mesh.material.map===oak.map){
    weather(mesh.material,!mesh.name.includes('box'));
    if(mesh.name.includes('box')){
      const beam=new RoundedBoxGeometry(.387,3.8,.31,2,.016);
      beam.scale(1/.387,1/3.8,1/.31);
      for(const id of ['position','normal','uv'])mesh.geometry.setAttribute(id,beam.attributes[id]);
      mesh.geometry.setIndex(beam.index);
    }else{
      // A small chamfer keeps the grain from breaking off along the rim
      // when the timber is driven. Survey radii retain the full shank.
      const pile=new T.CylinderGeometry(.5,.5,1,wood.seg,2,false);
      const {position,normal,uv}=pile.attributes;
      // Instance scaling uses the inverse transpose on normals. The
      // upper ring moves 0.0265 in radius and 0.00115 along the axis.
      const bevel=Math.hypot(.0265,.00115);
      for(let i=0;i<position.count;i++){
        const y=position.getY(i);
        if(y===0){
          position.setY(i,.49885);
          uv.setY(i,.99885);
        }else if(y===.5){
          position.setX(i,.947*position.getX(i));
          position.setZ(i,.947*position.getZ(i));
          if(normal.getY(i)===0){
            normal.setXYZ(i,.00115*normal.getX(i)/bevel,.0265/bevel,.00115*normal.getZ(i)/bevel);
          }
        }
      }
      for(const id of ['position','normal','uv'])mesh.geometry.setAttribute(id,pile.attributes[id]);
      mesh.geometry.setIndex(pile.index);
    }
  }
  const stats={fixtures:fixtures.length,timbers:runs.length,caps:caps.length,parts:k.count,
    faces:(shell.geometry.index.count+logs.geometry.index.count)/3};
  return {k,shell,logs,fixtures,runs,caps,stats};
}

import * as T from 'three';
import {rng,TAU} from '../../../base/space.js';

export function instance(source){
  const geometry=new T.InstancedBufferGeometry();
  geometry.instanceCount=0;
  geometry.setIndex(source.index);
  for(const key of ['position','normal','aRoot','aShoot']){
    if(source.attributes[key])geometry.setAttribute(key,source.attributes[key]);
  }
  return geometry;
}

// A clipped shrub still has a woody crown with rounded shoulders. The
// section narrows above its roots to admit daylight to the basal leaves.
export function hedge(){
  const line=[
    [-.49,-.5],[-.5,-.31],[-.483,.196],[-.459,.362],[-.423,.437],
    [-.369,.477],[-.265,.499],[.017,.5],[.292,.492],[.371,.47],
    [.427,.434],[.462,.365],[.484,.199],[.5,-.26],[.49,-.5]
  ];
  const pos=[],indices=[],n=line.length,m=5;
  for(let a=0;a<=m;a++){
    for(let b=0;b<n;b++){
      const [z,y]=line[b];
      pos.push(a/m-.5,y,z);
      if(a>0&&b>0){
        const k=a*n+b;
        indices.push(k-n-1,k-n,k,k-n-1,k,k-1);
      }
    }
  }
  const count=pos.length/3;
  for(const side of [-1,1]){
    const offset=pos.length/3;
    pos.push(side*.5,0,0);
    for(const [z,y] of line)pos.push(side*.5,y,z);
    for(let j=0;j<n;j++){
      const a=offset+1+j,b=offset+1+(j+1)%n;
      if(side<0)indices.push(offset,b,a);else indices.push(offset,a,b);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setIndex(indices);g.computeVertexNormals();
  // The cut ends are separate vertices for a sharp pruning line.
  if(count!==n*(m+1))throw Error('Invalid hedge section');
  return g;
}

// Privet leaves grow in opposing pairs. Successive pairs turn about a
// thin shoot. A broad, folded blade flattens near the base and then bends
// down toward its tip. A short stem runs back into the clipped body.
export function shoots(){
  const random=rng(55792),pos=[],normal=[],roots=[],buds=[],indices=[];
  const n=new T.Vector3(),t=new T.Vector3(),b=new T.Vector3(),at=new T.Vector3();
  const apex=new T.Vector3(),lateral=new T.Vector3(),dir=new T.Vector3(),across=new T.Vector3();
  const o=new T.Vector3(),p=new T.Vector3(),f=new T.Vector3();
  let side=0,phase=0;
  function vertex(seed,u,v){
    pos.push(p.x,p.y,p.z);normal.push(f.x,f.y,f.z);
    roots.push(at.x,at.y,at.z,phase);buds.push(seed,side,u,v);
  }
  function leaf(height,tilt,age){
    dir.copy(n).multiplyScalar(random(.38,.84)).addScaledVector(t,Math.cos(tilt))
      .addScaledVector(b,Math.sin(tilt)).normalize();
    lateral.crossVectors(dir,n).normalize();
    across.copy(lateral).applyAxisAngle(dir,random(-.813,.853));
    apex.crossVectors(dir,across);
    if(apex.dot(n)<0){across.negate();apex.negate()}
    const h=random(.047,.086)*(1.-age*.12),w=h*random(.194,.303);
    const seed=age*.49+random(.0,.51);
    const k=pos.length/3;
    o.copy(n).multiplyScalar(height);
    const curl=random(.24,.44),fold=random(.138,.274),bend=random(-.182,.154);
    function plane(u,v){
      const sine=Math.sin(Math.PI*u),derivative=Math.PI*Math.cos(Math.PI*u);
      const edge=fold*v*v+curl*(sine-.464*u)-.241*u*u;
      p.copy(o).addScaledVector(dir,h*u).addScaledVector(across,w*(v+sine*bend)).addScaledVector(apex,w*edge);
      f.copy(apex).addScaledVector(across,-2.*fold*v)
        .addScaledVector(dir,w/h*((2.*fold*v*bend-curl)*derivative+.464*curl+.482*u)).normalize();
      vertex(seed,u,v);
    }
    plane(0,0);
    for(const u of [.172,.372,.623,.856]){
      const w=Math.sin(Math.PI*u)**.69*(.926+.163*u);
      plane(u,-w);plane(u,0);plane(u,w);
    }
    plane(1.,0);
    indices.push(k,k+1,k+2,k,k+2,k+3);
    for(let j=1;j<=7;j+=3){
      const a=k+j;
      indices.push(a,a+3,a+4,a,a+4,a+1,a+1,a+4,a+5,a+1,a+5,a+2);
    }
    indices.push(k+10,k+13,k+11,k+11,k+13,k+12);
  }
  function stalk(top){
    const k=pos.length/3;
    for(let i=0;i<4;i++){
      const a=i*TAU/4;
      f.copy(t).multiplyScalar(Math.cos(a)).addScaledVector(b,Math.sin(a));
      p.copy(n).multiplyScalar(-.084).addScaledVector(f,.00172);vertex(-1,0,0);
      p.copy(n).multiplyScalar(top+.00078).addScaledVector(f,.00106);vertex(-1,1,0);
    }
    for(let i=0;i<4;i++){
      const a=k+2*i,c=k+((2*i+2)%8);
      indices.push(a,c,c+1,a,c+1,a+1);
    }
  }
  for(const sign of [-1,1,0,-2,2]){
    side=sign;
    const end=Math.abs(side)===2;
    if(side===0){n.set(0,1,0);t.set(1,0,0)}
    else if(end){n.set(side*.5,0,0);t.set(0,0,1)}
    else{n.set(0,0,side);t.set(1,0,0)}
    b.crossVectors(n,t);
    const count=end?8:side===0?59:37;
    for(let i=0;i<count;i++){
      const x=random(-.5,.5),v=random(-.439,.435);
      if(end)at.set(side*.246,x*.84,v*.894);
      else if(side===0)at.set(x,.492-.085*Math.max(.0,(Math.abs(v)-.27)/.18),v);
      else at.set(x,v-.032,side*(.493-.055*Math.max(.0,(v-.224)/.21)));
      const start=random(0,TAU);
      phase=random();
      const pairs=random()<.317?1:2;
      const tip=random(-.023,.028);
      stalk(tip);
      for(let j=0;j<pairs;j++){
        const level=tip+(j-pairs+1)*.022;
        const angle=start+j*Math.PI*.5+random(-.133,.155);
        const age=j?.781:random(.031,.376);
        leaf(level,angle,age);
        leaf(level,angle+Math.PI+random(-.283,.217),age);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  geometry.setAttribute('aRoot',new T.Float32BufferAttribute(roots,4));
  geometry.setAttribute('aShoot',new T.Float32BufferAttribute(buds,4));
  return geometry;
}

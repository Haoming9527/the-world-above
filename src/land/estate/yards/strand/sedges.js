import {Vector3} from 'three';
import {rng} from '../../../../base/space.js';
import {Frame} from '../../../../quay/works.js';
import {pitching,cutting} from './scarp.js';
import {occupied} from './drainage.js';

// Sedges root in fissures along the edge of the revetment. Leave a
// clear working strip around each landing and exposed drain. Limit most
// growth to the edges where soil has washed down onto the stones.
export function sedges(height,paving,reserve,place){
  const rand=rng(374881);
  const clear=occupied(paving,reserve);
  let n=0;
  for(const [j,[u,v,a,b,w]] of pitching.entries()){
    if(!j)continue;
    const length=Math.hypot(a-u,b-v);
    const fx=(a-u)/length,fz=(b-v)/length;
    for(const side of [-1,1]){
      let d=rand(.08,1.46);
      while(d<length){
        const extent=rand(.466,3.139);
        const amount=rand(.7,1.34);
        const level=(w*.5-rand(-.241,.879))*side;
        for(let i=0,k=Math.ceil(extent*5.324);i<k;i++){
          const run=d+(i+rand(-.41,.41))*extent/k;
          const off=level+rand(-.316,.341);
          const [s,z]=cutting(u+fx*run-fz*off,v+fz*run+fx*off);
          const h=height(s,z);
          const slope=Math.hypot(height(s+.21,z)-height(s-.21,z),height(s,z+.21)-height(s,z-.21))/.42;
          const size=amount*rand(.151,.363);
          const angle=rand(-Math.PI,Math.PI);
          const shade=rand(.614,.961);
          if(slope<.151||slope>.827||clear(s,z)||size>.478)continue;
          const buried=.025+size*.078;
          const f=new Frame(s,h-buried,z,angle);
          const dim=new Vector3(size,size*(1.041+.35*slope),size);
          place(f,dim,shade,n++);
        }
        d+=extent+rand(.6,4.057);
      }
    }
  }
  return n;
}

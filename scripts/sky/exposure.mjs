// Export the very same local rectangles and cylinders used for rendering.
// The standard opening and six wider oblique seats need separate roof charts.
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {Z} from '../../src/base/space.js';
import {ringSplices,splice} from '../../src/sky/splice.js';
import {sheetSize,charts} from '../../src/sky/exposure.js';

const placements=[];
const sites=ringSplices();
const rows=[sheetSize];
for(const broad of [false,true]){
  const n=sites.find(s=>s.wide===broad);
  const solids=[],crops=[];
  function vector(v){return [v.dot(n.across),v.dot(n.up),v.z].map(a=>+a.toFixed(7))}
  function point(p){return vector(p.clone().sub(n.axis))}
  const almost=(a,b)=>Math.abs(a-b)<.00001;
  const faces={rotated:[0,0,1,1,0,0,0,1,0],up:[1,0,0,0,0,1,0,1,0],z:[1,0,0,0,1,0,0,0,1],
    back:[1,0,0,0,1,0,0,0,-1],left:[0,0,1,0,1,0,-1,0,0],right:[0,0,1,0,1,0,1,0,0]};
  function crop(name,face,x,y,z,w,h){
    const [i,j,k]=charts[name];
    const X=i+Math.ceil(w*k),Y=j+Math.ceil(h*k);
    assert(Math.max(X,Y)<sheetSize-8);
    for(const a of placements)assert(a.X<i-12||a.Y<j-12||X<a.i-12||Y<a.j-12,'Overlap '+name+' '+a.name);
    placements.push({name,i,j,X,Y,w,h,k});
    crops.push([i,j,k,x,y,z,w,h,...faces[face]]);
  }
  splice({
    box(p,basis,w,h,d,c,kind){
      assert.deepEqual(basis,[n.across,n.up,Z]);
      const [x,y,z]=point(p);
      solids.push([0,x,y,z,w,h,d,0]);
      if(kind===6&&!broad)crop('deck','up',x,y+.5*h,z,w,d);
      if(kind===7||kind===8)crop(broad?'terminal':'roof','up',x,y+.5*h,z,w,d);
      if(kind===5&&almost(w,18.09)&&!broad){
        crop('south','z',x,y,z+.5*d,w,h);
        crop('north','back',x,y,z-.5*d,w,h);
        crop('west','left',x-.5*w,y,z,d,h);
        crop('east','right',x+.5*w,y,z,d,h);
      }
      if(kind===5&&almost(y,13.974)&&x>0&&z>0){
        const inner=broad?z<6.823:x<6.566;
        const title=broad?inner?'broadDogs':'broadHinges':inner?'dogs':'hinges';
        crop(title,broad?'rotated':'up',x,y+.5*h,z,broad?d:w,broad?w:d);
      }
      if(!broad&&almost(w,1.58))crop('door','back',x,y,z-.5*d,w,h);
      if(!broad&&almost(w,1.19))crop('motor','back',x,y,z-.5*d,w,h);
    },
    rod(a,b,r){solids.push([1,...point(a),...point(b),r])}
  },n,2);
  rows.push([solids.length,crops.length],...solids,...crops);
}
assert.equal(placements.length,Object.keys(charts).length);
await writeFile(process.argv[2],rows.map(r=>[r].flat().join(' ')).join('\n')+'\n');
console.log(placements);

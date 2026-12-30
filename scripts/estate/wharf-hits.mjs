// Count visible samples on the same two walks, using the depth-tested
// ID and light channels from housing-light.mjs. Each physical render
// pixel votes once, even where the browser later resizes the canvas.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {alterations} from '../../src/land/estate/wharf/orders.js';

const dirs=process.argv.slice(2);
assert.ok(dirs.length,'Pass one or more output roots from housing-light.mjs');
const data={};
for(const [mode,w,h,age,rect] of [
  ['desktop',1920,1080,308,[1035,706,884,193]],
  ['touch',749,1620,129,[0,878,749,220]]
]){
  const [x0,y0,width,height]=rect;
  const frames=[];
  let reference;
  for(const root of dirs){
    const read=name=>readFileSync(join(root,mode,name));
    const camera=JSON.parse(read('camera.json'));
    const {eye,quaternion,hour,elapsed,fov,clip,screen}=camera;
    const view={eye,quaternion,hour,elapsed,fov,clip,screen};
    assert.deepEqual([camera.w,camera.h,camera.age,camera.gl],[w,h,age,0]);
    reference??=view;
    assert.deepEqual(view,reference);
    const mask=read('lease.rgba'),light=read('light.rgba');
    assert.equal(mask.length,w*h*4);
    assert.equal(light.length,w*h*4);
    const all=new Set(),seen={};
    let total=0,targeted=0;
    for(let y=y0;y<y0+height;y++)for(let x=x0;x<x0+width;x++){
      const p=4*((h-1-y)*w+x);
      const id=mask[p]+256*mask[p+1]-1;
      if(id<0)continue;
      total++;
      all.add(id);
      if(!alterations.has(id))continue;
      targeted++;
      const entry=seen[id]??={pixels:0,left:x,right:x,top:y,bottom:y,glass:0,sides:[0,0,0,0]};
      entry.pixels++;
      entry.left=Math.min(x,entry.left);entry.right=Math.max(x,entry.right);
      entry.bottom=y;
      entry.glass+=light[p+3]/255;
      const normal=mask[p+3]-1;
      if(normal>=0&&normal<4)entry.sides[normal]++;
    }
    for(const value of Object.values(seen))value.glass=+(value.glass/value.pixels).toFixed(3);
    frames.push({root,total,sites:all.size,targeted,seen});
  }
  data[mode]={w,h,rect,view:reference,frames};
}
console.log(JSON.stringify(data,null,2));

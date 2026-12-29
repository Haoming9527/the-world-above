import {Bench} from './workshop.js';
import {wheel} from './wheels.js';
import {frameParts} from './frame.js';
import {drivetrain} from './drive.js';
import {saddle} from './saddle.js';
import {cargoParts} from './cargo.js';
import {dock} from './dock.js';

export const DESIGNS = ['market','courier','dock'];
const bikeParts=[(g,u)=>wheel(g,u,false),(g,u)=>wheel(g,u,true),...frameParts,drivetrain,saddle,...cargoParts];
const parts=design=>design==='dock'?[dock]:bikeParts;

export function assemble(design,level) {
  const g=new Bench(level,design==='dock');
  for(const step of parts(design))step(g,design==='courier');
  return g.finish();
}

// Let pointer, loading and animation callbacks run during first construction.
// Avoid requestAnimationFrame here so a background tab can keep loading.
export function yieldTask() {
  return new Promise(resolve=>{
    if(typeof MessageChannel==='undefined')return setTimeout(resolve,0);
    const {port1,port2}=new MessageChannel();
    port1.onmessage=()=>{port1.close();port2.close();resolve();};
    port2.postMessage(0);
  });
}
export async function prepareCycles(models) {
  let t=performance.now();
  // Start with the small versions to warm up the tube and patch builders.
  for(const level of [2,1,0])for(const design of DESIGNS){
    const g=new Bench(level,design==='dock');
    for(const step of parts(design)) {
      if(performance.now()-t>5) {
        await yieldTask();
        t=performance.now();
      }
      step(g,design==='courier');
    }
    models.set(design+'-'+level,g.finish());
  }
}

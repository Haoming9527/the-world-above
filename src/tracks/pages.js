import { Stream } from './mesh.js';
import { trackBed, railingPosts } from './bed.js';
import { boreBed, boreFittings } from './bores.js';
import { structures } from './structure.js';
import { safety, mark } from './hardware.js';
import { sampleSpan } from './course.js';

// Build long sweeps in short intervals. Yields are available to the live
// scheduler without changing a single sample or tie position in the rail.
function* stages(builder,page,tier){
  for(const segment of page.segments){
    const interval=segment.cut||segment.bore?[8,3.5,1.2]:[11,3.85,1.1];
    const frames=sampleSpan(page.course,segment.a,segment.b,interval[tier]);
    if(tier===2&&frames.length>24&&!segment.turn){
      for(let i=0;i+1<frames.length;i+=21) {
        const strip=frames.slice(i,i+22);
        const portion={...segment,a:strip[0].d,b:strip.at(-1).d};
        trackBed(builder,page,portion,strip,tier);
        yield;
      }
    }else{
      trackBed(builder,page,segment,frames,tier);
      yield;
    }
    boreBed(builder,page,segment,frames,tier);
    yield;
  }
  structures(builder,page,tier,mark);
  yield;
  railingPosts(builder,page,tier);
  yield;
  safety(builder,page,tier);
  yield;
  boreFittings(builder,page,tier,mark);
  yield;
}
export function appendPage(builder,page,tier) {
  const steps=stages(builder,page,tier);
  while(!steps.next().done)continue;
}
export function pageName(page,tier) {
  return 'Aster '+page.course.line.route+' '+Math.round(page.a)+' m · '+tier;
}
export function detailBuilder() {
  let stream;
  return function prepare(page,tier){
    const staging=(stream??=new Stream(57344)).reset();
    const steps=stages(staging,page,tier);
    return {page,tier,advance(deadline=Infinity){
      do {
        if(steps.next().done)return staging.geometry(pageName(page,tier),page.sphere);
      }while(deadline===Infinity||performance.now()<deadline);
      return null;
    }};
  };
}
const synchronous=detailBuilder();
export function makeDetail(page,tier){
  return synchronous(page,tier).advance();
}
export function sizeOf(geometry) {
  let sum=geometry.index.array.byteLength;
  for(const key in geometry.attributes)sum+=geometry.attributes[key].array.byteLength;
  return sum;
}

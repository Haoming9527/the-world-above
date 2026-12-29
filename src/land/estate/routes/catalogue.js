import {rng} from '../../../base/space.js';
import {role} from './types.js';

// Deterministic sampler over a district. Residents on the same loop are
// best scheduled by the caller, so suppress redundant presentations of
// the same itinerary entered at different junctions.
export function* catalogue(g,s,z,radius,mode,options={}){
  const m=role(mode);
  const {
    seed=7519,count=6,candidates=72,
    loop=mode!=='bus',distance=mode==='walk'?275:810,
    maxOverlap=.361,minLength=mode==='walk'?42:mode==='bus'?131:86
  }=options;
  const pool=g.nearby(s,z,radius,mode);
  const touched=new Set(),random=rng(seed);
  const n=Math.min(pool.length,candidates);
  let placed=0;
  for(let i=0;i<n&&placed<count;i++){
    const j=Math.floor(random(i,pool.length));
    const id=pool[j];pool[j]=pool[i];pool[i]=id;
    if(touched.has(id))continue;
    const first=g.edge(id);
    if(first.length<.2*m.front)continue;
    const attempt=(random(0,2147483647)|0);
    const request={id,seed:attempt,mode,distance,loop};
    const route=g.tour(id,mode,request);
    if(!route||route.length<minLength)continue;
    let repeated=0;
    for(const edge of route.edges)if(touched.has(edge))repeated+=g.edge(edge).length;
    if(repeated>route.length*maxOverlap)continue;
    for(const edge of route.edges)touched.add(edge);
    route.request=request;
    placed++;
    yield route;
  }
}


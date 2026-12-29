import {role} from './types.js';
import {itinerary} from './itinerary.js';
import {corners} from './corners.js';
import {clearance} from './corridor.js';
import {stations,movement} from './movement.js';

export function makeTour(g,id,mode,opts={},barriers){
  const user=role(mode);
  const first=g.edge(id);
  if(!(first.modes&user.bit))return null;
  const loop=!!opts.loop;
  const options={
    seed:(opts.seed??(id+2479))|0,
    distance:Math.max(12,opts.distance??(mode==='walk'?263:820)),
    reverse:opts.reverse,loop,avoid:new Set(),
    limit:opts.limit??(loop?947:310)
  };
  const fails=opts.diagnostics;
  const maxAttempts=opts.attempts??3;
  for(let attempt=0;attempt<maxAttempts;attempt++){
    const proposals=itinerary(g,first,mode,user,options,attempt);
    if(!proposals.length){
      if(fails)fails.search=(fails.search??0)+1;
      if(attempt>0)break;
    }
    for(const refs of proposals){
      const fitted=corners(refs,user,loop);
      const shots=fitted.chain&&stations(g,fitted.chain,fitted.count,loop);
      let test;
      if(!fitted.chain)test={bad:fitted.bad,reason:'turn'};
      else if(shots.length<3)test={bad:id,reason:'short'};
      else test=clearance(g,barriers,user,shots,loop);
      if(test.bad===undefined){
        // The offline traffic baker records the tangent arcs before the
        // dense swept samples are discarded. Queries for live walks can
        // ignore the recorder.
        opts.record?.(fitted.chain,shots,test);
        return movement(g,shots,refs,mode,user,loop,test);
      }
      if(fails)fails[test.reason]=(fails[test.reason]??0)+1;
      if(test.bad!==id)options.avoid.add(test.bad);
    }
  }
  return null;
}


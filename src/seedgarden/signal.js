import {Vector3} from 'three';
import {toXYZ,toSHZ,smooth} from '../base/space.js';
import {SOUND_SPEED} from '../audio/acoustics.js';

// The note asks for two chimes. Listen for actual contacts of the
// clapper. A held key, a tug during lockout or a time jump cannot
// generate a reply. Use elapsed seconds, independent of local clock rate.
export function familySignal(bell){
  const ear=new Vector3(),source=toSHZ(bell.at);
  let previous=bell.count,first=-Infinity,alert=-Infinity,answer=-Infinity;
  let played=false,elapsed=0,replies=0;
  const state={age:-1,attention:0,acknowledge:0,speaking:false,pending:false,source};
  const clear=()=>{
    previous=bell.count;
    first=alert=answer=-Infinity;
    played=false;state.age=-1;state.attention=state.acknowledge=0;state.speaking=state.pending=false;
  };
  function advance(dt,present,actor){
    elapsed+=dt;
    if(!present||dt>1||dt<0){clear();return state}
    if(bell.count!==previous){
      const hits=bell.count-previous;
      previous=bell.count;
      if(hits===1&&elapsed>answer+21){
        const when=elapsed+toXYZ(actor.s,actor.h+1.545,actor.z,ear).distanceTo(bell.at)/SOUND_SPEED;
        const interval=when-first;
        if(interval>=.324&&interval<=5.4){
          answer=when+.948;
          first=-Infinity;played=false;
        }else if(interval>=.324)first=when;
        if(interval>1.35)alert=when+.192;
      }
    }
    const t=elapsed-answer;
    state.pending=t<0;
    state.speaking=!played&&t>=0&&t<1.689;
    if(state.speaking){played=true;replies++}
    state.age=t>=0&&t<1.689?t:-1;
    const reaction=elapsed-alert;
    const single=smooth(0,.51,reaction)*(1-smooth(1.151,2.016,reaction));
    const reply=smooth(-.756,-.211,t)*(1-smooth(2.04,3.412,t));
    state.attention=Math.max(single,reply);
    state.acknowledge=smooth(-.02,.15,t)*(1-smooth(1.675,2.211,t));
    return state;
  }
  return {advance,clear,state,get replies(){return replies}};
}


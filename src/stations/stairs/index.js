import {rng} from '../../base/space.js';
import {sides} from '../axis.js';
import {plan,register} from './plan.js';
import {fabric} from './fabric.js';
import {rail} from './rail.js';
import {gardens,verge,warning} from './shoulder.js';
import {treads} from './treads.js';
import {marks} from './marks.js';

export function stairs(app,root,K,st,side){
  // Only the surveyed, level, circumferential station has these flights.
  // Other station approaches follow their own ground profiles.
  if(!st.primary)return [];
  const {m}=app.quay,plans=sides.map(end=>plan(st,side,end));
  verge(app,root,m,st,side,plans);
  for(const p of plans){
    const rand=rng(412971+p.end*97+side*157);
    register(app,p);
    fabric(K,m,p,rand);
    rail(K,m,p);
    warning(K,m,p);
    gardens(app,K,m,p,rand);
  }
  treads(app,root,m,plans);
  marks(app,root,K,m,plans);
  return plans.map(p=>p.opening);
}

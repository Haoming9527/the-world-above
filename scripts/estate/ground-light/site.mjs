// Recreate the surveyed mass register on the CPU. This keeps door grades,
// foundations, lease exclusions and wall colours in the units of the scene.
import {measure} from '../survey.mjs';
import {lots} from '../../../src/land/estate/lots.js';
import {estate} from '../../../src/land/estate/plans.js';

export function assemble(){
  const survey=measure();
  const sites=lots(survey.homeCount);
  for(let i=0;i<survey.homeCount;i++)if(!survey.excludes.has(i))sites.add(estate(survey,i));
  return {survey,parcel:sites.finish()};
}

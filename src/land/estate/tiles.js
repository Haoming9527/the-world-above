import {rng} from '../../base/space.js';
import {materialAt} from './kilns.js';

// The earliest valleys used mineral pigments in their clay. The rainier
// north-facing slopes acquired slate and folded zinc in later repairs.
export const tileColours=[0xa86749,0x874933,0xa67352,0x575f60,0x657475,0x4b6961];
export const retreat=(w,d)=>Math.min(.364*w,.534*d);
export function tileType(a){
  const draw=rng(853901+a.id*3712);
  const eave=draw(),skin=draw()-.197*(a.era-.5);
  a.hip=a.rise>1.38&&a.sw>8.21&&a.sd>5.45&&eave<.432?retreat(a.sw,a.sd):0;
  a.tile=skin<.311?0:skin<.456?1:skin<.61?2:skin<.799?3:skin<.931?4:5;
  // The measured family is shared by both the distant shell and the
  // individual courses resolved near the roof. Keep the repairs local.
  const stock=materialAt(a.id);
  if(stock===1)a.tile=skin<.476?0:skin<.709?1:2;
  if(stock===2)a.tile=3;
  if(stock===3)a.tile=skin<.73?4:5;
  if(a.use===3)a.tile=draw()<.61?4:5;
  // A few roofs at the Spindle landing are surviving commercial premises.
  switch(a.id){
    case 5968:a.hip=0;a.tile=1;break;
    case 5850:a.hip=retreat(a.sw,a.sd);a.tile=3;break;
    case 8551:a.hip=0;a.tile=5;break;
    case 21791:a.hip=retreat(a.sw,a.sd);a.tile=0;break;
    case 4462:a.hip=retreat(a.sw,a.sd);a.tile=2;break;
  }
}

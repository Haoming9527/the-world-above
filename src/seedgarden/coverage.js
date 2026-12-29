import {boxFootprint} from '../quay/footprint.js';

// Register the fitted centre of each stay, timber, steel backing and
// coping block. Their original geometry continues to cast every shadow.
export function projectedCourse(camera){
  const {build,note}=boxFootprint(camera,'Espalier');
  return {build,stay:(f,y)=>note(f,y,-.051,1),stone:(f,x,y)=>note(f,y,.002,4,x),bar(f,y){
    note(f,y+.033,0,2);note(f,y,0,3);
  }};
}

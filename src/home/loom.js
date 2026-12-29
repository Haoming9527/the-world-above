import {add,group} from '../base/form.js';
import {bearings,dress} from './rug-shell.js';
import {tint,yarns} from './twill.js';
import {castEdge,ends} from './tassel.js';

export const fabrics=[
  {
    x:1.73,z:-1.423,yaw:-.019,w:2.76,h:2.678,t:.0095,body:'flax',seed:473,
    bands:[
      [0,.008,'bronze'],[.008,.011,'iron'],[.015,.023,'husk'],[.028,.03,'husk'],
      [.036,.046,'salt'],[.046,.056,'iron'],[.056,.057,'salt'],[.057,.06,'iron'],[.06,.066,'brick'],
      [.069,.071,'brick'],[.078,.081,'iron'],[.083,.084,'iron'],[.089,.091,'iron'],
      [.112,.115,'salt'],[.153,.158,'salt'],[.16,.161,'bronze'],[.164,.166,'salt'],
      [.214,.215,'husk'],[.219,.220,'husk'],[.293,.303,'salt'],[.379,.385,'salt']
    ],
  },
  {
    x:-1.38,z:1.239,yaw:.007,w:1.126,h:1.562,t:.008,body:'lichen',seed:202,
    bands:[
      [0,.015,'husk'],[.015,.022,'iron'],[.027,.064,'iron'],[.064,.067,'brick'],
      [.072,.082,'iron'],[.084,.086,'iron'],[.094,.097,'flax'],[.11,.12,'husk'],[.12,.13,'salt'],
      [.159,.162,'iron'],[.166,.168,'iron'],[.198,.217,'flax'],[.26,.261,'husk'],[.272,.274,'husk'],
      [.31,.32,'husk'],[.334,.342,'husk'],[.342,.346,'brick'],[.35,.352,'flax'],[.46,.54,'husk']
    ],
  },
];

export function softFloor(room,assets){
  const finish=yarns(assets);
  const parts=fabrics.map(({x,z,yaw})=>group(room,'Hand-bound surround',[x,0,z],yaw));
  // Furniture is loaded concurrently. Keep assembly order stable, then
  // register the exact felt rings once their transforms are installed.
  return breakfast=>{
    for(let i=0;i<fabrics.length;i++){
      const config=fabrics[i],g=parts[i];
      const feet=i===0?bearings(g,breakfast):[];
      const piece=dress(config,feet);
      const palette=tint(config);
      add(g,piece.geo,finish.face(config,palette));
      add(g,castEdge(piece,config,palette),finish.edge);
      add(g,ends(piece,config),finish.trim);
    }
    return finish.trim;
  };
}

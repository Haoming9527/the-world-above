import {gannet,panoramaRoom} from './gannet.js';
import {oriole} from './oriole.js';
import {heron,commuterRoom} from './heron.js';
import {express,tender} from './navigation.js';

// Draw batches and the diffuse-transfer file use this order. The deckhouse
// variant changes the boarding-side silhouette, never the course or wake.
export const plans={express:gannet,tender:oriole,commuter:heron};
const rooms={express:panoramaRoom,commuter:commuterRoom};
export const manifest=[
  {...express,name:'Gannet',color:0x17473e,trim:0x923d4e},
  {...tender,name:'Oriole',color:0x28554b,trim:0x884134},
  {...express,name:'Heron',plan:'commuter',color:0x84384b,trim:0xc88652,nameRow:2,loop:'west',offset:.031},
  {...tender,name:'Pilot 15',color:0x224c54,trim:0x994123,boardRow:5,loop:'west',offset:.358},
  {...express,name:'Egret',color:0x265553,trim:0xc7834c,nameRow:4,loop:'west',offset:.842},
  {...express,name:'Ibis',color:0x19483b,trim:0xc57550,nameRow:6,loop:'east',offset:.061},
  {...tender,name:'Pilot 19',color:0x7b3642,trim:0xb66c38,boardRow:8,loop:'east',offset:.413},
  {...express,name:'Tern',color:0x703941,trim:0xb0815a,nameRow:9,loop:'east',offset:.827}
].map((v,number)=>({plan:v.kind,...v,number,room:rooms[v.plan||v.kind]}));

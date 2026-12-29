import {lots,planCorners} from '../../src/quarter/address.js';
import {trails} from '../../src/quarter/prospect.js';
import {courts} from '../../src/quarter/lanes.js';
import {streets} from '../../src/quarter/streets.js';
const net=streets({m:{},app:{ward:{access:{register(){}}},depot:{field:()=>({})}},planting:{exclude:[]}});
const r=courts({ways:net,residents:{addresses:lots}});
trails({ways:net,lanes:r});
console.log(JSON.stringify({
  entry:r.connections.map(({name,p0,p1,support})=>({name,p0,p1,onto:support?.title})),
  plots:lots.map(l=>({...l,frame:undefined,corners:planCorners(l)})),
  streets:net.patches.map(({title,corners,row0,row1})=>({title,corners,row0,row1})),
}));

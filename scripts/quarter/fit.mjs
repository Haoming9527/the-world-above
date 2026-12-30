// Non-rendering plan of civic furniture and planted courtyards. Run in
// Node to check all projected edges without starting the game.
import {register} from '../../src/quarter/register.js';
import {lanterns} from '../../src/quarter/lanterns.js';
import {lots} from '../../src/quarter/address.js';
import {streets} from '../../src/quarter/streets.js';
import {trails,leads} from '../../src/quarter/prospect.js';
import {courts,stepAt} from '../../src/quarter/lanes.js';
import {pearCourt} from '../../src/quarter/pear.js';
import {setOut} from '../../src/quarter/setout.js';
import {riverfront} from '../../src/quarter/riverside.js';
import {stoops} from '../../src/quarter/stoop.js';
import {decks} from '../../src/quay/plinth.js';

const nop=()=>{};
const app={world:{places:[]},ward:{},land:{height:()=>0},depot:{field:()=>({})},
 barriers:{post:nop,box:nop},woods:{grove:{add:nop}}};
app.ward.access=decks(app);
const K={set(f){K.frame=f},box:nop,peg:nop,post:nop,solidPost:nop,block:nop,pane:nop};
const ctx={m:{},app,K,street:{bed:nop,glow:nop},streetSites:[],planting:{exclude:[],verge:[]}};
ctx.ways=streets(ctx);
ctx.residents={addresses:lots.map((l,index)=>{
 const projection=l.family==='screen'?1.573:l.family==='beacon'?1.782:0;
 const apron=projection?.613:.922;
 app.ward.access.slab(l.frame,0,0,apron*.5,l.w+.179,l.d+apron+.191,l.name,'tile',4);
 return {...l,projection,index,step:stepAt(l),entry:{frame:l.frame.offset(0,0,l.d/2-projection),x:l.n%2?0:-l.pitch*.5}};
})};
ctx.lanes=courts(ctx);trails(ctx);const set=ctx.set=setOut(ctx);
riverfront(ctx);stoops(ctx);leads(ctx);pearCourt(ctx);lanterns(ctx);register(ctx);
console.log(JSON.stringify({pads:set.pads,hard:set.hard,trees:set.trees}));


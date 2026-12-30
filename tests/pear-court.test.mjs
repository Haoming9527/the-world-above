import test from 'node:test';
import assert from 'node:assert/strict';
import {lots} from '../src/quarter/address.js';
import {streets} from '../src/quarter/streets.js';
import {courts} from '../src/quarter/lanes.js';
import {setOut} from '../src/quarter/setout.js';
import {pearCourt} from '../src/quarter/pear.js';
import {decks} from '../src/quay/plinth.js';
import {rectangle,clearance} from '../src/understory/habitat.js';
import {pathMargins} from '../src/fall/margins.js';

const app={ward:{},world:{places:[]},depot:{field:()=>({})}};
const access=app.ward.access=decks(app);
const ways=streets({m:{},app,planting:{exclude:[]}});
const {connections}=courts({ways,residents:{addresses:lots}});
test('the whole width of each stoop meets a continuous receiving kerb',()=>{
  for(const {name,access:walk,support} of connections){
    if(!support)continue;
    for(let i=0;i<=64;i++){
      const {x,y,z}=walk.sample(1,i/32-1);
      // A straight crossfall can evaluate outside the finite strip.
      // Check the deck bounds that actually gate the walking surface.
      assert.ok(x>=support.a&&x<=support.b&&z>=support.c&&z<=support.d,
        name+' stepped past the end of '+support.title+' at '+[x,z]);
      assert.ok(Math.abs(support.grade(x,z)-y)<.0004,name);
    }
  }
});
test('South Steps has a continuous lane past the door and both corners',()=>{
  for(const x of [-15.37,-13.852,-12.36])for(let i=0;i<=480;i++){
    const z=67+i*.1;
    const a=access.floor(x,z,.08);
    assert.ok(a?.h>.073&&a.h<.11,'lane support at '+[x,z]);
  }
});
test('the side return follows the tilted Another Spring apron to both corners',()=>{
  const target=connections.find(q=>q.name==='Another Spring').access;
  const east=ways.patches.find(p=>p.title==='Pear Court'&&p.row1[2]!==p.row0[2]);
  for(let j=0;j<=128;j++){
    const {x,y,z}=east.sample(1,j/64-1);
    assert.ok(x>=target.a&&x<=target.b&&z>=target.c&&z<=target.d);
    assert.ok(Math.abs(target.grade(x,z)-y)<.0004);
    const left=access.floor(x-.003,z,y),h=left.h;
    assert.equal(left.title,'Pear Court');
    const right=access.floor(x+.003,z,y);
    assert.equal(right.title,'Another Spring');
    assert.ok(Math.abs(h-right.h)<.0004);
  }
});

function fit(){
  const noop=()=>{};
  const ctx={app:{...app,land:{height:()=>0},woods:{grove:{add:noop}}},m:{},streetSites:[],
    residents:{addresses:lots},planting:{exclude:[],verge:[]},
    K:{set:noop,box:noop,post:noop,peg:noop,solidPost:noop,block:noop}};
  ctx.set=setOut(ctx);
  pearCourt(ctx);
  return ctx;
}
test('the cycle shed and seat are on pavement, with the four planted beds back on soil',()=>{
  const ctx=fit(),{set}=ctx;
  assert.deepEqual(ctx.streetSites.map(site=>site.kind).sort(),['bench','fountain','rack']);
  assert.equal(set.hard.filter(r=>r.name==='pear-bed').length,4);
  for(const {name,x,z,a,b,c,s} of set.hard){
    const paving=name!=='pear-bed'&&name!=='pear-outlet';
    for(let j=0;j<=24;j++)for(let i=0;i<=24;i++){
      const u=a*(j/12-1),v=b*(i/12-1);
      const X=x+u*c+v*s,Z=z-u*s+v*c;
      assert.equal(!!access.floor(X,Z,.08),paving,name+' support mismatch at '+[X,Z]);
      assert.ok(set.measure(X,Z)>.173,name+' too close to a wall');
    }
  }
});
test('the seeded turf stops outside both corners of every miter',()=>{
  const {planting}=fit();
  const patches=ways.patches.filter(p=>p.title==='Pear Court'||p.title==='Another Spring');
  const margins=pathMargins({ways:{patches}});
  const masks=[...patches.map(p=>p.footprint),...margins,...planting.exclude].map(rectangle);
  for(const patch of patches){
    if(patch.title!=='Pear Court')continue;
    for(let i=0;i<=36;i++)for(let j=0;j<=32;j++){
      const {x,z}=patch.sample(i/36,j/16-1);
      assert.ok(masks.some(q=>clearance(q,x,z)<-.01),'grass exposed at '+[x,z]);
    }
  }
});

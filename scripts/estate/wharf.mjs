// Exercise both plans for the same survey marks. The old orders are
// removed only in this process. No scene file or runtime flag changes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {measure} from './survey.mjs';
import {Alignment} from '../../src/railtime/index.js';
import {toSHZ} from '../../src/base/space.js';
import {BODY,HEAD} from '../../src/controls/physics.js';
import {design} from '../../src/land/estate/near.js';
import {estate} from '../../src/land/estate/plans.js';
import {horizons,wallCut} from '../../src/land/estate/horizon.js';
import {Blocks} from '../../src/land/estate/blocks.js';
import {lowRise} from '../../src/land/estate/landmarks.js';
import {lots} from '../../src/land/estate/lots.js';
import {alterations} from '../../src/land/estate/wharf/orders.js';

const site=measure({river:true}),line=new Alignment('express',
  JSON.parse(readFileSync(new URL('../../public/network/express.json',import.meta.url))));
const before=lots(site.homeCount),after=lots(site.homeCount);
const counts={sites:0,secondary:0,terraces:0,boxes:0,caps:0,rooflights:0,sections:0,probes:0,
  troughs:0,seats:0};
const district=lots(site.homeCount);
for(let id=0;id<site.homeCount;id++){
  if(!site.excludes.has(id))district.add(estate(site,id));
}
const shade=horizons(district.finish());
const min={};
function margin(name,v,bound,id){
  assert.ok(v>=bound,id+' '+name+' measured '+v+' < '+bound);
  min[name]=Math.min(min[name]??Infinity,v);
}
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,x+' vs '+y);
function foundation({a,facades}){
  const {x,z,w,d,level,yaw,sw,sd,door,path,stone,landing,use}=a;
  const entry=facades.filter(f=>f.door);
  assert.equal(entry.length,1);
  return {x,z,w,d,level,yaw,sw,sd,door,path,stone,landing,use,
    threshold:entry[0].origin.toArray(),entry:entry[0].entry};
}

// Match the same oriented bay in the occupied geometry and the low
// frequency wall. Test a fully packed horizon, including the last bit.
function encoded({a,facades}){
  const parts=new Blocks();
  parts.site(a.x,a.level,a.z,a.yaw,a.seed);
  lowRise(parts,a);
  const exits=new Set(facades.filter(f=>f.entry&&!f.door));
  for(const {profile,data} of parts.batches.values()){
    if(profile!==0)continue;
    for(let i=0;i<data.length;i+=20){
      const matches=f=>f.kind===(data[i+12]&31)&&Math.abs(data[i+1]-a.level-f.y)<.0001;
      const rows=data[i+18];
      if(rows>=256){
        const payload=Math.fround(rows+1024*4095);
        const n=payload&15,levels=(payload>>4)&15,position=(payload>>8)&3;
        const base=position===2?levels-n:0;
        const height=position===3?3.2*n+3.48*(levels-n):3.2*levels;
        assert.equal(payload>>10,4095);
        close(base*3.2,data[i+1]-a.level);
        close(n*3.2,data[i+5]);
        close(height,a.h);
        const walls=facades.filter(matches);
        assert.ok(walls.length>0);
        for(const f of walls){
          assert.ok(!base||f.upper);
          const code=shade[4*a.id+f.side];
          for(let j=0;j<f.cols;j++)for(let row=0;row<f.floors;row++){
            const u=f.unit*(j+.5-f.cols*.5);
            const far=wallCut(code,u,(base+row+.5)*3.2,f.width,height);
            const near=wallCut(code,u,f.y+(row+.5)*f.story,f.width,a.h);
            assert.ok(Math.abs(near-far)<=1,'sky registration '+a.id);
            counts.probes++;
          }
        }
        counts.sections++;
      }
      const code=data[i+7],door=Math.floor(code/64)-1;
      if(door<0)continue;
      const f=[...exits].find(matches);
      assert.ok(f,'unregistered entrance '+a.id);
      assert.equal(door&3,f.side);
      assert.equal(door>>2,f.entryColumn);
      const count=data[i+16+(f.side&1)];
      assert.equal(count,f.cols);
      const payload=Math.fround(data[i+16+f.side]+1024*4095);
      const packed=Math.fround(8192*(door>>2)+1+2*Math.floor(payload/1024));
      assert.equal(packed>>13,f.entryColumn);
      assert.equal(packed&1,1);
      assert.equal((packed>>1)&4095,4095);
      exits.delete(f);
    }
  }
  assert.equal(exits.size,0);
}

// Can a resident actually get from the door to the seats, planters and
// outer guard? Work on a 100 mm grid aligned to the wall, in the frame
// of the opening. Expanding the body by another half step certifies the
// entire segment between adjacent clear points. This is a design check.
// The visitor's landing routine still only supports ground-level paths.
function circulation({a,details},f,level){
  const {side,depth}=a.wharf.retreat;
  const turn=side&1,sign=side<2?1:-1;
  const centre=f.unit*(f.entryColumn+.5-.5*f.cols);
  const boxes=[];
  for(const q of details){
    if(q.lift>=level+HEAD||q.lift+q.h<=level+.04)continue;
    const x=(turn?f.z-q.z:q.x-f.x)*sign,z=(turn?q.x-f.x:q.z-f.z)*sign;
    const w=.5*(turn?q.d:q.w),d=.5*(turn?q.w:q.d);
    if(z+d>.03)boxes.push({x,z,w,d,kind:q.options.element});
  }
  const front=boxes.find(b=>b.kind==='upstand'&&b.w>b.d);
  const step=.1,r=BODY+.5*step,half=.5*(turn?a.sd:a.sw);
  const targets=boxes.filter(b=>b.kind==='trough'||b.kind==='seat');
  const distance=(x,z,b)=>Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w),Math.max(0,Math.abs(z-b.z)-b.d));
  const stack=[[0,0]],seen=new Set([0]);
  let reach=0;
  while(stack.length){
    const [i,j]=stack.pop(),x=centre+i*step,z=.61+j*step;
    if(Math.abs(x-front.x)>half-r||z<.33||z>depth-r)continue;
    if(boxes.some(b=>distance(x,z,b)<r))continue;
    reach=Math.max(reach,z);
    for(const b of targets)b.gap=Math.min(b.gap??Infinity,distance(x,z,b));
    for(const [u,v] of [[i-1,j],[i+1,j],[i,j+1],[i,j-1]]){
      const key=u+4096*v;
      if(!seen.has(key)){stack.push([u,v]);seen.add(key)}
    }
  }
  assert.ok(depth-reach<.46,a.id+' no route to guard');
  const fixed=new Set(['upright','windbreak','upstand','socket','cheek','pier','stair','frame','post']);
  for(const b of targets){
    assert.ok(b.gap<.42,a.id+' no route to '+b.kind);
    for(const q of boxes){
      if(!fixed.has(q.kind))continue;
      const gap=Math.max(Math.abs(q.x-b.x)-q.w-b.w,Math.abs(q.z-b.z)-q.d-b.d);
      margin('furniture',gap,.08,a.id);
    }
    if(b.kind==='seat')counts.seats++;else counts.troughs++;
  }
}

function passage(e,f){
  const {a,details}=e;
  assert.ok(f.entryColumn>=0&&f.entryColumn<f.cols);
  const u=f.unit*(f.entryColumn+.5-f.cols*.5),sign=f.side<2?1:-1;
  const turn=f.side&1;
  const width=f.entry.width;
  margin('jamb',(f.unit-width)*.5,.11,a.id);
  margin('headroom',f.entry.height,2.2,a.id);
  for(const q of details){
    if(q.lift>=f.y+f.entry.height||q.lift+q.h<=f.y+.04)continue;
    const along=(turn?f.z-q.z:q.x-f.x)*sign-u;
    const out=(turn?q.x-f.x:q.z-f.z)*sign;
    const left=Math.abs(along)-.5*((turn?q.d:q.w)+width);
    const depth=.5*(turn?q.w:q.d);
    const gap=Math.hypot(Math.max(0,left+.5*width),
      Math.max(0,.61-out-depth,out-depth-(f.y?2.18:1.57)));
    margin('flight',gap-BODY,0,a.id);
    if(out+depth<.15||out-depth>1.35)continue;
    margin('swing',left,.038,a.id);
  }
  if(f.y===0){
    assert.equal(a.id,28536);
    assert.equal(f.side,2);
    close(u,-7.352158146559424);
    for(let i=0;i<=8;i++)for(const v of [.17,.31,.389]){
      const offset=u+(i/8-.5)*(width+.21);
      const x=offset*f.cos+v*f.sin;
      const p=f.origin.clone().add(new Vector3(e.X*x,e.Y*x,v*f.cos-offset*f.sin));
      toSHZ(p,p);
      const rise=p.y-site.height(p.x,p.z);
      margin('threshold',rise,.04,a.id);
      margin('stepMargin',.19-rise,.001,a.id);
    }
  }else{
    const court=details.find(q=>q.options.element==='court');
    close(court.lift+court.h,f.y+.019);
    circulation(e,f,court.lift+court.h);
    const caps=details.filter(q=>q.options.element==='grip');
    assert.equal(caps.length,3);
    for(const top of caps)margin('guard',top.lift+top.h-(court.lift+court.h),1.14,a.id);
    counts.terraces++;
  }
  counts.secondary++;
}

// Half-metre samples along the entire operational centreline. Use the
// full survey rectangle, enlarged by half a sample at every corner.
const track=[];
for(let d=0;d<=line.length;d+=.5){
  const {x,z}=toSHZ(line.point(d));
  if(x>0&&x<460&&z>-640&&z<-100)track.push([x,z]);
}
assert.ok(track.length>0);
for(const [id,order] of [...alterations]){
  assert.ok(!site.excludes.has(id));
  let old;
  alterations.delete(id);
  try{old=design(site,id)}finally{alterations.set(id,order)}
  const e=design(site,id),{a,details,c,s}=e;
  encoded(e);
  assert.deepEqual(foundation(e),foundation(old));
  before.add(old.a);after.add(a);
  for(const [x,z] of track){
    const u=Math.abs((x-a.x)*c-(z-a.z)*s)-.5*a.w-.25;
    const v=Math.abs((x-a.x)*s+(z-a.z)*c)-.5*a.d-.25;
    margin('guideway',Math.hypot(Math.max(0,u),Math.max(0,v)),10,id);
  }
  const exits=e.facades.filter(f=>f.entry&&!f.door);
  assert.equal(exits.length,+!!order.retreat+ +!!order.passage);
  for(const f of exits)passage(e,f);
  const items=tag=>details.filter(q=>q.options.element===tag);
  const lights=items('monitor');
  assert.equal(items('gutter').length,2*lights.length);
  assert.equal(items('ridge').length,lights.length);
  for(const p of lights){
    assert.equal(p.profile,-1);
    for(const q of lights){
      if(p===q)continue;
      margin('valley',Math.abs(p.z-q.z)-.5*(p.d+q.d)-2*(.298+.167*.5),.02,id);
    }
  }
  counts.rooflights+=lights.length;
  counts.caps+=items('bonnet').length;
  counts.sites++;counts.boxes+=details.length;
}
assert.equal(counts.troughs,16);
assert.equal(counts.seats,6);
const previous=before.finish().table,current=after.finish().table;
for(const id of alterations.keys()){
  const k=12*id;
  assert.deepEqual(previous.slice(k,k+7),current.slice(k,k+7));
  assert.equal(Math.floor(previous[k+11]),Math.floor(current[k+11]));
}
console.log({counts,min});

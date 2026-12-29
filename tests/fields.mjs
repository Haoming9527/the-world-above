// Kinetic and contact checks in the running game. Uses the Vite server
// so that the CPU reader and the live shader refer to the same edition.
import assert from 'node:assert/strict';
import {launch} from './browser.mjs';

const touch=process.argv.includes('--touch');
const url=process.env.WORLD_URL??'http://127.0.0.1:5178/';
const {browser,page,errors}=await launch({width:touch?390:1440,height:touch?844:810,
  dpr:touch?2:1,touch,url:url+'?freeze&q='+(touch?0:2)});
try{
  const result=await page.evaluate(async()=>{
    const {toSHZ,C}=await import('/src/base/space.js');
    const {makeSurface,nursery,stepS,stepZ,stride}=await import('/src/understory/habitat.js');
    const {streetAt}=await import('/src/ways/survey.js');
    const {Vector3}=await import('/tests/engine.js');
    const {herbs:g,land:l,user:u,time:t,display,view:v,renderer,draw,ways,depot}=app;
    const gl=renderer.getContext(),tracks=l.survey.fieldTracks;
    const surface=makeSurface(l.survey);
    const ref=[],p=new Vector3(),w=new Vector3();
    const report={compact:depot.compact,iterations:[],conflicts:0,reads:0,omitted:0,samples:0,
      upper:0,lower:0,street:0,levels:[],gaps:0,peak:0,registrations:[]};
    function move(s,z,y=0,hour=10.61,yaw=0,pitch=-.24){
      u.pose([s,l.height(s,z)+y,z],yaw,pitch);
      u.align(0,false);t.choose(hour,0);
      draw(0);draw(0);
      if(gl.getError()||gl.isContextLost())throw Error('GL error during crop travel');
      report.peak=Math.max(report.peak,g.stats.triangles);
      return g.stats.plants.slice();
    }
    function roots(){
      const contact=g.group.children[5].geometry;
      const map=ways.roads.map;
      const a=contact.getAttribute('root');
      if(!a||!g.group.children[5].visible)throw Error('Missing stalks in surveyed field');
      const all=new Set();
      for(let i=0;i<contact.instanceCount;i++){
        p.fromBufferAttribute(a,i);
        toSHZ(p,w);
        const {x:s,y:h,z}=w;
        if(streetAt(map,s,z,.22)>=0)report.street++;
        if(tracks(s,z)>.808)report.gaps++;
        const key=p.x+' '+p.y+' '+p.z;
        if(all.has(key))report.conflicts++;
        all.add(key);
        surface(s,z,ref);
        const error=h-ref[0];
        report.lower=Math.min(report.lower,error);
        report.upper=Math.max(report.upper,error);
        report.samples++;
      }
      return all;
    }
    t.rate=0;t.snap=true;t.meter=true;t.elapsed=46;
    // Each district visit moves the single CPU reading window. Check
    // true positives near both sides of the moving and physical seams.
    let state=74521;
    function sample(){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      return state/4294967296;
    }
    const choice=[0,0,0];
    for(const [a,b] of [[2924,-2887],[3484,-3072],[C*.5-8,320],[-C*.5+65,-382],[-4105,210],[1879,7920],[45,-2]]){
      for(let i=0;i<120;i++){
        const s=a+(sample()-.5)*1151,z=b+(sample()-.5)*1220;
        const r=45+sample()*79,possible=tracks.fertile(s,z,r);
        for(let j=0;j<27;j++){
          const x=s+(sample()*2-1)*r,y=z+(sample()*2-1)*r;
          const live=tracks.parcel(x,y,choice)>.016;
          if(live&&!possible)report.omitted++;
          report.reads++;
        }
      }
    }
    // The sparse layer changes where individual ears can still be
    // seen over the crop. A retained spray must be byte-identical in
    // both cell populations. Test at real parcel and lane edges too.
    const drill=nursery(app,{});
    for(let quality of [0,2]){
      let all=0,kept=0,problems=0;
      for(const [cx,cz] of [[2924,-2887],[3484,-3072]]){
        const ci=Math.floor(cx/(4*stepS)),cj=Math.floor(cz/(4*stepZ));
        for(let i=ci-6;i<=ci+6;i++)for(let j=cj-6;j<=cj+6;j++){
          const full=drill.fieldTile(i,j,quality,false).rows[0];
          const part=drill.fieldTile(i,j,quality,true).rows[0];
          let offset=0;
          for(let k=0;k<full.length;k+=stride){
            all++;
            if(full[k+11]>0)continue;
            for(let m=0;m<stride;m++)if(full[k+m]!==part[offset+m])problems++;
            offset+=stride;
            kept++;
          }
          if(offset!==part.length)problems++;
        }
      }
      report.levels.push({quality,all,kept,problems});
    }
    const initial=app.settings.tier;
    for(const q of [initial,3,1,initial===0?2:0,initial]){
      display.setTier(q);
      const layers=move(2924,-2887,0,7.12,-.013,-.689);
      const sites=roots();
      const [full,spray,outer]=g.group.children.slice(5);
      const triangles=full.geometry.index.count/3;
      const active=!!spray.material.alphaToCoverage;
      for(let i=1;i<=8;i++){
        move(2924+.37*Math.sin(i*.43),-2887-i*.27,0,7.12,-.013,-.689);
        const next=roots();
        const overlap=Array.from(next).filter(id=>sites.has(id)).length;
        if(i===1)report.registrations.push(overlap);
      }
      move(3484,-3072,0,16.32,.215,-.532);
      roots();
      const fly=move(2924,-2887,120);
      report.iterations.push({q,layers,fly,triangles,active,samples:v.target.samples,paired:outer.material.alphaToCoverage===active});
    }
    const departure=move(-.11,-5.746,54,6.3,0,.175);
    report.departure=departure;
    return report;
  });
  console.log(JSON.stringify(result));
  assert.equal(result.conflicts,0);
  assert.equal(result.omitted,0);
  assert.equal(result.street,0);
  assert.equal(result.gaps,0);
  assert.ok(result.upper<=0&&result.lower>-.012,'Roots must enter the ground without burying the crown');
  assert.ok(result.samples>5000);
  for(const {all,kept,problems} of result.levels){
    assert.equal(problems,0);
    assert.ok(all>2000&&kept>.185*all&&kept<.315*all);
  }
  for(const v of result.iterations){
    assert.ok(v.paired&&v.active===(v.samples>=2));
    assert.equal(v.triangles,result.compact?165:v.q===3?1032:480);
    assert.ok(v.layers[5]>0&&v.layers[6]>0);
    assert.equal(v.fly.slice(5).reduce((a,b)=>a+b,0),0);
  }
  assert.ok(result.registrations.every(n=>n>20));
  assert.ok(result.departure.slice(5).every(n=>n===0));
  assert.deepEqual(errors,[]);
}finally{await browser.close()}


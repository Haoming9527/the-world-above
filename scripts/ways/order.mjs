// Compare two permutations of the very same terrain patches. The old
// quadtree visited lower s before higher s, then lower z before higher z.
// Morton order recovers that sequence from the actual uploaded tile list.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {launch} from '../../tests/browser.mjs';

const poses={
  balcony:{pose:[[.245,54,-4.866],-.031,.145],hour:6.3},
  boat:{eye:[-135,.33,-222],at:[-53,.74,-334],hour:8.35},
  face:{eye:[-58,-1,-328.7],at:[-59,-1.49,-331.5],hour:9.1},
  park:{eye:[-157,1.65,-341.1],at:[-175,.29,-331],hour:10.6},
  bend:{eye:[246,1.17,-229],at:[282,-.55,-281],hour:9.1},
  high:{eye:[310,1254,-104],at:[382,244,652],hour:11.1},
  hills:{eye:[1535,360,7735],at:[2134,352,7998],hour:7.7}
};

async function compare({poses,samples}){
  const {renderer,land,time,user,camera,view,draw}=window.app;
  const {toXYZ,upAt}=await import('/src/base/space.js');
  const {parts,group}=land.ground,gl=renderer.getContext();
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!timer)throw Error('This comparison requires WebGL timer queries');
  const tick=()=>new Promise(requestAnimationFrame);
  const report={},pending=[];
  const held=renderer.getRenderTarget();
  function divide(n){
    let key=0;
    for(let i=0;i<14;i++)key|=((n>>i)&1)<<(2*i);
    return key;
  }
  function permutation({tile,g}){
    const live=tile.array.slice(0,3*g.instanceCount),fixed=new Float32Array(live.length);
    const keys=[];
    for(let i=0;i<live.length;i+=3){
      const key=divide(live[i]*16384)+2*divide(live[i+1]*16384);
      keys.push({key,i});
    }
    keys.sort((a,b)=>a.key-b.key);
    for(const [j,{i}] of keys.entries())fixed.set(live.subarray(i,i+3),3*j);
    return {tile,live,fixed};
  }
  function collect(){
    if(gl.getParameter(timer.GPU_DISJOINT_EXT))throw Error('GPU timer interrupted');
    while(pending.length&&gl.getQueryParameter(pending[0].q,gl.QUERY_RESULT_AVAILABLE)){
      const {q,row,name}=pending.shift();
      row[name]=gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6;
      gl.deleteQuery(q);
    }
  }
  const median=a=>+a.sort((a,b)=>a-b)[Math.floor(a.length*.5)].toFixed(4);
  for(const [id,shot] of Object.entries(poses)){
    if(shot.pose){user.pose(...shot.pose);user.align(0,true)}
    else{
      const [x,h,z]=shot.eye;
      user.pose([x,h-1.62,z],0,0);upAt(x,camera.up);
      camera.lookAt(toXYZ(...shot.at));camera.updateMatrixWorld(true);
    }
    Object.assign(time,{freeze:true,snap:true,elapsed:17,hour:shot.hour});
    draw(0);draw(0);
    const tiles=parts.map(permutation),rows=[];
    const put=name=>{
      for(const item of tiles){
        item.tile.array.set(item[name]);
        item.tile.clearUpdateRanges();
        item.tile.addUpdateRange(0,item.live.length);
        item.tile.needsUpdate=true;
      }
    };
    try{
      renderer.setRenderTarget(view.target);
      for(let i=-6;i<samples;i++){
        const row={};
        for(let j=0;j<2;j++){
          const name=(i+j)&1?'fixed':'live';
          put(name);
          if(i<0){renderer.render(group,camera);continue}
          const q=gl.createQuery();
          pending.push({q,row,name});
          gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
          try{renderer.render(group,camera)}
          finally{gl.endQuery(timer.TIME_ELAPSED_EXT)}
        }
        if(i>=0)rows.push(row);
        if(i%2===1){await tick();collect()}
      }
      for(let j=0;j<180&&pending.length;j++){await tick();collect()}
      if(pending.length||gl.getError())throw Error('Unresolved timer or WebGL error');
      report[id]={triangles:land.ground.triangles,live:median(rows.map(x=>x.live)),
        fixed:median(rows.map(x=>x.fixed)),difference:median(rows.map(x=>x.live-x.fixed)),samples:rows.length};
    }finally{
      put('live');renderer.setRenderTarget(held);
      for(const {q} of pending)gl.deleteQuery(q);
    }
  }
  return report;
}

const compact=process.argv.includes('--compact');
const root=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:5527/';
const out=process.env.REPORT;
const options={width:compact?390:1920,height:compact?844:1080,touch:compact};
const {browser,page,errors}=await launch({...options,url:root+'?freeze&q='+(compact?0:2)});
try{
  const result=await page.evaluate(compare,{poses,samples:24});
  console.log(JSON.stringify({options,result}));
  if(out)await writeFile(out,JSON.stringify({options,result},null,2)+'\n');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}


// Combine cold playback runs. All rates are frames over elapsed time,
// including the longest intervals. No averaging of per-run fps.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const paths=process.argv.slice(2);
assert.ok(paths.length,'Supply at least one directory written by playback.mjs');
const list=a=>[...new Set(a)].join(', ');
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
function summarize(group){
  const t=group.map(v=>v.ms).sort((a,b)=>a-b);
  assert(t.length&&t.every(x=>x>0&&Number.isFinite(x)));
  const percentile=p=>t[Math.min(t.length-1,Math.floor(t.length*p))].toFixed(1);
  return [
    group.length,(1000/avg(t)).toFixed(2),percentile(.5),percentile(.95),percentile(1),
    t.filter(ms=>ms>50.01).length,list(group.map(v=>v.size))
  ];
}

for(const name of (process.env.DEVICES||'desktop,touch').split(',')){
  const data=paths.map(path=>JSON.parse(readFileSync(join(path,name+'.json'))));
  const first=data[0],settings=first.start.mode;
  const phases=Object.keys(first.report);
  const rows=[];
  for(const {config,start,details,report,errors,rows:series} of data){
    assert.deepEqual(config,first.config);
    assert.equal(start.gpu,first.start.gpu);
    assert.equal(start.samples,first.start.samples);
    assert.deepEqual(start.mode,settings);
    assert.deepEqual(Object.keys(report),phases);
    assert.equal(start.context,0);assert.equal(details.gl,0);
    assert.deepEqual(details.errors,[]);assert.deepEqual(errors,[]);
    assert.equal(start.mode.freeze,false);
    assert.ok(Math.abs(report.balcony.to[2]+6.169)<.01);
    // The measured interval is taken from adjacent frame timestamps.
    for(let i=1;i<series.length;i++){
      const dt=series[i].start-series[i-1].start;
      assert.ok(Math.abs(series[i].ms-dt)<.001);
    }
    for(const p of phases){
      const group=series.filter(v=>v.phase===p);
      assert.equal(group.length,report[p].frames);
      assert.ok(Math.abs(1000/avg(group.map(v=>v.ms))-report[p].fps)<.001);
    }
    rows.push(...series);
  }
  console.log('##',name,'·',first.start.gpu,'\n');
  console.log(paths.length,'run(s), tier',settings.tier,'with',first.start.samples,'coverage samples and adaptive resolution',settings.adaptive?'on.':'off.');
  console.log('Time to app ready in seconds',data.map(d=>(d.start.at/1000).toFixed(2)).join(', ')+'.\n');
  console.log('| Segment | Frames | FPS | p50 ms | p95 ms | Max ms | Over 50 ms | Drawing buffers |');
  console.log('| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |');
  function show(id,group){
    if(group.length)console.log('| '+[id,...summarize(group)].join(' | ')+' |');
  }
  const opening=['bed','walk','balcony'];
  const others=phases.filter(x=>!opening.includes(x)&&!x.startsWith('arrival '));
  for(const id of [...opening,...others])show(id,rows.filter(v=>v.phase===id));
  show('Opening route',rows.filter(v=>opening.includes(v.phase)));
  show('Settled views',rows.filter(v=>others.includes(v.phase)));
  show('View changes',rows.filter(v=>v.phase.startsWith('arrival ')));
  show('Whole visit',rows);
  console.log();
}

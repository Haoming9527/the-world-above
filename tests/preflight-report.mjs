// node tests/preflight-report.mjs before.json [after.json ...]
// Browser callback spacing, JS submission time and GPU time are independent.
// A long interval with a short submission can be outside the draw function.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const paths=process.argv.slice(2);
assert.ok(paths.length,'Please specify at least one preflight log');
const q=v=>Number.isFinite(v)?+v.toFixed(2):null;
const bytes=x=>q(x/1048576);
const peak=(list,key)=>q(Math.max(0,...list.map(x=>x[key]||0)));
const percentile=(list,key,p)=>{
  const a=list.map(x=>x[key]).filter(Number.isFinite).sort((a,b)=>a-b);
  if(a.length)return q(a[Math.min(a.length-1,Math.floor(a.length*p))]);
};
const shaders=c=>c.key.startsWith('getProgram');
let reference,referencePrograms;
for(const file of paths){
  const result=JSON.parse(readFileSync(file));
  const {trace,marks,programs,calls,stores,checksums,errors}=result;
  const initial=trace[0].name+' '+trace[0].i;
  const late=programs.filter(p=>p.where!=='boot'&&p.where!==initial);
  const boot=calls.filter(c=>c.where==='boot'&&shaders(c));
  const meter=calls.filter(c=>c.where===initial&&shaders(c));
  const walk=calls.filter(c=>c.where!=='boot'&&c.where!==initial&&shaders(c));
  const rows=[];
  for(const name of new Set(trace.map(x=>x.name))){
    const leg=trace.filter(x=>x.name===name);
    const kinds=late.filter(x=>x.where.startsWith(name+' '));
    rows.push({
      name, frames:leg.length, links:kinds.length,
      submit95:percentile(leg,'draw',.95),submitMax:peak(leg,'draw'),
      gpu95:percentile(leg,'gpu',.95),rafMax:peak(leg,'interval'),
      outsideDrawMax:peak(leg,'between')
    });
  }
  console.log(file,result.opts.width+' × '+result.opts.height,'Q'+result.opts.tier,errors.length+' errors');
  console.log('Milestones in ms',marks.map(x=>[x.step,q(x.t)]));
  if(result.opts.signature){
    // Program ordinals and minified JS identifiers may change. Compare the
    // actual paired source lengths and checksums sent to the GL compiler.
    const list=programs.map(p=>p.stages.map(s=>s.len+' '+s.checksum).sort().join('/')).sort();
    if(referencePrograms){
      const missing=referencePrograms.slice();
      let added=0;
      for(const key of list){
        const i=missing.indexOf(key);
        if(i<0)added++;
        else missing.splice(i,1);
      }
      console.log('Identical shader sources by checksum',!added&&!missing.length);
      console.log('Shader pairs vs first run',{matched:list.length-added,added,removed:missing.length});
    }else referencePrograms=list;
  }
  const ready=marks.find(x=>x.step==='compiled')?.t;
  const links=programs.filter(p=>p.where==='boot'&&p.created<=ready);
  if(links.length){
    // Cluster by time for diagnostics. A busy host can split one batch.
    // Program creation is the start of submission, not GPU completion.
    const bursts=[];
    for(const p of links){
      if(!bursts.length||p.created-bursts.at(-1).end>150){
        bursts.push({count:0,start:q(p.created),end:0});
      }
      const b=bursts.at(-1);
      b.count++;b.end=q(p.created);
    }
    console.log('Startup program creation in ms',{
      count:links.length,bursts,
      lastCreationToReady:q(ready-links.at(-1).created)
    });
  }
  console.log('Instrumentation in ms',{
    programStatusPeak:peak(boot,'d'),
    initialFrameStatusPeak:peak(meter,'d'),
    newLinksAfterInitialFrame:result.opts.inspect?late.length:null,
    maxLateProgramStatus:peak(walk,'d'),
    lateProgramStatusOver3ms:q(walk.reduce((s,c)=>s+c.d,0)),
    submissionsOver50ms:trace.filter(x=>x.draw>=50).length,
    callbackGapsOver50ms:trace.filter(x=>x.between>=50).length,
    submit95:percentile(trace,'draw',.95),gpu95:percentile(trace,'gpu',.95),
    peak:peak(trace,'draw')
  });
  if(result.opts.inspect){
    const transfers=calls.filter(c=>c.key==='texSubImage2D');
    for(const onBoot of [true,false]){
      const events=transfers.filter(c=>(c.where==='boot')===onBoot);
      console.log(onBoot?'Startup uploads ≥3 ms':'Route uploads ≥3 ms',{
        count:events.length,total:q(events.reduce((s,c)=>s+c.d,0)),peak:peak(events,'d')
      });
    }
    if(result.opts.walk){
      const outbound=trace.filter(x=>['descent','court','market','promenade','Loop'].includes(x.name)&&x.i);
      console.log('Outbound frame spacing in ms',{
        p50:percentile(outbound,'real',.5),p95:percentile(outbound,'real',.95),
        p99:percentile(outbound,'real',.99),over50:outbound.filter(x=>x.real>=50).length
      });
    }
  }
  console.table(rows);
  if(stores?.length){
    console.log('Logical WebGL storage in MiB',{
      opening:bytes(stores[0].live),peak:bytes(stores.at(-1).peak),
      final:bytes(stores.at(-1).live),uploaded:bytes(stores.at(-1).uploaded)
    });
  }
  if(result.opts.checks&&!result.opts.walk){
    const rows=Object.entries(checksums);
    if(reference){
      const mismatch=rows.filter(([name,v])=>v.hash!==reference[name]?.hash||v.w!==reference[name]?.w||v.h!==reference[name]?.h);
      console.log('Distinct readbacks compared with first run',mismatch.map(([name])=>name));
    }else reference=checksums;
  }
}

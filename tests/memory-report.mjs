// Convert raw object/phase snapshots into compact tables. All byte counts
// here are integer bytes, not MiB. Network, client writes and GL storage
// refer to three different boundaries and must never be added together.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const gi=/\/light\/(?:.*\/)?(?:sun|sky|lamp|aux)\.webp$/;
const MiB=1048576;

const packed=o=>o.label?.startsWith('Room irradiance /light');
function role(o){
  if(packed(o))return 'Baked lighting';
  if(o.renderTarget||o.kind==='renderbuffer'){
    const label=o.label||'';
    if(label.startsWith('view.target'))return 'Main frame';
    if(/^view\.field\.targets|^Pupil \|/.test(label))return 'Close focus';
    if(/^view\.u\.uScattered|^view\.transport\.meter/.test(label))return 'Camera response';
    if(/^First settling cell/.test(label))return 'Intake reflection';
    if(/Tamarind • daylight/.test(label))return 'District shadows';
    if(/Reed Line · local solar depth/.test(label))return 'River shadows';
    if(/\.shadowMap|sun\.shadow/.test(label))return 'Sun shadows';
    if(/River radiance|River · rough/.test(label))return 'Water';
    if(/Cloud radiance/.test(label))return 'Clouds';
    if(/PMREM|Snyder/.test(label)||o.faces===6)return 'Probes and transparency';
    if(/Contact/.test(label))return 'Contact';
    return 'Other render targets';
  }
  if(o.terrainTile)return 'Terrain detail';
  if(o.url){
    if(gi.test(o.url))return 'Baked lighting';
    if(/\/geography\/land-[01]{2}\.webp$/.test(o.url))return 'Terrain detail';
    return '/'+o.url.split('/')[1];
  }
  const s=o.label||'';
  if(/^District solar pass/.test(s))return 'District shadows';
  if(/^Apartment|^Bed|^Asian pear|^Graft unions|^Rooftop weather/.test(s))return 'Apartment';
  if(/^Passenger stations|^Rescue stations|^Guideway/.test(s))return 'Rail and stations';
  if(/^Trains/.test(s))return 'Rolling stock';
  if(/^Gallery/.test(s))return 'Gallery';
  if(/^Shops|^Market Avenue/.test(s))return 'Market';
  if(/^Residents/.test(s))return 'People';
  if(/^Intake|^Quay Works lettering/.test(s))return 'Intake';
  if(/^Swift House/.test(s))return 'Flower exchange';
  if(/^The cooperative houses|^Vitrified lettering/.test(s))return 'Cooperative houses';
  if(/^Moon Room|^Seed-garden sparrow/.test(s))return 'Seed garden pavilion';
  if(/^The two gauge halls|^The old condenser house|^The service workshops/.test(s))return 'Quay works';
  if(/^Spindle Bridge|^Public ways|^Watershed|^Masonry/.test(s))return 'Bridges and roads';
  if(/ u(?:Yard|Walk)[AB]$/.test(s))return 'Yard lighting';
  if(/^weave uRamp/.test(s))return 'Loom';
  if(/^Aster · fired transfers/.test(s))return 'Estate';
  if(/^LOOP|^Quay •/.test(s))return 'Cycles';
  if(/^Pier 2|^Reed Line/.test(s))return 'River fleet';
  if(/^East gate|^School orchard/.test(s))return 'Orchard gates';
  if(/^Integrated cloud/.test(s))return 'Sky';
  if(/^Terrain|^Valley and harbour|^The orchard valleys/.test(s))return 'Terrain';
  if(/^Vegetation|^Woodland|^Old Seed Garden|^Orchard|^Dwarfing stock/.test(s))return 'Planting and garden';
  if(/^Ceiling|^Spin axis/.test(s))return 'Primary structure';
  if(/^Tamarind|^Quayside|^Cities|^Paths and doorways|^Parcels/.test(s))return 'District';
  return s?'Other labelled':'Unlabelled';
}

function median(a){
  const values=a.filter(Number.isFinite).sort((x,y)=>x-y);
  const n=values.length;
  return n?(values[n>>1]+values[(n-1)>>1])*.5:null;
}
function timer(a=[]){
  const valid=a.filter(Number.isFinite);
  return {first:a[0]??null,lateMedian:median(a.slice(1)),worst:valid.length?Math.max(...valid):null};
}
function row(table,entry){
  let value=table.get(entry);
  if(!value)table.set(entry,value={count:0,transfer:0,encoded:0,decoded:0});
  return value;
}
function resource(row,entry){
  row.count++;
  for(const k of ['transfer','encoded','decoded'])row[k]+=entry[k]||0;
}
function shape(o){
  if(o.kind==='buffer')return o.format;
  return [o.w,o.h,o.d>1?o.d:null].filter(Boolean).join('×')+' '+o.format+
    (o.faces===6?' cube':'')+(o.mips>1?' L'+o.mips:'')+(o.samples>1?' MSAA×'+o.samples:'');
}

export function summarize(report){
  const {objects,stages,marks,transfer,slow,longTasks,device,shading=[]}=report;
  const byId=new Map(objects.map(o=>[o.id,o]));
  const stageTotals=new Map();
  const groups=new Map();
  const stores=new Map();
  for(const o of objects){
    const kind=o.renderTarget?'target':o.kind;
    const k=kind+' | '+role(o);
    const event=groups.get(k)||{kind,role:role(o),stores:0,upload:0,series:stages.map(()=>0)};
    event.stores++;event.upload+=o.cpu;
    groups.set(k,event);stores.set(o.id,event);
  }
  let last={total:0,retired:0,uploaded:0,at:0};
  for(const [index,s] of stages.entries()){
    let check=0;
    for(const [id,bytes] of s.items){
      stores.get(id).series[index]+=bytes;
      check+=bytes;
    }
    assert.equal(check,s.live);
    assert.equal(s.total-s.retired,s.live);
    const deltas=s.starts?.slice(1).map((v,i)=>v-s.starts[i])||[];
    const pending=slow.filter(e=>last.at<=e.start&&e.start<s.at);
    const tasks=longTasks.filter(e=>last.at<=e.start&&e.start<s.at);
    stageTotals.set(s.title,{
      title:s.title,tier:s.tier,w:s.w,h:s.h,at:s.at,live:s.live,peak:s.phasePeak,byKind:s.byKind,
      allocated:s.total-last.total,released:s.retired-last.retired,uploaded:s.uploaded-last.uploaded,
      setup:s.setup,draw:timer(s.cpu),query:timer(s.gpu),
      maxInterval:deltas.length?Math.max(...deltas):null,
      slowCalls:pending.length,slowMs:pending.reduce((v,e)=>v+e.ms,0),longTasks:tasks.length,
      worstLongTask:tasks.length?Math.max(...tasks.map(e=>e.ms)):null,
      programs:s.programs,linked:s.linked,
      tileModes:s.tileModes,settleMs:s.settleMs,afterSwap:s.afterSwap
    });
    last=s;
  }
  const all=[...groups.values()].map(v=>({...v,max:Math.max(...v.series)})).sort((a,b)=>b.max-a.max);
  assert.equal(all.reduce((s,o)=>s+o.upload,0),last.uploaded);
  for(const [index,s] of stages.entries()){
    assert.equal(all.reduce((sum,o)=>sum+o.series[index],0),s.live);
  }
  const net=new Map(),network=row(net,'All');
  for(const file of transfer){
    resource(network,file);
    const category=gi.test(file.url)?'Baked lighting':'/'+file.url.split('/')[1];
    resource(row(net,category),file);
  }
  const top=objects.map(o=>{
    const bytes=Math.max(o.last||0,o.bytes);
    return {id:o.id,bytes,upload:o.cpu,created:o.created,disposed:o.dead,
      role:role(o),label:o.url||o.label,shape:shape(o)};
  }).sort((a,b)=>b.bytes-a.bytes).slice(0,70);
  const waits=slow.map(e=>{
    const p=shading[e.pid],o=byId.get(e.id);
    return {...e,subject:o?.url||o?.label||p?.name||p?.roles?.[0]||p?.type,created:o?.created||p?.created};
  }).sort((a,b)=>b.ms-a.ms);
  const stalls={
    calls:waits.filter(w=>w.ms>=50),
    tasks:longTasks.filter(w=>w.ms>=50),
    intervals:(report.jank||[]).filter(w=>w.ms>=50),
    draws:[...stageTotals.values()].filter(r=>r.draw.worst>=50||r.setup>=50)
      .map(s=>({stage:s.title,setup:s.setup,worst:s.draw.worst}))
  };
  const tiles=objects.filter(o=>role(o)==='Terrain detail').map(o=>({
    url:o.url||o.terrainTile,source:o.source,format:o.format,bytes:Math.max(o.bytes,o.last||0),writes:o.updates,
    created:o.created,disposed:o.dead,
    costs:o.costs,decodes:report.decodes?.filter(item=>item.url===o.url&&item.stage===o.created&&
      (o.source==='HTMLImageElement'||o.source==='ImageBitmap'))
  }));
  const maps=objects.filter(o=>o.kind==='texture'&&(gi.test(o.url)||packed(o)));
  const plates={
    count:maps.filter(o=>o.bytes>0).length,
    live:maps.reduce((s,o)=>s+o.bytes,0),
    upload:maps.reduce((s,o)=>s+o.cpu,0),
    writes:maps.reduce((s,o)=>s+o.updates,0),
    webp:net.get('Baked lighting')?.encoded||0
  };
  const i3=stages.filter(s=>s.title.startsWith('Setting ')&&s.tier===3);
  const steady=stages.filter(s=>s.title.startsWith('Setting ')&&s.tier===device.settings.tier);
  const change=a=>a.length>1?a.at(-1).live-a[0].live:null;
  return {
    profile:report.profile,device,marks,network,plates,terrain:report.terrain,peak:last.peak,upload:last.uploaded,
    repeatQ3:change(i3),repeatBase:change(steady),stages:[...stageTotals.values()],
    groups:all,assets:top,requests:Object.fromEntries(net),tiles,stalls,waits
  };
}

export function display(report){
  const mib=n=>n==null?null:Number((n/MiB).toFixed(2));
  const ms=n=>Number.isFinite(n)?Number(n.toFixed(1)):null;
  console.table(report.stages.map(s=>({
    stage:s.title,liveMiB:mib(s.live),peakMiB:mib(s.peak),uploadMiB:mib(s.uploaded),
    tiles:s.tileModes?.[0],setupMs:ms(s.setup),firstMs:ms(s.draw.first),laterMs:ms(s.draw.lateMedian),
    queryMs:ms(s.query.first),programs:s.programs
  })));
  console.log('Response bodies',mib(report.network.encoded),'MiB, GI plates',mib(report.plates.live),'MiB');
  if(report.repeatBase!==null)console.log('Repeat Q3/base deltas',mib(report.repeatQ3),mib(report.repeatBase),'MiB');
  if(report.tiles.length)console.table(report.tiles.map(o=>({
    asset:o.url,source:o.source,format:o.format,MiB:mib(o.bytes),decodeMs:ms(o.decodes?.[0]?.ms),
    uploadMs:ms((o.costs?.texSubImage2D||o.costs?.compressedTexSubImage2D||o.costs?.compressedTexImage2D)?.ms)
  })));
  console.log('Calls ≥50 ms',report.stalls?.calls.length||0);
}
async function from(path){
  const source=JSON.parse(await readFile(path,'utf8'));
  return source.objects?summarize(source):source;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [a,b]=process.argv.slice(2);
  if(!a)throw Error('Pass a JSON capture and optionally a comparison capture');
  const current=await from(a);
  display(current);
  if(b){
    const next=await from(b);
    const mib=n=>n==null?null:Number((n/MiB).toFixed(2));
    assert.equal(current.profile,next.profile,'Compare runs of the same device profile');
    const titles=new Set([...current.stages,...next.stages].map(s=>s.title));
    const rows=Array.from(titles,title=>{
      const s=current.stages.find(v=>v.title===title),t=next.stages.find(v=>v.title===title);
      return {stage:title,beforeMiB:mib(s?.live),afterMiB:mib(t?.live),differenceMiB:s&&t?mib(t.live-s.live):null};
    });
    console.table(rows);
    if(current.terrain&&next.terrain){
      assert.deepEqual(next.terrain,current.terrain,'Terrain texel content changed');
      const levels=current.terrain.reduce((sum,v)=>sum+v.digest.length,0);
      console.log(levels,'terrain mip levels match byte for byte');
    }
    console.log('GI delta',mib(next.plates.live-current.plates.live),'MiB, body delta',mib(next.network.encoded-current.network.encoded),'MiB');
  }
}

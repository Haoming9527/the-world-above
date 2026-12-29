// Compare a served site with the local production distribution. This makes
// requests only for named build products, with no cookies or login state.
// Record any mismatches and all HTTP errors before deciding the result.
import {createHash} from 'node:crypto';
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {dirname,join,relative,resolve,sep,extname} from 'node:path';
import {preview} from 'vite';
import assert from 'node:assert/strict';

const root=resolve(process.env.DIST||'dist');
const out=resolve(process.argv[2]||'../scratch/release/assets.json');
const keys=(await readdir(root,{withFileTypes:true,recursive:true})).filter(e=>e.isFile())
  .map(e=>relative(root,join(e.parentPath,e.name)).split(sep).join('/')).sort();
assert.ok(keys.includes('index.html')&&keys.some(k=>k.endsWith('.js')));
const types={'.js':/^(application|text)\/(javascript|ecmascript)$/i,
  '.css':/^text\/css$/i,'.html':/^text\/html$/i,'.wasm':/^application\/wasm$/i};
const hash=data=>createHash('sha256').update(data).digest('hex');
let server;
const report={entries:[],bytes:0,files:keys.length,errors:[]};
try{
  let url=process.env.WORLD_URL;
  if(!url){
    server=await preview({configFile:false,build:{outDir:root},
      preview:{host:'127.0.0.1',port:0,open:false}});
    url='http://127.0.0.1:'+server.httpServer.address().port+'/';
  }
  const base=new URL('./',url);
  assert.ok(!base.username&&!base.password&&['http:','https:'].includes(base.protocol));
  report.site=base.href;
  let next=0;
  async function get(key){
    const local=await readFile(join(root,key));
    const expected=hash(local);
    const path=key==='index.html'?'':key.split('/').map(encodeURIComponent).join('/');
    const entry={key,expected,size:local.length};
    report.entries.push(entry);
    const url=new URL(path,base);
    const res=await fetch(url,{credentials:'omit',redirect:'manual',signal:AbortSignal.timeout(90000)});
    entry.status=res.status;
    if(!res.ok){
      await res.body?.cancel();
      throw Error('HTTP '+res.status);
    }
    entry.type=(res.headers.get('content-type')||'').split(';')[0].trim();
    const bytes=Buffer.from(await res.arrayBuffer());
    entry.received=bytes.length;report.bytes+=bytes.length;
    entry.sha256=hash(bytes);
    assert.equal(entry.sha256,entry.expected,'Served bytes differ');
    const mime=types[extname(key)];
    if(mime)assert.match(entry.type,mime);
  }
  async function readNext(){
    while(next<keys.length){
      const key=keys[next++];
      try{await get(key)}
      catch(e){report.errors.push({key,error:e.message.slice(0,220)})}
    }
  }
  await Promise.all(Array.from({length:4},readNext));
  report.entries.sort((a,b)=>a.key.localeCompare(b.key));
  report.ok=report.entries.length-report.errors.length;
  await mkdir(dirname(out),{recursive:true});
  await writeFile(out,JSON.stringify(report,null,2)+'\n');
  console.log(report.site,report.ok+'/'+keys.length,'files matched,',report.bytes,'served bytes');
  if(report.errors.length){
    console.log(report.errors.slice(0,8));
    throw Error('Failed file checks: '+report.errors.length);
  }
}finally{await server?.close()}

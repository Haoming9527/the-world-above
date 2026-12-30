// Run from the project directory with a development server on WORLD_URL.
import {launch} from '../../tests/browser.mjs';
import {mkdir,open,writeFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const output=resolve(process.argv[2]||'../private/peninsula/field');
const origin=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const divisor=Number(process.env.DIVISOR||1);
const houses=process.env.HOUSES==='1';
const yard=process.env.YARD==='1';
const strand=process.env.STRAND==='1';
if(strand)assert(!houses&&!yard,'Export one district at a time');
assert.ok(Number.isInteger(divisor)&&divisor>0&&divisor<10);
assert.ok(['127.0.0.1','[::1]','localhost'].includes(new URL(origin).hostname),'Offline export requires a local server');
await mkdir(output,{recursive:true});
const {browser,page,errors}=await launch({url:null,width:880,height:500});
const files={};
try{
  if(strand){
    // The solve depends only on construction and albedo. Supplying a
    // neutral slab here permits regeneration with no previous cache.
    const {gzipSync}=await import('node:zlib');
    const {width,height}= (await import('../../src/land/estate/yards/strand/boundary.js')).reach;
    const slab=Buffer.alloc(8+width*height*6);
    slab.write('BRI1');slab.writeUInt16LE(width,4);slab.writeUInt16LE(height,6);
    await page.route('**/estate/basin.bin*',route=>route.fulfill({
      contentType:'application/octet-stream',body:gzipSync(slab)
    }));
    await page.route('**/src/land/estate/yards/strand/houses.js*',async route=>{
      const response=await route.fetch(),source=await response.text(),anchor='const cull=details(b.parts);';
      assert.ok(source.includes(anchor),'Changed shop compaction API');
      const near='const nearby=details(plant.parts);';
      assert.ok(source.includes(near),'Changed waterworks compaction API');
      const body=source.replace(anchor,'const cull=()=>{};')
        .replace(near,'globalThis.filterHouse=plant; const nearby=()=>{};');
      await route.fulfill({response,body});
    });
  }
  if(strand)await page.route('**/src/land/estate/yards/index.js*',async route=>{
    const response=await route.fetch(),source=await response.text(),anchor='attach(grid);';
    assert.ok(source.includes(anchor),'Changed city assembly API');
    await route.fulfill({response,body:source.replace(anchor,'globalThis.northPlots=grid;'+anchor)});
  });
  if(houses)await page.route('**/src/quarter/residents.js*',async route=>{
    const response=await route.fetch(),source=await response.text(),anchor='K.commit();';
    assert.ok(source.includes(anchor),'Changed residents assembly API');
    const body="import {residentialParts} from '/src/peninsula/boxes.js';\n"+source.replace(anchor,anchor+`
      {
        const parts=[],items=residentialParts(K);
        const matrices=new Float32Array(items.reduce((n,p)=>n+p.matrices.length,0));
        for(const {mesh,matrices:batch,...item} of items){
          parts.push({...item,name:mesh.name,lamp:!!mesh.material.userData.lantern});
          matrices.set(batch,16*item.first);
        }
        globalThis.penHouses={parts,matrices};
      }
    `);
    await route.fulfill({response,body});
  });
  // Observe placement before per-frame culling, LOD and shadow batching.
  for(const [file,name,geo,species] of [
    ['grove','local','shapes','id'],['pear','sphere','geometry',"'orchard'"]
  ]){
    await page.route('**/src/'+file+'/index.js*',async route=>{
      const response=await route.fetch(),source=await response.text();
      const anchor='const bounds=family.'+name+'.clone().applyMatrix4(m)';
      assert.ok(source.includes(anchor),'Changed '+file+' placement API');
      const body=source.replace(anchor,`
        if(${strand?'position.x> -78&&position.x<626&&position.z> -818&&position.z< -72':'Math.abs(position.x)<350&&Math.abs(position.z)<307'})
          (globalThis.penCanopy??=[]).push({
            geo:family.${geo}[1],matrix:m.clone(),photo:maps.sprigs,species:${species}
          });
        `+anchor);
      await route.fulfill({response,body});
    });
  }
  // The intake and lido swap their index buffers. The flower hall and
  // Falling Minute instead append two far index lists to the near range.
  // Save each complete near range once, before the first camera cull.
  for(const [file,mark,range] of [
    ['intake/works','this.parts.push(','g.index.array'],
    ['flowers/packed','k.out.add(mesh)','g.index.array.subarray(0,n)']
  ]){
    await page.route('**/src/'+file+'.js*',async route=>{
      const response=await route.fetch(),source=await response.text();
      assert.ok(source.includes(mark),'Changed detail indices in '+file);
      const body=source.replace(mark,';(globalThis.penIndices??=new WeakMap()).set(mesh,'+range+');'+mark);
      await route.fulfill({response,body});
    });
  }
  await page.goto(new URL('?freeze&q=2&trace=1',origin).href,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.app,{},{timeout:60000});
  console.time('snapshot');
  const meta=await page.evaluate(async ([n,square,strand])=>{
    const site=strand?(await import('/scripts/estate/strand/light/collect.js')).strand(app,n):null;
    return (await import('/scripts/peninsula/collect.js')).collect(app,n,square,site);
  },[divisor,yard,strand]);
  console.timeEnd('snapshot');
  if(errors.length)throw Error(errors.join('\n'));
  console.log({triangles:meta.count,emitters:meta.lights,energy:meta.energy,points:meta.points,displays:meta.displays.length,plants:meta.plants});
  console.table(meta.layout.concat(meta.yard??[]).map(({name,w,h,count,measured})=>({name,w,h,count,measured})));
  await writeFile(output+'/world.json',JSON.stringify(meta));
  if(houses||strand)assert.ok(meta.houses?.length,'No residential boxes captured');
  for(const key of ['tri','receivers',...(houses||strand?['houses']:[]),...(yard?['yard']:[])])files[key]=await open(output+'/'+key+'.bin','w');
  // A full snapshot can exceed one gigabyte. Transfer it in bounded local
  // blobs so Chromium copies the native data to disk without encoding it
  // as JSON. No binary payload is sent to the server or out of the browser
  // session. The temporary Playwright download is deleted after each block.
  console.time('transfer');
  const sizes=await page.evaluate(()=>Object.fromEntries(
    Object.entries(window.penExport).map(([key,data])=>[key,data.byteLength])));
  const block=192*1024*1024;
  for(const [key,file] of Object.entries(files)){
    for(let from=0;from<sizes[key];from+=block){
      const size=Math.min(block,sizes[key]-from);
      const [download,url]=await Promise.all([
        page.waitForEvent('download',{timeout:30000}),
        page.evaluate(({key,from,size})=>{
          const data=window.penExport[key];
          const view=new Uint8Array(data.buffer,data.byteOffset+from,size);
          const blob=new Blob([view],{type:'application/octet-stream'});
          const a=document.createElement('a');
          a.href=URL.createObjectURL(blob);a.download=key+'.bin';
          document.body.append(a);a.click();a.remove();
          return a.href;
        },{key,from,size})
      ]);
      try{
        const path=await download.path();
        await file.writeFile(createReadStream(path,{highWaterMark:1024*1024}));
        assert.equal((await file.stat()).size,from+size);
      }finally{
        await download.delete();
        await page.evaluate(url=>URL.revokeObjectURL(url),url);
      }
    }
  }
  console.timeEnd('transfer');
  assert.equal((await files.tri.stat()).size,meta.count*60);
  assert.equal((await files.receivers.stat()).size,meta.points*24);
  if(houses)assert.equal((await files.houses.stat()).size,meta.houses.reduce((n,r)=>n+r.count,0)*64);
  if(yard)assert.equal((await files.yard.stat()).size,meta.yard.count*24);
  if(errors.length)throw Error(errors.join('\n'));
}finally{
  for(const file of Object.values(files))await file.close();
  await browser.close();
}

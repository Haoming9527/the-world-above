// Hold the running camera, clock and contacts fixed. Alternate full and
// clipped geometry and compare the actual device image and linear plate.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {HalfFloatType} from 'three';
import {launch} from './browser.mjs';
import {rng} from '../src/base/space.js';
import {installDepthReader} from './aperture-depth.mjs';
import {installFrameProbe} from './raw-frame.mjs';

const directory=resolve(process.argv[2]||'../work/openings');
const defaults=JSON.parse(process.argv[3]||'{}');
const {width=1920,height=1080,dpr=1,touch=false,q=2,hours=[6.3,11.8,17.7,22.3],
  ids=null,profile=false,plate=true,options={},warm=3,shift=[0,0],live=true,random=0,ring=0,seed=65552,fallback=false,depth=false,fov=null}=defaults;
const views={
  bed:[],
  edge:[-2.028,1.666,-.105,-.017,1.55],
  panes:[-1.859,2.45,-.186,.057,1.61,{slide:0,front:1,gather:1}],
  wall:[-3.53,.506,-.618,.043,1.53,{gather:.47}],
  right:[3.162,-.826,.824,-.056,1.502],
  ceiling:[.255,1.834,-.209,.858,1.587,{front:1}],
  low:[-.885,1.777,-.015,-.185,.18],
  high:[1.235,2.468,.16,-.353,2.683],
  rail:[-.201,-1.559,-.063,.017,1.584,{slide:1}],
  approach:[.067,-3.351,.036,-.221,1.636,{slide:1}],
  track:[.097,-3.628,-.076,.047,1.61,{slide:1}],
  balcony:[.132,-4.535,-.064,.141,1.598,{slide:1}],
  east:[3.052,-1.877,2.689,-.063,1.61,{front:.47}],
  entry:[.095,-2.575,Math.PI,.004,1.654,{front:1}],
  bath:[-2.69,3.665,3.16,-.195,1.595,{front:1,bath:1}],
  corner:[.115,3.499,1.354,.092,1.331,{front:1,bath:1}],
  upper:[.123,3.713,-2.739,.15,1.658,{front:1}],
  hallway:[.225,5.046,-.149,.295,1.622,{front:1}],
  square:[-.282,.339,-.212,.232,1.61,{},0]
};
const inspect=ids?ids.map(id=>[id,views[id]]):Object.entries(views);
const rand=rng(seed);
for(let i=0;i<random;i++){
  const x=rand(-4.027,4.027),z=rand(-3.41,3.985),h=rand(.207,2.794);
  const yaw=i%3===0?Math.atan2(x-.21,z-4.23):Math.atan2(x,z+4.27);
  inspect.push(['p'+i,[x,z,yaw+rand(-.97,.97),rand(-.727,.717),h,{
    bath:rand(0,1),front:i%2?1:rand(.05,.98),slide:rand(0,1),gather:rand(0,1)}]]);
}
// Rotate through every bearing while repeatedly crossing the guarded
// boundaries and changing the apparent width of both openings.
for(let i=0;i<ring;i++){
  const a=2*Math.PI*i/ring;
  inspect.push(['ring'+i,[4.15*Math.sin(2*a),.23+3.98*Math.cos(3*a),4*a,1.18*Math.sin(4*a),
    1.5+1.38*Math.sin(5*a),{bath:1,front:1,slide:1,gather:.5+.5*Math.sin(a)}]]);
}
await mkdir(directory,{recursive:true});
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const url=base+'?freeze&q='+q;
const {page,browser,errors}=await launch({url:fallback?null:url,width,height,dpr,touch});
try{
  if(fallback){
    await page.addInitScript(()=>{
      const p=WebGL2RenderingContext.prototype,get=p.getExtension;
      p.getExtension=function(name){return name==='EXT_clip_control'?null:get.call(this,name)};
    });
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForFunction(()=>window.app,{},{timeout:60000});
  }
  await page.evaluate(installFrameProbe);
  if(depth)await page.evaluate(installDepthReader);
  const report=await page.evaluate(({profile,plate,hours,inspect,options,half,warm,shift,live,depth,fov})=>{
    const {camera,home,scene,renderer:r,portals,user,time,view}=app;
    const gl=r.getContext(),sight=portals.sight;
    const initial={...home.state};
    Object.assign(sight,options);
    if(live){app.settings.freeze=false;app.settings.adaptive=false;app.display.resize()}
    if(fov){camera.fov=fov;camera.updateProjectionMatrix()}
    camera.projectionMatrix.elements[8]+=shift[0];camera.projectionMatrix.elements[9]+=shift[1];
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    Object.assign(time,{meter:true,snap:true,freeze:true,elapsed:1.625});
    app.quay.light.pause(true);
    const restore=r.renderBufferDirect;
    let audit=null;
    if(profile)r.renderBufferDirect=function(c,w,g,m,o,...rest){
      const a=r.info.render,p=a.calls,f=a.triangles;
      const v=restore.call(this,c,w,g,m,o,...rest);
      if(audit&&c===camera&&w===scene&&a.calls>p){
        let root=o;
        while(root.parent&&root.parent!==scene)root=root.parent;
        const shape=o.isInstancedMesh?'i':g.isInstancedBufferGeometry?'g':'m';
        const kind=shape+(o.frustumCulled?'c':'a');
        const key=[root.name||root.id,kind,o.name||m.name||''].join(' / ');
        const row=audit[key]??={n:0,f:0};
        row.n+=a.calls-p;row.f+=a.triangles-f;
      }
      return v;
    };
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const tw=view.target.width,th=view.target.height;
    const buffer=()=>new Uint8Array(w*h*4);
    const rb=()=>view.target.texture.type===half?new Uint16Array(tw*th*4):new Uint8Array(tw*th*4);
    const first=buffer(),second=buffer(),u=plate?rb():null,v=plate?rb():null;
    const bytes=()=>new Uint8Array(tw*th*4);
    const mapA=depth?bytes():null,mapB=depth?bytes():null;
    const readDepth=depth?window.depthReader(view.target):null;
    function compareDepth(a,b,control=null){
      const x=new Uint32Array(a.buffer),y=new Uint32Array(b.buffer);
      const z=control&&new Uint32Array(control.buffer);
      let changed=0,peak=0,unstable=0,repeatable=0,at=null;
      for(let i=0;i<x.length;i++){
        if(z&&x[i]!==z[i])unstable++;
        if(x[i]===y[i])continue;
        changed++;if(z&&x[i]===z[i])repeatable++;
        const n=Math.abs(x[i]-y[i]);
        if(n>peak){peak=n;at=[i%tw,th-1-Math.floor(i/tw)]}
      }
      return {changed,peak,at,repeatable,unstable};
    }
    let third,aux,mapC;
    function digest(a,b,n){
      let max=0,pixels=0,count=0,at=null,err=0;
      for(let i=0;i<a.length;i+=4){
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
        if(!d)continue;
        pixels++;count+=d;err+=d*d;
        if(d>max){max=d;at=[(i>>2)%n,Math.floor((a.length-i-1)/(4*n))]}
      }
      return {pixels,max,count,at,rms:Math.sqrt(err/(a.length/4))};
    }
    function sample(cut,screen,raw,map){
      sight.enabled=cut;
      window.drawForwardFrame(raw);
      if(screen)gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,screen);
      const stats={calls:r.info.render.calls,tris:r.info.render.triangles,objects:sight.count,
        tiles:portals.hills.count,mask:portals.stats.mask};
      if(map)readDepth(map);
      return stats;
    }
    const rows=[],profiles={};
    for(const hour of hours){
      time.hour=hour;
      for(const [id,p] of inspect){
        if(!p.length)user.reset();
        else user.pose([p[0],p[6]??54,p[1]],p[2],p[3],p[4]);
        Object.assign(home.state,initial,p[5]||{});
        // Populate any cubemap faces, rail histories or shadow resources
        // before switching the primary geometric selection.
        for(let i=0;i<warm;i++){sample(false);sample(true)}
        const probes=profile&&hour===hours[0]?(profiles[id]={}):null;
        if(probes)audit=probes.whole={};
        const a=sample(false,first,u,mapA);
        if(probes)audit=probes.clipped={};
        const b=sample(true,second,v,mapB);
        audit=null;
        const rgb=digest(first,second,w),hdr=plate?digest(u,v,tw):null;
        let surfaces=depth?compareDepth(mapA,mapB):null;
        if(rgb.pixels||hdr?.pixels||surfaces?.changed){
          third??=buffer();if(plate)aux??=rb();
          if(depth)mapC??=bytes();
          sample(false,third,aux,mapC);
          if(depth)surfaces=compareDepth(mapA,mapB,mapC);
          rgb.control=digest(first,third,w);rgb.repeat=digest(third,second,w);
          if(plate){hdr.control=digest(u,aux,tw);hdr.repeat=digest(aux,v,tw)}
        }
        rows.push({hour,id,pose:p,a,b,rgb,hdr,surfaces});
      }
    }
    r.renderBufferDirect=restore;
    return {rows,profiles,gl:gl.getError(),w,h,tw,th,msaa:view.target.samples,reverse:r.capabilities.reversedDepthBuffer,fov:camera.fov,shift,live,
      check:[first.some(x=>x>1),!plate||u.some(x=>x>1)]};
  },{profile,plate,hours,inspect,options,half:HalfFloatType,warm,shift,live,depth,fov});
  const file=resolve(directory,'report.json');
  await writeFile(file,JSON.stringify({width,height,touch,dpr,q,errors,...report}));
  const rows=report.rows;
  const failed=rows.filter(x=>x.rgb.max>1||x.rgb.rms>.007||x.surfaces?.repeatable>0);
  console.table(rows.filter(x=>x.hour===hours[0]).map(({id,a,b})=>({
    id,whole:a.calls,clipped:b.calls,objects:b.objects,tiles:a.tiles-b.tiles,faces:a.tris-b.tris
  })));
  console.log(rows.length+' comparisons, '+rows.filter(x=>x.rgb.pixels).length+' with any RGB difference, '+
    rows.filter(x=>x.hdr?.pixels).length+' with any raw RGB difference');
  if(depth)console.log(rows.reduce((n,r)=>n+r.surfaces.changed,0)+' resolved depth differences');
  if(failed.length)console.log(failed.slice(0,3));
  assert.deepEqual(report.check,[true,true]);assert.equal(report.gl,0);assert.deepEqual(errors,[]);
  if(fallback){
    assert.equal(report.reverse,false);
    for(const row of rows)assert.deepEqual(row.b,row.a,'Logarithmic depth '+row.id);
  }
  assert.equal(failed.length,0);
}finally{await browser.close()}

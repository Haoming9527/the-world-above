// Runs in the page's main world before Three.js obtains a context.
// Follow explicit WebGL stores, including allocations hidden inside closures.
// Keep object keys weak. The diagnostic must never keep a GL handle alive.
export function installLedger({slowMs=5}={}){
  const imageURL=new WeakMap(),sources=new WeakMap(),blobPath=new Map();
  const createURL=URL.createObjectURL;
  URL.createObjectURL=function(source){
    const result=createURL.call(this,source);
    const url=imageURL.get(source);
    if(url)blobPath.set(result,url);
    return result;
  };
  const records=new Map(),handles=new WeakMap(),states=new WeakMap(),longTasks=[],slow=[],warnings=new Set();
  const kinds=['texture','renderbuffer','buffer'];
  const programs=new WeakMap(),shaders=new WeakMap(),shading=[];
  const counters={texture:0,renderbuffer:0,buffer:0};
  const stages=[],marks=[],decodes=[],jank=[];
  let running=true,lastRAF=0,previousPhase='boot';
  function noteFrame(){
    const t=now();
    if(lastRAF&&t-lastRAF>=50)jank.push({start:lastRAF,ms:t-lastRAF,stage:previousPhase});
    lastRAF=t;previousPhase=current;
    if(running)requestAnimationFrame(noteFrame);
  }
  requestAnimationFrame(noteFrame);
  let current='boot',next=1,live=0,peak=0,phasePeak=0,total=0,uploaded=0,retired=0;
  let contextLoss=0,sequence=0;
  const now=()=>performance.now();
  performance.setResourceTimingBufferSize(8192);
  if(typeof PerformanceObserver==='function'&&PerformanceObserver.supportedEntryTypes?.includes('longtask')){
    const observer=new PerformanceObserver(list=>{
      for(const t of list.getEntries())longTasks.push({start:t.startTime,ms:t.duration});
    });
    observer.observe({type:'longtask',buffered:true});
  }
  function pathname(url){
    if(!url||url.startsWith('data:'))return '';
    if(url.startsWith('blob:'))return blobPath.get(url)||'';
    try{return new URL(url,location.href).pathname}catch{return ''}
  }
  function urlOf(o){
    if(!o||typeof o!=='object')return '';
    if(imageURL.has(o))return imageURL.get(o);
    if(ArrayBuffer.isView(o)&&imageURL.has(o.buffer))return imageURL.get(o.buffer);
    const url=pathname(o.currentSrc||o.src||o.url);
    if(!ArrayBuffer.isView(o))imageURL.set(o,url);
    return url;
  }
  // The light loader briefly swaps HTMLImageElement for an ImageBitmap,
  // then releases the bitmap. Preserve its original URL before the swap.
  if(typeof createImageBitmap==='function'){
    const original=globalThis.createImageBitmap;
    globalThis.createImageBitmap=function(...args){
      const url=urlOf(args[0]),start=now();
      return original.apply(this,args).then(image=>{
        if(url){
          imageURL.set(image,url);
          decodes.push({url,start,ms:now()-start,stage:current,method:'createImageBitmap'});
        }
        return image;
      });
    };
  }
  const decode=HTMLImageElement.prototype.decode;
  if(decode)HTMLImageElement.prototype.decode=function(){
    const url=urlOf(this),start=now();
    return decode.call(this).then(result=>{
      if(url)decodes.push({url,start,ms:now()-start,stage:current,method:'decode'});
      return result;
    });
  };
  const blob=Response.prototype.blob;
  Response.prototype.blob=function(){
    const url=pathname(this.url);
    return blob.call(this).then(b=>{if(url)imageURL.set(b,url);return b});
  };
  for(const owner of [Response,Blob]){
    const read=owner.prototype.arrayBuffer;
    owner.prototype.arrayBuffer=function(){
      const url=urlOf(this);
      return read.call(this).then(bytes=>{if(url)imageURL.set(bytes,url);return bytes});
    };
  }
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
    const url=urlOf(source);
    if(url){
      const old=imageURL.get(this.canvas);
      imageURL.set(this.canvas,old===undefined||old===url?url:'');
    }
    return draw.call(this,source,...args);
  };
  function row(kind,handle,gl){
    if(!handle)return;
    const r={id:next++,kind,bytes:0,cpu:0,updates:0,created:current,context:state(gl).id};
    if(kind==='texture')r.levels=new Map();
    if(kind==='framebuffer')r.attach=new Map();
    if(kind==='vertexArray')r.element=null;
    records.set(r.id,r);handles.set(handle,r);
    return r;
  }
  function state(gl){
    if(states.has(gl))return states.get(gl);
    const s={id:++sequence,unit:gl.TEXTURE0,tex:new Map(),buffer:new Map(),vao:null,rb:null,fb:null};
    states.set(gl,s);
    gl.canvas?.addEventListener('webglcontextlost',()=>contextLoss++);
    return s;
  }
  function size(r,value){
    if(!r||value===r.bytes)return;
    if(!Number.isFinite(value)||value<0){
      warnings.add('Invalid '+r?.kind+' allocation '+value);
      return;
    }
    const d=value-r.bytes;
    if(d>0)total+=d;
    else retired-=d;
    r.bytes=value;
    counters[r.kind]+=d;
    live+=d;
    peak=Math.max(peak,live);
    phasePeak=Math.max(phasePeak,live);
  }
  function release(handle){
    const r=handle&&handles.get(handle);
    if(!r||r.dead)return;
    r.dead=current;r.last=r.bytes;
    size(r,0);r.levels?.clear();r.attach?.clear();
  }
  function cpu(r,n,o){
    if(!r||!n)return;
    r.cpu+=n;r.updates++;uploaded+=n;
    if(o&&typeof o==='object'){
      const url=urlOf(o);
      if(url)r.url=url;
      if(r.kind==='texture')r.source=o.constructor?.name;
      if(ArrayBuffer.isView(o)){
        let set=sources.get(o);
        if(!set)sources.set(o,set=new Set());
        set.add(r);
      }
    }
  }
  function label(r,name,rank=1){
    if(r&&name&&(!r.label||(r.rank||0)<rank||(r.label.startsWith('unnamed target')&&!name.startsWith('unnamed target')&&rank>=4))){
      r.label=String(name).slice(0,172);r.rank=rank;
    }
  }
  function saveSlow(start,method,duration,r,parameter){
    if(duration>=slowMs)slow.push({stage:current,start,method,ms:duration,id:r?.id,pid:r?.pid,parameter});
  }
  const proto=WebGL2RenderingContext.prototype;
  const enums=new Map(),units=new Map(),channels=new Map(),typeBytes=new Map(),packed=new Map(),blocks=new Map();
  function format(set,n,names){
    for(const word of names.split(' ')){
      const v=proto[word];
      if(v!==undefined){set.set(v,n);enums.set(v,word)}
    }
  }
  format(units,1,'R8 R8_SNORM R8UI R8I STENCIL_INDEX8');
  format(units,2,'RG8 RG8_SNORM RG8UI RG8I R16UI R16I R16F RGBA4 RGB5_A1 RGB565 DEPTH_COMPONENT16');
  format(units,3,'RGB8 SRGB8 RGB8_SNORM RGB8UI RGB8I');
  format(units,4,'RGBA8 SRGB8_ALPHA8 RGBA8_SNORM RGBA8UI RGBA8I RGB10_A2 RGB10_A2UI R11F_G11F_B10F RGB9_E5 R32F R32UI R32I RG16F RG16UI RG16I DEPTH_COMPONENT24 DEPTH_COMPONENT32F DEPTH24_STENCIL8 DEPTH_STENCIL');
  format(units,6,'RGB16F RGB16I RGB16UI');
  format(units,8,'RGBA16F RGBA16I RGBA16UI RG32F RG32I RG32UI DEPTH32F_STENCIL8');
  format(units,12,'RGB32F RGB32I RGB32UI');
  format(units,16,'RGBA32F RGBA32I RGBA32UI');
  format(channels,1,'RED RED_INTEGER LUMINANCE ALPHA DEPTH_COMPONENT');
  format(channels,2,'RG RG_INTEGER LUMINANCE_ALPHA');
  format(channels,3,'RGB RGB_INTEGER');
  format(channels,4,'RGBA RGBA_INTEGER');
  format(typeBytes,1,'UNSIGNED_BYTE BYTE');
  format(typeBytes,2,'HALF_FLOAT SHORT UNSIGNED_SHORT');
  format(typeBytes,4,'FLOAT INT UNSIGNED_INT');
  format(packed,2,'UNSIGNED_SHORT_5_6_5 UNSIGNED_SHORT_4_4_4_4 UNSIGNED_SHORT_5_5_5_1');
  format(packed,4,'UNSIGNED_INT_2_10_10_10_REV UNSIGNED_INT_10F_11F_11F_REV UNSIGNED_INT_5_9_9_9_REV UNSIGNED_INT_24_8');
  format(packed,8,'FLOAT_32_UNSIGNED_INT_24_8_REV');
  const name=value=>enums.get(value)||'0x'+Number(value).toString(16);
  function stride(format,type){
    if(packed.has(type))return packed.get(type);
    if(channels.has(format)&&typeBytes.has(type))return channels.get(format)*typeBytes.get(type);
    warnings.add('Unknown transfer format '+name(format)+' / '+name(type));
    return 0;
  }
  // Optional compressed payloads. Unknown formats are reported, never
  // silently charged as RGBA8.
  function storage(w,h,d,internal,type){
    if(units.has(internal))return w*h*d*units.get(internal);
    if(channels.has(internal))return w*h*d*stride(internal,type);
    if(blocks.has(internal)){
      const [bw,bh,bytes]=blocks.get(internal);
      return Math.ceil(w/bw)*Math.ceil(h/bh)*d*bytes;
    }
    warnings.add('Unknown storage format '+name(internal));
    return 0;
  }
  const textureKey=(s,t)=>s.unit*65536+((t>=0x8515&&t<=0x851a)?proto.TEXTURE_CUBE_MAP:t);
  const tex=(s,t)=>s.tex.get(textureKey(s,t));
  function level(r,target,i,w,h,d,format,type){
    if(!r)return;
    const key=target*100+i,old=r.levels.get(key)||0;
    const bytes=storage(w,h,d,format,type);
    r.levels.set(key,bytes);
    if(!i)Object.assign(r,{w,h,d,format:name(format),internal:format,type});
    size(r,r.bytes+bytes-old);
  }
  function chain(r,target,n,w,h,d,format,type,first=0){
    if(!r)return;
    // GLsizei converts a fractional JS level count to an integer on entry.
    n=Math.trunc(n);
    const cube=target===proto.TEXTURE_CUBE_MAP;
    r.faces=cube?6:1;
    for(let i=first;i<n;i++)for(let f=0;f<r.faces;f++){
      level(r,cube?0x8515+f:target,i,Math.max(1,w>>i),Math.max(1,h>>i),
        target===proto.TEXTURE_3D?Math.max(1,d>>i):d,format,type);
    }
    r.mips=n;
  }
  // Bind tracking is intentionally outside the timed GL calls. It adds
  // some scripting cost, so these timings diagnose large stalls only.
  function wrap(k,after,timed=true){
    const fn=proto[k];
    if(!fn){warnings.add('Missing '+k);return}
    proto[k]=function(...a){
      const t=timed?now():0;
      const out=fn.apply(this,a);
      const elapsed=timed?now()-t:0;
      const r=after?.(state(this),a,out,this);
      if(timed)saveSlow(t,k,elapsed,r,k==='getProgramParameter'?a[1]:undefined);
      if(timed&&r?.kind==='texture'){
        const sample=(r.costs??={})[k]??={count:0,ms:0,max:0};
        sample.count++;sample.ms+=elapsed;sample.max=Math.max(sample.max,elapsed);
      }
      return out;
    };
  }
  // Insist on real extension enums. S3TC in sRGB and linear colour
  // spaces uses separate enums, but the same 4 by 4 block layout.
  wrap('getExtension',(s,[ext],value)=>{
    if(!value||!/compressed_texture|texture_compression/i.test(ext))return;
    const keys=new Set([...Object.keys(value),...Object.getOwnPropertyNames(Object.getPrototypeOf(value))]);
    for(const key of keys){
      if(!key.startsWith('COMPRESSED_'))continue;
      const code=value[key];
      enums.set(code,key);
      const astc=key.match(/_ASTC_(\d+)x(\d+)_/);
      if(astc)blocks.set(code,[Number(astc[1]),Number(astc[2]),16]);
      else if(/S3TC|BPTC|RGTC|EAC|ETC/.test(key)){
        const small=/DXT1|RGTC1|ETC1|R11_EAC|PUNCHTHROUGH|RGB8_ETC2/.test(key);
        blocks.set(code,[4,4,small?8:16]);
      }
    }
  },false);
  for(const kind of ['texture','buffer','renderbuffer','framebuffer','vertexArray']){
    const suffix=kind[0].toUpperCase()+kind.slice(1);
    wrap('create'+suffix,(s,a,o,g)=>row(kind,o,g),false);
    wrap('delete'+suffix,(s,[o])=>release(o),false);
  }
  wrap('activeTexture',(s,[v])=>{s.unit=v},false);
  wrap('bindTexture',(s,[t,x])=>{s.tex.set(textureKey(s,t),handles.get(x))},false);
  wrap('bindRenderbuffer',(s,[t,x])=>{s.rb=handles.get(x)},false);
  wrap('bindFramebuffer',(s,[t,x])=>{
    if(t!==proto.READ_FRAMEBUFFER)s.fb=handles.get(x);
  },false);
  for(const method of ['framebufferTexture2D','framebufferRenderbuffer','framebufferTextureLayer']){
    wrap(method,(s,a)=>{
      const index=method==='framebufferTextureLayer'?2:3;
      if(s.fb&&a[0]!==proto.READ_FRAMEBUFFER)s.fb.attach.set(a[1],handles.get(a[index]));
    },false);
  }
  wrap('texStorage2D',(s,[t,n,f,w,h])=>{
    const r=tex(s,t);
    chain(r,t,n,w,h,1,f);
    if(r)r.immutable=true;
    return r;
  });
  wrap('texStorage3D',(s,[t,n,f,w,h,d])=>{
    const r=tex(s,t);
    chain(r,t,n,w,h,d,f);
    if(r)r.immutable=true;
    return r;
  });
  wrap('generateMipmap',(s,[t])=>{
    const r=tex(s,t);
    if(!r?.immutable&&r?.w){
      const n=1+Math.floor(Math.log2(Math.max(r.w,r.h,t===proto.TEXTURE_3D?r.d:1)));
      chain(r,t,n,r.w,r.h,r.d,r.internal,r.type,1);
    }
    return r;
  });
  wrap('copyTexImage2D',(s,[t,n,f,x,y,w,h])=>{
    const r=tex(s,t);level(r,t,n,w,h,1,f,proto.UNSIGNED_BYTE);return r;
  });
  for(const d3 of [false,true])for(const sub of [false,true]){
    const method='tex'+(sub?'Sub':'')+'Image'+(d3?'3D':'2D');
    wrap(method,(s,a)=>{
      const [t,n]=a,r=tex(s,t);
      const small=!d3&&a.length===(sub?7:6);
      const index=small?(sub?4:3):(d3?(sub?8:7):6);
      const format=a[index],type=a[index+1],source=a[index+2];
      const wi=sub?(d3?5:4):3;
      const w=small?(source?.videoWidth||source?.naturalWidth||source?.width||0):a[wi];
      const h=small?(source?.videoHeight||source?.naturalHeight||source?.height||0):a[wi+1];
      const d=d3?a[wi+2]:1;
      if(!sub)level(r,t,n,w,h,d,a[2],type);
      if(source!=null&&typeof source!=='number')cpu(r,w*h*d*stride(format,type),source);
      return r;
    });
    wrap('compressedTex'+(sub?'Sub':'')+'Image'+(d3?'3D':'2D'),(s,a)=>{
      const [t,n]=a,r=tex(s,t),i=sub?(d3?5:4):3;
      const w=a[i],h=a[i+1],d=d3?a[i+2]:1;
      const fmt=sub?a[i+(d3?3:2)]:a[2];
      if(!sub)level(r,t,n,w,h,d,fmt);
      const source=a[i+(d3?4:3)];
      if(typeof source!=='number')cpu(r,storage(w,h,d,fmt),source);
      return r;
    });
  }
  for(const samples of [false,true]){
    wrap(samples?'renderbufferStorageMultisample':'renderbufferStorage',(s,a)=>{
      const r=s.rb,i=samples?2:1,f=a[i],w=a[i+1],h=a[i+2],n=samples?Math.max(a[1],1):1;
      if(r){
        Object.assign(r,{format:name(f),w,h,samples:n});
        size(r,storage(w,h,1,f)*n);
      }
      return r;
    });
  }
  wrap('bindVertexArray',(s,[o])=>{s.vao=handles.get(o)},false);
  function bindBuffer(s,t,o){
    const r=handles.get(o);
    if(t===proto.ELEMENT_ARRAY_BUFFER&&s.vao)s.vao.element=r;
    else s.buffer.set(t,r);
    if(r&&!r.format)r.format=t===proto.ELEMENT_ARRAY_BUFFER?'indices':t===proto.ARRAY_BUFFER?'vertices':'target '+name(t);
  }
  wrap('bindBuffer',(s,[t,o])=>bindBuffer(s,t,o),false);
  for(const k of ['bindBufferBase','bindBufferRange'])wrap(k,(s,[t,i,o])=>bindBuffer(s,t,o),false);
  for(const sub of [false,true]){
    wrap(sub?'bufferSubData':'bufferData',(s,a)=>{
      const t=a[0],r=t===proto.ELEMENT_ARRAY_BUFFER&&s.vao?s.vao.element:s.buffer.get(t);
      const input=a[sub?2:1];
      if(typeof input==='number')size(r,input);
      else if(input){
        const unit=input.BYTES_PER_ELEMENT||1;
        const bytes=a[4]?a[4]*unit:input.byteLength-(a[3]||0)*unit;
        if(!sub)size(r,bytes);
        cpu(r,bytes,input);
      }
      return r;
    });
  }
  wrap('createProgram',(s,a,o)=>{
    const p={pid:shading.length,created:current};
    programs.set(o,p);shading.push(p);
  },false);
  wrap('shaderSource',(s,[shader,source])=>{
    const type=source.match(/^#define SHADER_TYPE[ \t]+(.*)$/m)?.[1];
    const name=source.match(/^#define SHADER_NAME[ \t]+(.*)$/m)?.[1];
    const samplers=Array.from(source.matchAll(/uniform\s+\w*sampler\w+\s+(\w+)/g),x=>x[1]).slice(0,36);
    shaders.set(shader,{type,name,samplers});
  },false);
  wrap('attachShader',(s,[o,shader])=>{
    const p=programs.get(o),v=shaders.get(shader);
    if(!p||!v)return;
    v.pid=p.pid;
    p.type=v.type||p.type;
    p.name=v.name||p.name;
    p.samplers=[...new Set([...(p.samplers||[]),...v.samplers])];
  },false);
  for(const key of ['linkProgram','getProgramInfoLog','getProgramParameter','getActiveUniform','getActiveAttrib']){
    wrap(key,(s,[o])=>{
      const p=programs.get(o);
      if(key==='getProgramInfoLog'&&p&&!p.checked)p.checked=current;
      return p;
    });
  }
  for(const key of ['compileShader','getShaderInfoLog'])wrap(key,(s,[shader])=>shaders.get(shader));
  for(const key of ['readPixels','fenceSync','clientWaitSync','flush'])wrap(key);
  function checkpoint(title,extra={}){
    const out={title,at:now(),live,byKind:{...counters},peak,phasePeak,total,retired,uploaded,...extra};
    if(live<0||total-retired!==live)throw Error('Allocation counters lost balance');
    return out;
  }
  function begin(name){current=name;phasePeak=live}
  function sample(title,extra={}){
    const items=[];
    for(const r of records.values())if(r.bytes)items.push([r.id,r.bytes]);
    stages.push({...checkpoint(title,extra),items});
  }
  function describeTarget(renderer,target,hint){
    if(!target||!renderer.properties.has(target))return;
    const props=renderer.properties.get(target);
    hint=target.texture?.name||hint||'unnamed target';
    const identify=(o,what)=>{
      if(Array.isArray(o)){for(const v of o)identify(v,what);return}
      const r=handles.get(o);
      if(!r)return;
      label(r,hint+' '+what,5);
      if(r.kind==='framebuffer'){
        for(const [slot,part] of r.attach){
          label(part,hint+(slot===proto.COLOR_ATTACHMENT0?' colour':' depth'),4);
        }
      }
    };
    for(const [key,value] of Object.entries(props)){
      if(key.startsWith('__webgl'))identify(value,key.slice(7));
    }
    for(const t of [...(target.textures||[]),target.depthTexture]){
      if(t&&renderer.properties.has(t)){
        const r=handles.get(renderer.properties.get(t).__webglTexture);
        if(r){r.renderTarget=true;label(r,hint+(t.isDepthTexture?' depth':' colour'),6)}
      }
    }
  }
  // Recover role labels using Three's live mesh attributes and uniforms.
  // Unnamed render targets and orphaned stores remain in the totals.
  function describe(app){
    const {renderer,scene}=app;
    const seen=new WeakSet(),geometrySeen=new WeakSet(),mats=new WeakSet();
    const roots=new Map();
    const group=(o,key)=>{if(o?.isObject3D)roots.set(o,key)};
    group(app.home?.room,'Apartment');
    group(app.ward?.group,'Quayside');
    group(app.quay?.root,'Gallery');
    group(app.intake?.group,'Intake');
    group(app.civic?.group,'District');
    group(app.transit?.group,'Trains');
    group(app.tracks?.group,'Guideway');
    group(app.woods?.group,'Vegetation');
    group(app.herbs?.group,'Vegetation');
    group(app.land?.ground?.group,'Terrain');
    group(app.land?.city?.group,'Cities');
    group(app.land?.ceiling?.group,'Ceiling');
    group(app.crowd?.group,'Residents');
    for(const k of ['archive','workshop','grafts','cafe']){
      const s=app.ward?.market?.[k]||app.ward?.[k];
      group(s?.room,'Shops');group(s?.group,'Shops');
    }
    const texName=(t,name)=>{
      if(!t?.isTexture||!renderer.properties.has(t))return;
      const r=handles.get(renderer.properties.get(t).__webglTexture);
      if(!r)return;
      if(t.isRenderTargetTexture||t.isDepthTexture)r.renderTarget=true;
      // Reading a released static sign can paint a new canvas. The upload
      // already recorded any source URL, so inspect only plain data here.
      const url=t.isCanvasTexture?urlOf(Object.getOwnPropertyDescriptor(t.source,'data')?.value):urlOf(t.image);
      if(url&&!r.url)r.url=url;
      label(r,t.name||name,t.name?7:4);
    };
    const material=(m,hint)=>{
      if(!m||mats.has(m))return;
      mats.add(m);
      const prefix=(m.name||hint).slice(0,90);
      const variants=renderer.properties.has(m)?renderer.properties.get(m).programs:null;
      if(variants)for(const code of variants.values()){
        const program=programs.get(code.program);
        if(program){
          const roles=program.roles??=[];
          const role=hint+' / '+m.type;
          if(roles.length<6&&!roles.includes(role))roles.push(role);
        }
      }
      for(const [k,v] of Object.entries(m))if(v?.isTexture)texName(v,prefix+' '+k);
      const u=m.uniforms||(renderer.properties.has(m)?renderer.properties.get(m).uniforms:null);
      if(u)for(const [k,v] of Object.entries(u))texName(v?.value,prefix+' '+k);
    };
    const attr=(a,hint)=>{
      const data=a?.array;
      if(!data)return;
      for(const r of sources.get(data)||[])label(r,hint,2);
    };
    const visible=(node,root='')=>{
      const title=roots.get(node)||root||node.name;
      const g=node.geometry,m=node.material;
      const hint=[title,node.name||g?.name||m?.name||node.type].filter(Boolean).join(' / ').slice(0,108);
      if(g&&!geometrySeen.has(g)){
        geometrySeen.add(g);
        attr(g.index,hint+' / index');
        for(const [key,a] of Object.entries(g.attributes))attr(a,hint+' / '+key);
      }
      if(node.isInstancedMesh){
        attr(node.instanceMatrix,hint+' / instances');
        attr(node.instanceColor,hint+' / tint');
      }
      if(Array.isArray(m))for(const v of m)material(v,hint);
      else material(m,hint);
      if(node.customDepthMaterial)material(node.customDepthMaterial,hint);
      for(const c of node.children)visible(c,title);
    };
    for(const part of app.land?.ground?.parts||[]){
      const t=part.u.uTile.value;
      if(!t||t===app.land.ground.uniforms.uLand.value||!renderer.properties.has(t))continue;
      const r=handles.get(renderer.properties.get(t).__webglTexture);
      if(r){
        r.terrainTile='land-'+part.i+part.j;
        if(t.name?.startsWith('/geography/land-'))r.url=t.name;
      }
    }
    describeTarget(renderer,app.view?.target,'view.target');
    for(const c of scene.children)visible(c);
    for(const c of app.shadows?.scene?.children||[])visible(c,'District solar pass');
    const walk=(v,path,depth)=>{
      if(!v||typeof v!=='object'||seen.has(v)||depth>5)return;
      seen.add(v);
      if(v.isRenderTarget){describeTarget(renderer,v,path);return}
      if(v.isTexture){texName(v,path);return}
      if(v.isMaterial){material(v,path);return}
      if(v.isObject3D||ArrayBuffer.isView(v)||v instanceof Node||v instanceof Map||v instanceof Set)return;
      if(Array.isArray(v)&&v.length>20)return;
      const proto=Object.getPrototypeOf(v);
      if(proto!==Object.prototype&&proto!==Array.prototype&&proto!==null)return;
      for(const [k,value] of Object.entries(v)){
        if(['network','matrix','renderer','app','scene','children','stock','parts'].includes(k))continue;
        walk(value,path+'.'+k,depth+1);
      }
    };
    for(const k of ['view','shadows','indirect','studio','reflection','clouds','windows','yard','land','quay','woods','tracks','fleet','intake'])walk(app[k],k,0);
    describeTarget(renderer,app.sun?.key?.shadow?.map,'sun.shadow');
    for(const r of records.values()){
      if(r.kind!=='framebuffer'||r.dead)continue;
      const owner=[...r.attach.values()].find(a=>a?.label);
      for(const a of r.attach.values()){
        if(!a)continue;
        a.renderTarget=true;
        if(owner)label(a,owner.label+' attachment',3);
      }
    }
  }
  function finish(){
    running=false;
    const exported=[];
    for(const r of records.values()){
      if(!kinds.includes(r.kind))continue;
      const {levels,internal,type,rank,...data}=r;
      exported.push(data);
    }
    const transfer=['navigation','resource'].flatMap(type=>performance.getEntriesByType(type))
      .filter(entry=>!entry.name.startsWith('blob:')).map(entry=>({
      url:pathname(entry.name),start:entry.startTime,end:entry.responseEnd,
      transfer:entry.transferSize,encoded:entry.encodedBodySize,decoded:entry.decodedBodySize,kind:entry.initiatorType
    })).filter(entry=>entry.url);
    const measures=performance.getEntriesByType('mark')
      .filter(o=>o.name.startsWith('bench.')).map(o=>({name:o.name,at:o.startTime}));
    return {stages,marks,measures,objects:exported,transfer,shading,decodes,jank,longTasks,slow,contextLoss,warnings:[...warnings]};
  }
  const note=console.info;
  console.info=function(...args){
    if(['assets ready','compiled','first frame submitted'].includes(args[0]))marks.push(checkpoint(args[0]));
    return note.apply(this,args);
  };
  globalThis.__worldBudget={begin,sample,finish,describe,checkpoint};
  Object.defineProperty(globalThis,'app',{
    configurable:true,set(value){
      Object.defineProperty(this,'app',{configurable:true,enumerable:true,writable:true,value});
      const {renderer,settings}=value;
      const {memory,programs,render}=renderer.info;
      sample('First draw',{w:renderer.domElement.width,h:renderer.domElement.height,tier:settings.tier,
        calls:render.calls,triangles:render.triangles,programs:programs.length,
        textures:memory.textures,geometries:memory.geometries});
      begin('Initial streaming');
      // Associate the render targets that are still private to a pass.
      const setTarget=renderer.setRenderTarget;
      const tagged=new WeakMap();
      renderer.setRenderTarget=function(t,...args){
        const result=setTarget.call(this,t,...args);
        if(t&&renderer.properties.has(t)){
          const fb=renderer.properties.get(t).__webglFramebuffer;
          if(fb&&tagged.get(t)!==fb){tagged.set(t,fb);describeTarget(renderer,t,t.texture?.name)}
        }
        return result;
      };
    }
  });
}

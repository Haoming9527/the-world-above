// Deliberately separate from timing runs. Tracking an uploaded GL handle and
// reading every mip back through a framebuffer force synchronization.
export function installReadback({fail}) {
  // Independent control inventory. Include the two shared illustrations
  // left with the native loader as well as the accelerated sources.
  const inventory=[
    /^\/light\/(?:compact\/)?fold\.webp$/,
    /^\/(?:workshop\/stock-small|cafe\/(?:signs-small|kiln|awning))\.webp$/,
    /^\/(?:lido\/(?:pebbles(?:-n)?|faience-r|vine-n)|plummet\/pine1c)\.webp$/,
    /^\/(?:residents\/(?:compact\/)?(?:cloth|weave)|geography\/(?:land|cover|horizon))\.(?:webp|jpg)$/,
    /^\/(?:botany\/(?:compact\/)?(?:garden|garden-nr|sill|sill-nr)|grove\/(?:compact\/)?sprigs)\.(?:webp|jpg)$/,
    /^\/(?:surfaces|fieldmats)\/[a-z0-9]+-c\.webp$/,
    /^\/(?:visitor\/(?:plumage|relief)|archive\/(?:compact\/)?folio|cafe\/signs|workshop\/stock)\.(?:webp|jpg)$/,
    /^\/(?:atelier\/print|estate\/privet|library\/press|plummet\/dial|flowers\/press|scope\/marks-c)\.(?:webp|jpg)$/,
    /^\/sky\/shelter(?:-small)?\.webp$/,
    /^\/breakfast\/(?:relief|colour|index|snyder|compact\/snyder)\.(?:webp|jpg)$/,
    /^\/(?:grafts\/(?:compact\/)?register|archive\/(?:compact\/)?bindings|understory\/(?:compact|herbarium|(?:compact\/)?ears))\.webp$/,
    /^\/(?:grafts\/(?:boat|bench|bench-n|bark|bark-n|bloom|bloom-n|pot|pot-n)|archive\/notices|workshop\/powder(?:-[nr])?|civic\/(?:n|rm|c|paving)|riparian\/(?:stone|mineral))\.webp$/,
    /^\/cafe\/(?:sand|harvest|sand-n|harvest-n|kiln-n|copper|copper-n|copper-rm)\.webp$/
  ];
  const watch=path=>inventory.some(re=>re.test(path));
  const paths=new WeakMap(),urlPath=new Map(),managed=new WeakSet(),live=new Set();
  const stores=new WeakMap(),images=new Map(),samples=[],fallback=[];
  let peak=0,sum=0;
  performance.setResourceTimingBufferSize(4096);
  // The optional negative test intercepts only the fetch acceleration.
  // Native Image downloads must still reach the server and succeed.
  if(fail){
    const get=window.fetch;
    window.fetch=function(url,...args){
      if(String(url).endsWith('/register.webp')){
        fallback.push(['fetch',url]);
        return Promise.reject(new Error('Fetch unavailable'));
      }
      return get.call(this,url,...args);
    };
  }
  const blob=Response.prototype.blob;
  Response.prototype.blob=async function(){
    const source=await blob.call(this);
    paths.set(source,new URL(this.url,location.href).pathname);
    return source;
  };
  const create=URL.createObjectURL;
  URL.createObjectURL=function(source){
    const url=create.call(this,source),path=paths.get(source);
    if(path){urlPath.set(url,path);managed.add(source)}
    return url;
  };
  const pathOf=source=>source instanceof HTMLImageElement?
    urlPath.get(source.src)??new URL(source.src,location.href).pathname:paths.get(source);
  const decode=window.createImageBitmap;
  if(decode)window.createImageBitmap=async function(source,...args){
    const path=pathOf(source);
    if(fail&&managed.has(source)&&/^\/(archive|residents)\//.test(path)){
      fallback.push(['decode',path]);
      throw Error('Bitmap unavailable');
    }
    const bitmap=await decode.call(this,source,...args);
    if(path)paths.set(bitmap,path);
    if(managed.has(source)){
      live.add(bitmap);
      const bytes=bitmap.width*bitmap.height*4;
      sum+=bytes;peak=Math.max(peak,sum);
      samples.push([window.__profile?.where,path,sum]);
      const close=bitmap.close;
      bitmap.close=function(){
        if(live.delete(this))sum-=bytes;
        return close.call(this);
      };
    }
    return bitmap;
  };
  const proto=WebGL2RenderingContext.prototype;
  function after(name,handler){
    const f=proto[name];
    proto[name]=function(...args){
      const out=f.apply(this,args);
      handler.apply(this,args);
      return out;
    };
  }
  after('texStorage2D',function(target,levels,format,w,h){
    // WebIDL converts fractional log2 arguments to GLsizei.
    if(target===this.TEXTURE_2D)
      stores.set(this.getParameter(this.TEXTURE_BINDING_2D),{levels:Math.trunc(levels),w,h,format});
  });
  after('texSubImage2D',function(target,level,...args){
    if(target!==this.TEXTURE_2D||level!==0)return;
    const source=args.at(-1),path=pathOf(source);
    if(!path||!watch(path))return;
    const texture=this.getParameter(this.TEXTURE_BINDING_2D),data=stores.get(texture);
    // Faience stores two linear channels. RGBA readback supplies blue zero and opaque alpha.
    if(data&&[this.RG8,this.RGBA8,this.SRGB8_ALPHA8].includes(data.format))
      images.set(texture,{...data,path,bm:typeof ImageBitmap==='function'&&source instanceof ImageBitmap});
  });
  window.__checkUploads=gl=>{
    const records=[],last=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    const fb=gl.createFramebuffer();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);
    try{
      for(const [texture,data] of images){
        if(!gl.isTexture(texture))continue;
        const {levels,w,h,path}=data,hashes=[];
        const raw=new Uint8Array(w*h*4),rgba=new Uint32Array(raw.buffer);
        for(let level=0;level<levels;level++){
          gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,level);
          if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
            throw Error('Incomplete '+path+' level '+level);
          const width=Math.max(1,w>>level),height=Math.max(1,h>>level);
          gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,raw);
          let a=2166136261,b=0;
          for(let i=0,n=width*height;i<n;i++){
            const x=rgba[i];a=Math.imul(a^x,16777619);b=(b+x)>>>0;
          }
          hashes.push([a>>>0,b]);
        }
        records.push({...data,hashes});
      }
    }finally{
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,last);
      gl.deleteFramebuffer(fb);
    }
    const error=gl.getError();
    if(error)throw Error('GL code '+error);
    const transfers=[];
    for(const entry of performance.getEntriesByType('resource')){
      if(!entry.name.startsWith(location.origin+'/'))continue;
      const path=new URL(entry.name).pathname;
      if(watch(path))transfers.push([path,entry.encodedBodySize,entry.transferSize]);
    }
    return {records,peak,sum,remaining:live.size,fallback,samples,transfers};
  };
}

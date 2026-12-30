// Evaluated by the browser fixture on the running district. Check the
// actual foot vertices against the two displaced terrain triangles. Keep
// this independent of the planting sampler and the fitting equations.
export async function groundContacts(){
  const {civic,land}=app;
  const {C,L,clamp,mix,smooth,toXYZ,toSHZ,upAt}=await import('/src/base/space.js');
  const {civicPlan}=await import('/src/civic/place.js');
  const {civicFrame,civicTap}=await import('/src/civic/index.js');
  const {jetPath}=await import('/src/civic/flow.js');
  const {survey}=land;
  const half=new Float32Array(65536);
  for(let k=0;k<half.length;k++){
    const exp=(k>>10)&31;
    half[k]=((k&32768)?-1:1)*2**(exp?exp-15:-14)*((exp?1:0)+(k&1023)/1024);
  }
  function bilinear(grid,x,y){
    const i=clamp(Math.floor(x),0,grid.w-2),j=clamp(Math.floor(y),0,grid.w-2);
    const n=grid.stride||grid.w,k=grid.pixelStride||1,a=i*k+j*n,b=a+n,t=grid.half;
    return mix(mix(half[t[a]],half[t[a+k]],x-i),mix(half[t[b]],half[t[b+k]],x-i),y-j);
  }
  function vertex(s,z,v){
    const r=Math.max(Math.abs(s),Math.abs(z));
    const high=r<768?bilinear(survey.quay,s+768,z+768):0;
    const low=r>672?bilinear(survey.land,(s/C+.5)*2048,(z/L+.5)*2048):0;
    return toXYZ(s,mix(high,low,smooth(672,768,r)),z,v);
  }
  const [A,B,D,n,up,q,p]=Array.from({length:7},()=>app.camera.position.clone());
  function gap(w){
    const {x:s,z}=toSHZ(w,q);
    // Descend the same quadtree as an eye directly beside the object.
    let tiles=2048;
    while(tiles<16384){
      const midS=(Math.floor(s*tiles/C)+.5)*C/tiles,midZ=(Math.floor(z*tiles/L)+.5)*L/tiles;
      if(Math.max(Math.abs(midS),Math.abs(midZ))>812||survey.height(midS,midZ)>15)break;
      tiles*=2;
    }
    const a=C/(16*tiles),b=L/(16*tiles);
    const i=Math.floor(s/a),j=Math.floor(z/b);
    vertex((i+1)*a,j*b,B);
    vertex(i*a,(j+1)*b,D);
    if(s/a-i+z/b-j>1)vertex((i+1)*a,(j+1)*b,A);
    else vertex(i*a,j*b,A);
    n.crossVectors(B.sub(A),D.sub(A));
    return 1000*n.dot(q.subVectors(w,A))/n.dot(upAt(s,up));
  }
  const contacts={};
  for(const mesh of civic.group.children){
    const [maker,key,tier]=mesh.name.split(' · ');
    if(maker!=='Aster Works'||tier!=='0'||!mesh.geometry)continue;
    const a=mesh.geometry.attributes.position,seen=new Set();
    const vertices=contacts[key]=[];
    for(let i=0;i<a.count;i++){
      if(Math.abs(a.getY(i))>.00001)continue;
      const x=a.getX(i),z=a.getZ(i);
      const id=5000*Math.round(x*1000)+Math.round(z*1000);
      if(seen.has(id))continue;
      seen.add(id);vertices.push([x,z]);
    }
  }
  const check=(sites,orchard=false)=>{
    let total=0,taps=0,maxMiss=0;
    let maxGap=-Infinity,maxBurial=0,maxLow=-Infinity,floating=0;
    const closest=civicFrame(sites[0]),m=closest.mat.clone();
    for(const site of sites){
      const frame=civicPlan([site]).bins[0].items[0];
      // The two Moon Room fixtures share its raised tangent floor. The
      // garden benches and courier are on the grass beside that floor.
      const plane=orchard&&site.h>.08?app.orchard.shed.f:site.frame;
      const pad=plane?.mat.clone().invert();
      let count=0,low=Infinity;
      for(const part of frame.parts){
        m.fromArray(part.mat);
        for(const [x,z] of contacts[part.key]){
          p.set(x,0,z).applyMatrix4(m);
          const delta=pad?1000*p.applyMatrix4(pad).y:gap(p);
          low=Math.min(low,delta);
          maxGap=Math.max(maxGap,delta);maxBurial=Math.max(maxBurial,-delta);
          ++count;
        }
      }
      if(!count)throw Error('Missing support samples for '+site.kind);
      if(site.kind==='fountain'){
        const {impact}=jetPath(site);
        ++taps;
        maxMiss=Math.max(maxMiss,Math.hypot(impact.x-civicTap.drain[0],impact.z-civicTap.drain[2])*1000);
      }
      total+=count;maxLow=Math.max(maxLow,low);
      if(low>10)++floating;
    }
    return {sites:sites.length,total,taps,maxMiss,maxGap,maxBurial,maxLow,floating};
  };
  const plates=new Set(land.city.amenities);
  const estate=civic.sites.filter(x=>plates.has(x)&&!x.frame);
  if(!estate.length)return null;
  // Copies omit their private installation record, recreating raw placement.
  const initial=check(estate.map(site=>({...site})));
  const final=check(estate);
  const garden=new Set(app.orchard?.streetSites||[]);
  const fixed=civic.sites.filter(x=>x.frame&&!garden.has(x));
  const decks=fixed.length?check(fixed):null;
  const orchard=garden.size?check([...garden],true):null;
  const terrain=land.ground?.parts?.[0]?.mesh?.material?.vertexShader;
  return {initial,final,decks,orchard,manual:terrain?.includes('texelFetch(uDEM')};
}

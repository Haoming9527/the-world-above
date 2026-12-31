// Rasterize only occupied 8 m charts. A sample stores two signed
// distances, three material blends, traffic wear and a sky mask. Consecutive
// charts include identical shared edge samples for bilinear reconstruction.
// Packed values are unsigned 24-bit integers exact in highp float.
export const columns=90,rows=46,width=23;
export const tx=288,tz=544,cell=8;
// The high bits of each caster header hold a relative address in
// RGBA texels. Five low bits can name all 17 casters where the two
// busy terraces meet. The address and count still fit one float.
export const casterBits=5;
export function casterHeader(relative,count){
  if(relative<0||relative%4||relative>=4*(1<<(24-casterBits))||count<1||count>=1<<casterBits)
    throw Error('North strand ray index overflow');
  return relative/4*(1<<casterBits)+count;
}
const step=(width-1)/cell,size=width*width,words=2*size+2;
const ease=(a,b,v)=>{
  const t=Math.max(0,Math.min(1,(v-a)/(b-a)));
  return t*t*(3-2*t);
};
const sdf=(p,x,z)=>{
  const u=x-p.s,v=z-p.z;
  const a=Math.abs(p.c*u-p.si*v)-.5*p.w+p.r;
  const b=Math.abs(p.si*u+p.c*v)-.5*p.d+p.r;
  return (Math.min(a,b)>0?Math.sqrt(a*a+b*b):Math.max(a,b))-p.r;
};
const fixed=v=>Math.max(0,Math.min(4095,Math.round(2048+v*1024)));
function block(data,at,x,z,active,planes){
  // Every channel except shade starts at the maximum representable
  // distance. Restrict work to the measured extent of each surface.
  planes.fill(5);
  const cover=6*size,tread=7*size,quarry=8*size;
  planes.fill(0,cover,quarry);
  for(const p of active){
    if(p.parking?.remaining===0)continue;
    const spread=p.kind>7?4.72:p.kind>5?2.641:2.01;
    const a=.5*(Math.abs(p.c)*p.w+Math.abs(p.si)*p.d)+spread;
    const b=.5*(Math.abs(p.si)*p.w+Math.abs(p.c)*p.d)+spread;
    const left=Math.max(0,Math.ceil((p.s-a-x)*step));
    const right=Math.min(width-1,Math.floor((p.s+a-x)*step));
    const top=Math.max(0,Math.ceil((p.z-b-z)*step));
    const bottom=Math.min(width-1,Math.floor((p.z+b-z)*step));
    const layer=(p.kind<=1?0:p.kind<=2?1:p.kind<3?2:p.kind<=3?3:
      p.kind===3.5?8:p.kind<=5?4:p.kind<=7?5:6)*size;
    for(let k=top;k<=bottom;k++)for(let i=left;i<=right;i++){
      const index=layer+k*width+i;
      const d=sdf(p,x+i/step,z+k/step);
      if(layer<cover||layer===quarry){
        if(d<planes[index])planes[index]=d;
        if(p.tread){
          const radius=Math.min(p.r*.855,1.858);
          const wear=p.tread*(1-ease(.215*radius,radius,d+p.r));
          const slot=tread+k*width+i;
          planes[slot]=Math.max(planes[slot],wear);
        }
      }else if(d<4.711){
        const r=Math.max(0,d);
        const stray=(p.parking?.remaining??1)*(1-ease(2.24,4.71,r))*(p.kind>=100?.227*Math.exp(-.715*r):
          .391*Math.exp(-.962*r)+.313*Math.exp(-5.95*r));
        if(stray>planes[index])planes[index]=stray;
      }
    }
  }
  for(let i=0;i<size;i++){
    const lane=planes[i],square=planes[size+i],garden=planes[2*size+i];
    const edge=Math.min(lane,square,garden,planes[3*size+i]);
    const gardenBed=planes[4*size+i],riprap=planes[quarry+i];
    const bed=Math.min(gardenBed,riprap);
    const pitching=riprap<2&&riprap<gardenBed?64:0;
    const seal=planes[5*size+i];
    const shade=Math.max(planes[cover+i],seal<1.51?.236*Math.exp(-4.1*Math.max(0,seal)):0);
    const w=Math.round(31*(1-ease(-.756,1.127,lane)));
    const h=Math.round(15*(1-ease(-.213,.316,square)));
    // Gravel terminates against laid stone and brick. Older garden
    // trails sometimes cross a newer terrace to reach a side door.
    const g=Math.round(15*(1-ease(-.076,.339,garden))*ease(-.121,.143,Math.min(lane,square,planes[3*size+i])));
    data[at+i*2]=fixed(edge)+(fixed(bed)<<12);
    const wear=Math.round(15*planes[tread+i]);
    data[at+i*2+1]=Math.round(shade*63)+pitching+(w<<7)+(h<<12)+(g<<16)+(wear<<20);
  }
}

// A North Strand bay is also present in the distant solar occlusion
// records and the overlapping ground charts. Repaint just the affected
// tiles, preserving any shadow cast there by a neighbouring installation.
export function parkingShade(site,...panels){
  const state={remaining:1,tiles:new Map(),rays:[]};
  for(const p of panels)Object.defineProperty(p,'parking',{value:state});
  site.setVacancy=(fraction,map)=>{
    state.remaining=1-fraction*(site.kind==='rack'?.8:1);
    if(!map)return;
    const {data,width}=map.image;
    const planes=new Float32Array(size*9);
    for(const [at,{x,z,list}] of state.tiles){
      block(data,at,x,z,list,planes);
      // Three.js partial texture uploads must stay within a single row.
      for(let j=at;j<at+words;){
        const len=Math.min(at+words-j,4*width-j%(4*width));
        map.addUpdateRange(j,len);
        j+=len;
      }
    }
    for(const [at,weight] of state.rays){
      data[at+2]=weight*state.remaining;
      map.addUpdateRange(at,4);
    }
    map.needsUpdate=true;
  };
}

export function buildGrid(items){
  const n=columns*rows,chart=Array.from({length:n},()=>[]),rays=Array.from({length:n},()=>[]);
  let count=0,max=0,refs=0;
  for(const p of items){
    const cast=p.kind>=10||p.cast;
    const spread=cast?18.1:p.kind>7?4.72:2.641;
    const a=.5*(Math.abs(p.c)*p.w+Math.abs(p.si)*p.d)+spread;
    const b=.5*(Math.abs(p.si)*p.w+Math.abs(p.c)*p.d)+spread;
    const left=Math.max(0,Math.floor((p.s-a+tx)/cell)),right=Math.min(columns-1,Math.floor((p.s+a+tx)/cell));
    const top=Math.max(0,Math.floor((p.z-b+tz)/cell)),bottom=Math.min(rows-1,Math.floor((p.z+b+tz)/cell));
    for(let k=top;k<=bottom;k++)for(let i=left;i<=right;i++){
      const index=i+k*columns;
      const range=sdf(p,(i+.5)*cell-tx,(k+.5)*cell-tz)-cell*Math.SQRT1_2;
      if(cast&&range<=18.1)rays[index].push(p);
      if(range>(p.kind>7?4.72:2.641))continue;
      const list=chart[index];
      if(list.length===0)count++;
      list.push(p);max=Math.max(max,list.length);refs++;
    }
  }
  let shadows=0;
  for(const list of rays)shadows+=list.length;
  const memory=2*n+count*words+8*shadows;
  function pack(data,base){
    const planes=new Float32Array(size*9);
    let at=base+2*n;
    for(let i=0;i<n;i++)if(chart[i].length){
      data[base+i]=at;
      const x=cell*(i%columns)-tx,z=cell*Math.floor(i/columns)-tz,list=chart[i];
      block(data,at,x,z,list,planes);
      for(const p of list)p.parking?.tiles.set(at,{x,z,list});
      at+=words;
    }
    for(let i=0;i<n;i++)if(rays[i].length){
      const list=rays[i];
      data[base+n+i]=casterHeader(at-base,list.length);
      for(const p of list){
        data.set([p.s,p.z,p.c,p.si,.5*p.w,.5*p.d,p.cast||p.r,p.kind],at);
        p.parking?.rays.push([at+4,p.cast]);
        at+=8;
      }
    }
    if(at-base!==memory)throw Error('North strand address mismatch');
    return base+n;
  }
  return {memory,max,count,refs,shadows,pack};
}


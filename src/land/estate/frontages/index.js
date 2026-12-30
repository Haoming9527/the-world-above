import {courses} from './runs.js';

// The chart is laid out in metres on the unrolled ground, like the
// municipal streets. Each row is one connected extension to a right of
// way or to an occupied foundation. The coarser cell includes the whole
// filtering radius on either side of every edge.
export const columns=156,rows=86,step=16,x0=-1280,z0=-1696;
const cells=columns*rows;
export const albedo=[
  [.337,.306,.259], [.332,.157,.096], [.267,.253,.229],
  [.114,.109,.101], [.327,.268,.192], [.482,.445,.364]
];
export const notices=[
  ['Stone walk','tile'],['Brick court','tile'],['Loading yard','concrete'],
  ['Service drive','concrete'],['Gravel walk','gravel'],['Limestone court','tile']
].map(([title,surface])=>({title,surface,zone:'street'}));

export function surveyFrontages(){
  const raw=atob(courses),bytes=new Uint8Array(raw.length);
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
  if(bytes.length%12)throw Error('Truncated frontage survey');
  const view=new DataView(bytes.buffer);
  const count=bytes.length/12,bins=new Array(cells),records=new Float32Array(8*count);
  let refs=0,peak=0;
  for(let k=0;k<count;k++){
    const i=k*12,off=k*8;
    const x=view.getInt16(i,true)/16,z=view.getInt16(i+2,true)/16;
    const a=view.getInt16(i+4,true)*Math.PI/32768;
    const w=view.getUint16(i+6,true)/128,d=view.getUint16(i+8,true)/128;
    const c=Math.cos(a),s=Math.sin(a),coat=bytes[i+10],seed=bytes[i+11]/255;
    records[off]=x;records[off+1]=z;records[off+2]=c;records[off+3]=s;
    records[off+4]=w;records[off+5]=d;records[off+6]=coat;records[off+7]=seed;
    const halfX=w*Math.abs(c)+d*Math.abs(s)+4.1;
    const halfZ=w*Math.abs(s)+d*Math.abs(c)+4.1;
    const left=Math.floor((x-x0-halfX)/step),right=Math.floor((x-x0+halfX)/step);
    const top=Math.floor((z-z0-halfZ)/step),base=Math.floor((z-z0+halfZ)/step);
    if(left<0||right>=columns||top<0||base>=rows)throw Error('Extend the frontage survey');
    for(let j=top;j<=base;j++)for(let n=left;n<=right;n++){
      const slot=j*columns+n,list=bins[slot]??(bins[slot]=[]);
      list.push(k);refs++;
      peak=Math.max(peak,list.length);
    }
  }
  if(peak>=64||refs>=262144)throw Error('Frontage directory exceeds its page');
  const memory=cells+records.length+refs;
  return {memory,pack(data,head){
    const table=head+cells,links=table+records.length;
    if((table&3)!==0)throw Error('Unaligned frontage table');
    data.set(records,table);
    let n=0;
    for(let j=0;j<cells;j++){
      const addresses=bins[j];
      if(!addresses)continue;
      data[head+j]=n*64+addresses.length;
      for(const id of addresses)data[links+n++]=(table>>2)+id*2;
    }

    // Ground cover and the player's footfall query read the actual packed
    // dimensions and use the same priority at intersections as the shader.
    function sample(x,z,surface){
      const col=Math.floor((x-x0)/step),row=Math.floor((z-z0)/step);
      if(col<0||col>=columns||row<0||row>=rows)return surface?-1:Infinity;
      const line=data[head+row*columns+col];
      const begin=links+(line>>6),end=begin+(line&63);
      let best=Infinity,coat=-1;
      for(let j=begin;j<end;j++){
        const k=data[j]*4;
        const dx=x-data[k],dz=z-data[k+1],c=data[k+2],s=data[k+3];
        const v=s*dx+c*dz,w=data[k+4],h=data[k+5];
        const a=Math.abs(c*dx-s*dz)-w,b=Math.abs(v)-h;
        // Only the garden side of a gravel turnout has a radius.
        const r=data[k+6]===36&&v>0?Math.min(.399*w,.48*h,1.94):0;
        const d=Math.min(a,b)+r>0?Math.sqrt((a+r)**2+(b+r)**2)-r:Math.max(a,b);
        if(d<best){best=d;coat=data[k+6]&7}
      }
      return surface?(best<=0?coat:-1):best;
    }
    function clearance(x,z){return sample(x,z,false)}
    function at(x,z){return sample(x,z,true)}
    return {head,table,links,count,refs,peak,bytes:memory*4,albedo,at,clearance};
  }};
}

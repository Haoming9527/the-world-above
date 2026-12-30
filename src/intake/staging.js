import {BufferAttribute} from 'three';

// The four public buildings use the same assembly process in sequence.
// Append directly in the final vertex format. Reuse fixed pages between
// buildings instead of repeatedly growing arrays of JS numbers.
const width=1024;
const spare=[];
export class VertexStream{
  constructor(size,Type=Float32Array){
    this.size=size;
    this.Type=Type;
    this.length=0;
    this.pages=[];
  }
  push(x,y,z){
    const offset=this.length/this.size%width;
    if(!offset){
      const bytes=spare.pop()??new ArrayBuffer(width*3*4);
      this.page=new this.Type(bytes,0,this.size*width);
      this.pages.push(this.page);
    }
    const k=offset*this.size;
    this.page[k]=x;
    this.page[k+1]=y;
    if(this.size===3)this.page[k+2]=z;
    this.length+=this.size;
  }
  finish(){
    const data=new this.Type(this.length);
    let start=0;
    for(const page of this.pages){
      data.set(page.subarray(0,Math.min(page.length,data.length-start)),start);
      start+=page.length;
      spare.push(page.buffer);
    }
    this.pages.length=0;this.page=null;
    return new BufferAttribute(data,this.size,this.Type===Uint8Array);
  }
}
export function clearStaging(){spare.length=0}

// Keep triangle boundaries aligned with pages. Both detail levels are
// filtered in-place before copying the surviving elements to their VBO.
export class Triangles{
  length=0;
  pages=[];
  write(value){
    const i=this.length++%(width*3);
    if(!i){
      this.page=new Uint32Array(spare.pop()??new ArrayBuffer(width*3*4));
      this.pages.push(this.page);
    }
    this.page[i]=value;
  }
  push(...indices){
    for(let i=0;i<indices.length;i++)this.write(indices[i]);
  }
  tail(count){
    const start=this.length-count,output=new Uint32Array(count);
    for(let i=0;i<count;i++){
      const j=start+i;
      output[i]=this.pages[Math.floor(j/(width*3))][j%(width*3)];
    }
    return output;
  }
  finish(position,tolerance,wide=position.count>65535){
    const xyz=position.array;
    let total=0;
    for(let k=0;k<this.pages.length;k++){
      const page=this.pages[k];
      const end=Math.min(page.length,this.length-k*page.length);
      let n=0;
      for(let j=0;j<end;j+=3){
        const a=3*page[j],b=3*page[j+1],c=3*page[j+2];
        const x=xyz[b]-xyz[a],y=xyz[b+1]-xyz[a+1],z=xyz[b+2]-xyz[a+2];
        const u=xyz[c]-xyz[a],v=xyz[c+1]-xyz[a+1],w=xyz[c+2]-xyz[a+2];
        const i0=y*w-z*v,i1=z*u-x*w,i2=x*v-y*u;
        if(i0*i0+i1*i1+i2*i2<tolerance)continue;
        page[n++]=page[j];page[n++]=page[j+1];page[n++]=page[j+2];
      }
      total+=n;
      this.pages[k]=page.subarray(0,n);
    }
    const data=wide?new Uint32Array(total):new Uint16Array(total);
    let offset=0;
    for(const page of this.pages){
      data.set(page,offset);offset+=page.length;spare.push(page.buffer);
    }
    this.pages.length=0;this.page=null;
    return new BufferAttribute(data,1);
  }
}

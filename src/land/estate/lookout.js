import {C,R} from '../../base/space.js';

// Two candidate volumes for each of eight reflected bearings. The stored
// number is the address of the existing oriented block in the parcel map.
// Rebuild alongside the map so the transport exclusions apply everywhere.
const X=Float32Array.from({length:8},(_,j)=>Math.cos((j+.5)*Math.PI*.25));
const Z=Float32Array.from({length:8},(_,j)=>Math.sin((j+.5)*Math.PI*.25));
export function shortlist({table:t,count,visit},data,head){
  const best=new Float64Array(16);
  let self=0,x=0,z=0,r=0,level=0,base=0;
  function add(id){
    if(id===self)return;
    const k=12*id;
    let ds=t[k]-x;
    if(ds>C*.5)ds-=C;
    if(ds<-.5*C)ds+=C;
    const dx=ds*(1.-level/R),dz=t[k+1]-z;
    const w=t[k+2],d=t[k+3],c=t[k+4],s=t[k+5];
    const reach=r+w+d+75;
    if(dx*dx+dz*dz>reach*reach)return;
    const height=t[k+6]+t[k+7]-level;
    const weight=1/(1+.051*Math.max(-8,Math.min(30,height)));
    for(let j=0;j<8;j++){
      const A=X[j],B=Z[j];
      const ahead=dx*A+dz*B;
      if(ahead<1.)continue;
      const u=Math.abs(c*A-s*B),v=Math.abs(c*B+s*A);
      const start=ahead-u*w-v*d;
      if(start>75+r)continue;
      const side=Math.abs(dx*B-dz*A)-v*w-u*d;
      if(side>.326*ahead+.32*r)continue;
      // Projected frontage and apparent solid angle both matter. The
      // exact slab test in the fragment rejects corner false positives.
      const score=(Math.max(.1,start)+Math.max(0,side)*1.74)*weight;
      const at=j*2;
      if(score>=best[at+1])continue;
      if(score<best[at]){
        best[at+1]=best[at];data[base+at+1]=data[base+at];
        best[at]=score;data[base+at]=81920+3*id;
      }else{
        best[at+1]=score;data[base+at+1]=81920+3*id;
      }
    }
  }
  for(;self<count;self++){
    const k=self*12;
    if(!t[k+2])continue;
    x=t[k];z=t[k+1];r=Math.max(t[k+2],t[k+3]);level=t[k+6];
    base=head+16*self;best.fill(Infinity);
    visit(x,z,75+r,add);
  }
}


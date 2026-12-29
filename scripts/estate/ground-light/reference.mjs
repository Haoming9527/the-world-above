// Emit the same stepped, pitched and rounded estate volumes as the viewer.
// Export positions relative to each test neighbourhood to keep millimetre
// offsets away from the float32 precision limit of global coordinates.
import {Blocks,solid} from '../../../src/land/estate/blocks.js';
import {highRise,lowRise} from '../../../src/land/estate/landmarks.js';
import {estate,wall} from '../../../src/land/estate/plans.js';
import {assemble} from './site.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
const {survey,parcel}=assemble();
const R=2560;
function envelope(group,s0,z0) {
  const b=new Blocks();
  for(const id of group){
    const a=estate(survey,id);
    b.site(a.x,a.level,a.z,a.yaw,a.seed);
    (a.higher?highRise:lowRise)(b,a);
  }
  const output=[];
  for(const {profile,data} of b.batches.values()){
    const g=solid(profile),{position,uv,overhang}=g.attributes,index=g.index.array;
    for(let i=0;i<data.length;i+=20){
      const [s,e,z,q,W,H,D,rise,red,green,blue,,kind,dx,dz,foot]=data.slice(i,i+20);
      const az=(s-s0)/R,c=Math.cos(az),a=Math.sin(az),ca=Math.cos(q),sa=Math.sin(q);
      const points=[];
      for(let j=0;j<position.count;j++){
        const v=position.getY(j),ext=overhang.getX(j);
        let x=W*position.getX(j),y=v<.5?-foot:v>1.5?H+rise:v*H,lz=D*position.getZ(j);
        if(profile<0&&Math.abs(ext)>.5){
          const retreat=Math.min(W*.364,D*.534);
          x+=Math.sign(x)*(v>1.5&&profile===-2?-retreat:.263);
          lz+=Math.sign(lz)*.296;
          y+=-.018+.146*(ext>1.5?uv.getY(j):Number(ext>=0))-Math.abs(Math.sign(lz))*.592*rise/D;
        }
        const tangent=(x+dx)*ca+(lz+dz)*sa;
        const offset=y+e-R;
        points.push([c*tangent-a*offset,R+a*tangent+c*offset,z-z0-(x+dx)*sa+(lz+dz)*ca]);
      }
      // Effective material averaged over window openings and mouldings.
      const k=wall(kind)?.66:.88;
      for(let j=0;j<index.length;j+=3)
        output.push(...points[index[j]],...points[index[j+1]],...points[index[j+2]],Math.min(.89,red*k),Math.min(.89,green*k),Math.min(.89,blue*k),0,0,0);
    }
  }
  return output;
}

const destination=process.argv[2];
mkdirSync(destination,{recursive:true});
writeFileSync(destination+'/table.bin',parcel.table);
for(const [name,s0,z0] of [['shore',223,-356],['heights',411,-677],['ridge',-220,-401],['town',-595,1004]]){
  const group=[];
  parcel.visit(s0,z0,196,id=>group.push(id));
  const blocks=envelope(group,s0,z0),field=[],probes=[],soil=[];
  const dir=destination+'/'+name;
  const point=(s,z,y=survey.height(s,z))=>{
    const arc=(s-s0)/R;
    return [(R-y)*Math.sin(arc),R-(R-y)*Math.cos(arc),z-z0];
  };
  const write=(id,a)=>writeFileSync(dir+'-'+id+'.bin',new Float32Array(a));
  const N=108,d=3;
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){
    const s=s0+(i-N/2)*d,z=z0+(j-N/2)*d;
    const a=point(s,z),b=point(s+d,z),c=point(s+d,z+d),e=point(s,z+d);
    const ground=[.167,.176,.098,0,0,0];
    soil.push(...a,...b,...c,...ground,...a,...c,...e,...ground);
  }
  for(let i=-18;i<=18;i++)for(let j=-18;j<=18;j++){
    const s=s0+i*d,z=z0+j*d,y=survey.height(s,z);
    if(y<-.1)continue;
    let inside=false,nearest=1e6;
    parcel.visit(s,z,9,id=>{
      const t=parcel.table,k=id*12;
      const dx=(R-y)*Math.sin((s-t[k])/R),dz=z-t[k+1],co=t[k+4],si=t[k+5];
      const gap=Math.max(Math.abs(co*dx-si*dz)-t[k+2],Math.abs(si*dx+co*dz)-t[k+3]);
      nearest=Math.min(nearest,gap);
      if(gap<.059)inside=true;
    });
    if(inside)continue;
    const arc=(s-s0)/R;
    probes.push(...point(s,z,y+.012),-Math.sin(arc),Math.cos(arc),0);
    field.push({s,y,z,nearest});
  }
  write('samples',probes);write('blocks',blocks);write('all',blocks.concat(soil));
  writeFileSync(dir+'.json',JSON.stringify({s0,z0,group,field}));
  console.log(name,group.length,blocks.length/15,field.length);
}

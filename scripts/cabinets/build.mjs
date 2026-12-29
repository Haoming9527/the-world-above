// Run from the project root: node scripts/cabinets/build.mjs
import {writeFileSync,readFileSync,mkdirSync,renameSync,mkdtempSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as T from 'three';
import {build,names} from '../../src/quarter/cabinets/catalogue.js';

const args=process.argv.slice(2);
const root=fileURLToPath(new URL('../../',import.meta.url));
const temp=mkdtempSync(join(tmpdir(),'cabinets-'));
const check=args.includes('--check');
const spp=process.env.SAMPLES??'256';
const binary=process.env.BAKER??join(temp,'light');
const dst=join(root,'public/cabinets/');
const ints=a=>Buffer.from(Uint32Array.from(a).buffer);
function test(g){
  const p=g.getAttribute('position'),n=g.getAttribute('normal'),idx=g.index.array;
  const v=g.getAttribute('uv'),col=g.getAttribute('color'),ware=g.getAttribute('ware');
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),u=a.clone(),v1=a.clone(),v2=a.clone();
  let bad=0,deg=0;
  for(let i=0;i<p.count;i++){
    c.fromBufferAttribute(n,i);u.fromBufferAttribute(p,i);
    if(!(Math.abs(c.length()-1)<.001&&Number.isFinite(u.length()+v.getX(i)+v.getY(i)))||
      ware.getX(i)*255>12||!Number.isFinite(col.getX(i)))throw Error('invalid vertex '+i+' '+u.toArray());
    if(u.z>-.208||u.z< -1.238||Math.abs(u.x)>1.581||u.y<0||u.y>2.437)
      throw Error('outside the case at '+i+' '+u.toArray());
  }
  for(let i=0;i<idx.length;i+=3){
    a.fromBufferAttribute(p,idx[i]);b.fromBufferAttribute(p,idx[i+1]);c.fromBufferAttribute(p,idx[i+2]);
    u.fromBufferAttribute(n,idx[i]);v1.fromBufferAttribute(n,idx[i+1]);v2.fromBufferAttribute(n,idx[i+2]);
    u.add(v1).add(v2).normalize();
    b.sub(a).cross(c.sub(a));
    if(!(b.lengthSq()>1e-22))deg++;
    else if(b.normalize().dot(u)<-.005){
      if(bad<3)console.log('Reversed tri',i/3,idx[i],a.toArray().map(x=>x.toFixed(4)));
      bad++;
    }
  }
  if(deg||bad)console.warn('Geometry warning',{deg,bad});
  return {deg,bad};
}
try{
  mkdirSync(dst,{recursive:true});
  if(!check&&!process.env.BAKER)
    execFileSync(process.env.CXX||'g++',['-O3','-std=c++17','-ffp-contract=off','-fopenmp',join(root,'scripts/cabinets/light.cpp'),'-o',binary]);
  const chunks=[],counts=[];
  let vt=0,ft=0,faults=0;
  for(let id=0;id<names.length;id++){
    const t0=performance.now();
    const {g,strips,ornament}=build(id);
    const t1=performance.now();
    const {deg,bad}=test(g);
    faults+=deg+bad;
    const p=g.getAttribute('position'),n=g.getAttribute('normal'),col=g.getAttribute('color'),idx=g.index.array;
    counts.push(p.count);vt+=p.count;ft+=idx.length/3;
    if(!check){
      const src=join(temp,'scene'),out=join(temp,'illuminance');
      const skip=new Uint8Array(idx.length);
      for(const [lo,hi] of ornament)skip.fill(1,lo,hi);
      const cast=[];
      for(let j=0;j<idx.length;j+=3){
        if(skip[j]||g.getAttribute('ware').array[idx[j]*3]===4)continue;
        cast.push(idx[j],idx[j+1],idx[j+2]);
      }
      writeFileSync(src,Buffer.concat([ints([p.count,cast.length/3,strips.length/5]),
        Buffer.from(p.array.buffer),Buffer.from(n.array.buffer),Buffer.from(col.array.buffer),
        ints(cast),Buffer.from(Float32Array.from(strips).buffer)]));
      execFileSync(binary,[src,out,spp]);
      const bytes=readFileSync(out);
      if(bytes.length!==p.count*2)throw Error('bad output length');
      chunks.push(bytes);
    }
    console.log(id,names[id],p.count,idx.length/3,(t1-t0).toFixed(1)+' ms build',((performance.now()-t1)*.001).toFixed(2)+' s');
  }
  console.log({vertices:vt,faces:ft,faults,bytes:2*vt+4*counts.length});
  if(!check){
    const path=join(dst,'lanterns.bin');
    writeFileSync(path+'.part',Buffer.concat([ints(counts),...chunks]));
    renameSync(path+'.part',path);
  }
  if(faults)process.exitCode=1;
}finally{rmSync(temp,{recursive:true,force:true})}


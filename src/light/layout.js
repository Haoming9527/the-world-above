import * as T from 'three';
import {staticTree} from '../base/form.js';
import {HOME,clamp} from '../base/space.js';

// Rectangular charts for metres of walls, staves and trim. More compact,
// irregular meshes use a transport sample at each vertex. The two sets use
// identical path integrals and are relit together.
const WIDTH=2048;
const pad=3;
const world=new T.Matrix4(),inv=new T.Matrix4();
const axes=[[2,1,0],[2,1,0],[0,2,1],[0,2,1],[0,1,2],[0,1,2]];

export function surfaceSet(root){
  root.updateWorldMatrix(true,true);inv.copy(root.matrixWorld).invert();
  const records=[];
  staticTree(root,m=>{
    const mat=m.material;
    if(!mat?.isMeshStandardMaterial||mat.transparent||m.userData.botanical||m.userData.noLight)return;
    const g=m.geometry;
    if(!g?.attributes?.normal)return;
    const local=new T.Matrix4().multiplyMatrices(inv,m.matrixWorld);
    records.push({m,mat,g,local});
  });
  return records;
}

function outside(p,normal){
  // Do not spend atlas area on the back of heavy concrete construction.
  if(p.y<-.06&&normal.y<.03)return true;
  // The three covered slabs beneath oak and unglazed tiles have no exposed
  // horizontal floor. Retain their triangles as blockers and use vertex data.
  if(p.y<-.012&&p.y>-.085&&Math.abs(normal.y)>.99)return true;
  if(p.y>3.01&&normal.y>.1)return true;
  if(Math.abs(p.x)>4.23&&Math.sign(p.x)*normal.x>.6)return true;
  if(p.z>4.32&&normal.z>.1)return true;
  if(p.z<-6.52&&normal.z<-.1)return true;
  return false;
}

function createChart(dim,f,matrix,density,exclude=outside){
  const [a,b,c]=axes[f],x=dim[a],y=dim[b],sign=(f%2===0?1:-1);
  if(x*y<.008||Math.min(x,y)<.038)return null;
  const point=new T.Vector3(),pa=new T.Vector3(),pb=new T.Vector3(),normal=new T.Vector3();
  point.setComponent(c,sign*dim[c]/2);
  const center=point.clone().applyMatrix4(matrix);
  normal.setComponent(c,sign).transformDirection(matrix);
  if(exclude(center,normal))return null;
  point.setComponent(a,-x*.5);point.setComponent(b,-y*.5);
  point.applyMatrix4(matrix);
  pa.setComponent(a,x);pb.setComponent(b,y);
  pa.applyMatrix3(new T.Matrix3().setFromMatrix4(matrix));pb.applyMatrix3(new T.Matrix3().setFromMatrix4(matrix));
  const width=Math.max(2,Math.ceil(pa.length()*density)+1);
  const height=Math.max(2,Math.ceil(pb.length()*density)+1);
  const q=[point,pa,pb,normal].flatMap(o=>o.toArray());
  return {w:width,h:height,xy:[a,b],size:[x,y],q};
}

export function layout(records,density=54,exclude=outside){
  const charts=[];
  let count=0,hash=2166136261>>>0;
  function fold(n){hash=Math.imul((hash^(n|0))>>>0,16777619)>>>0}
  for(const rec of records){
    const {g,local}=rec;
    const {lmBox,lmPlane,lmTop}=g.userData;
    const pos=g.attributes.position;
    fold(pos.count);fold(g.index?.count||0);
    // Quantize the identity check to ignore platform differences in trig.
    for(const x of local.elements)fold(Math.round(x*10000));
    for(const i of [0,pos.count>>1,pos.count-1]){
      fold(Math.round(pos.getX(i)*1000));fold(Math.round(pos.getY(i)*1000));fold(Math.round(pos.getZ(i)*1000));
    }
    if(lmTop){
      const offset = new T.Matrix4().makeTranslation(0,lmTop[2],0);
      const spec=createChart([lmTop[0],0,lmTop[1]],2,local.clone().multiply(offset),density*(lmTop[3]??1.8),exclude);
      if(spec){charts.push(spec);rec.faces=[];rec.faces[4]=spec}
    } else if(lmBox||lmPlane){
      const dim=lmBox||[lmPlane[0],lmPlane[1],0];
      const faces=[];
      for(let f=lmBox?0:4;f<(lmBox?6:5);f++){
        // Small work surfaces can spend extra texels on pencil, paper and
        // tool contacts without expanding a whole room's light atlas.
        const spec=createChart(dim,f,local,density*(g.userData.lmScale??1),exclude);
        if(spec)charts.push(spec);faces[f]=spec;
      }
      rec.faces=faces;
    }
    count+=pos.count;
  }
  // Pack shelves by the shorter side so a broad board needs only a shallow shelf.
  let x=0,y=0,depth=0;
  for(const c of charts)c.swap=c.h>c.w;
  charts.sort((a,b)=>Math.min(b.w,b.h)-Math.min(a.w,a.h)||Math.max(b.w,b.h)-Math.max(a.w,a.h));
  for(const c of charts){
    const w=(c.swap?c.h:c.w)+2*pad,h=(c.swap?c.w:c.h)+2*pad;
    if(x+w>WIDTH){y+=depth;depth=0;x=0}
    c.x=x+pad;c.y=y+pad;
    x+=w;depth=Math.max(depth,h);
    fold(c.x);fold(c.y);
  }
  const height=Math.ceil((y+depth)/8)*8;
  const vector=new T.Vector3();
  let vertexCount=0;
  for(const rec of records){
    const g=rec.g,p=g.attributes.position,faces=rec.faces;
    rec.start=vertexCount;
    if(!faces){vertexCount+=p.count;continue}
    const coords=rec.map=new Float32Array(p.count*2);
    let atlas=false;
    for(let i=0;i<p.count;i++){
      const f=g.attributes.chartFace?.getX(i)??4;
      const rect=faces[f];
      if(!rect){coords[2*i]=-1;vertexCount++;continue}
      atlas=true;
      vector.fromBufferAttribute(p,i);
      const a=(vector.getComponent(rect.xy[0])/rect.size[0]+.5)*(rect.w-1);
      const b=(vector.getComponent(rect.xy[1])/rect.size[1]+.5)*(rect.h-1);
      coords[2*i]=(rect.x+.5+(rect.swap?b:a))/WIDTH;
      coords[2*i+1]=(rect.y+.5+(rect.swap?a:b))/height;
    }
    if(!atlas)rec.map=null;
  }
  fold(vertexCount);
  return {charts,pad,width:WIDTH,height,hash:hash.toString(16),records,count,vertexCount,density};
}

// Geometry after quantization, including the joint motion in leaf.js. Call
// from verify.mjs with the private build directory as the second argument.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import * as T from 'three';
import {ExtendedTriangle,MeshBVH} from 'three-mesh-bvh';

// Bound relative motion at every wind phase. The gallery copies and the
// room differ by a rotation and a uniform scale of at most 1.076. Bound
// phase differences from distances in the decoded mesh.
const gust=new T.Vector3(.014,-.0016,.009),flutter=new T.Vector3(.003,.0055,-.004);
const firstRate=Math.hypot(.94,.46,.68),secondRate=Math.hypot(11.4,4);
function motion(u,v){
  // The largest possible difference of two sine waves with amplitudes
  // a,b and phase difference d is hypot(a-b,2*sqrt(a*b)*sin(d/2)).
  // Use |sin(d/2)| <= |d|/2 for a convex upper bound.
  const wave=(a,b,d)=>Math.hypot(a-b,Math.sqrt(a*b)*d);
  const span=1.076*u.p.distanceTo(v.p),w=firstRate*span;
  const swing=wave(u.g,v.g,w)+.36*wave(u.g,v.g,1.88*w);
  // Split sin(A)sin(B) into cos(A-B) and cos(A+B). Their combined bound
  // is convex in each phase difference and even, so its maximum on
  // [-x,x] by [-y,y] is at (x,y).
  const x=(9.7+.94*(1+.36*1.88))*w,y=secondRate*span;
  return [swing,.5*(wave(u.f,v.f,x-y)+wave(u.f,v.f,x+y))];
}

// A segment pierces a triangle if its ends straddle the triangle plane
// and the three triangle edges wind consistently about the segment. Keep
// the signs of all five oriented volumes through the entire wind cycle.
const cross=new T.Vector3();
const det=(x,y,z)=>x.dot(cross.crossVectors(y,z));
function orientation(a,b,c,d){
  let volume,retained=0;
  for(let i=0;i<4;i++){
    const [x,y,z]=[b,c,d].map(v=>v.p.clone().sub(a.p));
    if(i===0)volume=det(x,y,z);
    if(!volume)return 0;
    const [gx,fx]=motion(a,b),[gy,fy]=motion(a,c),[gz,fz]=motion(a,d);
    // Expand det(x+dx,y+dy,z+dz) by columns. Every displacement is
    // in the span of gust and flutter so the cubic term vanishes.
    const change=(g,f,nextG,nextF,y,z)=>g*Math.abs(det(gust,y,z))+f*Math.abs(det(flutter,y,z))
      +(g*nextF+f*nextG)*Math.abs(det(gust,flutter,z));
    const loss=change(gx,fx,gy,fy,y,z)+change(gy,fy,gz,fz,z,x)+change(gz,fz,gx,fx,x,y);
    retained=Math.max(retained,1-loss/Math.abs(volume));
    // Each origin gives the same absolute volume with different bounds.
    [a,b,c,d]=[b,c,d,a];
  }
  // Zero means the sign could change.
  return Math.sign(volume)*retained;
}
function piercing([a,b,c],edges){
  let best=0;
  for(let i=0;i<3;i++){
    const p=edges[i],q=edges[(i+1)%3];
    const signs=[orientation(a,b,c,q),-orientation(a,b,c,p),orientation(p,q,a,b),
      orientation(p,q,b,c),orientation(p,q,c,a)];
    // A strictly positive score requires all five signs to agree.
    best=Math.max(best,Math.min(...signs),-Math.max(...signs));
  }
  return best;
}

function separation(parts,position,garden){
  const joints=new Map();
  const triangles=[];
  let reach=0;
  for(const {shoot,blade,label,base,vertices,tree} of parts){
    const parent=shoot<0?null:blade<0?'-1.-1':shoot+'.-1';
    const points=[];
    for(let i=base;i<base+vertices;i++){
      const p=new T.Vector3().fromBufferAttribute(position,i);
      const g=garden.getX(i),f=garden.getY(i);
      reach=Math.max(reach,1.36*g*gust.length()+f*flutter.length());
      points.push({p,g,f});
    }
    const index=tree.geometry.index.array;
    for(let i=0;i<index.length;i+=3){
      const corners=[points[index[i]],points[index[i+1]],points[index[i+2]]];
      const [a,b,c]=corners.map(v=>v.p);
      const box=new T.Box3().setFromPoints([a,b,c]);
      triangles.push({shoot,label,parent,corners,box,tri:new ExtendedTriangle(a,b,c)});
    }
  }
  const p=new T.Vector3(),q=new T.Vector3(),axis=new T.Vector3(),delta=new T.Vector3();
  let lower=.001;
  const search=2*reach+lower;
  triangles.sort((a,b)=>a.box.min.x-b.box.min.x);
  for(let i=0;i<triangles.length;i++){
    const a=triangles[i],bounds=a.box.clone().expandByScalar(search);
    for(let j=i+1;j<triangles.length;j++){
      const b=triangles[j];
      if(b.box.min.x>bounds.max.x)break;
      if(!bounds.intersectsBox(b.box))continue;
      if(a.parent===b.label||b.parent===a.label){
        if(a.box.intersectsBox(b.box)&&a.tri.intersectsTriangle(b.tri,null,true)){
          const key=a.parent===b.label?a.label:b.label;
          joints.set(key,Math.max(joints.get(key)??0,piercing(a.corners,b.corners),piercing(b.corners,a.corners)));
        }
        continue;
      }
      if(a.shoot===b.shoot)continue;
      if(a.tri.distanceToTriangle(b.tri,p,q)>search)continue;
      axis.subVectors(p,q).normalize();
      const g=Math.abs(axis.dot(gust)),f=Math.abs(axis.dot(flutter));
      // A bound on all nine projected vertex differences also holds
      // for every convex combination on either moving triangle.
      for(const u of a.corners)for(const v of b.corners){
        delta.subVectors(u.p,v.p);
        const [swing,ripple]=motion(u,v);
        lower=Math.min(lower,axis.dot(delta)-g*swing-f*ripple);
      }
    }
  }
  assert(lower>0,'Unable to bound separation between shoots');
  for(const {label} of parts.slice(1))assert(joints.get(label)>0,'detached or uncertain joint '+label);
  console.log(joints.size,'joints across all wind phases, minimum retained signed volume',
    Math.floor(1000*Math.min(...joints.values()))/10+'%');
  return lower;
}

export function checkCrown(geometry,cache,samples=32){
  const labels=JSON.parse(readFileSync(join(cache,'fronds.json'),'utf8'));
  const {position,garden,normal,gauze,pinna}=geometry.attributes;
  assert.equal(labels.length,114);
  assert.equal(labels.reduce((n,row)=>n+row[3],0),5784,'canopy vertex count');
  assert.equal(gauze.count,position.count);
  assert.equal(pinna.itemSize,4);
  const topology=geometry.index.array;
  // The last run contains only foliage. The rigid prefix may change
  // when the root flare or clay vessel is re-tessellated.
  const split=position.count-labels.reduce((sum,r)=>sum+r[3],0);
  const rigidFaces=topology.length/3-labels.reduce((sum,r)=>sum+r[4],0);
  assert(split>0&&rigidFaces>0,'missing rigid prefix');
  let first=0;
  let minimumArea=Infinity,minimumAlignment=Infinity;
  let shortest=Infinity,longest=0,leaves=0,stems=0;
  let occupied=0,both=0,peak=0;
  const side=new T.Vector4();
  const crownAngles=[],crownDrop=[],youngAngles=[],youngDrop=[];
  let maxBend=0;
  const group=(shoot,blade,base,vertices,faces)=>{
    const index=topology.slice(first,first+3*faces);
    first+=3*faces;
    for(let i=0;i<index.length;i++){
      assert(index[i]>=base && index[i]<base+vertices);
      index[i]-=base;
    }
    const mesh=new T.BufferGeometry();
    const x=position.array.slice(3*base,3*(base+vertices));
    mesh.setAttribute('position',new T.BufferAttribute(x,3));
    mesh.setIndex(new T.BufferAttribute(index,1));
    const tree=new MeshBVH(mesh,{maxLeafSize:8});
    const label=shoot+'.'+blade;
    if(shoot>=0){
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
      let dist=0,last=null;
      const midrib=[];
      for(let i=0;i<vertices;i++){
        const k=base+i;
        const thickness=garden.getZ(k);
        assert(blade<0?thickness<.2:thickness>.58,label+' tissue');
        if(blade<0)continue;
        side.fromBufferAttribute(gauze,k);
        const up=side.x+side.z,down=side.y+side.w;
        if(up+down>0)occupied++;
        if(up*down>0)both++;
        peak=Math.max(peak,up,down);
        if(Math.abs(pinna.getX(k)-.5)<.01){
          const p=new T.Vector3().fromArray(x,3*i);
          midrib.push({p,k});
          if(last)dist+=last.distanceTo(p);
          last=p;
        }
      }
      if(blade>=0){
        leaves++;
        shortest=Math.min(shortest,dist);longest=Math.max(longest,dist);
        assert(Math.abs(.5*pinna.getW(base)-dist)<.0017,label+' rib scale');
        assert(dist>.089&&dist<.313,label+' length');
        // Read back the folded surface after packing. A smooth tip can
        // turn through a large total angle without a kink in the bundle.
        const tangents=midrib.slice(1).map(({p},i)=>p.clone().sub(midrib[i].p).normalize());
        for(let j=1;j<tangents.length;j++){
          const bend=T.MathUtils.radToDeg(tangents[j].angleTo(tangents[j-1]));
          assert(bend<45,label+' kink in midrib');
          maxBend=Math.max(maxBend,bend);
        }
        if(shoot===13||shoot===18){
          const {p,k}=midrib.reduce((u,v)=>Math.abs(pinna.getY(u.k)-.52)<Math.abs(pinna.getY(v.k)-.52)?u:v);
          let lo=k,hi=k;
          while(lo>base&&pinna.getY(lo-1)===pinna.getY(k))lo--;
          while(hi<base+vertices-1&&pinna.getY(hi+1)===pinna.getY(k))hi++;
          assert(lo<k&&hi>k,label+' missing leaflet wing');
          a.fromBufferAttribute(position,lo).sub(p);
          b.fromBufferAttribute(position,hi).sub(p);
          (shoot===13?crownAngles:youngAngles).push(180-T.MathUtils.radToDeg(a.angleTo(b)));
          const tip=Math.asin(tangents.at(-1).y),middle=Math.asin(tangents[tangents.length>>1].y);
          (shoot===13?crownDrop:youngDrop).push(T.MathUtils.radToDeg(middle-tip));
          if(shoot===18){
            assert(last.y<midrib[0].p.y&&tip<0,label+' new shoot should droop');
            assert(dist<.15,label+' emerging leaf too long');
          }
        }
      }else stems++;
      for(let k=0;k<index.length;k+=3){
        a.fromArray(x,index[k]*3);
        b.fromArray(x,index[k+1]*3);
        c.fromArray(x,index[k+2]*3);
        b.sub(a).cross(c.sub(a));
        minimumArea=Math.min(minimumArea,b.length()*.5);
        b.normalize();
        for(let j=0;j<3;j++){
          c.fromBufferAttribute(normal,base+index[k+j]);
          minimumAlignment=Math.min(minimumAlignment,c.dot(b));
        }
      }
    }
    return {shoot,blade,label,base,vertices,x,tree,box:tree.getBoundingBox(new T.Box3())};
  };
  const all=[group(-1,-1,0,split,rigidFaces),...labels.map(([j,k,v,n,f])=>group(j,k,split+v,n,f))];
  assert.equal(first,topology.length);
  assert.equal(leaves,95);assert.equal(stems,19);
  assert(minimumArea>1.e-6 && minimumAlignment>.45,'degenerate foliage or folded normals');
  assert(occupied>3500 && both>250 && peak>.15,'missing scattered illumination');
  const gap=separation(all,position,garden);
  console.log('Between shoots, all wind phases ≥',Math.floor(1e6*gap)/1000,'mm in tree coordinates');
  function move(part,t){
    const {x,vertices,base}=part;
    for(let i=0;i<vertices;i++){
      const id=base+i;
      const r=position.getX(id),s=position.getY(id),u=position.getZ(id);
      const w=.94*(r-2.824)+.46*(s+54)-.68*(u-2.775);
      const gust=Math.sin(w+t*1.41)+.36*Math.sin(1.88*w+t*2.15);
      const flutter=Math.sin(9.7*w+t*4.1+.94*gust)*Math.sin(11.4*(s+54)+4*(u-2.775)+2*t);
      const g=gust*garden.getX(id),f=flutter*garden.getY(id);
      x[3*i]=r+.014*g+.003*f;
      x[3*i+1]=s-.0016*g+.0055*f;
      x[3*i+2]=u+.009*g-.004*f;
    }
    part.tree.refit();
    part.tree.getBoundingBox(part.box);
  }
  const relative=new T.Matrix4(),line=new T.Line3(),hub=new T.Vector3();
  let roots=0,attachments=0;
  for(let k=-1;k<samples;k++){
    const time=1.41421356*k+2.025;
    if(k>=0)for(const part of all)move(part,time);
    for(let i=1;i<all.length;i++){
      const a=all[i];
      if(a.blade>=0){
        // A rolled wing can cross itself while remaining clear of
        // the other leaves. Ignore adjacent triangles sharing an edge
        // or vertex, which necessarily touch along the common boundary.
        const index=a.tree.geometry.index.array;
        a.tree.bvhcast(a.tree,relative,{intersectsTriangles:(s,t,left,right)=>{
          if(left<=right)return false;
          for(let m=0;m<3;m++)for(let n=0;n<3;n++){
            if(index[3*left+m]===index[3*right+n])return false;
          }
          assert(!s.intersectsTriangle(t,null,true),'folded through '+a.label+' at sample '+k);
          return false;
        }});
      }
      for(let j=0;j<i;j++){
        const b=all[j],same=a.shoot===b.shoot;
        const root=a.blade<0&&j===0;
        const joint=same&&b.blade<0;
        let touches=false;
        if(a.box.intersectsBox(b.box)){
          hub.fromArray(a.x);
          a.tree.bvhcast(b.tree,relative,{intersectsTriangles:(s,t)=>{
            if(!s.intersectsTriangle(t,line,true))return false;
            touches=true;
            if(root)return true;
            // First few mm are joined inside a shared swelling.
            const extent=Math.max(line.start.distanceTo(hub),line.end.distanceTo(hub));
            assert(same&&extent<.012,
              'crossed tissue '+a.label+' x '+b.label+' at sample '+k+', '+extent+'m');
            return false;
          }});
        }
        if(root||joint){
          assert(touches,'detached '+a.label+' at sample '+k);
          if(root)roots++;
          if(joint)attachments++;
        }
      }
    }
  }
  assert.equal(roots,19*(1+samples));
  assert.equal(attachments,95*(1+samples));
  assert.equal(crownAngles.length,5);
  assert.equal(youngAngles.length,5);
  assert(Math.min(...youngAngles)>55 && Math.max(...youngAngles)<110,'emerging leaf fold');
  const mean=angles=>angles.reduce((a,b)=>a+b,0)/angles.length;
  assert(mean(youngAngles)>mean(crownAngles)+10,'fold should open with age');
  assert(crownDrop.filter(d=>d>35).length>=3,'upper drip points');
  console.log('Emerging fan, degrees across the rib',youngAngles.map(Math.round).join(', '),
    'and signed change from middle to tip',youngDrop.map(Math.round).join(', '));
  console.log('Upper fan, degrees across the rib',crownAngles.map(Math.round).join(', '),
    'and signed change from middle to tip',crownDrop.map(Math.round).join(', '),
    'maximum bend between stations across all blades',maxBend.toFixed(2));
  console.log('Pachira',stems,'petioles,',leaves,'blades,',
    Math.round(1000*shortest)+'–'+Math.round(1000*longest),'mm with stalk,',
    roots+attachments,'attachments checked at rest and in',samples,'sway samples,',
    (minimumArea*1e6).toFixed(2),'mm² min triangle,',minimumAlignment.toFixed(3),'min normal alignment,',
    occupied,'aperture samples,',both,'two-sided, peak',(peak*.05).toFixed(4));
}


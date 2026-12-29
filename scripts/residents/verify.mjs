// Validate the bytes loaded by the renderer. Run with the same Meshopt
// decoder as the site, including quantization, LOD choice and DQ skinning.
import {readFile,writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {decodeResidents} from '../../src/residents/load.js';
import {height as deck,seats,tables} from '../../src/cafe/terrace.js';
import {crown,seats as chairs} from '../../src/archive/desks.js';
import {rng} from '../../src/base/space.js';

const file=process.argv[2]||'public/residents/quay.bin';
const data=await decodeResidents(await readFile(file));
assert.equal(data.models.length,8,'Expected eight individual fits');
assert.deepEqual(data.stations.map(s=>s.id),[3,5,6,1,51,52,53,54,55,56]);
assert.equal(data.counter.length,324*data.stations.length,'Six direction probes with six responses at three heights');
for(const {levels} of data.stations){
  assert(Math.abs(levels[0]+levels[2]-2*levels[1])<1e-5&&levels[0]<levels[1]);
}
assert(data.counter.every(k=>Number.isFinite(k)&&k>=0));
assert(data.sheet.flat().every(k=>k>0&&k<1));
assert(data.arms.length===24*18&&data.arms.every(k=>k>=0&&Number.isFinite(k)));
assert(data.paper.length===20*18&&data.paper.every(k=>k>=0&&Number.isFinite(k)));
const W=data.walk;
const width=data.bones*8+8;
const substeps=4;
const smooth=x=>Math.max(0,Math.min(1,x))**2*(3-2*Math.max(0,Math.min(1,x)));
const min=a=>Math.min(...a),max=a=>Math.max(...a);
const range=a=>max(a)-min(a);
const round=(a,d=3)=>Number(a.toFixed(d));
const mm=x=>round(x*1000,2);
const L=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function skin(x,y,z,q,o=0){
  const a=q[o],b=q[o+1],c=q[o+2],w=q[o+3];
  const i=q[o+4],j=q[o+5],k=q[o+6],r=q[o+7];
  const scale=2/(a*a+b*b+c*c+w*w);
  const nx=b*z-c*y+w*x+i,ny=c*x-a*z+w*y+j,nz=a*y-b*x+w*z+k;
  return [x+scale*(b*nz-c*ny+w*i-r*a),y+scale*(c*nx-a*nz+w*j-r*b),z+scale*(a*ny-b*nx+w*k-r*c)];
}
function inspect(model){
  const {attributes:attr,joints,stride,motion}=model;
  const pos=attr.position.array,ids=attr.ids.array,weights=attr.blend.array;
  const index=model.indices[0].array;
  let smallestVertex=Infinity,largestEdge=0;
  const shoe=[[],[]],seat=[],layers=[],fingers=[];
  for(let i=0;i<model.count;i++){
    const type=attr.finish.getX(i)%16;
    const major=ids[i*4];
    if(type===0&&(major===9||major===17))fingers.push(i);
    if(type===5)shoe[pos[3*i]>0?0:1].push(i);
    if(type===4&&pos[3*i+1]>joints[0][1]-.224)seat.push(i);
    if((type===3||type===6)&&Math.floor(attr.finish.getX(i)/16)<5&&pos[3*i+1]>.5)layers.push(i);
    assert(major<data.bones);
    assert(weights[4*i]>0);
    assert(weights[i*4]+weights[i*4+1]+weights[i*4+2]+weights[i*4+3]===255);
  }
  assert(pos.every(Number.isFinite)&&motion.every(Number.isFinite));
  assert(model.stride>1.15&&model.stride<1.48&&model.height>1.57&&model.height<2.);
  for(let lod=0;lod<4;lod++){
    const indices=model.indices[lod].array;
    assert(indices.length%3===0&&indices.length>0&&indices.every(v=>v<model.count));
    if(lod>0)assert(indices.length<model.indices[lod-1].array.length);
  }
  for(let i=0;i<index.length;i++){
    const a=index[i]*3,b=index[(i%3===2)?i-2:i+1]*3;
    largestEdge=Math.max(largestEdge,Math.hypot(pos[a]-pos[b],pos[a+1]-pos[b+1],pos[a+2]-pos[b+2]));
  }
  function interpolate(a,b,t){
    const r=new Float64Array(width);
    for(let k=0;k<width;k++)r[k]=(1-t)*motion[a*width+k]+t*motion[b*width+k];
    return r;
  }
  function joint(n,q){const p=joints[n];return skin(p[0],p[1],p[2],q,n*8)}
  const blend=new Float64Array(8);
  function vertex(i,q,grip=0){
    blend.fill(0);
    for(let k=4*i;k<4*i+4&&weights[k]>0;k++){
      const slot=ids[k]*8;
      const w=weights[k]/255;
      for(let l=0;l<8;l++)blend[l]+=q[slot+l]*w;
    }
    if(grip&&Math.floor(attr.finish.getX(i)/16)===6){
      const s=grip/data.lids;
      return skin(pos[3*i]+attr.lids.getX(i)*s,pos[3*i+1]+attr.lids.getY(i)*s,
        pos[3*i+2]+attr.lids.getZ(i)*s,blend);
    }
    return skin(pos[3*i],pos[3*i+1],pos[3*i+2],blend);
  }
  function bend(base,q){
    const p=joint(base,q),m=joint(base+1,q),e=joint(base+2,q);
    const a=L(p,m),b=L(m,e),c=L(e,p);
    return Math.acos(Math.max(-1,Math.min(1,(c*c-a*a-b*b)/(2*a*b))))*180/Math.PI;
  }
  let worstReach=0;
  for(let i=0;i<motion.length/width;i++){
    const q=motion.subarray(i*width);
    for(let j=0;j<data.bones;j++){
      const b=j*8;
      assert(Math.abs(Math.hypot(q[b],q[b+1],q[b+2],q[b+3])-1)<.00004);
    }
    for(const root of [10,18,7,15]){
      for(let j=root;j<root+2;j++){
        const drift=Math.abs(L(joint(j,q),joint(j+1,q))-L(joints[j],joints[j+1]));
        worstReach=Math.max(worstReach,drift);
      }
    }
  }
  const right=[],left=[],pelvis=[];
  let slip=0,peakDrag=0,stanceError=0,totalSlip=0;
  const lift=[0,0],last=[];
  for(let i=0;i<substeps*W;i++){
    const frame=i/substeps,base=Math.floor(frame);
    const q=interpolate(base,(base+1)%W,frame-base);
    pelvis.push(joint(0,q));
    if(i%substeps===0){left.push(bend(10,q));right.push(bend(18,q))}
    for(const side of [0,1]){
      const t=(frame/W+.5*side)%1;
      const points=shoe[side].map(v=>vertex(v,q));
      const floor=min(points.map(p=>p[1]));
      smallestVertex=Math.min(smallestVertex,floor);
      if(t>.6125){lift[side]=Math.max(lift[side],floor);last[side]=null;continue}
      stanceError=Math.max(stanceError,Math.abs(floor));
      const before=last[side];
      if(before&&t!==0){
        // Material points in the loaded tread, in the moving world frame.
        let x=0,z=0,weight=0;
        for(let v=0;v<points.length;v++){
          const now=points[v],old=before[v];
          if(now[1]>floor+.0016)continue;
          const w=Math.exp(-(now[1]-floor)/.0006);
          const dx=now[0]-old[0],dz=now[2]-old[2]+stride/(W*substeps);
          peakDrag=Math.max(peakDrag,Math.hypot(dx,dz)*substeps);
          x+=dx*w;z+=dz*w;weight+=w;
        }
        const delta=Math.hypot(x,z)/weight;
        slip=Math.max(slip,delta*substeps);
        totalSlip+=.5*delta;
      }
      last[side]=points;
    }
  }
  let maxBend=0,maxCenter=0;
  for(const seq of [left,right]){
    for(let i=0;i<W;i++){
      maxBend=Math.max(maxBend,Math.abs(seq[(i+1)%W]-seq[i]));
      maxCenter=Math.max(maxCenter,L(pelvis[(i+1)*substeps%pelvis.length],pelvis[i*substeps]));
    }
  }
  const contact=[],hem=[];
  for(let i=0;i<data.rest;i+=3){
    const q=motion.subarray((W+data.idle+data.rise+1+i)*width);
    const height=v=>{
      const p=vertex(v,q);
      return p[2]<=.236&&p[2]>-.18&&Math.abs(p[0])<.25?p[1]:1.5;
    };
    contact.push(min(seat.map(height)));
    hem.push(min(layers.map(height)));
  }
  let shift=0;
  const anchor=[];
  for(let i=0;i<=data.rise*substeps;i++){
    const t=i/(data.rise*substeps);
    const a=W+data.idle+Math.floor(i/substeps);
    const q=interpolate(a,a+1,i/substeps%1);
    const dz=.34*(1-smooth((t-.05)/.77));
    for(const side of [0,1]){
      const p=joint(side?20:12,q);
      p[2]+=dz;
      if(i===0)anchor.push(p);
      shift=Math.max(shift,L(p,anchor[side]));
    }
  }
  function check(ok,name,actual){
    assert(ok,model.style+' '+name+' '+actual);
  }
  // Reproduce the service poses in the coordinate frame of the fitted
  // seat and test each gripping extreme. The table mask extends 10 mm
  // past the trim, and the teacup bounds include the full handle.
  const diner=['Ezra','Sena'].indexOf(model.style);
  const behind=['Tali','Leena'].indexOf(model.style);
  const [sx,sy,sz,yaw]=seats[Math.max(diner,0)];
  const [tx,tz,radius]=tables[0];
  const cos=Math.cos(yaw),sin=Math.sin(yaw);
  const cups=[[-.247,-.114],[.249,-.097],[-.149,-.211]];
  let elbow=0,step=0,shoulder=0,speed=0,clear=Infinity,touch=-Infinity;
  const parcel=model.style==='Yara';
  const [cx,,cz,angle]=chairs[parcel?4:2];
  const widthAt=id=>rng(id*15485863+1831)(.96,1.04);
  check(fingers.length>700,'distal hand vertices',fingers.length);
  for(const [kind,[start,count]] of Object.entries(model.cues)){
    const trade=kind==='trade',bar=kind==='counter'||trade,cup=kind==='table';
    const previous=[];
    for(let k=0;k<=count*substeps;k++){
      const at=Math.floor(k/substeps);
      const q=interpolate(start+at%count,start+(at+1)%count,k%substeps/substeps);
      for(const base of [7,15]){
        const mid=joint(base+1,q);
        elbow=Math.max(elbow,bend(base,q));
        shoulder=Math.max(shoulder,mid[1]-joint(base,q)[1]);
        if(k>0)step=Math.max(step,L(previous[base],mid)*substeps);
        previous[base]=mid;
        if(k%substeps)continue;
        for(let b=base;b<=base+2;b++){
          const a=(start+at%count)*width+b*8;
          const c=(start+(at+1)%count)*width+b*8;
          const dot=motion[a]*motion[c]+motion[a+1]*motion[c+1]+motion[a+2]*motion[c+2]+motion[a+3]*motion[c+3];
          speed=Math.max(speed,Math.acos(Math.min(1,dot))*360/Math.PI);
        }
      }
      if(kind==='study'){
        const shape=widthAt(parcel?55:56);
        let gap=Infinity;
        const checkTable=(i,hand)=>{
          const [raw,y,z]=vertex(i,q),x=raw*shape;
          const X=cx+x*Math.cos(angle)+z*Math.sin(angle);
          const Z=cz-x*Math.sin(angle)+z*Math.cos(angle);
          const desk=parcel?Z+2.775:-4.322-Z;
          check(Math.max(desk,y-crown,crown-.049-y)>-.0005,'reader vs board',y-crown);
          if(!hand)return;
          const over=parcel?Math.abs((X-3.554)*Math.cos(.246)-(Z+3.041)*Math.sin(.246))<.138&&
            Math.abs((Z+3.041)*Math.cos(.246)+(X-3.554)*Math.sin(.246))<.176:
            Math.abs(x+.018)<.104&&Math.abs(z-.641)<.139;
          if(over)gap=Math.min(gap,y-(parcel?.819:crown+.00084));
        };
        for(const i of fingers)checkTable(i,true);
        if(k%substeps===0)for(const i of layers)checkTable(i,false);
        check(gap>-.00056&&gap<.0023,'reader fingertip contact',gap);
        touch=Math.max(touch,gap);
      }
      if(!(bar||cup&&diner>=0))continue;
      for(const i of fingers){
        const neutral=vertex(i,q);
        for(const signal of [1.,-.11]){
          const active=(pos[i*3]>0)===(behind===0);
          const amount=bar?(active?1.39-.92*signal:1.12-.26*signal):smooth((neutral[1]-.789)/.154)*(.74-.34*signal);
          const [x,y,z]=amount?vertex(i,q,amount):neutral;
          if(bar){
            let d=Math.max((behind?.535:.475)-z,y-.945);
            if(trade){
              if(behind===0)d=Math.max(.4565-z,y-1.058);
              else{
                const X=x*widthAt(53)*Math.cos(.10)+z*Math.sin(.10);
                const Z=z*Math.cos(.10)-x*widthAt(53)*Math.sin(.10);
                d=Math.max(.345-Z,y-.918);
                d=Math.min(d,Math.hypot(X+.148,Z-.611)-.084);
              }
            }
            clear=Math.min(clear,d);
            check(d>.003,kind+' hand vs bar m',d);
          }else{
            const X=sx-tx+x*cos+z*sin,Z=sz-tz-x*sin+z*cos;
            const top=y+sy-.45;
            const edge=Math.hypot(X,Z)-radius;
            if(top>deck-.046&&top<deck+.025)check(edge>.012,'fingers vs table edge m',edge);
            clear=Math.min(clear,Math.max(edge,deck-.036-top,top-deck));
            if(top<deck||edge>.015)continue;
            for(const [u,v] of cups){
              const d=Math.max(Math.hypot(X-u,Z-v)-.071,top-deck-.076);
              clear=Math.min(clear,d);
              check(d>.003,'fingers vs teacup m',d);
            }
          }
        }
      }
    }
  }
  check(elbow>74&&elbow<137,'elbow bend degrees',elbow);
  check(step<.114,'elbow travel per sample m',step);
  check(shoulder===0,'elbow rises above shoulder m',shoulder);
  check(speed<49,'single sample joint rotation degrees',speed);
  check(largestEdge<.17,'mesh edge m',largestEdge);
  check(stanceError<.0015&&smallestVertex>-.0003,'ground error m',stanceError);
  check(slip<.00025&&totalSlip<.0025,'loaded tread drift m',totalSlip);
  check(peakDrag<.0007,'worst individual point drift m',peakDrag);
  check(min(lift)>.034&&max(lift)<.091,'swing clearance m',lift);
  const excursion=range(pelvis.map(p=>p[1]));
  check(excursion>.020&&excursion<.045&&maxCenter<.005,'pelvis travel m',excursion);
  check(min(left)>2.5&&max(left)>57&&max(left)<65,'left knee range degrees',max(left));
  check(min(right)>2.5&&max(right)>57&&max(right)<65,'right knee range degrees',max(right));
  check(maxBend<7.,'knee step degrees',maxBend);
  check(worstReach<.00015,'bone stretch m',worstReach);
  check(min(contact)>.448&&max(contact)<.452,'bench contact m',min(contact));
  check(min(hem)>.442,'seated cuff m',min(hem));
  check(shift<.0008,'sit-to-stand ankle drift m',shift);
  return {actor:model.style,edge:mm(largestEdge),ground:mm(stanceError),lowest:mm(smallestVertex),
    slip:mm(slip),aggregate:mm(totalSlip),drag:mm(peakDrag),lift:mm(min(lift)),
    pelvis:mm(range(pelvis.map(p=>p[1]))),step:mm(maxCenter),
    kneeMin:round(min(left),1),kneeMax:round(max(left),1),kneeDelta:round(maxBend,1),stretch:mm(worstReach),
    seat:mm(min(contact)),hem:mm(min(hem)),plant:mm(shift),
    elbow:round(elbow,1),reach:mm(step),rotation:round(speed,1),gap:Number.isFinite(clear)?mm(clear):null,
    page:Number.isFinite(touch)?mm(touch):null};
}
const stats=data.models.map(inspect);
if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(stats,null,2));
console.table(stats);


import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createLibrary,placeCar,joinMatrix,doorTravel,doorX} from '../../src/transit/library.js';
import {installTransfer} from '../../src/transit/transfer.js';
import {railcar,halves,seq,signs} from '../../src/transit/form.js';
import {createRailTime} from '../../src/railtime/index.js';
import {trainBanner,boardLegend,idle,yard} from '../../src/transit/display.js';
import {stations} from '../../src/railtime/names.js';

const dir=process.argv[2];
if(dir)mkdirSync(dir,{recursive:true});
const {parts,levels}=createLibrary();
installTransfer(parts,gunzipSync(readFileSync('public/transit/light.bin')));
const close=(a,b,e=1e-5)=>assert(Math.abs(a-b)<e,[a,b,e].join(' ≠ '));
const translate=z=>new T.Matrix4().makeTranslation(0,0,z);
const matrix=new T.Matrix4(),p=new T.Vector3();
const precision=Math.PI/180;
let vertices=0,triangles=0,artwork=0,instances=0,wayBytes=0;
const attributes=new Set();
const inCrop=(u,v,[x,y,w,h])=>u>=x-.001&&u<=x+w+.001&&v>=y-.001&&v<=y+h+.001;
for(const item of parts){
  const g=item.geo;
  const {position,normal,dye,coat,uv}=g.attributes;
  attributes.add(g.index);
  instances+=item.multiple*96;
  if(g.hasAttribute('room'))wayBytes+=item.multiple*96*8;
  for(const attr of Object.values(g.attributes)){
    attributes.add(attr);
    assert.equal(attr.count,position.count);
    assert(attr.array.every(Number.isFinite),'Non-finite attribute on '+item.name);
  }
  assert(g.index.array.every(i=>i<position.count));
  for(let i=0;i<position.count;i++){
    close(p.fromBufferAttribute(normal,i).length(),1,.0001);
    assert(dye.array[i*4+3]<=9);
    const mode=coat.array[i*4+2];
    assert(mode<=10);
    if(dye.array[i*4+3]===9){
      const u=2048*uv.getX(i),v=2048*(1-uv.getY(i));
      assert(Object.values(signs).some(crop=>inCrop(u,v,crop)),'UV outside printed atlas');
      if(mode===4)assert(inCrop(u,v,signs.express)&&inCrop(u,v+231,signs.local));
      if(mode===9)assert(inCrop(u,v,signs.route));
      if(mode===10)assert(inCrop(u,v,signs.car)&&u+4*208<2048);
      artwork++;
    }
    if(item.key==='wheel'&&Math.abs(position.getX(i))>=.71745)
      assert(Math.hypot(position.getY(i),position.getZ(i))<=railcar.wheelRadius+.00001);
  }
  vertices+=position.count;triangles+=g.index.count/3;
}
console.log('Checked',parts.length,'parts,',vertices,'vertices,',triangles,'indexed triangles.');
const geometryBytes=[...attributes].reduce((bytes,a)=>bytes+a.array.byteLength,0);
const mapBytes=side=>{
  let n=0;
  for(let size=side;size>0;size>>=1)n+=size*size*4;
  return n;
};
console.log('Artwork vertices',artwork,'buffer B',geometryBytes,'instances B',instances*88+wayBytes);
for(const scale of [1,.5]){
  const bytes=2*mapBytes(960*scale)+mapBytes(2048*scale);
  console.log('Texture MiB at',scale,(bytes/1048576).toFixed(3));
}
assert.equal(railcar.pitch,18);
const ray=new T.Ray();
function assembly(line='express',end=-1,amount=0,subset=null,paired=false){
  const solid=[],glass=[];
  const car={line,end,matrix:translate(0),doors:[amount,amount],lead:-1};
  const next={matrix:translate(18),end:0};
  const emit=(l,key,M)=>{
    if(subset&&!subset.includes(key))return;
    for(const item of levels[l][key]){
      const pos=item.geo.attributes.position;
      const array=item.glass?glass:solid;
      for(const i of item.geo.index.array){
        p.fromBufferAttribute(pos,i).applyMatrix4(M);
        assert(Math.abs(p.x)<1.4501&&p.y<=3.781&&p.y>=-.0231,'Envelope '+key+' '+p.toArray());
        if(key!=='passage')assert(Math.abs(p.z)<=8.7001+(paired?18:0));
        array.push(p.x,p.y,p.z);
      }
    }
  };
  placeCar(car,next,0,emit);
  if(paired)placeCar({...car,end:1,matrix:translate(18)},null,0,emit);
  function tree(array){
    if(!array.length)return null;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(array,3));
    return new MeshBVH(g);
  }
  const shell=tree(solid),glazing=tree(glass);
  const trace=(eye,dir,max=1e5)=>{
    ray.origin.fromArray(eye);ray.direction.fromArray(dir).normalize();
    return [shell?.raycastFirst(ray,T.DoubleSide,0,max),glazing?.raycastFirst(ray,T.DoubleSide,0,max)];
  };
  return {shell,glazing,trace};
}
const moving=['body','leafA','leafB'];
for(const amount of [0,.2,.5,.8,1]){
  const model=assembly('express',-1,amount,moving);
  for(const side of halves)for(const door of railcar.doorZ){
    for(const y of [1.139,1.711,2.177,2.988,3.235]){
      for(const v of seq(50,-.742,.742)){
        const [solid,glass]=model.trace([0,y,door+v],[side,0,0],1.553);
        const margin=Math.abs(v)-amount*doorTravel;
        if(Math.abs(margin)<.003)continue;
        const open=!solid&&!glass;
        assert.equal(open,margin<0,'Opening '+[side,amount,y,door,v]);
      }
    }
  }
  for(const key of ['leafA','leafB']){
    const b=levels[0][key][0].geo.boundingBox;
    // The closed pocket has two resilient brush seals.
    assert(doorX+b.min.x>=1.3285&&doorX+b.max.x<=1.4155);
    assert(doorTravel+Math.max(Math.abs(b.min.z),Math.abs(b.max.z))<1.546);
  }
}
console.log('Moving leaves swept both sides and all four apertures at five states.');

for(const line of ['express','local']){
  const cuts=new Set(),expected=line==='local'?32:20;
  for(let index=0;index<(line==='local'?3:5);index++){
    placeCar({line,index,end:1,matrix:translate(0)},null,0,(_,part,__m,tag,cut)=>{
      if(part!==line)return;
      assert.equal(tag,-1);assert(cut>=0&&cut<1);cuts.add(Math.fround(1+cut));
    });
    assert.equal(cuts.size,(index+1)*expected);
  }
}
let clear=0;
for(const [line,end] of [['express',-1],['local',1]]){
  const car=assembly(line,end);
  for(const y of seq(16,1.127,3.112)){
    for(const x of seq(12,-.55,.55)){
      for(const t of halves){
        const [solid,window]=car.trace([x,y,0],[0,0,t],t===end?7.417:8.71);
        assert(!solid&&!window,'Aisle obstructed '+[line,x,y,t,solid?.distance]);
        clear++;
      }
    }
  }
  for(const dz of [6.25,7.32]){
    const eye=[0,2.72,dz*end];
    const yawLimit=dz>7?41:22,pitch=dz>7?21:12;
    for(const yaw of seq(30,-yawLimit,yawLimit))for(const tilt of seq(10,-pitch,pitch)){
      const [solid,glass]=car.trace(eye,[Math.tan(yaw*precision),Math.tan(tilt*precision),end]);
      assert(!solid&&glass,'Opaque forward prospect '+[line,dz,yaw,tilt,solid?.distance,glass?.distance]);
      clear++;
    }
  }
  for(const dir of [[0,1,0],[-1,0,0],[1,0,0],[0,1,.41]]){
    const [solid,glass]=car.trace([0,2.72,0],dir);
    assert(!solid&&glass,'Opaque side or roof '+[line,dir]);
    clear++;
  }
}
console.log('Verified',clear,'aisle and prospect rays.');

// Load-bearing tread, undercut flange and no slip in either direction.
const tread=levels[0].wheel[0].geo.attributes.position;
let touches=0,flange=0;
for(let i=0;i<tread.count;i++){
  const x=Math.abs(tread.getX(i)),r=Math.hypot(tread.getY(i),tread.getZ(i));
  if(x>=.7175&&x<=.789&&r>.3549)touches++;
  if(r>.356){assert(x<.7175);flange++}
}
assert(touches>20&&flange>20);
const wheelAt=meters=>{
  let wheel;
  placeCar({matrix:translate(meters),end:1,lead:1,meters,line:'local'},null,0,(_,key,M)=>{if(key==='wheel'&&!wheel)wheel=M.clone()});
  return wheel;
};
const h=.00001,roll=meters=>new T.Vector3(.755,-.355,0).applyMatrix4(wheelAt(meters));
const slip=roll(h).sub(roll(-h)).length()/(2*h);
assert(slip<1e-6);
console.log('Tread contacts',touches,'flange points',flange,'slip ratio',slip);

let overlap=10,clearance=10;
function fit(a,b){
  assert(joinMatrix(a,b,matrix),'Unbridgeable spacing');
  const inverse=matrix.clone().invert();
  const scale=new T.Vector3().setFromMatrixScale(matrix);
  for(const [sill,M] of [[8.7,a],[-8.7,b]])for(const x of [-.621,.621]){
    p.set(x,1.1,sill).applyMatrix4(M).applyMatrix4(inverse);
    overlap=Math.min(overlap,(.415-Math.abs(p.z))*scale.z);
  }
  for(const x of [-1.45,1.45]){
    p.set(x,1.1,8.7).applyMatrix4(a);
    const q=new T.Vector3(x,1.1,-8.7).applyMatrix4(b);
    clearance=Math.min(clearance,p.distanceTo(q));
  }
}
for(const radius of [130,-130,500,-500]){
  const circle=s=>{
    const t=s/radius;
    return new T.Matrix4().makeRotationY(t).setPosition(radius*(1-Math.cos(t)),0,radius*Math.sin(t));
  };
  fit(circle(-9),circle(9));
}
const read=id=>JSON.parse(readFileSync('public/network/'+id+'.json','utf8'));
const net=createRailTime({express:read('express'),rim:read('rim')});
let pairs=0,headers=0;
const places=new Set(),modes=new Set();
assert.equal(trainBanner(),idle);
for(const circuit of net.circuits){
  const train=circuit.trains[0];
  for(const event of circuit.events){
    for(const time of [0,.1,1.5,3,18.999,19.5,22,27,46]){
      const state=net.train(train.id,train.start+event.time+time);
      const code=trainBanner(state);
      modes.add(state.phase);
      headers++;
      if(state.phase==='shunt'||state.phase==='reverse'){
        assert.equal(code,yard);continue;
      }
      const now=state.terminal||state.door===1||state.phase==='arrived'||state.phase==='opening';
      const id=now?state.station:state.next;
      places.add(id);
      assert.equal(boardLegend.stations[code%16],stations[id]);
      assert.equal(boardLegend.prefixes[Math.floor(code/16)],state.terminal?'LAST STOP':now?'NOW AT':'NEXT');
    }
  }
}
assert.equal(places.size,14);assert.equal(modes.size,8);
console.log('Timetable headers',headers,'stations',places.size,'phases',modes.size);
for(const id of ['R01','L01','E01']){
  const state={};
  for(let t=0;t<2600;t+=2.681){
    const {cars}=net.train(id,t,state);
    for(let i=1;i<cars.length;i++){
      fit(cars[i-1].matrix,cars[i].matrix);pairs++;
    }
  }
}
assert(clearance>.35&&overlap>.01,'Insufficient expansion room');
console.log('Gangway samples',pairs,'minimum shell separation',clearance,'apron overlap',overlap);

// A high-contrast cabin test. Every sample ray should meet a panel or
// transparent glazing. Record solid, laminated and leak paths separately.
const closure=assembly('express',-1,0,['body','cab','tail','leafA','leafB','passage'],true);
function scan(name,eye,dir,width=640,height=400){
  const pixels=Buffer.alloc(width*height);
  const leaks=[],materials=new Map();
  let back=0,pane=0;
  for(let i=0;i<height;i++)for(let j=0;j<width;j++){
    const u=((j+.5)/width-.5)*2,v=(.5-(i+.5)/height)*2;
    const r=dir(u,v);
    ray.origin.fromArray(eye);ray.direction.fromArray(r).normalize();
    const glass=closure.glazing.raycastFirst(ray,T.DoubleSide,0,35);
    const solid=closure.shell.raycastFirst(ray,T.FrontSide,0,35);
    if(!solid&&!glass){
      leaks.push([j,i]);
      const hidden=closure.shell.raycastFirst(ray,T.DoubleSide,0,35);
      if(hidden){
        back++;
        const {normal}=hidden.face;
        const key=Math.round(hidden.point.y*8)/8;
        if(!materials.has(key))materials.set(key,{k:0,point:hidden.point.toArray().map(x=>+x.toFixed(5)),N:normal.toArray().map(x=>+x.toFixed(5))});
        materials.get(key).k++;
      }
    }else if(glass&&(!solid||glass.distance<solid.distance)){
      pane++;pixels[i*width+j]=175;
    }else pixels[i*width+j]=44;
  }
  if(process.env.DIAG)console.log(name,[...materials.values()].sort((a,b)=>b.k-a.k).slice(0,8));
  if(dirOut)writeFileSync(join(dirOut,name+'.pgm'),Buffer.concat([Buffer.from('P5\n'+width+' '+height+'\n255\n'),pixels]));
  console.log(name,'leaks',leaks.length,'back-facing',back,'glass',pane,'samples',leaks.slice(0,4));
  assert.equal(leaks.length,0,
    name+' sampled a missing surface');
}
const dirOut=dir;
scan('cab',[0,2.72,-6.25],(u,v)=>[2.05*u,1.31*v,-1]);
scan('port',[0,2.72,0],(u,v)=>[-1,1.22*v,2.45*u]);
scan('roof',[0,2.72,0],(u,v)=>[1.86*v,1,3*u]);
scan('entrance',[0,2.72,-4.25],(u,v)=>[1,1.51*v,2.3*u]);
scan('service',[0,2.72,7.73],(u,v)=>[1,1.44*v,1.88*u]);
scan('through',[0,2.72,5.46],(u,v)=>[1.32*u,.95*v,1]);
scan('side',[-4,2.17,0],(u,v)=>[2.55,.977*v,7.45*u]);

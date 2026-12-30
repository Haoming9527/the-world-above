import test from 'node:test';
import assert from 'node:assert/strict';
import {painted,paper} from '../src/base/form.js';

function fixture(t){
  const old=new Map();
  function install(k,value){
    if(!old.has(k))old.set(k,Object.getOwnPropertyDescriptor(globalThis,k));
    globalThis[k]=value;
  }
  t.after(()=>{
    for(const [k,v] of old)if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];
  });
  install('document',{createElement(name){
    assert.equal(name,'canvas');
    const marks=[];
    const ctx={marks,save(){marks.push('save')},restore(){marks.push('restore')},scale(x,y){marks.push([x,y])}};
    return {getContext(name){assert.equal(name,'2d');return ctx},marks};
  }});
  const refs=[];
  install('WeakRef',class{
    constructor(value){this.value=value;refs.push(this)}
    deref(){return this.value}
  });
  install('matchMedia',()=>({matches:true}));
  const paint=(g,w,h)=>g.marks.push(['ink',w,h]);
  return {paint,install,release:()=>{for(const r of refs)r.value=undefined}};
}

test('An uploaded static print keeps exact drawing coordinates when its source is collected',t=>{
  const {paint,release}=fixture(t);
  const map=paper(768,977,paint).map,first=map.image;
  assert.deepEqual([first.width,first.height],[512,651]);
  assert.deepEqual(first.marks,['save',[512/768,651/977],['ink',768,977],'restore']);
  assert.equal(Object.getOwnPropertyDescriptor(map.source,'data').value,first);
  map.onUpdate(map);
  assert.equal(map.onUpdate,null);
  assert.equal(map.image,first);
  const clone=map.clone();
  assert.equal(map.source,clone.source);
  release();
  const second=clone.image;
  assert.notEqual(first,second);
  assert.equal(map.image,second);
  assert.deepEqual(second.marks,first.marks);
  assert.deepEqual([second.width,second.height],[first.width,first.height]);
  release();
  assert.deepEqual(map.image.marks,first.marks);
  map.image=first;
  release();
  assert.equal(clone.image,first);
});
test('Retaining a one-off drawing is independent of the coarse-pointer resolution',t=>{
  const {paint,release}=fixture(t);
  const plate=paper(768,828,paint,{retainCanvas:true}).map;
  assert.equal(plate.onUpdate,null);
  assert.deepEqual([plate.image.width,plate.image.height],[512,552]);
  const chart=paper(840,1450,paint,{fullResolution:true}).map;
  chart.onUpdate(chart);
  release();
  assert.deepEqual(chart.image.marks,[['ink',840,1450]]);
});
test('Live boards, bespoke atlases, small labels and desktops keep ordinary sources',t=>{
  const {paint,install}=fixture(t);
  const dynamic=painted(992,248,paint),atlas=paper(1960,536,paint,{fullResolution:true,retainCanvas:true}).map;
  const small=paper(256,77,paint).map;
  install('matchMedia',()=>({matches:false}));
  const desktop=paper(768,977,paint).map;
  assert.deepEqual(desktop.image.marks,[['ink',768,977]]);
  for(const map of [dynamic,atlas,small,desktop])assert.equal(map.onUpdate,null);
});
test('Missing weak references, texture replacement and non-configurable data never lose a source',t=>{
  const {paint,install,release}=fixture(t);
  const stored=paper(768,977,paint).map,first=stored.image;
  Object.defineProperty(stored.source,'data',{configurable:false});
  stored.onUpdate(stored);
  const swap=paper(768,977,paint).map;
  swap.image=first;
  swap.onUpdate(swap);
  release();
  assert.equal(stored.image,first);
  assert.equal(swap.image,first);
  install('WeakRef',undefined);
  const fallback=paper(768,977,paint).map;
  assert.equal(fallback.onUpdate,null);
  assert.deepEqual(fallback.image.marks,first.marks);
});
test('Staged prints release their canvas and redraw at exactly the same dimensions',t=>{
  const {paint}=fixture(t);
  t.mock.getter(globalThis,'navigator',()=>({userAgent:'AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15'}));
  let paints=0;
  const map=paper(800,560,(...a)=>{paints++;paint(...a)}).map;
  assert.equal(paints,0);
  const first=map.image,size=[first.width,first.height];
  assert.equal(map.image,first);
  map.onUpdate();
  assert.deepEqual([first.width,first.height],[1,1]);
  const next=map.image;
  assert.deepEqual([next.width,next.height],size);
  assert.deepEqual(next.marks,first.marks);
  assert.equal(paints,2);
  map.image=next;
  assert.equal(map.onUpdate,null);
  assert.equal(map.image,next);
});

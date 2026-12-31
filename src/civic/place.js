import {Color,Box3,Sphere,Vector3} from 'three';
import {civicFrame,civicFootprints,installation} from './sites.js';
import {CYCLE_PITCH} from '../cycles/index.js';

const hues=values=>values.map(hex=>new Color(hex).toArray());
const paints=hues([0x325954,0x344340,0x52635b,0x414f5b,0x814f39,0x2e4846,0x6d725d,0x315c62]);
const fabric=hues([0x62787b,0x9e5941,0x73704f,0x36475c,0x7b8c6c,0x4d5141,0xae865b,0x385c5f]);
const fleet=hues([0x28675d,0xaf6041,0xe9dfcc,0x37475d,0xbda15c,0x628988]);
const identity=[1,1,1];

function pieces(site,names,f){
  const {s=f.p.x,z=f.p.z,seed=Math.trunc(s*71+z*81),kind}=site;
  let value=(Math.imul(Math.trunc(seed),16777619)+71)>>>0;
  const next=n=>{
    value=(Math.imul(1664525,value)+1013904223)>>>0;
    return Math.floor(n*value/4294967296);
  };
  const result=[];
  function put(key,frame,rgb=identity){
    names.add(key);
    result.push({key,rgb,mat:new Float32Array(frame.mat.elements)});
  }
  function cycle(number,frame){
    const variant=(number%6+6)%6;
    put('bike'+variant,frame,fleet[variant]);
  }
  if(kind==='rack'){
    // Couriers and grocery models interchange at a common axle shoe.
    // An override can use null for a vacant space in a three-bay rail.
    const skip=next(6),start=next(6);
    for(let i=0;i<3;i++){
      const bay=f.offset((i-1)*CYCLE_PITCH,0,-.54);
      put('charger',bay);
      const vehicle=site.vehicles?site.vehicles[i]:
        (skip===i||skip===4&&i!==1?null:(start+i)%6);
      if(vehicle!=null&&vehicle>=0)cycle(vehicle,bay);
    }
  }else if(kind==='bicycle'){
    const sign=site.direction===1?-1:1;
    const parked=f.offset(-.585*sign,0,0,Math.PI*.5*sign);
    cycle(2*next(3)+1,parked);
    put('stand',parked);
    if(site.load??next(100)<41)put('load',parked);
  }else if(kind==='fountain'){
    put(kind,f);put('valve',f);
  }else put(kind,f,(kind==='cart'?fabric:paints)[next(8)]);
  return result;
}

// Only the local range around the camera is ever walked. Bins use bent
// world coordinates so the intrinsic seam does not split a short journey.
export function civicPlan(sites){
  const names=new Set(),cells=new Map(),fountains=[],parking=new Map();
  let count=0;
  for(const site of sites){
    const {kind}=site,shape=civicFootprints[kind];
    if(!shape)throw new TypeError('Unknown civic site '+kind);
    const [width,depth,height]=shape;
    const f=civicFrame(site),centre=f.point(0,height*.5,0);
    const radius=.5*Math.hypot(width,depth,height);
    const id=[centre.x,centre.y,centre.z].map(a=>Math.floor(a/78)).join('/');
    let cell=cells.get(id);
    if(!cell)cells.set(id,cell={items:[],box:new Box3()});
    const cycle=kind==='bicycle'||kind==='rack';
    const item={
      centre,shim:installation.get(site)?.shim||0,range:cycle?1:kind==='bollard'?2:0,
      bounds:new Sphere(centre,radius),parts:pieces(site,names,f),tap:kind==='fountain'?site:null,last:-1
    };
    if(item.tap)fountains.push(item);
    if(cycle)parking.set(site,item);
    // Only the few coherent groups along a major sightline retain their
    // coarsest model. All ordinary street objects keep the local budget.
    if(site.sightline>0){
      item.sightline=site.sightline*site.sightline;
      cell.sightline=Math.max(cell.sightline||0,site.sightline);
    }
    cell.items.push(item);cell.box.expandByPoint(centre);
    ++count;
  }
  const bins=[...cells.values()];
  for(const bin of bins){
    bin.sphere=bin.box.getBoundingSphere(new Sphere(new Vector3()));
    bin.sphere.radius+=2;
  }
  return {names,bins,count,fountains,parking};
}

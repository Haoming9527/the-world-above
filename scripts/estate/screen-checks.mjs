// Inspect the actual reusable roller and aperture geometry and survey
// every eligible opening. Dimensions include the guide clearance at the
// bottom rail and the fixing bite into the two masonry returns.
import assert from 'node:assert/strict';
import {measure} from './survey.mjs';
import {design} from '../../src/land/estate/near.js';
import {estateKey,sunScreen} from '../../src/land/estate/openings.js';
import {solarScreen} from '../../src/land/estate/joinery.js';
import {cladding as F} from '../../src/land/estate/plans.js';

const site=measure();
const g=solarScreen();
const {position:v,trim,scribe}=g.attributes;
const glass=g.index.array;
let homes=0,bays=0,covered=0,retracted=0,blocked=0;
const min={};
function measureFit(name,value){
  min[name]=Math.min(min[name]??Infinity,value);
}
// Independently evaluate the coefficient form of every triangle.
function inspect(w,h,sill,dx,dy,d){
  const box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  const p=[];
  for(let i=0;i<v.count;i++){
    const op=trim.getZ(i);
    const x=v.getX(i)*w+trim.getX(i)*dx+scribe.getX(i);
    const y=v.getY(i)*h+trim.getY(i)*dy+scribe.getY(i)+(op===2?sill-h*d:sill*op);
    const z=v.getZ(i);
    if(trim.getW(i)===17)for(const [j,t] of [x,y,z].entries()){
      box[j]=Math.min(box[j],t);
      box[j+3]=Math.max(box[j+3],t);
    }
    p.push([x,y,z]);
  }
  for(let i=0;i<glass.length;i+=3){
    const a=p[glass[i]],b=p[glass[i+1]],c=p[glass[i+2]];
    const cross=(j,k)=>(b[j]-a[j])*(c[k]-a[k])-(b[k]-a[k])*(c[j]-a[j]);
    const j=glass[i];
    const n=g.attributes.normal;
    assert(n.getX(j)*cross(1,2)+n.getY(j)*cross(2,0)+n.getZ(j)*cross(0,1)>1.e-6);
  }
  assert(Math.abs(box[0]+w*.5-.022)<1e-6&&Math.abs(box[3]-w*.5+.022)<1e-6);
  assert(Math.abs(box[1]-(sill+h*(1-d)))<1e-6&&Math.abs(box[4]-sill-h+.023)<1e-6);
  assert(box[2]>.21&&box[5]<.225);
}
for(let i=0;i<site.homeCount;i++){
  if(site.excludes.has(i))continue;
  const {a,facades}=design(site,i);
  let used=false;
  for(const f of facades){
    const {kind,style,side,unit,story,floors,cols,opening}=f;
    if(kind!==F.lime&&kind!==F.ceramic&&kind!==F.brick)continue;
    const {width:w,height:h,sill}=opening;
    for(let col=0;col<cols;col++)for(let row=0;row<floors;row++){
      if(row===0&&f.door&&col===(cols>>1))continue;
      if(f.grade&&f.grade[col]+.118>row*story+sill){blocked++;continue}
      if(kind===F.lime&&style<5){measureFit('leafMargin',unit*.5-w*.932-.001);continue}
      const n=estateKey(a,side,col,row,f.tenant);
      const d=sunScreen(n);
      bays++;
      if(!d){retracted++;continue}
      assert(d>=.193&&d<=.869001);
      used=true;
      measureFit('headroom',story-sill-h-.079);
      measureFit('apron',sill-.103);
      measureFit('jamb',unit*.5-w*.5-.026);
      measureFit('rail',h*(1.-d)-.023-.006);
      measureFit('extension',h*d-.023);
      if(covered++%197===0)inspect(w,h,sill,unit,story,d);
    }
  }
  if(used)homes++;
}
console.log({homes,bays,covered,retracted,blocked,min});
assert.equal(covered+retracted,bays);
assert(covered/bays>.301&&covered/bays<.333);
for(const [name,value] of Object.entries(min))assert(value>0,name+' installation clash '+value);


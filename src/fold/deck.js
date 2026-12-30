import * as T from 'three';
import {rng,smooth} from '../base/space.js';
import {coat,section} from './form.js';
import {paint} from './finishes.js';
import {S,Z,grade,ground,position,sides,profileSteps} from './route.js';

const tread=2.747;
const joints=[46,154,200];
export const edge=3.334;
export const rise=t=>smooth(35.5,45.1,Math.min(t,200-t));
const top=t=>grade(t)+.151+.294*rise(t);

function planks(floor){
  const v=new T.Vector3(),rand=rng(812723);
  // Oil-sealed timber bolted across the orthotropic deck. Retain one UV
  // island per half-board. The caulking is flush and filtered in the shader.
  for(let row=5;row<1600;row++){
    const a=row*.125,b=a+.125;
    const begin=joints.includes(a)?a+.079:a;
    const end=joints.includes(b)?b-.079:b;
    for(const side of sides){
      const repair=row>349&&row<356&&side>0||row>1191&&row<1196&&side<0;
      const age=rand(.778,1.163);
      const shade=coat(repair?0xb79e82:0xb7b6b8,age);
      const start=rand(0,1.68),origin=rand(0,1.83),flip=rand()<.5?-1:1;
      const i=floor.positions.length/3;
      const lo=side<0?-tread:0,hi=side<0?0:tread;
      const depth=(t,x)=>{
        const index=floor.finish.length;
        floor.vertex(position(t,x,0,v),start+flip*(t-a),origin+x,shade);
        floor.finish[index]=t;
        floor.finish[index+1]=x;
      };
      depth(begin,lo);
      depth(begin,hi);
      depth(end,lo);
      depth(end,hi);
      floor.indices.push(i,i+1,i+2,i+2,i+1,i+3);
    }
  }
}

function diaphragms(k,m,f){
  // Flange returns and the dark transverse seals over each panel break.
  // The main span has a diaphragm in line with every hanger node.
  for(let j=-9;j<=29;++j){
    const t=j<0?46+5*j:j>20?154+(j-20)*5:46+5.4*j;
    const h=grade(t);
    const angle=Math.atan(grade(t+.5)-grade(t-.5));
    k.origin(S,h,Z(t));
    k.box(f.flange,0,-.236,0,4.934,.037,.128,{rot:[angle,0,0],level:2});
    k.box(f.graphite,0,-.253,0,4.979,.013,.071,{rot:[angle,0,0],level:3});
    for(const side of sides){
      k.box(f.oxide,side*2.45,-.239,0,.211,.043,.137,{rot:[angle,0,0],level:3});
      k.post(f.zinc,side*2.406,-.264,0,.021,.015,{level:3,seg:6});
    }
  }
  // Recessed fairway lights, the central diamond and two limits. Even
  // the lower corners of the cases clear the bottom of the girder.
  for(const side of sides)for(const t of [79,100,121]){
    const center=t===100;
    const angle=center?Math.PI*.25:0;
    const d=center?.38:.18;
    k.origin(S+side*3.609,grade(t)+.102,Z(t));
    k.box(f.graphite,.022*side,0,0,.093,.39,d,{level:1,rot:[angle,0,0]});
    k.box(f.pale,.069*side,0,0,.037,.342,d-.045,{level:2,rot:[angle,0,0]});
    k.box(m.lamp,.091*side,0,0,.019,.256,d-.102,{level:2,rot:[angle,0,0]});
  }
}

export function deck({floor,treads,plates,low,k,m,f}){
  diaphragms(k,m,f);
  planks(floor);
  const near=profileSteps(false,true),far=profileSteps(true),flat=profileSteps();
  // Keep the same oak, slope, crossfall and seals on the reduced shell.
  // Unresolved boards use their mean tint and a continuous metric UV chart.
  const wash=coat(0xb7b6b8,(.778+1.163)*.5);
  treads.sweep(far,t=>[-tread,0,tread].map(x=>[x,ground(t,x),x]),wash);
  for(let i=0;i<treads.uv.length;i+=2){
    treads.finish[i*2]=treads.uv[i];
    treads.finish[i*2+1]=treads.uv[i+1];
  }
  for(const table of [plates,low]){
    const distant=table===low;
    const rows=distant?far:near;
    // A shallow steel floor links the two deep edge boxes. The thinnest
    // point of the approach governs navigation clearance.
    table.sweep(distant?rows:flat,t=>[[2.989,grade(t)-.221],[-2.989,grade(t)-.221]],paint.grey);
    for(const side of sides){
      const mirror={reverse:side<0,caps:true};
      table.sweep(flat,t=>{
        const y=grade(t),h=top(t);
        const profile=distant?
          [[2.84,-.221],[2.84,.107],[3.135,h-y],[3.605,h-y],[3.605,-.143],[3.44,-.248],[2.84,-.221]]:
          [[2.841,-.221],[2.841,.101],[2.856,.117],[3.044,.117],
            [3.112,h-y-.027],[3.141,h-y],[3.567,h-y],[3.608,h-y-.039],
            [3.608,-.112],[3.589,-.15],[3.487,-.227],[3.434,-.248],[3.026,-.248],[2.841,-.221]];
        return section(profile.map(([x,h])=>[side*x,y+h]));
      },distant?[paint.under,paint.grey,paint.red,paint.red,paint.under,paint.under]:
        [paint.grey,paint.edge,paint.edge,paint.under,paint.red,paint.red,paint.red,
          paint.red,paint.under,paint.under,paint.under,paint.grey,paint.grey],mirror);
      if(distant){
        // Preserve the metal strip between the oak and the kerb. The
        // drainage slot is only 21 mm wide and merges with its shadow.
        table.sweep(rows,t=>[[side*tread,ground(t,tread),0],
          [side*2.842,ground(t,2.842)+.007,.095]],paint.grey,{reverse:side<0});
        continue;
      }
      // Replaceable capping folded around the outside edge. Its lower
      // return throws water clear of the seam below.
      table.sweep(rows,t=>{
        const h=top(t),x=side;
        return [[x*3.606,h-.064,0],[x*3.619,h-.064,.013],
          [x*3.624,h-.079,.028],[x*3.624,h-.104,.053],[x*3.606,h-.104,.071,.62]];
      },[paint.edge,paint.edge,paint.chalk,paint.grey],mirror);
      // Open drain between boards and the edge kerb. A row of transverse
      // weirs keeps a film of runoff below the upper surface.
      table.sweep(flat,t=>{
        const y=x=>ground(t,x),s=side;
        return [[s*tread,y(tread),0],[s*2.761,y(2.761),.014],[s*2.766,y(2.766)-.008,.023],
          [s*2.766,y(2.766)-.037,.054],[s*2.787,y(2.787)-.037,.075],[s*2.787,y(2.787)-.008,.106],
          [s*2.794,y(2.794),.116],[s*2.835,y(2.835),.156],[s*2.842,y(2.842)+.007,.166]];
      },[paint.steel,paint.grey,paint.drip,paint.neoprene,paint.drip,paint.edge,paint.fluted,paint.grey],{reverse:side<0});
      // Paint line on the underside of the two upturned flanges.
      table.sweep(flat,t=>{
        const y=grade(t);
        return [[2.52*side,y-.221,0],[2.511*side,y-.235,.016],[2.456*side,y-.235,.071],
          [2.448*side,y-.221,.088]];
      },[paint.base,paint.chalk,paint.under],mirror);
    }
  }
  // The south quay has a 508 mm coping with a slightly proud top course.
  // Turn the membrane up under its outside face and seal the moving seam.
  const lip=(stages,y,finish)=>plates.sweep(stages,
    t=>[-tread,0,tread].map(s=>[s,ground(t,s)+y]),finish);
  lip([0,.126,.253,.379,.481],-.0018,paint.neoprene);
  lip([.481,.515],.0025,paint.neoprene);
  lip([.515,.553],.0024,paint.steel);
  lip([.553,.581],.0016,paint.neoprene);
  lip([.581,.625],.0024,paint.steel);
  for(const t of joints){
    const x=[-tread,0,tread];
    const across=(offset,height=0)=>x.map(s=>[s,ground(t+offset,s)+height]);
    for(const sign of sides){
      if(t===0&&sign<0||t===200&&sign>0)continue;
      const offsets=sign<0?[-.079,-.071,-.024,-.018]:[.018,.024,.071,.079];
      plates.sweep(offsets.map(o=>t+o),u=>across(u-t,Math.abs(u-t)>.079-.0001?0:.002),paint.steel);
    }
    const limits=[Math.max(0,t-.018),Math.min(200,t+.018)];
    plates.sweep(limits,u=>across(u-t,.001),paint.neoprene);
  }
}


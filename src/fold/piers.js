import {R,WATER,mix} from '../base/space.js';
import {S,Z,sides,grade} from './route.js';
import {coat,section} from './form.js';
import {edge} from './deck.js';

// Apply the changing dark band at water level in local elevation. The
// rough limestone sample breaks up the drying front above the fenders.
export function cutwaters(m){
  const mat=m.limestone.clone();
  mat.vertexColors=true;mat.name='Waterline • dressed stone';
  mat.customProgramCacheKey=()=>'spindle-cutwaters-v1';
  mat.onBeforeCompile=sh=>{
    sh.vertexShader='varying float vFlood;\n'+sh.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vFlood=${(R-WATER).toFixed(4)}-length(vec2(position.x,${R.toFixed(3)}-position.y));
      `);
    sh.fragmentShader='varying float vFlood;uniform float uWet;\n'+sh.fragmentShader
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float coarse=clamp(roughnessFactor-.574,-.38,.35);
        float drying=(.11+.05*coarse)*(.97+uWet);
        float line=vFlood-.244-.44*coarse;
        float film=1.-smoothstep(-.156,drying,line);
        float scum=1.-smoothstep(.0,.31,abs(line+.12));
        diffuseColor.rgb*=vec3(1.)-film*vec3(.33,.298,.245);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.031,.036,.015),scum*.31);
        roughnessFactor=mix(roughnessFactor,.292,film*.83);
        roughnessFactor*=1.-.226*uWet;
      `);
  };
  return mat;
}

export const bearings=[16,31,46,154,169,184];
const granite=coat(0xcdcabe,.87);
const splash=coat(0x726e56,.769);
const worn=coat(0xaaa493,.937);

function shaft(table,t,y,strong){
  const width=strong?1.067:.788;
  const face=(sectionHeight,x0,x1,x2,x3,mat,foot=1)=>{
    const [h,b]=sectionHeight;
    const rows=[-1,-.943,-.749,.749,.943,1].map(s=>t+s*width*foot);
    table.sweep(rows,u=>{
      const d=Math.abs(u-t)/(width*foot);
      const e=d>.975?.186:d>.9?.048:0;
      return section([[x0+e,h,.73],[x1+e,b,.957],[x2-e,b,.957],[x3-e,h,.73],[x0+e,h,.73]]);
    },mat,{caps:true});
  };
  face([-5.95,-2.728],-2.52,-2.362,2.362,2.52,splash,1.18);
  face([-2.731,-2.261],-2.362,-2.31,2.31,2.362,splash,1.18);
  face([-2.265,-2.12],-2.31,-2.29,2.29,2.31,worn,1.18);
  face([-2.124,-1.991],-2.29,-2.218,2.218,2.29,granite,1.18);
  // Open fork supporting the outboard edge boxes. Line up the two bearing
  // centres with the girder, preserving the void between the two arms.
  const top=y-1.242;
  for(const side of sides){
    const a=side>0?[.614,1.791,3.52,2.037]:[-2.037,-3.52,-1.791,-.614];
    face([-2.008,top],...a,granite,.89);
    const x=side*2.712;
    face([top-.035,y-.874],x-.784,x-1.088,x+1.088,x+.784,granite,.968);
    face([y-.883,y-.719],x-1.088,x-1.088,x+1.088,x+1.088,worn,.968);
  }
}

function contacts(k,f,t,y){
  const pitch=Math.atan((grade(t+.5)-grade(t-.5)));
  for(const side of sides){
    k.origin(S+side*edge,y,Z(t));
    k.box(f.graphite,0,-.678,0,.792,.091,.899,{level:0});
    k.box(f.black,0,-.532,0,.511,.231,.652,{level:0});
    k.box(f.zinc,0,-.39,0,.562,.092,.733,{level:0,rot:[pitch,0,0]});
    k.box(f.black,0,-.3,0,.448,.108,.593,{level:0,rot:[pitch,0,0]});
    for(const a of sides){
      k.box(f.brick,a*.297,-.55,0,.084,.171,.64,{level:2});
      for(const dz of sides){
        k.post(f.nickel,a*.312,-.607,.373*dz,.038,.078,{seg:6,level:3});
      }
    }
    k.origin(S+side*2.238,-2.5,Z(t));
    // The fenders take the wake and leave a thin sheltered salt line
    // on the flank of the lower plinth.
    const reach=t===46||t===154?1.11:.814;
    k.box(f.graphite,side*.149,.057,0,.217,.329,reach*2,{level:1});
    for(const a of [-1,0,1]){
      const z=reach*.702*a;
      k.box(f.black,side*.179,.081,z,.26,1.291,.227,{level:1});
      k.box(f.brick,side*.193,.574,z,.269,.198,.231,{level:2});
      k.box(f.pale,side*.205,.583,z,.252,.05,.23,{level:2});
    }
  }
}

export function foundations({stone,k,f}){
  for(const t of bearings){
    const y=grade(t);
    const main=t===46||t===154;
    shaft(stone,t,y,main);
    contacts(k,f,t,y);
  }
  for(const side of sides){
    const north=side>0;
    const t=north?200:0;
    const y=grade(t);
    const start=north?t-1.455:t;
    const end=north?t:t+1.455;
    const face=(a,b,x,r,shade)=>stone.sweep([a,b],u=>{
      const h=mix(grade(a),grade(b),(u-a)/(b-a));
      return section([[-x,r],[-x,h-.254],[x,h-.254],[x,r],[-x,r]]);
    },shade,{caps:true});
    face(start,end,3.976,-5.9,granite);
    k.origin(S,y,Z(t)+side*.774);
    k.box(f.graphite,0,-.217,0,7.054,.078,1.262,{level:0});
  }
}


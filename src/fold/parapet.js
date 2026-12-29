import * as T from 'three';
import {S,Z,sides,profileSteps,grade,absolute} from './route.js';
import {section} from './form.js';
import {paint} from './finishes.js';
import {grateGLSL} from '../ways/pickets.js';

const offset=h=>2.871+.068*h;
const low=.175,high=1.151;
const foot=.12,top=1.186;

function posts(k,f){
  const lean=Math.atan(.068);
  for(const side of sides){
    for(let i=0;i<=100;i++){
      const t=i===0?.403:i===100?199.597:i*2;
      const y=grade(t);
      k.origin(S,y,Z(t));
      const z=i===0||i===100?.096:.069;
      const mid=(top+foot)*.5;
      k.box(f.zinc,offset(mid)*side,mid,0,.044,top-foot+.016,z,{rot:[0,0,-side*lean],level:1});
      k.box(f.graphite,offset(.15)*side,.138,0,.116,.044,.197,{level:3});
      for(const d of sides){
        k.post(f.nickel,offset(.15)*side,.164,.074*d,.011,.014,{level:4,seg:6});
      }
      k.box(f.nickel,2.893*side,.901,0,.123,.029,.028,{level:3});
      // The bracket wraps below the grip to clear the running hand.
      k.box(f.bronze,2.843*side,.921,0,.022,.037,.025,{level:3});
    }
  }
}

function extrude(plates,coarse){
  const rows=profileSteps(coarse);
  for(const side of sides){
    const options={reverse:side<0,caps:paint.brass};
    const sweep=(shape,finish,params=options)=>{
      plates.sweep(rows,t=>section(shape.map(([x,y])=>[side*x,grade(t)+y])),finish,params);
    };
    if(coarse){
      sweep([[2.837,1.15],[2.837,1.237],[2.961,1.237],[2.961,1.15],[2.837,1.15]],
        [paint.brass,paint.cap,paint.brass,paint.light]);
      sweep([[2.82,.931],[2.82,.979],[2.866,.979],[2.866,.931],[2.82,.931]],paint.brass);
      continue;
    }
    // Folded sheet on its powder-coated extrusion. Keep the bright insert
    // behind the inner lip so pedestrians never see the diode at eye height.
    const arc=[[2.839,1.165],[2.839,1.198],[2.841,1.209],[2.846,1.218],
      [2.854,1.225],[2.866,1.231],[2.889,1.237],[2.921,1.239],
      [2.949,1.236],[2.965,1.23],[2.976,1.221],[2.98,1.21],[2.981,1.194],[2.981,1.165]];
    const sheen=arc.map((_,i)=>i>=4&&i<=9?paint.polished:i===0||i===arc.length-1?paint.weather:paint.grip);
    sweep(arc,sheen,{...options,smooth:true});
    const lip=[[2.981,1.165],[2.974,1.15],[2.967,1.15],[2.967,1.142],[2.916,1.142],
      [2.916,1.157],[2.869,1.157],[2.854,1.149],[2.85,1.149],[2.839,1.157],[2.839,1.165]];
    sweep(lip,[paint.grip,paint.weather,paint.base,paint.grey,paint.steel,paint.light,paint.opal,
      paint.base,paint.opal,paint.under],options);
    for(let t=8;t<200;t+=8){
      const collar=arc.map(([x,y])=>[x+.004*Math.sign(x-2.911),y+.003]);
      plates.sweep([t-.021,t+.021],u=>section(collar.map(([x,y])=>[side*x,grade(u)+y])),
        paint.steel,{...options,smooth:true,caps:paint.grey});
    }
    sweep([[2.85,.151],[2.85,.181],[2.904,.181],[2.904,.151],[2.85,.151]],paint.steel);
    const tube=Array.from({length:17},(_,i)=>{
      const a=i*Math.PI/8;
      return [2.846+.026*Math.sin(a),.951+.026*Math.cos(a)];
    });
    sweep(tube,paint.grip,{...options,smooth:true});
  }
}

// Two nets run in parallel, 4.6 mm apart. Trace both planes at grazing
// angles and integrate their round wire over a pixel. Distant views converge
// to the projected solid fraction, independently of the number of diamonds.
const cableFunctions=/*glsl*/`
varying vec2 vBraid;
// 0 dithered depth, 1 alpha-to-coverage, 2 analytic blend.
uniform float uScreenMS;
${grateGLSL}
vec2 cableBand(float t,float slope,float viewSlope){
  float pitch=.101;
  float normalSpan=.0043*sqrt(1.+slope*slope+viewSlope*viewSlope);
  float shape=grating(t,pitch,normalSpan,fwidth(t));
  float offset=(fract(t/pitch+.5)-.5)*pitch;
  return vec2(shape,clamp(offset*2./normalSpan,-1.,1.));
}
`;
const cableShade=/*glsl*/`
  vec3 ax=normalize(dFdx(-vViewPosition)*dFdy(vBraid.y)-dFdy(-vViewPosition)*dFdx(vBraid.y));
  vec3 ay=normalize(dFdy(-vViewPosition)*dFdx(vBraid.x)-dFdx(-vViewPosition)*dFdy(vBraid.x));
  float turn=sign(dFdx(vBraid.x)*dFdy(vBraid.y)-dFdx(vBraid.y)*dFdy(vBraid.x));
  ax*=turn;ay*=turn;
  vec3 plane=normalize(cross(ax,ay));
  vec3 sight=normalize(vViewPosition);
  float incidence=dot(plane,sight);
  vec2 slopes=vec2(dot(ax,sight),dot(ay,sight))*sign(incidence)/max(.042,abs(incidence));
  float slope=.725;
  vec2 value=vBraid.x+vec2(slope,-slope)*vBraid.y;
  vec2 advance=slopes.x+vec2(slope,-slope)*slopes.y;
  vec2 q=value+.0023*advance*vec2(1.,-1.);
  vec2 u=cableBand(q.x,slope,advance.x),v=cableBand(q.y,slope,advance.y);
  float hit=1.-(1.-u.x)*(1.-v.x);
  float attrition=(1.-smoothstep(72.,215.,length(vViewPosition)));
  hit*=attrition;
  bool primary=incidence>0.?u.x>0.||v.x==0.:u.x>0.&&v.x==0.;
  vec2 chosen=primary?u:v;
  float direction=primary?1.:-1.;
  vec3 wire=normalize(ay-ax*slope*direction);
  vec3 face=normalize(sight-wire*dot(wire,sight));
  vec3 flank=normalize(cross(wire,face))*sign(incidence);
  float radius=chosen.y*(1.-smoothstep(.0017,.0087,max(fwidth(q.x),fwidth(q.y))));
  vec3 braidNormal=normalize(face*sqrt(max(.0001,1.-radius*radius))+flank*radius);
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(hit<.001||(uScreenMS<.5&&hit<noise))discard;
  diffuseColor.a=uScreenMS>1.5?hit:uScreenMS>.5?clamp(hit+(noise-.5)*.243,0.,1.):1.;
  diffuseColor.rgb*=.74+.26*abs(incidence);
`;

function braid(parent){
  const rows=profileSteps(),vertices=[],coords=[],index=[];
  for(const side of sides){
    for(let j=0;j<rows.length;++j){
      const t=rows[j],i=vertices.length/3;
      for(const h of [low,high]){
        const p=absolute(t,side*offset(h),grade(t)+h);
        vertices.push(p.x,p.y,p.z);
        coords.push(t,h-low);
      }
      if(j>0)index.push(i-2,i-1,i,i,i-1,i+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  geometry.setIndex(index);geometry.computeVertexNormals();
  const samples={value:0};
  const mesh=new T.MeshStandardMaterial({color:0x89857c,roughness:.393,metalness:.631,side:T.DoubleSide});
  mesh.name='Stainless net';
  mesh.alphaToCoverage=true;
  mesh.customProgramCacheKey=()=>'spindle-mesh-r1';
  mesh.onBeforeCompile=sh=>{
    sh.uniforms.uScreenMS=samples;
    sh.vertexShader='varying vec2 vBraid;\n'+sh.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvBraid=uv;');
    sh.fragmentShader=cableFunctions+sh.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+cableShade)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=braidNormal;')
      .replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.074,.033,.011)*uNight*(.2+vBraid.y*vBraid.y);');
  };
  const woven=new T.Mesh(geometry,mesh);
  woven.name='Tensioned diamond wire';
  woven.onBeforeRender=r=>{samples.value=mesh.transparent?2:r.getRenderTarget()?.samples?1:0};
  woven.receiveShadow=true;
  parent.add(woven);
  return woven;
}

export function parapets({near,plates,low:shell,k,f}){
  posts(k,f);
  extrude(plates,false);
  extrude(shell,true);
  return braid(near);
}


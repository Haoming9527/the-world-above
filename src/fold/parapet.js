import * as T from 'three';
import {S,Z,sides,profileSteps,grade,absolute} from './route.js';
import {section} from './form.js';
import {paint} from './finishes.js';
import {net,weaveGLSL} from './weave.js';
import {grateGLSL} from '../ways/pickets.js';

const offset=h=>net.foot+net.lean*h;
const {low,high}=net;
const foot=.12,top=1.186;

function posts(k,f){
  const lean=Math.atan(net.lean);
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
    // Folded sheet on its powder-coated extrusion. Keep the bright insert
    // behind the inner lip so pedestrians never see the diode at eye height.
    const arc=[[2.839,1.165],[2.839,1.198],[2.841,1.209],[2.846,1.218],
      [2.854,1.225],[2.866,1.231],[2.889,1.237],[2.921,1.239],
      [2.949,1.236],[2.965,1.23],[2.976,1.221],[2.98,1.21],[2.981,1.194],[2.981,1.165]];
    const sheen=arc.map((_,i)=>i>=4&&i<=9?paint.polished:i===0||i===arc.length-1?paint.weather:paint.grip);
    // A flat substitute reflects the sunrise from its entire width. Retain
    // the rolled crown and grip, even when the collars no longer resolve.
    sweep(arc,sheen,{...options,smooth:true});
    const segments=coarse?8:16;
    const tube=Array.from({length:segments+1},(_,i)=>{
      const a=i*2*Math.PI/segments;
      return [2.846+.026*Math.sin(a),.951+.026*Math.cos(a)];
    });
    sweep(tube,paint.grip,{...options,smooth:true});
    if(coarse){
      sweep([[2.981,1.165],[2.918,1.151],[2.87,1.151],[2.839,1.165]],
        [paint.grey,paint.light,paint.under],options);
      continue;
    }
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
  }
}

// Two nets run in parallel, 4.6 mm apart. Trace both planes at grazing
// angles and integrate their round wire over a pixel. Distant views converge
// to the projected solid fraction, independently of the number of diamonds.
const cableFunctions=/*glsl*/`
centroid varying vec2 vBraid;
uniform vec2 uCoverNet;
${grateGLSL}
${weaveGLSL}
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
  vec2 advance=slopes.x+winding*slopes.y;
  vec2 q=vBraid.x+winding*vBraid.y+halfGap*advance*vec2(1.,-1.);
  vec2 span=wireSpan(advance);
  vec2 band=wireCoverage(q,span,fwidth(q));
  float hit=1.-(1.-band.x)*(1.-band.y);
  bool primary=incidence>0.?band.x>0.||band.y==0.:band.x>0.&&band.y==0.;
  vec2 off=(fract(q/pitchNet+.5)-.5)*(pitchNet*2./${net.diameter})/span;
  float shift=clamp(primary?off.x:off.y,-1.,1.);
  vec3 wire=normalize(ay-ax*(primary?winding.x:winding.y));
  vec3 face=normalize(sight-wire*dot(wire,sight));
  vec3 flank=normalize(cross(wire,face))*sign(incidence);
  float radius=shift*(1.-smoothstep(.0017,.0087,max(fwidth(q.x),fwidth(q.y))));
  vec3 braidNormal=normalize(face*sqrt(max(.0001,1.-radius*radius))+flank*radius);
  // Allocate integral MSAA samples to the projected wire. Diffuse the
  // fractional remainder between neighbouring pixels and successive
  // exposures. Single-sample render targets still write real depth.
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uCoverNet.y);
  float samples=floor(hit*uCoverNet.x+noise);
  diffuseColor.a=uCoverNet.x>0.?samples/uCoverNet.x:hit;
  if(diffuseColor.a<.001)discard;
  diffuseColor.rgb*=.74+.26*abs(incidence);
`;

function braid(parent,view){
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
  const cover={value:new T.Vector2(1,0)};
  const mesh=new T.MeshStandardMaterial({color:0x89857c,roughness:.393,metalness:.631,side:T.DoubleSide});
  mesh.name='Stainless net';
  mesh.alphaToCoverage=true;
  mesh.customProgramCacheKey=()=>'spindle-mesh-r2';
  mesh.onBeforeCompile=sh=>{
    sh.uniforms.uCoverNet=cover;
    sh.vertexShader='centroid varying vec2 vBraid;\n'+sh.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvBraid=uv;');
    sh.fragmentShader=cableFunctions+sh.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+cableShade)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=braidNormal;')
      .replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.074,.033,.011)*uNight*(.2+vBraid.y*vBraid.y);');
  };
  const woven=new T.Mesh(geometry,mesh);
  woven.name='Tensioned diamond wire';
  woven.onBeforeRender=r=>{
    const target=r.getRenderTarget();
    const phase=view?.target===target&&view.emulsion?.enabled?view.emulsion.age:0;
    const plate=target&&target===view?.field?.targets.frame;
    cover.value.set(plate?0:target?.samples||1,((phase*3)%8)/8);
  };
  woven.receiveShadow=true;
  parent.add(woven);
  return woven;
}

export function parapets({app,group,plates,low:shell,k,f}){
  posts(k,f);
  extrude(plates,false);
  extrude(shell,true);
  return braid(group,app.view);
}


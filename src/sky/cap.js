import * as T from 'three';
import {opticalPort} from './throat.js';
import {L,R,TAU,rng,X,Y,Z} from '../base/space.js';
import {landVertex,worldFragment} from '../land/haze.js';
import {Yard,rotate,P,wheelPoint as wp} from './alloy.js';

// An end wall is a shallow pressure dome faced with shutters and collector
// relays. The outer edge returns below the ground. Ring structures in front
// of it carry the gantries and the zero-gravity bearings.
const steps=[
  [0,266],[220,266],[243,246],[306,246],[309,277],[389,278],[441,255],
  [449,233],[700,225],[725,211],[734,205],[764,211],[803,198],[1070,163],
  [1083,152],[1116,153],[1124,168],[1461,131],[1471,125],[1491,125],[1498,128],
  [1815,87],[1880,76],[1935,59],[2185,41],[2196,30],[2234,30],[2255,36],
  [2510,11],[2560,-1],[2638,-2]
];
function capGeo(side){
  const count=320,positions=[],normals=[],uv=[],indices=[];
  for(let k=0;k<steps.length;k++){
    const [r,z]=steps[k];
    const prev=steps[Math.max(0,k-1)],next=steps[Math.min(steps.length-1,k+1)];
    const angle=Math.atan2(next[1]-prev[1],next[0]-prev[0]);
    const slope=Math.sin(angle);
    for(let j=0;j<=count;j++){
      const a=j*TAU/count,s=Math.sin(a),c=Math.cos(a);
      positions.push(r*s,R-r*c,side*(L/2+z));
      normals.push(s*slope,-c*slope,-side*Math.cos(angle));
      uv.push(j/count,r);
      if(j>0&&k>0){
        const i=k*(count+1)+j;
        if(side<0)indices.push(i-count-2,i-1,i,i-count-2,i,i-count-1);
        else indices.push(i-count-2,i,i-1,i-count-2,i-count-1,i);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);return g;
}

const capMaterial=()=>worldFragment(/*glsl*/`
  float r32(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1487,.10732,.15519));
    q+=dot(q,q.yzx+39.56);return fract((q.x+q.y)*q.z);
  }
  float strip(float x,float w){
    float a=max(.0001,.58*fwidth(x));
    return mix(1.-smoothstep(w-a,w+a,abs(fract(x+.5)-.5)),w*2.,smoothstep(.24,.55,a));
  }
  void main(){
    #include <logdepthbuf_fragment>
    float radius=vT.y,t=vT.x;
    vec2 module=vec2(t*72.,radius/74.);
    float shutter=r32(floor(module));
    vec2 plate=floor(module*vec2(6.,8.));
    float surface=r32(plate);
    float louvers=strip(radius/5.9,.14);
    float split=strip(module.x,.023);
    float hoop=strip(module.y,.068);
    float panels=strip(module.x*6.,.031);
    float outer=step(1992.,radius);
    float central=1.-step(428.,radius);
    float gallery=1.-smoothstep(4.,12.,abs(mod(radius+104.,352.)-176.));
    vec3 pigment=mix(vec3(.055,.076,.103),vec3(.312,.365,.412),.16+shutter*.73);
    pigment=mix(pigment,vec3(.35,.35,.294),outer*.7);
    pigment*=1.03-.58*split-.40*hoop-.42*louvers-.26*panels;
    pigment*=.85+surface*.284;
    pigment=mix(pigment,vec3(.025,.033,.036),max(central,gallery*.466));
    vec3 ray=dirLight(vP);
    float f=dot(normalize(vN),ray);
    float shutterShade=smoothstep(.28,.97,shutter);
    vec3 color=pigment*(uSkylight*(.39+shutterShade*.66)+uFlux*(.026+.11*max(0.,f)));
    vec3 pane=vec3(.082,.155,.19);
    color+=gallery*(pane*(.26+surface))*(.286+uDay*.714);
    float marks=strip(module.x*6.,.11)*gallery;
    float doors=step(.737,surface)*strip(radius*.167,.146);
    color+=vec3(.369,.192,.077)*uNight*(marks+.26*doors);
    if(radius<211.){
      float deep=strip(radius/35.,.055);
      color*=.46;
      color+=vec3(.085,.126,.173)*deep;
    }
    gl_FragColor=vec4(lightThroughAir(color,vP),1.);
  }
`);

export function endWall(parent,rig,side){
  const z=side*L*.5;
  const yard=new Yard(side<0?'The east gate':'The west gate');
  const rand=rng(side*473);
  const wall=new T.Mesh(capGeo(side),new T.ShaderMaterial({
    name:'Dome lining',uniforms:rig.uniforms,vertexShader:landVertex,fragmentShader:capMaterial()
  }));
  parent.add(wall);
  const ring=(r,t,h,color,k=0)=>yard.hoop(r,t,z+h*side,color,k);
  const point=(r,t,h)=>wp(r,t,z+side*h);
  ring(230,21,-47,P.warm);ring(260,13,-57,P.steel);
  ring(332,21,-69,P.lip);ring(356,4,-74,P.light,4);
  ring(741,8,97,P.ceramic);ring(1112,16,52,P.dark);
  ring(1116,4,29,P.light,4);ring(1444,4,26,P.steel);
  const updatePort=opticalPort(yard,side,steps,parent,rig);
  ring(2147,21,-78,P.ceramic);ring(2189,15,-83,P.dark);
  ring(2349,9,-95,P.cable);ring(2469,4,-101,P.light,4);
  // Segmented rim, in compression at the outside of the fan. Tapered ties
  // lead back to the floating, concentric bearings.
  for(let i=0;i<36;i++){
    const a=TAU*i/36,g=rotate(a);
    const main=i%3===0;
    const nose=point(354,a,-63);
    const rim=point(2160,a,-72);
    const bracket=point(1821,a,-42);
    if(main){
      yard.box(point(2280,a,-65),80,605,93,g,P.dark,2);
      yard.box(point(2280,a,-103),62,587,44,g,P.lip);
      yard.box(bracket,108,138,139,g,P.steel);
      yard.box(nose,93,92,82,g,P.steel,2);
      yard.box(point(1526,a,41),32,1360,91,g,P.zinc);
      yard.box(point(596,a,48),33,628,94,g,P.cable,2);
      for(const s of [-1,1]){
        const b=point(2160,a+s*.017,-82);
        yard.rod(b,point(350,a+s*.056,-64),4.8,P.ceramic);
        yard.rod(b,point(744,a+s*.066,89),2.2,P.steel);
      }
    }else if(i!==(side<0?7:29))yard.rod(bracket,nose,2.7,P.cable);
    yard.rod(nose,point(230,a,-47),5.3,P.dark);
    const tip=point(2147,a,-76);
    yard.rod(tip,point(2580,a,-24),7.2,P.warm);
    for(let j=0;j<4;j++){
      const t=a+j*TAU/144;
      const r=rand(116.,269.);
      yard.box(point(2360,t,6),rand(42,105),r,55,rotate(t),rand()>.23?P.steel:P.warm,2);
      yard.box(point(2120,t,-65),rand(31,63),48,54,rotate(t),P.dark,1);
      for(const h of [305,342]){
        yard.box(point(h,t,-41),12,37,69,rotate(t),rand()>.5?P.steel:P.zinc,2);
      }
    }
  }
  // Structural connection from the bearing face to the real end wall.
  for(let i=0;i<16;i++){
    const t=i*TAU/16;
    yard.rod(point(241,t,-49),point(260,t,263),13,P.zinc);
    yard.strut(point(335,t,-70),point(433,t,240),28,45,P.dark,2);
  }
  const gate=yard.finish(parent,rig);
  gate.updatePort=updatePort;
  return gate;
}


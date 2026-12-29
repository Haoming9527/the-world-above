import {groundSkin} from '../../src/land/soil.js';

// Isolate the shader from city lighting and camera tone mapping. Only
// measured soil textures, their real sampler layout and the angular
// response of the surface participate.
export function mineralCheck({land,renderer},readPixels){
  const u=land.ground.uniforms;
  const side=256;
  const run=(w,h,body)=>readPixels(renderer,w,h,u,`
    ${u.uSoilNormals?'#define NORMAL_LAYERS':''}
    ${groundSkin}
    void main(){
      vec2 xy=(gl_FragCoord.xy-.5)/vec2(${w-1}.,${h-1}.);
      ${body}
    }
  `);
  // Rotate the normal, keeping the physical point on the rock still.
  // Mixing the UV coordinates would send it across many scan repeats.
  const cliff=run(side,side+1,`
    float a=xy.y*6.2831853;
    vec3 normal=normalize(vec3(cos(a),.22,sin(a)));
    float wet;
    vec2 p=vec2(-5228.,3472.)+vec2(12.,-4.5)*xy.x;
    vec3 pigment=silt(p,-2.5,2.,231.,vec3(0.),vec3(0.,1.,0.),normal,vec3(.16),0.,wet);
    bool ok=abs(length(normal)-1.)<.001 && wet==0.;
    gl_FragColor=vec4(pigment,ok?1.:0.);
  `);
  let normalErrors=0,angular=0,wrap=0,difference=0;
  for(let y=0;y<=side;y++)for(let x=0;x<side;x++){
    const id=(x+y*side)*4;
    if(cliff[id+3]!==255)normalErrors++;
    if(!y)continue;
    for(let k=0;k<3;k++){
      const d=Math.abs(cliff[id+k]-cliff[id+k-side*4]);
      angular=Math.max(angular,d);difference+=d;
      if(y===side)wrap=Math.max(wrap,Math.abs(cliff[id+k]-cliff[x*4+k]));
    }
  }
  // A vertical sweep through the same sand patch. Reflectance and the
  // surface film should go in opposite directions as material dries.
  const beach=run(side,129,`
    float film;
    vec3 normal=normalize(vec3(.31,1.,-.2));
    vec2 p=vec2(215.,-179.)+vec2(9.27,1.33)*xy.x;
    vec3 pigment=silt(p,-2.5,1.65,-2.5+.8*xy.y,vec3(0.,0.,1.),vec3(0.,1.,0.),normal,vec3(.16),0.,film);
    gl_FragColor=vec4(pigment,film);
  `);
  let reversals=0,dry=0,wet=0,toe=0,edge=0;
  for(let x=0;x<side;x++){
    const a=4*x,b=a+128*side*4;
    for(let i=a;i<b;i+=side*4)if(beach[i+3]<beach[i+side*4+3])reversals++;
    wet+=beach[a+1];dry+=beach[b+1];
    toe+=beach[a+3];edge+=beach[b+3];
  }
  // Elevation alone must never turn pasture into rock. Mapped mineral
  // deposits on that same gentle slope should alter the grain and tint.
  const hill=run(side,6,`
    float film;
    vec3 normal=normalize(vec3(.03,1.,-.14));
    vec2 p=vec2(-7010.,8081.)+vec2(32.9,-4.15)*xy.x;
    vec3 pigment=silt(p,-2.5,3.1,xy.y<.33?23.:519.,vec3(0.),vec3(0.,1.,0.),normal,vec3(.16),step(.68,xy.y),film);
    gl_FragColor=vec4(pigment,film);
  `);
  let heightDrift=0,rockSignal=0;
  for(let x=0;x<4*side;x++){
    const same=hill[x+2*side*4],rock=hill[x+4*side*4];
    heightDrift=Math.max(heightDrift,Math.abs(hill[x]-same));
    if(x%4!==3)rockSignal+=Math.abs(same-rock)/(3*side);
  }
  // Integrate the direct GGX term over the incident hemisphere with
  // uniform solid-angle samples. The shader already includes cos(theta).
  const reflected=[];
  for(const cosine of [.95,.5,.12,.035]){
    const field=run(256,192,`
      vec3 n=vec3(.0,1.,.0);
      vec3 eye=vec3(sqrt(1.-${cosine*cosine}),${cosine},.0);
      float c=gl_FragCoord.x/256.,r=sqrt(1.-c*c);
      float angle=gl_FragCoord.y*6.2831853/192.;
      vec3 l=vec3(r*cos(angle),c,r*sin(angle));
      uint v=floatBitsToUint(wetReturn(n,n,eye,l,vec3(.0),vec3(1.),.54).r);
      gl_FragColor=vec4(uvec4(v,v>>8u,v>>16u,v>>24u)&255u)/255.;
    `);
    const data=new DataView(field.buffer);
    let power=0;
    for(let p=0;p<field.length;p+=4){
      const value=data.getFloat32(p,true);
      if(!Number.isFinite(value)||value<0)throw Error('Invalid wet reflection');
      power+=value;
    }
    reflected.push(2*Math.PI*power/(256*192));
  }
  return {normalErrors,angular,mean:difference/(3*side*side),wrap,heightDrift,rockSignal,
    reversals,wetDry:wet/dry,toe:toe/(side*255),edge,reflected};
}

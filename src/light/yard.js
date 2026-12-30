import {assetJSON} from '../base/transfer.js';
import * as T from 'three';
import {smooth} from '../base/space.js';

function volume(picture,w,h,depth=1){
  const source=picture.image;
  const sides=depth>1?6:1;
  const col=sides*w,row=depth*h;
  if(source.width!==col*2||source.height!==row*2)throw Error('Public irradiance grid does not match its packing');
  const pixels=new Uint8Array(sides*depth*w*h*4);
  const canvas=document.createElement('canvas');
  canvas.width=col;canvas.height=row;
  const g=canvas.getContext('2d',{willReadFrequently:true});
  for(let k=0;k<4;k++){
    g.drawImage(source,-(k&1)*col,-(k>>1)*row);
    const p=g.getImageData(0,0,col,row).data;
    for(let i=0;i<sides;i++){
      let j=i*4*w*row+k;
      for(let y=0;y<row;y++){
        let q=4*(i*w+col*y);
        for(let x=0;x<w;x++,j+=4,q+=4)pixels[j]=p[q];
      }
    }
  }
  picture.dispose();canvas.width=canvas.height=1;
  const t=sides===6?new T.Data3DTexture(pixels,w,h,depth*sides):new T.DataTexture(pixels,w,h);
  t.minFilter=t.magFilter=T.LinearFilter;
  t.flipY=false;t.needsUpdate=true;
  return t;
}

export async function loadYard(depot){
  const path='/light/square/'+(depot.compact?'compact/':'');
  const plates=['space0','space1','stone0','stone1'];
  const [meta,...images]=await Promise.all([assetJSON(path+'probe.json'),
    ...plates.map(id=>depot.loader.loadAsync(path+id+'.webp'))]);
  const {width,length,height,walkWidth,walkLength}=meta;
  const maps=images.map((p,i)=>i<2?volume(p,width,length,height):volume(p,walkWidth,walkLength));
  const u={uYardA:{value:maps[0]},uYardB:{value:maps[1]},uWalkA:{value:maps[2]},uWalkB:{value:maps[3]},
    uBeamBlend:{value:new T.Vector4(1,0,0,0)},uYardDims:{value:new T.Vector3(width,length,height)},
    uWalkDims:{value:new T.Vector2(walkWidth,walkLength)},uYardWeight:{value:1},uYardSun:{value:1}};
  function update(rig){
    const h=rig.uniforms.uHour.value;
    const a=smooth(6.3,7.93,h),b=smooth(7.93,11.8,h),c=smooth(12.4,17.7,h);
    u.uBeamBlend.value.set(1.-a,a-b,b-c,c);
    u.uYardSun.value=rig.solar??1;
  }
  return {meta,u,update,dispose(){for(const t of maps)t.dispose()}};
}

const shared=/*glsl*/`
  uniform vec4 uBeamBlend;
  uniform float uYardWeight,uYardSun;
  vec3 recoverEnergy(vec4 u,vec4 v){
    vec3 dye=vec3(1.+(v.b-.5)/.76,1.,1.+(v.a-.5)/.76);
    dye=clamp(dye,vec3(.538),vec3(1.55));
    dye/=dot(dye,vec3(.28,.592,.128));
    u*=u;
    v.xy*=v.xy;
    float p=dot(uBeamBlend,vec4(u.yzw,v.x)*vec4(.137,.22,.24,.21));
    vec3 beam=p*uFlux*uYardSun*dye;
    vec3 sky=u.x*1.08*uSkylight*mix(vec3(1.),dye,.41);
    vec3 lamp=v.y*.56*vec3(1.326,.937,.631)*(.014+.986*uNight);
    return sky+lamp+beam;
  }
  float yardEdge(vec3 p){
    float d=min(35.-abs(p.x),40.-abs(p.z+24.));
    return smoothstep(0.,4.,d)*uYardWeight;
  }
  vec2 yardUV(vec3 p){return (p.xz+vec2(35.,64.))/vec2(70.,80.);}
`;

const court=/*glsl*/`
  uniform sampler2D uWalkA,uWalkB;
  uniform vec2 uWalkDims;
  vec3 receiveYard(vec3 p,vec3 n,vec3 clear){
    float a=yardEdge(p);
    if(a<=.001)return clear;
    vec2 uv=(yardUV(p)*(uWalkDims-1.)+.5)/uWalkDims;
    vec4 l=texture2D(uWalkA,uv);
    vec4 e=texture2D(uWalkB,uv);
    return mix(clear,recoverEnergy(l,e),a);
  }
`;

const space=/*glsl*/`
  uniform highp sampler3D uYardA,uYardB;
  uniform vec3 uYardDims;
  vec3 receiveYard(vec3 p,vec3 n,vec3 clear){
    float a=yardEdge(p);
    if(a<=.001||p.y<-.86||p.y>uYardDims.z*1.21)return clear;
    float tier=p.y-.311-p.x*p.x/5120.;
    float endY=4.2+1.2*(uYardDims.z-8.);
    a*=1.-smoothstep(endY-2.,endY,tier);
    if(a<=.001)return clear;
    // Pull the sample into the open half-space of the surface to avoid
    // interpolating with knots inside solid masonry.
    float dy=mix(.6,1.2,smoothstep(3.8,5.5,tier));
    vec2 spacing=vec2(70.,80.)/(uYardDims.xy-1.);
    vec3 point=p+vec3(spacing.x,dy,spacing.y)*n*.668;
    float h=tier+dy*n.y*.613;
    float layer=min(h/0.6,7.)+max(.0,h-4.2)/1.2;
    vec2 uv=(yardUV(point)*(uYardDims.xy-1.)+.5)/uYardDims.xy;
    float row=(clamp(layer,.0,uYardDims.z-1.)+.5)/uYardDims.z;
    vec3 sampleRGB=vec3(0.);
    for(int i=0;i<3;i++){
      float k=n[i]*n[i];
      if(k<.0015)continue;
      vec3 q=vec3(uv,(row+float(i)+step(0.,-n[i])*3.)/6.);
      sampleRGB+=k*recoverEnergy(texture(uYardA,q),texture(uYardB,q));
    }
    return mix(clear,sampleRGB,a);
  }
`;
export const yardGLSL=ground=>shared+(ground?court:space);


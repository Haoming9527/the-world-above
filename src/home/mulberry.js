import * as T from 'three';
import {rng} from '../base/space.js';

// Loose bast fibres, randomly laid and beaten flat. The little seamless
// relief tile is linear. B stores thickness and A stores broad flocculation.
function pulp(){
  const rand=rng(44173),N=128,mask=N-1,area=N*N;
  const fibre=new Float32Array(area),bytes=new Uint8ClampedArray(4*area);
  const at=(x,y)=>(x&mask)+(y&mask)*N;
  for(let i=0;i<1900;i++){
    let x=rand(0,N),y=rand(0,N),a=rand(0,Math.PI*2);
    const bend=rand(-.055,.055),depth=rand(-.52,.7),length=rand(4,24);
    let dx=Math.cos(a),dy=Math.sin(a);
    for(let k=0;k<length;k++){
      const ix=Math.floor(x),iy=Math.floor(y),tx=x-ix,ty=y-iy;
      fibre[at(ix,iy)]+=depth*(1-tx)*(1-ty);
      fibre[at(ix+1,iy)]+=depth*tx*(1-ty);
      fibre[at(ix,iy+1)]+=depth*(1-tx)*ty;
      fibre[at(ix+1,iy+1)]+=depth*tx*ty;
      x+=dx;y+=dy;dx-=dy*bend;dy+=dx*bend;
    }
  }
  let sum=0;
  for(const f of fibre)sum+=f;
  const avg=sum/area;
  for(let j=0,i=0;j<N;j++)for(let k=0;k<N;k++,i++){
    bytes[i*4]=128+123*(fibre[at(k-1,j)]-fibre[at(k+1,j)]);
    bytes[i*4+1]=128+123*(fibre[at(k,j-1)]-fibre[at(k,j+1)]);
    bytes[i*4+2]=128+110*(fibre[i]-avg)+rand(-44,44);
    bytes[i*4+3]=128+84*(fibre[i]+.5*(fibre[at(k-2,j)]+fibre[at(k+2,j)])-2*avg);
  }
  const map=new T.DataTexture(new Uint8Array(bytes.buffer),N,N);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;
  map.name='Bast fibres';map.needsUpdate=true;
  return map;
}

// Integrate a recurring strip over a pixel and the penumbra of the
// paper. Return the coverage and the signed derivative of its profile.
// At grazing angles only the mean coverage survives.
const sheet=/*glsl*/`
  centroid varying vec3 mulberryRay;
  #ifdef SHADE_CAVITY
    centroid varying vec4 mulberryFill;
  #endif
  vec2 overlap(float t,float fill){
    vec2 gradient=vec2(dFdx(t),dFdy(t));
    float w=sqrt(1.29*dot(gradient,gradient)+.288*fill*fill);
    float x=fract(t+.5)-.5;
    vec2 p=clamp(.5+(.5*abs(x)+vec2(.25,-.25)*fill)/w,0.,1.);
    vec2 stepArea=p*p*(3.-2.*p),edge=p*(1.-p);
    float turn=sign(x)*4.*(edge.y-edge.x)*min(1.,.54*fill/w);
    return mix(vec2(stepArea.x-stepArea.y,turn),vec2(fill,0.),smoothstep(.265,.5,w+.5*fill));
  }
`;

const transmit=/*glsl*/`
  vec2 paper=vNormalMapUv;
  vec4 fibre=texture2D(normalMap,paper*vec2(25.,9.))-.5;
  vec4 grain=texture2D(normalMap,mat2(7.,2.,-1.,4.)*paper+.23)-.5;
  vec4 floc=texture2D(normalMap,mat2(3.,-1.,.9,1.3)*paper+.61)-.5;
  float depth=.44*fibre.b+.51*grain.a+.37*floc.b;

  // Measure the split bamboo in metres, even across courses with
  // different spacing. Gores taper toward the mouth of the shade.
  vec2 panel=paper*vec2(6.,32.);
  vec2 dx=dFdx(panel),dy=dFdy(panel);
  float meridian=length(dFdx(vViewPosition)*dy.x-dFdy(vViewPosition)*dx.x);
  float coursesPerMetre=abs(dx.x*dy.y-dx.y*dy.x)/max(1.e-10,meridian);
  float width=clamp((.0021+.00036*grain.b)*coursesPerMetre,.062,.16);
  float course=panel.y+.011*grain.g;
  vec2 rib=overlap(course,width);
  float bamboo=rib.x,turn=.255*rib.y;
  float gum=overlap(course,width*1.85).x;
  float crease=overlap(course+.5+.11*floc.a,.14).x*saturate(.58+grain.g+.48*floc.r);
  float seam=panel.x+.5+.0028*sin(panel.y*2.4+6.2831853*paper.x)+.004*floc.g;
  float lap=.023+.013*pow(abs(paper.y*2.-1.),4.)+.005*grain.b;
  float join=overlap(seam,lap*(1.-.18*gum)).x;
  float rim=1.-smoothstep(.09,.52,min(panel.y,32.-panel.y));

  // Pulp and pasted laps scatter back some of the window light while
  // screening light travelling out from the globe. The ridge of each
  // course carries the paper normal across the split bamboo.
  vec2 slope=.16*fibre.rg+.125*grain.rg+.059*floc.rg;
  normal=normalize(tbn*vec3(slope.x,slope.y+turn,1.));
  vec3 backscatter=mix(diffuse,diffuseColor.rgb,.36)*
    (1.+.42*depth+.205*join-.089*bamboo-.055*crease-.1*rim);
  diffuseColor.rgb=min(backscatter,vec3(.96));
  roughnessFactor=clamp(roughnessFactor-.092*join-.042*gum+.035*depth,.75,1.);

  // A frosted globe of 60 mm radius with the socket above it. Include
  // diffuse fill and a broad forward lobe through the fibres.
  float d2=max(.0001,dot(mulberryRay,mulberryRay));
  vec3 ray=mulberryRay*inversesqrt(d2);
  float incident=saturate(dot(ray,normal)*faceDirection);
  float up=dot(ray,viewMatrix[1].xyz);
  float socket=1.-.88*smoothstep(.08,.81,up);
  float inside=.16+.084*incident*socket*(1.-.39*up)/(d2+.0036);
  vec3 towardEye=normalize(vViewPosition);
  float forward=saturate(dot(ray,towardEye));
  float lobe=.78+1.18*pow(forward,12.);
  float path=.57+.43*sqrt(saturate(dot(normal,towardEye)));
  vec3 throughPaper=mix(vec3(1.14,.92,.62),vec3(1.,.98,.92),forward)
    *(1.-depth*vec3(.92,1.,1.18));
  throughPaper*=1.-bamboo*vec3(.79,.83,.86)-.09*gum;
  throughPaper*=1.-join*vec3(.34,.39,.45);
  throughPaper*=1.-.09*crease-.26*rim;
  totalEmissiveRadiance*=diffuse*throughPaper*(1.056*inside*lobe*path);
`;

export function mulberry(assets,bulb){
  // Retain the original measured reflectance and mean emitter for the
  // room solve. The live shade replaces the woven maps with washi.
  const m=assets.surface('linen',{roughness:.952,vertexColors:true,color:0xfffbf3,
    emissive:0xffcb8d,emissiveIntensity:1.74,side:T.DoubleSide});
  m.name='Mulberry';
  m.userData.bakePower=.635;
  m.color.fromArray(m.userData.albedo);
  m.map=m.roughnessMap=null;
  m.normalMap=pulp();
  m.customProgramCacheKey=()=>'mulberry-gore';
  m.onBeforeCompile=function(s){
    // Only the room's static clone has integrateDiffuse and its uniforms.
    if(this.customProgramCacheKey().includes('-room-light-0'))s.defines={...s.defines,SHADE_CAVITY:1};
    s.uniforms.mulberryBulb={value:bulb};
    s.vertexShader=/*glsl*/`
      uniform vec3 mulberryBulb;
      centroid varying vec3 mulberryRay;
      #ifdef SHADE_CAVITY
        centroid varying vec4 mulberryFill;
      #endif
    `+
      s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec3 sheetOffset=(modelMatrix*vec4(transformed,1.)).xyz-mulberryBulb;
        mulberryRay=mat3(viewMatrix)*sheetOffset;
        #ifdef SHADE_CAVITY
          // Estimate the diffuse field reaching the inside from the far
          // sheet. Fit the low-order terms of the inward form factors to
          // the four solved channels. The room relights them every frame.
          vec3 skyFit=vec3(.2388,.2152,.1988),lampFit=vec3(.2493,.1777,.1069);
          vec3 through=integrateDiffuse(skyFit,vec3(.2615,.2058,.1561),lampFit,vec3(.3439,.0847,0.));
          vec3 sky=skyEnergy*skyFit*skyFit,lamp=.4*lampGain*lampFit*lampFit;
          vec3 beam=through-sky-lamp;
          vec3 slope=positionWeights.x*vec3(-.42,.96,.35)
                    +positionWeights.y*vec3(-.23,1.14,-.22)
                    +positionWeights.z*vec3(-.17,.47,-1.03);
          mulberryFill.rgb=through+sky*dot(sheetOffset,vec3(-.21,.577,-1.222))
            +lamp*dot(sheetOffset,vec3(.21,-1.62,.44))+beam*dot(sheetOffset,slope);

          // The outward solve records broad folds. Use its first angular
          // moment to turn the paper over a rib between those samples.
          vec3 Y=vec3(.2126,.7152,.0722);
          vec3 beamDir=positionWeights.x*vec3(-.54,-.38,.44)
                      +positionWeights.y*vec3(-.29,-.48,-.43)
                      +positionWeights.z*vec3(-.19,-.16,-1.45);
          vec3 moment=dot(sky,Y)*vec3(-.23,-.18,-1.5)+dot(lamp,Y)*vec3(.17,.66,.41)
            +dot(beam,Y)*beamDir;
          vec3 ns=normalize(transformedNormal)*mat3(viewMatrix);
          vec3 along=vec3(0.,1.,0.)-ns*ns.y;
          mulberryFill.w=dot(moment,along)/(max(.001,dot(through,Y))*max(.05,length(along)));
        #endif
      `);
    s.fragmentShader=sheet+s.fragmentShader.replace('#include <normal_fragment_maps>',transmit)
      .replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        #ifdef SHADE_CAVITY
          float transfer=(1.-.55*bamboo)*(1.-.13*join)*(1.-.39*depth);
          reflectedLight.indirectDiffuse=.74*(1.+turn*mulberryFill.w)*reflectedLight.indirectDiffuse+
            .39*mulberryFill.rgb*transfer*path;
        #endif
      `);
  };
  return m;
}

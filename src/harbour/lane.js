import {MeshStandardMaterial,ShaderChunk} from 'three';
import {R} from '../base/space.js';
import {COURT} from '../quay/address.js';

// The brick survey contains 48 courses in four metres. Fit 51 whole
// courses between the two kerbs. Start each new reach on another batch.
const setting=/*glsl*/`
  float reach=uv.y-position.z;
  // Recover the millimetre drop at the vertices before interpolation.
  // Use the difference of squares to avoid subtracting two 2.56 km radii.
  float fall=${COURT}-position.y+position.x*position.x/(${2*R-COURT}-position.y);
  vCut=vec4(uv.x,reach-uv.x,position.z,fall);
  vMapUv=vec2(position.x*.25+reach*.173,(position.z+128.716)*(51./(48.*4.275))-.001);
  vRoughnessMapUv=vNormalMapUv=vMapUv;
`;

// Borrow the aggregate already in the adjoining terrazzo. Longer
// scale variation follows clusters of chips and fine damp deposits.
const fines=/*glsl*/`
  vec2 metre=vec2(vCut.x,vCut.z);
  float grain=texture2D(uFines,metre*.452).r-.482;
  float patchTone=texture2D(uFines,mat2(.051,.033,-.033,.051)*metre).r-.482;
`;

// Keep the eye ray, displaced receiver and light ray on the same
// height profile. Red separates clay from the darker sand in this scan.
const profile=/*glsl*/`
  float bedFraction(float red,float lip){
    return 1.-smoothstep(.117+.039*lip,.232+.012*lip,red);
  }
`;

// Sample colours, slopes and roughness with identical gradients across
// the bed-joint offsets. A single depth estimate from the mortar shifts
// the view a few millimetres where the edge of a brick stands proud.
const courses=/*glsl*/`
  float batch=floor((vMapUv.y+.001)*12.);
  laneUV.x+=fract(batch*.381966);
  // The survey has fifteen stretchers per run. Count past the repeat
  // and change the firing with the brick, independent of viewing angle.
  // Soften the change over the irregular edges of the running bond.
  float row=(vMapUv.y+.001)*48.;
  vec2 brick=vec2(15.*laneUV.x+.53-.5*mod(floor(row),2.),row);
  vec2 inside=1.-smoothstep(vec2(.35),vec2(.5),abs(fract(brick)-.5));
  float face=inside.x*inside.y;
  vec3 lot=fract(floor(brick.xyx)*vec3(.1031,.103,.0973));
  lot+=dot(lot,lot.yzx+33.33);
  vec2 firing=fract((lot.xx+lot.yx)*lot.zy)-.5;
  // Seed a joint at the closest end so both adjacent bricks agree on
  // how much sand remains. Fade it out before reaching the next end.
  float endCap=inside.y*smoothstep(.18,.397,abs(fract(brick.x)-.5));
  float rake=fract(dot(floor(brick+vec2(.5,0.)),vec2(.17841,.65717)));
  rake=fract(rake*(rake+3.88)*34.27);
  // A millimetre of broken edge locally, shared by all survey channels.
  laneUV+=closeLane*(.00187*vec2(patchTone,grain)+.00076*vec2(grain,-patchTone));
  vec3 sight=normalize(vViewPosition);
  // Short joints span about two texels in this scan. A pixel
  // covering both shoulders averages the sand with the lighter clay.
  float extent=4.*length(vec2(laneDx.x,laneDy.x));
  float lipWeight=endCap*(1.+smoothstep(.004,.012,extent));
  float bed=bedFraction(textureGrad(map,laneUV,laneDx,laneDy).r,lipWeight);
  float sand=smoothstep(-.146,.193,patchTone+.64*grain);
  float swept=smoothstep(.096,.635,rake+.45*patchTone);
  float filled=mix(.37+.52*sand,.043+.169*sand+.197*swept,endCap);
  // Keep the riding datum on the worn faces. Sand stands 2.5–5.3 mm
  // below it and individual pavers settle by less than 2 mm.
  vec2 tilt=vec2(.010,.026)*firing;
  vec2 arm=(fract(brick)-.5)*vec2(4./15.,4.275/51.);
  float raking=.0054-.0033*filled;
  float depth=bed*raking-face*(.0011*firing.y+dot(arm,tilt));
  float retreat=closeLane*depth/max(.46,abs(dot(sight,normalize(vNormal))));
  // An oblique eye meets the far wall before seeing the bottom of
  // a narrow butt joint. Stop at its measured half-width in the scan.
  vec2 eyeXZ=(vec4(sight,0.)*viewMatrix).xz;
  float halfGap=.0025+.002*grain;
  float across=retreat*abs(eyeXZ.x);
  float wall=endCap*smoothstep(halfGap,halfGap+.005,across);
  retreat=mix(retreat,min(retreat,halfGap/max(.12,abs(eyeXZ.x))),endCap);
  vec3 bedView=vViewPosition+retreat*sight;
  laneUV-=.25*retreat*eyeXZ;
`;

const firedFace=/*glsl*/`
  // Abrasion removes some of the pale mineral bloom on the old clay.
  // Keep the original scan in protected hollows. Tint and polish vary
  // with firing temperature, independently of those pale inclusions.
  vec3 scan=sampledDiffuseColor.rgb;
  vec3 bloom=max(scan-vec3(.279,.122,.065),0.);
  float retained=smoothstep(.062,.48,face*firing.y+patchTone+.72*grain);
  float kiln=face*firing.x;
  diffuseColor.rgb*=1.-closeLane*(.85-.71*retained)*bloom/max(scan,vec3(.001));
  diffuseColor.rgb*=1.+closeLane*kiln*vec3(.172,.199,.237);
  // The short butt joints in the scan are deeply raked. A variable
  // fill of fine sand softens the lip and scatters light into the bed.
  float joint=bedFraction(scan.r,lipWeight);
  diffuseColor.rgb*=1.+closeLane*joint*filled*vec3(.27,.375,.51);
  // The high areas polish under tyres. Less vitrified faces and the
  // sheltered edge of a brick retain their coarser, more diffuse finish.
  float polish=smoothstep(-.091,.449,.8*firing.y+1.05*patchTone+.33*grain);
  roughnessFactor+=closeLane*(.104*joint+face*(.064-.147*polish));
  normal=normalize(normal-closeLane*face*(tbn*vec3(tilt,0.)));
  // Recover the small lip where the sand meets the fired edge. Most
  // of its slope is already in the coarser normal scan.
  microHeight+=.00035*grain-(.11+.057*endCap)*depth;
`;

const edge=/*glsl*/`
  // The 35 mm transverse seals have their own cut faces. Along the
  // lane the lime mortar retains grit in the lee of each dressed edge.
  float span=vCut.x+vCut.y;
  if(span>.05){
    // Divide each reach into replaceable lengths of kerb. Avoid a
    // short, fragile sliver against the transverse expansion seal.
    float run=span/ceil(span/(drain?.72:.92));
    ends.x=mod(vCut.x,run);
    ends.y=run-ends.x;
  }
  if(drain){
    sides=vec2(vCut.z+124.19,-123.906-vCut.z);
    // Water wicks farther along the open end cuts. The lower, sheltered
    // edge of the stone keeps a darker, smoother face beneath the metal.
    float toe=abs(vCut.z+124.048)-.044;
    float wick=1.-smoothstep(.002,.038,min(ends.x,ends.y));
    float water=.027+.028*wick+.104*patchTone+.048*grain;
    float low=smoothstep(.00042,.0021,vCut.w);
    float wet=low*(1.-smoothstep(-.012,.021,toe-water));
    float seat=low*(1.-smoothstep(-.001,.009,toe));
    diffuseColor.rgb*=1.-closeLane*(.23*wet+.34*seat)*vec3(1.,.958,.884);
    roughnessFactor-=closeLane*(.23*wet+.09*seat);
  }else if(span>.05){
    sides=vCut.z< -126.?vec2(vCut.z+128.844,-128.716-vCut.z):
                             vec2(vCut.z+124.441,-124.19-vCut.z);
  }
`;

const relief=/*glsl*/`
  vec2 inset=min(vec2(ends.x,sides.x),vec2(ends.y,sides.y));
  vec2 facing=sign(vec2(ends.x-ends.y,sides.x-sides.y));
  inset+=.008*grain+.014*patchTone;
  float gap=min(inset.x,inset.y);
  float recess=1.-smoothstep(.0006,.0058,gap);
  float dust=1.-smoothstep(.004,.054,gap);
  vec2 bevel=facing*(1.-smoothstep(vec2(.001),vec2(.009),inset));
  float wear=closeLane*(.61*grain+.51*patchTone);
  diffuseColor.rgb*=(1.+wear)*(1.-closeLane*(.56*recess+.126*dust));
  roughnessFactor+=closeLane*(.18*grain+.064*dust);
  // A submillimetre surface profile, differentiated in pavement
  // metres so its slope follows the stones as the camera turns.
  vec2 dx=dFdx(metre),dy=dFdy(metre);
  float det=dx.x*dy.y-dx.y*dy.x;
  vec2 slope=vec2(dy.y,-dy.x)*dFdx(microHeight)+vec2(-dx.y,dx.x)*dFdy(microHeight);
  slope*=sign(det)/max(1.e-6,abs(det));
  normal=normalize(normal+closeLane*(tbn*vec3(.34*bevel-clamp(slope,-.18,.18),0.)));
`;

// ribbons() clones each batch before applying the shared civic lighting.
// The material subclass retains this surface treatment through that copy.
export function laneFinish(source,aggregate,fired){
  class Course extends MeshStandardMaterial{
    customProgramCacheKey(){return 'tamarind-lane-6-'+Number(fired)}
    onBeforeCompile(shader){
      shader.uniforms.uFines={value:aggregate};
      const sample=(chunk,tex,uv,at='laneUV')=>ShaderChunk[chunk].replace(
        'texture2D( '+tex+', '+uv+' )','textureGrad('+tex+','+at+',laneDx,laneDy)');
      // The scan's steepest relief precedes the pigment edge along V by
      // 1.5 texels at 1536 px. Preserve this registration in compact mode.
      const normal=sample('normal_fragment_maps','normalMap','vNormalMapUv',
        fired?'laneUV-vec2(0.,1./1024.)':'laneUV');
      const cut='varying vec4 vCut;\n';
      shader.vertexShader=cut+shader.vertexShader.replace('#include <uv_vertex>',
        '#include <uv_vertex>\n'+setting);
      shader.fragmentShader=cut+(fired?profile:'')+'uniform sampler2D uFines;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
          vec2 laneUV=vMapUv,laneDx=dFdx(laneUV),laneDy=dFdy(laneUV);
          float closeLane=1.-smoothstep(5.,12.,length(vViewPosition));
          ${fines}
          ${fired?courses:`
            // Start a fresh cut of stone outside the limestone kerb.
            bool drain=vCut.z> -124.19;
            if(drain)laneUV+=vec2(.671,.386);
          `}
          ${sample('map_fragment','map','vMapUv')}
        `)
        .replace('#include <roughnessmap_fragment>',sample('roughnessmap_fragment','roughnessMap','vRoughnessMapUv'))
        .replace('#include <normal_fragment_maps>',`
          ${fired?normal.replace('mapN.xy *= normalScale;',`
            // The scan stores the slope across a long joint in red,
            // and the slope toward decreasing U in green.
            mapN.xy=vec2(-mapN.y,mapN.x);
            mapN.xy *= normalScale*(vec2(1.06,.68)-vec2(.45,.344)*filled);`):normal}
          #ifdef USE_NORMALMAP_TANGENTSPACE
            vec2 ends=vCut.xy,sides=vec2(vCut.z+128.716,-124.441-vCut.z);
            float microHeight=.00075*grain;
            ${fired?firedFace:edge}
            ${relief}
          #endif
        `);
      if(fired)shader.fragmentShader=shader.fragmentShader
        // Civic lighting inserts the bicycle shadow lookup into this
        // chunk. Project it onto the very point sampled by parallax.
        .replace('#include <lights_fragment_begin>',`
          #define vViewPosition bedView
          #include <lights_fragment_begin>
          #undef vViewPosition
        `)
        .replace('#include <aomap_fragment>',`
          // Probe along the incoming ray inside deep joints. Below
          // this resolution, a texel spans the whole bed of sand.
          #if NUM_DIR_LIGHTS > 0
            if(textureSize(map,0).x>1024&&joint>.12&&closeLane>0.&&face<1.){
              vec3 sun=directionalLights[0].direction*tbn;
              // A lip blocks the sun only if it stands higher than
              // the ray at this sample. At noon the probe returns to
              // the receiver, so the bed cannot shadow itself.
              float rise=.61*joint*raking;
              vec2 reach=.25*sun.xy*(rise/max(.12,sun.z));
              float lip=textureGrad(map,laneUV+reach,laneDx,laneDy).r;
              float occluder=bedFraction(lip,lipWeight);
              // Integrate partial cover across the pixel on the road.
              float footprint=4.*max(length(laneDx),length(laneDy));
              float blur=.00078+.81*footprint*max(.12,sun.z);
              float blocked=smoothstep(0.,blur,raking*(joint-occluder)-rise);
              float light=1.-closeLane*(1.-face*face)*smoothstep(.12,.77,joint)*blocked;
              // When the opposite wall fills part of a pixel, its
              // direct illumination comes from the side of the slot.
              float side=max(0.,sign(eyeXZ.x)*sun.x);
              light*=1.-.31*wall*joint*(1.-min(1.,side/max(.12,sun.z)));
              reflectedLight.directDiffuse*=light;
              reflectedLight.directSpecular*=light;
            }
          #endif
          // The lip limits sky exposure even under a cast shadow.
          float skyInBed=1.-closeLane*joint*(.242+.407*endCap)*(1.-.72*filled);
          reflectedLight.indirectDiffuse*=skyInBed;
          reflectedLight.indirectSpecular*=skyInBed;
          #include <aomap_fragment>
        `);
    }
  }
  const material=new Course().copy(source);
  material.userData.cycleLane=true;
  return material;
}

import * as T from 'three';

// The camera and depth pass see precisely the same moving leaves. Weights are
// independent of height so pots, soil, ties and the staked vine stay anchored.
const motion = /*glsl*/`
  vec3 bx = (modelMatrix * vec4(position, 1.0)).xyz;
  float w = dot(bx, vec3(.94, .46, -.68));
  float gust = sin(w + gardenTime*1.41) + .36*sin(1.88*w + gardenTime*2.15);
  float flutter = sin(9.7*w + gardenTime*4.1 + .94*gust) * sin(11.4*bx.y + 4.*bx.z + gardenTime*2.);
  transformed += garden.x * gust * vec3(.014, -.0016, .009)
    + garden.y * flutter * vec3(.003, .0055, -.004);
`;

// Add a second diffuse lobe for chlorophyll transmission. This runs *after*
// each light's visibility query, so an occluded leaf is not a glow source.
// On the two calibrated species, the cosine-weighted mean at normal
// incidence is .538 + .426/3 = .68, matching the room's diffuse fields.
const scatter = calibrated => /*glsl*/`
  #include <lights_physical_pars_fragment>
  // Keep both sides separate until a host surface applies its macro horizon.
  // Thin pigment can transmit a grazing or back-side source which cannot
  // form a mirror reflection on the visible surface.
  vec3 leafTransmission=vec3(0.);
  ${calibrated?'':'const '}vec3 leafAbsorption=vec3(.73,.89,.41);
  void leafDirect( const in IncidentLight light, const in vec3 positionVS,
                   const in vec3 N, const in vec3 V, const in vec3 Nc,
                   const in PhysicalMaterial m, inout ReflectedLight result ) {
    RE_Direct_Physical( light, positionVS, N, V, Nc, m, result );
    float transmitted = max(0., -dot(N, light.direction)) * leafData.x;
    float forwardScatter = saturate(-dot(V,light.direction));
    vec3 response = leafAbsorption * (${calibrated?'.538 + .426':'.61 + .57'}*pow4(forwardScatter));
    vec3 behind = light.color * response * transmitted * BRDF_Lambert(m.diffuseContribution);
    leafTransmission += behind;
    result.directDiffuse += behind;
  }
  #undef RE_Direct
  #define RE_Direct leafDirect
`;

// Integrate the moving west sheer as an extended, front-lit aperture.
// The probe grid already supplies the sky and fixed-room light. Only
// the scattered solar term is missing from the moving-object field.
function pachiraSkin(shader){
  const shared='centroid varying vec4 vGauze; centroid varying vec4 vPinna;\n';
  shader.vertexShader='attribute vec4 gauze; attribute vec4 pinna;\n'+shared+shader.vertexShader
    .replace('#include <begin_vertex>',/*glsl*/`
      #include <begin_vertex>
      vGauze=.05*gauze;
      vPinna=pinna;
    `);
  shader.fragmentShader=shared+/*glsl*/`
    // Territories around developing vein endings. Adjacent cells share
    // the same edge from both sides, including across grid boundaries.
    vec3 centres(vec3 x) {
      x=fract(.1031*x);
      x*=x+19.19;
      return fract(x*(x+17.53));
    }
    vec3 areoles(vec2 p) {
      vec2 g=floor(p+.5);
      vec2 q=p-g;
      float best=4.,nextBest=4.,cell=0.;
      for(int k=-1;k<2;k++){
        // Alternate cell rows are staggered. Pick candidates relative
        // to this row to avoid a seam as the neighbourhood changes.
        float y=g.y+float(k);
        float across=p.x-.72*fract(.5*y);
        float row=floor(across+.5);
        vec3 key=row+y*167.+vec3(-1.,0.,1.);
        vec3 hx=centres(key+41.),hy=centres(key+215.32);
        vec3 dx=(across-row)-vec3(-1.,0.,1.)-.868*(hx-.5);
        vec3 dy=(q.y-float(k))-.868*(hy-.5);
        vec3 d=dx*dx+dy*dy;
        float a=min(min(d.x,d.y),d.z);
        float b=min(max(d.x,d.y),max(min(d.x,d.y),d.z));
        if(a<best)cell=dot(step(d,vec3(a)),hx);
        nextBest=min(min(nextBest,b),max(best,a));
        best=min(best,a);
      }
      // Across the middle of a shared boundary the sum of the
      // radial distances approximates the spacing between centres.
      float edge=.5*(sqrt(nextBest)-sqrt(best));
      return vec3(edge,best,cell);
    }
    // Area of a narrow fibre within the local footprint.
    float fibreWidth(float d,float radius,float pixel) {
      return clamp((min(d+.5*pixel,radius)-max(d-.5*pixel,-radius))/pixel,0.,1.);
    }
  `+shader.fragmentShader
    .replace('#include <emissivemap_fragment>',/*glsl*/`
      #include <emissivemap_fragment>
      // Dimensions are metres on the actual blade, independent of its UVs.
      // Integrating the taper across a pixel keeps a distant rib in scale.
      float blade=smoothstep(.25,.48,leafData.x);
      float lengthwise=clamp(vPinna.y,0.,1.);
      float across=2.*vPinna.x-1.;
      float span=max(.08,.5*vPinna.w);
      float axialDistance=.2*(vPinna.z-128./255.);
      float ribRadius=(.00148-.00116*lengthwise)*clamp(3.7*span,.66,1.16);
      float pixel=max(.000085,fwidth(axialDistance));
      vec2 sheet=vec2(1000.*axialDistance,1000.*span*lengthwise);
      float pitch=max(.025,.5*(length(dFdx(sheet))+length(dFdy(sheet))));
      float magnification=1.-smoothstep(.58,1.55,pitch);
      float youth=clamp((leafData.x-.62)/.35,0.,1.);
      float lower=gl_FrontFacing?0.:1.;
      float leafSide=1.-2.*lower;
      float margin=smoothstep(.66,.99,abs(across));
      float edge=smoothstep(.85,.992,abs(across));
      float opened=smoothstep(.057,.192,lengthwise);
      float youngFlank=opened*smoothstep(.0,1.,youth);

      // Scanned minor veins disappear in the coarser mips. Resolve the
      // relief of the larger, paired ribs in leaf space. The lateral veins
      // diverge from the midrib and turn forward to meet near the margin.
      float lengthMM=1000.*span;
      float count=9.2+.0235*lengthMM;
      float shoulder=abs(axialDistance)/span;
      float sideMask=smoothstep(.00035,.0017,abs(axialDistance));
      float veinMask=sideMask*smoothstep(.055,.206,lengthwise)
                    *(1.-smoothstep(.847,.989,lengthwise))*(1.-edge);
      float sweep=(.29+.37*lengthwise)*shoulder+.043*shoulder*margin;
      float offset=.145*sin(18.1*lengthwise+2.9*count)+.095*sin(41.7*lengthwise+youth*4.);
      // Shorter vascular arcs on the narrow side. Small variations in
      // packing follow the scanned corrugations in the lamina.
      float roll=sin(45.31*lengthwise+3.27*across+2.13*count);
      // Correlate the broad supporting bundles with the scanned relief.
      // Resolve the cell texture without moving the primary rib.
      float trough=clamp(dot(perturbation,vec2(.92,-.58)),-.24,.24);
      float grain=clamp(dot(perturbation,vec2(.58,.92)),-.28,.28);
      float fibre=sin(27.27*lengthwise-3.91*across-3.41*count);
      float stagger=.131*roll+.115*fibre+.214*trough;
      float fullness=clamp(.81+1.6*grain+.19*fibre,.36,1.12);
      // Opposite veins start at different positions. Compute slopes within
      // each half so a pixel crossing the midrib keeps the correct footprint.
      float comb=(lengthwise-sweep)*count+offset;
      float flank=sign(across);
      float cycle=comb+(.16+stagger)*flank;
      float wave=fract(cycle+.5)-.5;
      float signRoll=.131*cos(45.31*lengthwise+3.27*across+2.13*count);
      float signFibre=.115*cos(27.27*lengthwise-3.91*across-3.41*count);
      float dh=(1.-.37*shoulder)*count+.145*18.1*cos(18.1*lengthwise+2.9*count)
              +.095*41.7*cos(41.7*lengthwise+youth*4.);
      dh+=flank*(45.31*signRoll+27.27*signFibre);
      float z=clamp((abs(across)-.66)/.33,0.,1.);
      float da=flank*(3.27*signRoll-3.91*signFibre-.043*shoulder*count*(6./.33)*z*(1.-z));
      float dslope=-flank*count/span*(.29+.37*lengthwise+.043*margin);
      float patternX=dh*dFdx(lengthwise)+da*dFdx(across)+dslope*dFdx(axialDistance)+flank*.214*dFdx(trough);
      float patternY=dh*dFdy(lengthwise)+da*dFdy(across)+dslope*dFdy(axialDistance)+flank*.214*dFdy(trough);
      float footprint=max(.001,abs(patternX)+abs(patternY));
      float relief=veinMask*(1.-smoothstep(.35,.82,footprint))*fullness;
      float width=(.018+.012*(1.-lengthwise))*(1.-.76*across*across);
      float lateral=clamp((min(wave+.5*footprint,width)-max(wave-.5*footprint,-width))/
                          footprint,0.,1.)*relief;
      float pleat=sin(6.2831853*wave)*relief*(.79+.14*roll);
      float ridge=exp(-abs(wave)*9.)*relief;
      float corrugation=grain-.4*trough;
      // An oval bundle widening at the branching points. Its flanks
      // are steeper and more pigmented than the crest. Filter out the
      // narrow longitudinal bundles as the projected width falls.
      float shoulderRib=exp(-abs(wave)*14.)*sideMask;
      float resolve=magnification*blade*(1.-smoothstep(.37,1.24,pixel/ribRadius));
      ribRadius*=1.+resolve*(.136*shoulderRib+.14*grain+.032*roll);
      float mainRib=fibreWidth(axialDistance,ribRadius,pixel);
      float crossSection=clamp(axialDistance/ribRadius,-1.,1.);
      float oval=sqrt(max(.023,1.-crossSection*crossSection));
      float cord=2.14*crossSection+.069*sin(2.81*sheet.y)+.09*fibre+.38*trough;
      float stria=cos(6.2831853*cord)*(1.-smoothstep(.13,.58,fwidth(cord)));
      float convex=resolve*mainRib;
      float apex=convex*(.46*(oval-.77)+.067*stria+.48*grain-.118*shoulderRib);
      float sheathEdge=(1.-smoothstep(ribRadius+.28*pixel,2.*ribRadius+pixel,
                                    abs(axialDistance)))*(1.-mainRib)
                                    *min(1.,2.*ribRadius/pixel);

      // Resolve the smaller loops and terminal vessels in the tissue
      // of a close leaf. Millimetres follow the actual bent surface.
      float lobes=0.;
      float conduit=0.;
      float film=0.;
      if(magnification*blade*veinMask>.001){
        float radius=abs(sheet.x)/max(.12,abs(across));
        float scallop=cos(6.283185*wave);
        float rim=(abs(across)-.814+.037*scallop-.023*roll+.024*fibre-.086*trough)*radius;
        float rimLine=fibreWidth(rim,.072,pitch);
        float rimSide=fibreWidth(rim,.215,pitch);
        float reach=1.-smoothstep(-pitch-.13,pitch*.54+.115,rim);
        float core=fibreWidth(wave,width*.447,footprint)*relief;
        float shown=veinMask*magnification;
        float below=.69+.31*reach;
        // The broader secondary branches turn toward each other at the
        // margin. A pale core runs between denser shoulders.
        conduit=shown*(reach*core+.82*rimLine);
        film=magnification*(reach-1.)*(.032*lateral+.014*ridge);
        film+=shown*(.012*rimSide-.026*rimLine-.047*reach*core);

        // Shift parcels with the changing local directions of the veins
        // and the scanned ridges. Their boundaries give the thin interlinks.
        vec2 bend=vec2(fibre+.42*stagger,roll+1.4*trough);
        vec2 xy=vec2(sheet.x+.27*sheet.y,sheet.y-.57*sweep*lengthMM);
        xy+=.31*bend+vec2(.26,-.34)*sin(sheet.x*.46+sheet.y*.49);
        xy+=.184*vec2(cos(.916*sheet.x-.613*sheet.y),sin(.99*sheet.y+.474*sheet.x));
        xy+=vec2(.616*lengthMM,117.*youth);
        vec3 large=areoles(xy*vec2(.285,.178));
        float d=large.x*4.41;
        float net=fibreWidth(d,.078,pitch);
        float border=fibreWidth(d,.216,pitch);
        vec2 local=xy+vec2(.31,.61)*bend+.132*vec2(grain,trough);
        vec3 fine=areoles(mat2(1.27,.77,-.81,1.34)*local);
        float close=1.-smoothstep(.37,.87,pitch);
        float hair=fibreWidth(.67*fine.x,.034,pitch)*close;
        float gland=smoothstep(.39,.45,abs(large.z-.5));
        float spot=fibreWidth(3.8*sqrt(large.y),.214,pitch)*gland;
        float cells=(fine.z-.5)*smoothstep(.0,.21,fine.x)*close;
        float between=shown*below*(1.-.83*min(1.,ridge+.45*lateral));
        lobes=between*(.57*net+.235*hair+.70*spot);
        // Sparse pale areas in the tissue and small variations of
        // pigment within each parcel are visible through the leaf.
        // The unresolved bundles contribute to the average path.
        film+=between*(.009*border-.039*net-.022*hair-.052*spot+.021*cells);
        film+=shown*(.0027+.00312*close);
        film+=shown*(.003*fibre+.003*trough)*large.z;
      }
      // Project metric slopes into the tangent plane of this individual
      // leaflet. The lower surface carries a slightly more prominent rib.
      vec3 ds=dFdx(-vViewPosition),dt=dFdy(-vViewPosition);
      vec3 du=cross(dt,nonPerturbedNormal),dv=cross(nonPerturbedNormal,ds);
      vec3 axis=du*dFdx(axialDistance)+dv*dFdy(axialDistance);
      vec3 crossRib=du*patternX+dv*patternY;
      axis*=inversesqrt(max(1.e-26,dot(axis,axis)));
      crossRib*=inversesqrt(max(1.e-26,dot(crossRib,crossRib)));
      float lip=clamp(axialDistance/max(.00025,ribRadius+.34*pixel),-1.,1.);
      float centre=1.-smoothstep(.09,.81,abs(across));
      float ribSlope=lip*(.31*mainRib+opened*(.201*centre+(.218+.063*roll)*margin));
      ribSlope+=convex*(crossSection*(.215+.179*lower)/max(.42,oval)-.105*lip);
      normal=normalize(normal+blade*(leafSide*(axis*ribSlope+crossRib*(.176*pleat))
                       +.42*(normal-nonPerturbedNormal)));

      // Approximate a hydrated blade as a pigmented lamina plus a clear
      // vascular bundle. Millimetres. A mature shaded Pachira has about
      // 0.143 mm of mesophyll and 0.030 mm of epidermis. The growing
      // margin is thinner and the recently opened tissue less pigmented.
      vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
      float mu=clamp(dot(normal,eye),0.,1.);
      float slant=inversesqrt(1.-.47*(1.-mu*mu));
      float path=1.+.79*(slant-1.);
      float lamina=.173-.031*youth-.008*lengthwise*lengthwise-.026*margin;
      float pigment=clamp(1.079-.66*diffuseColor.g,.87,1.07)*mix(1.02,.774,youth);
      // Young tissue midway down each flank opens before the
      // shoulder does. A taper and uneven pigmentation place the
      // lightest zones below the last lateral bundle.
      float mottling=clamp(.32*roll+.31*fibre+2.7*grain,-1.,1.);
      // Small islands of depigmented tissue, in local millimetres.
      // A second, off-centre spot sometimes merges with the first.
      float flecks=0.,wear=0.;
      // Both inputs are constant bytes over a blade. Reconstruct
      // those bytes before hashing to remove interpolation roundoff.
      float seed=1.88*floor(255.*vPinna.w+.5)+.76*floor(255.*leafData.x+.5);
      if(blade>.5&&pitch<8.){
        vec2 tile=(sheet+seed)/19.;
        vec2 cell=floor(tile);
        vec3 rnd=centres(vec3(dot(cell,vec2(173.,947.))+seed)+vec3(5.,213.,452.));
        vec2 q=(fract(tile)-.5)*19.-7.*(rnd.xy-.5);
        q+=.61*vec2(mottling,grain*9.);
        q.x+=.17*sin(1.87*q.y+.39*q.x)+.47*trough;
        q.y+=.26*sin(1.11*q.x+.35*q.y)+.21*sin(2.7*q.x-1.7*q.y);
        q.y*=.79+.44*rnd.x;
        float r=.73+2.11*rnd.y;
        float d=min(length(q),length(q-vec2(1.91,-1.37))+r*.6);
        float footprintMM=max(.35,pitch);
        float speck=fibreWidth(d,r,footprintMM)*min(1.,r*1.7/footprintMM);
        float age=1.-.4*youth;
        float patchy=(.59+.41*rnd.x)*smoothstep(.821,1.,rnd.z)*age;
        patchy*=opened*sideMask*(1.-smoothstep(4.8,8.,pitch))*(.76+.38*margin);
        flecks=speck*patchy;
        wear=patchy*smoothstep(.39,.73,rnd.x)*fibreWidth(d,r*.71,footprintMM);
        wear*=min(1.,r*1.45/footprintMM);
      }
      // Dry, narrow points on a few of the oldest drooping leaves.
      float dry=smoothstep(.78,.94,centres(vec3(seed)).x)*(1.-youth);
      dry*=smoothstep(.909,.986,lengthwise+.018*mottling+.014*across);
      wear=clamp(wear+.92*dry,0.,1.);
      float tip=smoothstep(.58,.92,lengthwise);
      float flare=clamp(.19+.158*mottling+.068*tip,0.,.35);
      pigment*=1.-youngFlank*flare;
      pigment*=1.-opened*(.079*mottling+edge*(.097+.045*mottling));
      pigment*=1.-.43*flecks;
      float sheath=(.079*mainRib+.108*sheathEdge)*(1.-.37*lengthwise)
                   +.047*lateral+.022*ridge+.081*corrugation*veinMask-.032*apex+.052*wear;
      float thickness=path*max(.042,lamina*pigment+sheath+.013*pleat+film);
      vec3 extinction=vec3(24.5,13.4,31.6)+opened*vec3(.58,0.,8.9)+vec3(-9.,2.,7.)*wear;
      vec3 transmittance=.956*exp(-thickness*extinction);
      vec3 pith=vec3(.396,.488,.154);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.12,1.06,1.24),lower*blade);
      diffuseColor.rgb=mix(diffuseColor.rgb,pith,blade*(.82*mainRib+.20*lateral));
      diffuseColor.rgb+=blade*(vec3(.056,.045,.015)*conduit+vec3(.041,.027,.014)*lobes);
      diffuseColor.rgb*=1.+blade*(.157*pleat+.171*margin-.265*sheathEdge+.77*apex+.128*opened*mottling);
      diffuseColor.rgb+=vec3(.167,.116,.026)*flecks;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.082,.013),wear);
      // The room probe and the direct lobe multiply by the pigment again.
      // Express transmission relative to that reflectance, conserving
      // energy even at the bright, nearly unpigmented primary bundle.
      if(blade>.0)diffuseColor.rgb=min(diffuseColor.rgb,vec3(.89));
      vec3 paint=max(diffuseColor.rgb,vec3(.009));
      vec3 budget=max(vec3(0.),.90-paint);
      vec3 throughput=min(transmittance,budget)/(paint*max(.32,.68*leafData.x));
      leafAbsorption=mix(leafAbsorption,throughput,blade);
      // The clear glaze at the rim can form a narrower reflection
      // than the waxy foliage. Keep the old floor on moving stems.
      roughnessFactor=leafData.x<.001?clamp(roughness*botanicalFinish.b,.108,1.):
        clamp(roughnessFactor+blade*(-.075-.027*youth+.138*lower+.10*mainRib),.265,1.);
    `)
    .replace('#include <opaque_fragment>',/*glsl*/`
      #if defined(ANCHOR_LIGHTS) && NUM_DIR_LIGHTS > 0
        // Each side receives different parts of the panel. Stored values
        // include occlusion by the other shoots and by the stem.
        float held=clamp(curtainFold,0.,1.);
        vec2 signal=vGauze.xy*(1.-.89*held) + vGauze.zw*(1.-smoothstep(.0,.88,held));
        float slope=sunInRoom.y/max(.0001,-sunInRoom.z);
        float cover=1.-smoothstep(.18,.825,slope);
        vec3 power=directionalLights[0].color*vec3(1.,.898,.716)*cover;
        vec2 sides=gl_FrontFacing?signal:signal.yx;
        vec3 forward=leafAbsorption*(.68*clamp(leafData.x,0.,1.));
        outgoingLight+=power*material.diffuseContribution*(sides.x+sides.y*forward);
      #endif
      #include <opaque_fragment>
    `);
}

// Convert four Gauss points from angular to linear coordinates on
// the curtain. The growing tip is about 0.90 m from the cloth. Sample
// densely near its projection, where the solid angle changes fastest.
// Compute the tangent and its Jacobian once, outside the shader.
function curtainAxis(span,centre){
  const depth=.9;
  const lo=Math.atan(-centre/depth);
  const arc=Math.atan((span-centre)/depth)-lo;
  const nodes=[.069431844,.330009478,.669990522,.930568156];
  const weights=[.173927423,.326072577,.326072577,.173927423];
  const slopes=nodes.map(node=>Math.tan(lo+node*arc));
  const vec4=values=>'vec4('+values.map(v=>v.toFixed(8)).join(',')+')';
  return {
    point:vec4(slopes.map(s=>centre+depth*s)),
    weight:vec4(slopes.map((s,i)=>weights[i]*depth*arc*(1+s*s)))
  };
}

// The smaller vine sits below the brightest part of the curtain.
// Both faces see part of it. The existing visibility field accounts
// for close foliage. Width and height are in metres from the left hem.
function arrowheadSkin(shader){
  const full=curtainAxis(2.563,.46),drawn=curtainAxis(2.563*.39,.46);
  const height=curtainAxis(2.66,.50);
  const sides='centroid varying vec2 vSheer;\n';
  shader.vertexShader=sides+/*glsl*/`
    #ifdef ANCHOR_LIGHTS
      uniform float curtainFold;
      vec2 sheerAt(vec3 p,vec3 n,vec3 sun,float held) {
        vec4 x=mix(${full.point},${drawn.point},held);
        vec4 wx=mix(${full.weight},${drawn.weight},held);
        const vec4 y=${height.point};
        const vec4 wy=${height.weight};
        vec2 light=vec2(0.);
        for(int i=0;i<4;i++)for(int j=0;j<4;j++){
          vec3 ray=vec3(-3.933+x[i],54.056+y[j],-3.408)-p;
          float invR=inversesqrt(max(.01,dot(ray,ray)));
          vec3 d=ray*invR;
          float mu=max(0.,dot(d,sun));
          float mu4=mu*mu*mu*mu;
          float incident=.00725+.0332*mu*mu+.0582*mu4*mu4;
          float cosN=dot(d,n);
          float solid=wx[i]*wy[j]*max(0.,-d.z)*invR*invR;
          light+=incident*solid*max(vec2(0.),vec2(cosN,-cosN));
        }
        return light*((1.-.89*held)/3.14159265);
      }
    #endif
  `+shader.vertexShader.replace('#include <project_vertex>',/*glsl*/`
    vSheer=vec2(0.);
    #ifdef ANCHOR_LIGHTS
      if(garden.z>.35){
        vec3 pt=(modelMatrix*vec4(transformed,1.)).xyz;
        vec3 face=normalize((vec4(transformedNormal,0.)*viewMatrix).xyz);
        vSheer=sheerAt(pt,face,gardenSun,clamp(curtainFold,0.,1.))*garden.w;
      }
    #endif
    #include <project_vertex>
  `);
  shader.fragmentShader=sides+shader.fragmentShader
    .replace('#include <emissivemap_fragment>',/*glsl*/`
      #include <emissivemap_fragment>
      float vine=smoothstep(.26,.64,leafData.x);
      float pale=smoothstep(.201,.401,diffuseColor.r);
      float yellow=smoothstep(.14,.26,diffuseColor.g-diffuseColor.b);
      float striation=clamp(.65*pale+.35*yellow,0.,1.);
      vec3 veinTint=mix(vec3(.61,.91,1.04),vec3(1.21,1.19,1.15),striation);
      diffuseColor.rgb*=mix(vec3(1.),veinTint,vine);
      if(vine>.0)diffuseColor.rgb=min(diffuseColor.rgb,vec3(.89));
      vec3 paint=max(diffuseColor.rgb,vec3(.009));
      float width=.18-.096*striation;
      vec3 transmitted=.956*exp(-width*mix(vec3(22.,13.15,31.),vec3(16.,12.75,26.),striation));
      vec3 through=min(transmitted,.90-paint)/(paint*max(.32,.68*leafData.x));
      leafAbsorption=mix(leafAbsorption,through,vine);
      roughnessFactor=clamp(roughnessFactor+vine*(gl_FrontFacing?-.049:.092),.246,1.);
    `)
    .replace('#include <opaque_fragment>',/*glsl*/`
      #if defined(ANCHOR_LIGHTS) && NUM_DIR_LIGHTS > 0
        vec2 signal=gl_FrontFacing?vSheer:vSheer.yx;
        float slope=sunInRoom.y/max(.0001,-sunInRoom.z);
        vec3 panel=directionalLights[0].color*vec3(1.,.898,.716)*(1.-smoothstep(.18,.825,slope));
        vec3 farSide=leafAbsorption*(.68*clamp(leafData.x,0.,1.));
        outgoingLight+=panel*material.diffuseContribution*(signal.x+signal.y*farSide);
      #endif
      #include <opaque_fragment>
    `);
}

function sway(shader, uniforms, shadow) {
  shader.uniforms.gardenTime=uniforms.time;
  shader.vertexShader = /*glsl*/`
    uniform float gardenTime;
    attribute vec4 garden;
    ${shadow ? '' : 'uniform vec3 gardenSun; centroid varying vec2 leafData;'}
  ` + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n' + motion + (shadow ? '' : '\nleafData = garden.zw;\n'));
}

export function botanicalMaterials([map, normalMap], uniforms, species=null) {
  const pachira=species==='pachira'||species===true;
  const heart=species==='heart';
  const settings = {map, alphaTest:pachira ? 0 : .43, side:T.DoubleSide};
  const surface = new T.MeshStandardMaterial({...settings, normalMap, vertexColors:true});
  surface.name='Botany • leaves and stoneware';
  surface.defines={...surface.defines,LEAF_SHEET:1};
  surface.normalScale.set(.86,-.86); // glTF UVs on a non-flipped atlas
  surface.shadowSide=T.DoubleSide;
  surface.onBeforeCompile = shader => {
    sway(shader,uniforms,false);
    shader.uniforms.gardenSun=uniforms.sun;
    // Ensure reverse sides of thin leaves receive normal bias toward the light.
    shader.vertexShader = shader.vertexShader.replace('#include <shadowmap_vertex>',
      T.ShaderChunk.shadowmap_vertex.replace(
        'vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );',
        `vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
         if (garden.z > .22 && dot(gardenSun, shadowWorldNormal)<0.) shadowWorldNormal *= -1.;`));
    shader.fragmentShader = `centroid varying vec2 leafData;
      #if defined(ANCHOR_LIGHTS) || defined(GALLERY_LIGHTS)
        centroid varying float gardenRigid;
      #endif
    ` + shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>',scatter(pachira||heart))
      .replace('#include <roughnessmap_fragment>',`
        vec3 botanicalFinish = texture2D(normalMap, vNormalMapUv).rgb;
        float roughnessFactor = clamp(roughness * botanicalFinish.b, .24, 1.);
      `)
      .replace('#include <normal_fragment_maps>',`
        vec2 perturbation = (botanicalFinish.rg * 2. - 1.) * normalScale;
        normal = normalize(tbn * vec3(perturbation, sqrt(max(.001,1. - dot(perturbation,perturbation)))));
      `)
      .replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        // Covered samples of a subpixel blade can miss the pixel center. Keep
        // ambient visibility bounded even with centroid interpolation.
        float ambient = clamp(leafData.y,0.,1.);
        #if defined(ANCHOR_LIGHTS) || defined(GALLERY_LIGHTS)
          // Rigid transfer already contains the vessel, its supporting
          // surface and the foliage visibility measured at the vertex.
          reflectedLight.indirectDiffuse *= mix(ambient,1.,clamp(gardenRigid,0.,1.));
        #else
          reflectedLight.indirectDiffuse *= ambient;
        #endif
        reflectedLight.indirectSpecular *= sqrt(ambient);
      `);
    if(pachira)pachiraSkin(shader);
    if(heart)arrowheadSkin(shader);
  };
  surface.customProgramCacheKey=()=>pachira?'pachira-leaf-4':heart?'heart-leaf-1':'leaf-skin-2';
  const depth = new T.MeshDepthMaterial({...settings,depthPacking:T.RGBADepthPacking});
  depth.onBeforeCompile=shader => sway(shader,uniforms,true);
  depth.customProgramCacheKey=()=> 'leaf-depth-1';
  return {surface,depth};
}


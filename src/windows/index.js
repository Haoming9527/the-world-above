import * as THREE from 'three';
import {roomTrace} from './trace.js';
import {screens} from './screens.js';
import {roundFittings} from './fittings.js';
import {lamps} from './lamps.js';
import {distant} from './filter.js';

const COLUMNS = 298, ROOMS = 16;

// Both plates are data, including the square-root encoded reflectance plate.
// Keep their file rows, chart coordinates and the plan in the same orientation.
export async function loadWindows(depot) {
  const path = '/windows/court/' + (depot.compact ? 'compact/' : '');
  const [paint, light, binary] = await Promise.all([
    depot.loader.loadAsync(path + 'paint.webp'),
    depot.loader.loadAsync(path + 'light.webp'),
    new THREE.FileLoader(depot.manager).setResponseType('arraybuffer').loadAsync('/windows/court/rooms.bin')
  ]);
  const records = new Float32Array(binary);
  const side = depot.compact ? 960 : 2048;
  if (records.length !== COLUMNS * ROOMS * 4 ||
      [paint,light].some(t => t.image.width !== side || t.image.height !== side))
    throw new Error('The window plans and lighting plates do not match.');
  const layout = new THREE.DataTexture(records, COLUMNS, ROOMS, THREE.RGBAFormat, THREE.FloatType);
  for (const plate of [light, paint]) {
    plate.flipY = false;
    plate.colorSpace = THREE.NoColorSpace;
    plate.minFilter = THREE.LinearMipmapLinearFilter;
    plate.magFilter = THREE.LinearFilter;
    plate.needsUpdate = true;
  }
  layout.needsUpdate = true;
  return {uDwLayout:{value:layout}, uDwPaint:{value:paint}, uDwLight:{value:light}};
}

export const windowGLSL = /* glsl */`
uniform highp sampler2D uDwLayout;
uniform sampler2D uDwPaint;
uniform sampler2D uDwLight;

vec4 dwRow(int id, int slot) {
  return texelFetch(uDwLayout, ivec2(slot, id), 0);
}
vec4 dwRand(uint seed) {
  uvec4 n = (seed ^ uvec4(65477u, 419u, 69761u, 593u)) * 747796405u + 2891336453u;
  n = ((n >> ((n >> 28u) + 4u)) ^ n) * 277803737u;
  return vec4(((n >> 22u) ^ n) >> 8u) * (1./16777216.);
}
vec3 dwInverse(vec3 D) {
  return (2.*step(vec3(0.),D)-1.) / max(abs(D),vec3(1.e-6));
}

${screens}
${roomTrace}
${roundFittings}
${lamps}
${distant}

// The eye vector is unnormalised and in metres. The exterior caller handles
// Fresnel, dirt, air, film transport and any occlusion outside this opening.
vec3 dwWindow(vec2 uv01, vec2 metres, vec3 toEyeLocal, vec3 sky, vec3 sunPower,
              vec3 toSunLocal, float night, float seed, vec2 pixelMetres, bool directed, vec2 program) {
  uint key = uint(int(round(clamp(seed,-1.e5,1.e5)*16384.)));
  vec4 pick = dwRand(key), decor = dwRand(key+92971u);
  int id = int(pick.x*12.);
  bool street = program.y>.5;
  if (street) {
    // Position keys in Tamarind Court advance roughly 42 units per bay.
    // A 24-unit period puts neighbours three quarters of a cycle apart.
    float tenancy = abs(seed)>1. ? fract(seed/24.) : pick.x;
    int choice = program.y>=2. ? int(mod(floor(program.y)-2.,4.)) : int(tenancy*4.);
    id = 12+choice;
  }
  float on = smoothstep(pick.y-.029, pick.y+.029, .454*night+.004);
  if (street) on = mix(.744,.063+.937*on,night);
  if (id == 2) on = 0.; // unlet
  vec3 lamp = mix(vec3(1.,.466,.182),vec3(.838,.916,1.),pow(pick.w,3.));
  lamp *= on*mix(.41,1.19,decor.w);
  vec2 extent = max(metres,vec2(.01));
  vec2 px = max(vec2(.0001),pixelMetres);
  float footprint = max(px.x/extent.x,px.y/extent.y);
  float farMix = smoothstep(.085,.255,footprint);
  vec2 ray = clamp(-toEyeLocal.xy/max(.0001,toEyeLocal.z),vec2(-150.),vec2(150.));
  // A scalar sun cosine has no azimuth. In that overload, omit the directional
  // patch and retain the integrated solar bounce and screen response.
  float mu = clamp(toSunLocal.z,0.,1.);
  directed = directed && mu>.001;
  vec3 beam = mu*sunPower;
  vec4 cloth = dwTreatment(decor,pick.z);
  if (street) cloth.y *= .297;
  vec2 sunSlope = directed ? toSunLocal.xy/mu : vec2(0.);
  float areaMix = smoothstep(.198,.528,footprint);
  float unresolved = smoothstep(.613,1.341,sqrt(px.x*px.y/(extent.x*extent.y)));
  float solarReturn = directed ? dwReturn((ray+sunSlope)/extent) : 0.;
  vec3 district = vec3(0.);
  if (unresolved>0.) district = dwDistrict(ray,extent,sky,beam,night,solarReturn,street);
  if (unresolved>=1.) return district;
  vec2 screen = dwScreen(uv01,extent,ray,px,cloth);
  float clear = dwOpening(uv01+.094*ray/extent,extent,px);
  float covered = dwClosed(cloth);

  if (areaMix>0.) {
    float meanFold = cloth.x<.589 ? .641 : (cloth.x<.835 ? .838 : .603);
    screen = mix(screen,vec2(dwScreenMean(cloth,ray,extent),meanFold),areaMix);
    clear = mix(clear,dwOverlap(.094*ray/extent),areaMix);
  }
  vec3 pane = vec3(0.);
  if (screen.x>0.) pane = dwFabric(screen.y,decor,sky,beam,lamp,uv01,extent,ray,px,sunSlope,areaMix);
  vec3 lining = vec3(.32,.271,.215)*(.26*sky+.043*beam)+.0047*lamp;
  if (clear<1. && areaMix<1.) {
    vec2 gap = extent*(step(vec2(0.),ray)-uv01);
    vec2 rim = abs(gap)/max(abs(ray),vec2(.000001));
    vec2 inward = rim.x<rim.y ? vec2(-sign(ray.x),0.) : vec2(0.,-sign(ray.y));
    float travel = min(rim.x,rim.y);
    float openingLight = .43-.218*smoothstep(0.,.094,travel);
    float facing = directed ? max(0.,dot(inward,toSunLocal.xy)) : 0.;
    vec3 finish = vec3(.312,.246,.171)*(.798+.202*smoothstep(.012,.023,travel));
    vec3 reveal = finish*(openingLight*sky+.249*facing*sunPower)+.006*lamp;
    lining = mix(reveal,lining,areaMix);
  }
  if (clear <= 0.) return mix(lining,district,unresolved);
  if (screen.x > .999) return mix(mix(lining,pane,clear),district,unresolved);

  float reference = street ? 3.058*3.31 : 4.21*2.848;
  float aperture = clamp(extent.x*extent.y/reference,.121,1.42);
  float gain = .774 * pow(aperture,.749)*(1.-covered*.84);
  vec4 dims = dwRow(id,0);
  vec3 scale = vec3(max(vec2(1.),(extent+vec2(.35,.207))/dims.xy),mix(.899,1.124,pick.w));
  if (street) {
    scale.x = max(1.,(extent.x+.16)/dims.x);
    scale.y = max(1.,(extent.y+program.x+.143)/dims.y);
    scale.z = mix(.919,1.022,pick.w);
  } else if (program.x>=0.) {
    // Consecutive openings meet at a real partition. Fit the wide doors
    // between it and a ceiling just above the head member.
    scale.x = max(.833,(extent.x+.139)/dims.x);
    scale.y = max(.947,(extent.y+program.x+.147)/dims.y);
  }
  vec2 mirror = vec2(pick.z>.5 ? -1. : 1.,1.);
  vec2 opening = extent/scale.xy;
  vec2 pivot = .5*dims.xy+vec2((decor.z-.5)*.492,.169+.071*decor.y)*(dims.xy-opening);
  if (program.x>=0.) pivot.y = .5*opening.y+program.x/scale.y;
  vec3 filtered = vec3(0.);
  if (farMix > 0.) {
    filtered = gain*(sky*dwRow(id,4).rgb+beam*dwRow(id,72).rgb);
    if (directed) {
      float effective = street ? .902*solarReturn : solarReturn;
      filtered += gain*beam*dwRow(id,73).rgb*(.31831*effective);
    }
    if (on>0.) {
      // The five-view chart averages omit small foreground occluders.
      // Correct their measured bias in broad, front-facing openings.
      float broad = smoothstep(.618,.996,aperture)*exp(-5.8*dot(ray,ray));
      float clearLamp = street ? .939 : 1.-.197*broad;
      vec3 indirect = dwRow(id,5).rgb*(.941+.162*clamp(ray.y,-1.,1.));
      float source = dwSourceMean(id,scale,mirror,pivot,extent,ray,cloth);
      filtered += lamp*clearLamp*(indirect+source);
    }
  }
  vec3 image = filtered;
  if (farMix < 1.) {
    vec3 O = vec3(pivot+mirror*(uv01-.5)*opening,0.);
    vec3 D = vec3(ray*mirror,1.)/scale;
    vec3 sun = vec3(toSunLocal.xy*mirror,-mu);
    vec3 S = sun/scale;
    int count = int(dims.w);
    DwHit solid = dwTrace(id,dims.xyz,count,O,D);
    DwHit hit = solid;
    float pixel = max(px.x,px.y);
    float detail = 1.-smoothstep(.051,.124,pixel);
    vec3 paint = vec3(0.), gains;
    float gloss = 0.;
    if (detail>0.) {
      vec3 normal,leaf;
      int object = dwFittings(id,O,D,hit.t,normal);
      if (object>=0) {
        hit.slot = -1;
        hit.N = normal;
        vec4 surface = dwRow(id,object);
        paint = surface.rgb;
        gloss = surface.w;
        if (gloss>=1.) {
          vec3 point = O+D*hit.t;
          hit.N = dwProfileNormal(id,object,point,normal);
          // Low ridges left on a thrown body interrupt the broad reflection.
          float turn = 613.*point.y+.36*sin(76.*point.y)+.33*point.x;
          float close = 1.-smoothstep(.0017,.0062,pixel);
          hit.N = normalize(hit.N+vec3(0.,.021*close*sin(turn),0.));
          paint *= 1.+.027*close*cos(turn);
          gloss -= 1.;
        }
      }
      if (dwPlant(id,O,D,hit.t,leaf,normal)) {
        hit.slot = -1;
        hit.N = normal;
        paint = leaf;
        gloss = .022;
      }
    }
    vec3 P = O+D*hit.t;
    vec3 N = normalize(hit.N/scale);
    float pixelAtHit = pixel*(1.+hit.t/max(.001,toEyeLocal.z));
    if (hit.slot<0) gains = dwCornerLight(id,P,N,scale,pivot);
    else {
      dwPlates(id,P,hit,pixelAtHit,ray*mirror,paint,gains);
      gloss = hit.slot==6 ? (hit.face==3 ? .009 : 0.) : dwRow(id,hit.slot-1).w;
    }
    vec3 light = gain*(gains.r*sky+gains.b*beam) + lamp*gains.g;
    float facing = dot(N,sun);
    if (directed && facing>0. && dot(beam,beam)>.00001) {
      float travel = -P.z/S.z;
      vec2 crossing = .5+mirror*(P.xy+travel*S.xy-pivot)/opening;
      vec2 spread = vec2(pixelAtHit+.009*travel);
      float visible = min(dwOpening(crossing,extent,spread),
                          dwOpening(crossing-.094*sunSlope/extent,extent,spread));
      if (visible>0.) {
        visible *= 1.-dwScreen(crossing,extent,-toSunLocal.xy/mu,spread,cloth).x;
        vec3 shadowOrigin = P+hit.N*.001;
        if (visible>.001 && !dwBlocked(id,count,shadowOrigin,S,travel,hit.slot)) {
          vec3 aux;
          float shadowDetail = 1.-smoothstep(.036,.089,pixel);
          if (shadowDetail>0.) {
            vec3 pigment;
            if (dwFittings(id,shadowOrigin,S,travel,aux)>=0) visible *= 1.-shadowDetail;
            else if (dwPlant(id,shadowOrigin,S,travel,pigment,aux)) visible *= 1.-.81*shadowDetail;
          }
          if (visible>0.) visible *= dwThroughLamp(id,shadowOrigin,S,travel);
          light += sunPower*(.774*.318309886*visible*facing);
        }
      }
    }
    vec3 view = paint*light;
    if (gloss>0.) {
      vec3 L = normalize((dwRow(id,1).xyz-P)*scale);
      vec3 reflected = reflect(normalize(D*scale),N);
      view += gloss*(lamp*pow(max(0.,dot(reflected,L)),41.));
      if (reflected.z<-.01) {
        vec2 apertureRay = .5+mirror*((P.xy-pivot)+reflected.xy*(-P.z*scale.z/reflected.z)/scale.xy)/opening;
        float width = .427+.399*P.z;
        view += .542*gloss*gain*sky*dwOpening(apertureRay,extent,vec2(width));
      }
    }
    dwLamp(id,O,D,hit.t,pixel,toEyeLocal.z,gain*sky,lamp,view);
    if (hit.slot<0 && detail<1.) {
      // As a small object becomes subpixel, resolve the plate behind it.
      // Keep the supplemental pass free of a second fine shadow traversal.
      vec3 B = O+D*solid.t;
      vec3 base,transport;
      float underPixel = pixel*(1.+solid.t/max(.001,toEyeLocal.z));
      dwPlates(id,B,solid,underPixel,ray*mirror,base,transport);
      vec3 under = gain*(transport.r*sky+transport.b*beam)+lamp*transport.g;
      float cosine = dot(normalize(solid.N/scale),sun);
      if (directed && cosine>0. && dot(beam,beam)>.00001) {
        float distanceToPane = -B.z/S.z;
        vec2 crossUV = .5+mirror*(B.xy+distanceToPane*S.xy-pivot)/opening;
        vec2 spread = vec2(underPixel+.009*distanceToPane);
        float visible = min(dwOpening(crossUV,extent,spread),
                            dwOpening(crossUV-.094*sunSlope/extent,extent,spread));
        vec3 shadowOrigin = B+solid.N*.001;
        if (visible>0. && !dwBlocked(id,count,shadowOrigin,S,distanceToPane,solid.slot)) {
          visible *= 1.-dwScreen(crossUV,extent,-sunSlope,spread,cloth).x;
          visible *= dwThroughLamp(id,shadowOrigin,S,distanceToPane);
          under += sunPower*(.774*.318309886*visible*cosine);
        }
      }
      under *= base;
      dwLamp(id,O,D,solid.t,pixel,toEyeLocal.z,gain*sky,lamp,under);
      view = mix(under,view,detail);
    }
    image = mix(view,filtered,farMix);
  }
  return mix(mix(lining,mix(image,pane,screen.x),clear),district,unresolved);
}

vec2 dwPixel(vec3 eye) {
  vec2 slope = eye.xy/max(.001,eye.z);
  return max(.01,length(eye))*.00079*sqrt(vec2(1.)+slope*slope);
}
vec3 behindWindow(vec2 uv,vec2 m,vec3 V,vec3 sky,vec3 power,vec3 S,float night,float seed,vec2 px,vec2 program) {
  return dwWindow(uv,m,V,sky,power,S,night,seed,px,true,program);
}
vec3 behindWindow(vec2 uv,vec2 m,vec3 V,vec3 sky,vec3 power,vec3 S,float night,float seed,vec2 px) {
  return dwWindow(uv,m,V,sky,power,S,night,seed,px,true,vec2(-1.,0.));
}
vec3 behindWindow(vec2 uv,vec2 m,vec3 V,vec3 sky,vec3 power,vec3 S,float night,float seed) {
  return behindWindow(uv,m,V,sky,power,S,night,seed,dwPixel(V));
}
vec3 behindWindow(vec2 uv,vec2 m,vec3 V,vec3 sky,vec3 power,float cosine,float night,float seed,vec2 px) {
  return dwWindow(uv,m,V,sky,power,vec3(0.,0.,cosine),night,seed,px,false,vec2(-1.,0.));
}
vec3 behindWindow(vec2 uv,vec2 m,vec3 V,vec3 sky,vec3 power,float cosine,float night,float seed) {
  return behindWindow(uv,m,V,sky,power,cosine,night,seed,dwPixel(V));
}
`;
